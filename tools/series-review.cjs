'use strict';
// Read-only preflight. The supplied records are annotations, never inferred truth.
const fs = require('node:fs');
const path = require('node:path');
const {stamp} = require('./writing-review-gate.cjs');
const filled = x => typeof x === 'string' && !!x.trim();
const fields = ['画面','表演','运镜','声音'];
const rules = ['AGENTS.md','tools/series-review.cjs','docs/剧本研发/跨集与旧稿复核.md',
  'skills/screenplay-development-cn/SKILL.md','docs/剧本研发/剧本质量审查标准-V1.md',
  'docs/知识体系/剧本服装调度与跨阶段连续性-V1.md'];
const boardRules = ['skills/storyboard-director-cn/SKILL.md',
  'docs/知识体系/分镜色彩圣经与ColorKey依赖-V1.md','docs/知识体系/分镜后镜头设计与制作依赖-V1.md'];
function blocks(text,re) {
  const hits=[...text.matchAll(re)];
  return hits.map((m,i)=>[Number(m[1]),m[0],text.slice(m.index+m[0].length,hits[i+1]?.index)]);
}
function review(plan,read) {
  const issues=[], refs=new Map(), totals={episodes:0,scenes:0,shots:0,keys:0};
  const flag=(at,code,detail='',level='REVIEW')=>issues.push({at,code,detail,level});
  const fail=(at,code,detail)=>flag(at,code,detail,'BLOCKED');
  const board=plan.scope==='boards';
  if(!['scripts','boards'].includes(plan.scope)||!Array.isArray(plan.episodes)||!plan.episodes.length)
    throw Error('scope scripts/boards and episodes required');
  const fingerprints={};
  const {baseline,...records}=plan;
  fingerprints['@records']=stamp(records,'series-review-v1');
  const sceneOf=new Map();
  function source(file) {
    if(!filled(file)) throw Error('missing file path');
    const s=read(file).replace(/\r\n/g,'\n');
    fingerprints[file]=stamp(s,file);
    return s;
  }
  for(const file of [...rules,...(board?boardRules:[]),...(plan.dependencies||[])]) source(file);
  let prev;
  for(const e of plan.episodes) {
    const id=e.id;
    if(!Number.isSafeInteger(id)||id<1||(prev&&prev.id>=id)) throw Error('expected increasing episode IDs');
    if(prev&&id!==prev.id+1) flag(id,'GAP');
    totals.episodes++;
    const script=source(e.script).split('**本集完')[0];
    const checkId=s=>Number(s.match(/^#[ \t]*(?:《[^》\n]+》[ \t]*)?第(\d+)集/m)?.[1])===id;
    if(!checkId(script)) fail(id,'SCRIPT_ID');
    const scenes=blocks(script,/^#{2,4}\s*场(\d+)[^\n]*/gm);
    if(!scenes.length) fail(id,'NO_SCENES');
    for(const [n,h,body] of scenes) {
      const at=id+'/S'+n;
      if(refs.has(at)) fail(at,'DUPLICATE');
      refs.set(at,h+body); totals.scenes++;
      const cast=h.match(/出场人物[：:]\s*([^｜]+)/)?.[1]?.trim();
      if(!cast) flag(at,'CAST');
      else if(cast!=='无') {
        const missing=cast.split('、').filter(x=>!x.includes('·')||!/(CST-\d+|候选|待定)/.test(x));
        if(missing.length) flag(at,'LOOK_CHECK',missing.join('、'));
      }
    }
    const beat=e.beat;
    if(!Array.isArray(beat)||beat.length!==3||!beat.every(filled)) flag(id,'BEAT_MISSING');
    else if(prev?.id===id-1&&Array.isArray(prev.beat)&&beat.every((v,k)=>v===prev.beat[k])&&!filled(e.progress))
      flag(id,'REPEAT',beat.join('/'));
    prev=e;
    if(!board) continue;
    if(!e.board){fail(id,'NO_BOARD');continue;}
    const s=source(e.board);
    if(!checkId(s)) fail(id,'BOARD_ID');
    const covered=new Set(), seen=new Set();
    for(const [n,,body] of blocks(s,/^##\s*场(\d+)[^\n]*/gm)) {
      const at=id+'/S'+n;
      if(!refs.has(at)||seen.has(n)) fail(at,'SCENE_MAP');
      seen.add(n);
      const keys=[...body.matchAll(/^### CK[^\n]*?场(\d+)\s*镜(\d+)(?:[–—-](\d+))?/gm)];
      totals.keys+=keys.length;
      const shots=blocks(body,/^###\s*(\d+)｜[^\n]*/gm);
      if(!shots.length) fail(at,'NO_SHOTS');
      for(const [k,,raw] of shots) {
        const ref=id+'/M'+k;
        if(covered.has(k)) fail(ref,'DUPLICATE');
        covered.add(k); totals.shots++;
        const shot=raw.split(/^#{2,3} /m)[0];
        refs.set(ref,shot); sceneOf.set(ref,at);
        if(!keys.some(m=>+m[1]===n&&+m[2]<=k&&k<=+(m[3]??m[2]))) flag(ref,'KEY_COVERAGE');
        for(const f of fields) if(!filled(shot.split('【'+f+'】')[1]?.split('【')[0])) fail(ref,'FIELD',f);
        if(/(?:钱袋|铜钱|货款|现金).*?(?:推向|交给|递给)买方/.test(shot)) flag(ref,'PAYMENT_RECHECK','核实付款或退款');
      }
    }
    for(const [n] of scenes) if(!seen.has(n)) fail(id+'/S'+n,'UNMAPPED');
  }
  const ev=(at,quote)=>{
    if(!filled(quote)||!refs.get(at)?.includes(quote)){fail(at,'EVIDENCE',quote);return false;}
    return true;
  };
  const held=new Map();
  for(const r of plan.resources||[]) {
    const {at,item,action,holder,day}=r;
    if(!ev(at,r.quote))continue;
    const old=held.get(item);
    if(!filled(item)||!filled(holder)||!Number.isFinite(day)||!['open','use','extend','close','transfer'].includes(action))
      throw Error('invalid resource record '+at);
    if(action==='open') {
      if(old) fail(at,'DUPLICATE_OPEN',item);
      else if(!filled(r.from)||!filled(r.terms)) flag(at,'TERMS',item);
      else {
        if(r.due!=null&&(!Number.isFinite(r.due)||r.due<day)) throw Error('invalid deadline');
        held.set(item,{holder,day,due:r.due,from:r.from,terms:r.terms,at});
      }
      continue;
    }
    if(!old){flag(at,'ORIGIN',item);continue;}
    if(day<old.day||holder!==old.holder){fail(at,'CUSTODY',item);continue;}
    if(day>old.due) flag(at,'OVERDUE',item+' ← '+old.at);
    old.day=day;
    if(action==='extend') {
      if(!Number.isFinite(r.due)||r.due<=day||r.due<=old.due) fail(at,'EXTENSION',item);
      else old.due=r.due;
    }
    if(action==='transfer') {
      if(!filled(r.to)||holder===r.to) fail(at,'TARGET',item);
      else old.holder=r.to;
    }
    if(action==='close') held.delete(item);
  }
  for(const a of plan.choices||[]) {
    if(!ev(a.at,a.quote))continue;
    for(const key of ['actor','goal','risk','alternative','reason'])
      if(!filled(a[key])) flag(a.at,'CHOICE',key);
    if(filled(a.reason)) ev(a.at,a.reason);
  }
  for(const x of plan.transfers||[]) {
    if(!board||!x.scene.includes('/S')||!x.shot.includes('/M')||x.scene.split('/')[0]!==x.shot.split('/')[0])
      throw Error('transfer must map a scene and shot in one episode');
    ev(x.scene,x.quote);
    if(sceneOf.get(x.shot)!==x.scene) fail(x.shot,'TRANSFER_SCENE');
    if(![x.item,x.from,x.to].every(filled)||x.from===x.to) fail(x.scene,'PARTIES');
    for(const key of ['画面','表演']) {
      const row=x[key], part=refs.get(x.shot)?.split('【'+key+'】')[1]?.split('【')[0];
      if(!filled(row?.quote)||!part?.includes(row.quote)) flag(x.shot,'CHANNEL_CHECK',key);
      else if(row.from!==x.from||row.to!==x.to) fail(x.shot,'DIRECTION',key+' '+x.item);
    }
  }
  if(!Array.isArray(plan.resources)||!Array.isArray(plan.choices)||(board&&!Array.isArray(plan.transfers))) flag('plan','ANNOTATIONS_MISSING');
  if(!plan.baseline) flag('plan','UNVERSIONED');
  else for(const f of new Set([...Object.keys(plan.baseline),...Object.keys(fingerprints)]))
    if(plan.baseline[f]!==fingerprints[f]) fail(f,'STALE');
  return {status:issues.some(x=>x.level==='BLOCKED')?'BLOCKED':issues.length?'REVIEW':'CHECKS_ONLY',
    totals,issues,open:Object.fromEntries(held),fingerprints,productionApproval:false};
}
function run(plan) {
  const root=fs.realpathSync(path.join(__dirname,'..'));
  return review(plan,f=>{
    const full=fs.realpathSync(path.resolve(root,f));
    if(!full.startsWith(root+path.sep)||!/\.(md|cjs|json)$/.test(full)) throw Error('invalid source '+f);
    return fs.readFileSync(full,'utf8');
  });
}
function scan(files) {
  const episodes=new Map();
  for(const f of files) {
    const m=path.basename(f).match(/^第(\d+)集(.*)\.md$/);
    if(!m) throw Error('select individual episodes: '+f);
    const id=+m[1], field=m[2].startsWith('分镜脚本')?'board':'script';
    const e=episodes.get(id)||{id};
    if(e[field]) throw Error('ambiguous version '+id+' '+field);
    e[field]=f;episodes.set(id,e);
  }
  const list=[...episodes.values()].sort((a,b)=>a.id-b.id);
  return {scope:list.some(e=>e.board)?'boards':'scripts',episodes:list};
}
module.exports={review,run,scan};
if(require.main===module) {
  try {
    const report=run(process.argv[2]==='--scan' ? scan(process.argv.slice(3)) :
      JSON.parse(fs.readFileSync(process.argv[2],'utf8')));
    console.log(JSON.stringify(report,null,2));
    process.exitCode={CHECKS_ONLY:0,BLOCKED:1,REVIEW:2}[report.status];
  } catch(e) {console.error('BLOCKED',e.message);process.exitCode=1;}
}

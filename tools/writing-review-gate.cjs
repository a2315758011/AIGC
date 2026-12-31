// Validates declared review records and exact version bindings, not prose semantics.
const {createHash}=require('node:crypto'),fs=require('node:fs');
const stamp=(body,context)=>createHash('sha256').update(JSON.stringify([body,context])).digest('hex');
const filled=x=>typeof x==='string'&&x.trim().length>0;
const modes=['independent','self_review'];
const stages=['reverse','forward','compare','whole_read'];
const severity=['P0','P1','P2','P3'];
// Flag selected wording for review. Only a reader can decide what the scene proves.
function checkQuantities(body,issues,prefix,need){
 const pattern=/连\s*[零〇一二两三四五六七八九十百千万\d]+[\p{Script=Han}]{1,10}?(?:都|也)[\p{Script=Han}]{0,5}?(?:不起来|不了|不动|不住|不到|不开|不出|不行|不能|没法)|(?:最多只能|极限是|上限是)[\p{Script=Han}]{0,5}?[零〇一二两三四五六七八九十百千万\d]+(?:枚|个|柄|台|次|秒|米|斤|吨|人|件|把|只|张|发|支|块|颗)/gu;
 for(const m of body.matchAll(pattern)){
  const covered=issues.some(q=>{
   const a=q.reverse?.anchor;
   if(!filled(a)||!a.includes(m[0]))return false;
   const start=body.indexOf(a);
   return start>=0&&start===body.lastIndexOf(a)&&start<=m.index&&start+a.length>=m.index+m[0].length;
  });
  need(covered,prefix+':UNCHECKED_QUANTITY:'+m.index+':'+m[0]);
 }
}
function audit(bundle){
 const errors=[],need=(ok,msg)=>{if(!ok)errors.push(msg);};
 if(!bundle||!filled(bundle.context)||!['write','review_only'].includes(bundle.mode)||!Array.isArray(bundle.rounds)||!bundle.rounds.length)return {status:'BLOCKED',errors:['FORMAT']};
 const rounds=bundle.rounds;
 if(bundle.mode==='review_only')need(rounds.length===1,'REVIEW_ONLY_MODIFIED');
 const actualStamps=[];
 for(let i=0;i<rounds.length;i++){
  const r=rounds[i]||{},prefix='ROUND:'+i;
  if(!filled(r.body)){errors.push(prefix+':BODY');continue;}
  const s=stamp(r.body,bundle.context);actualStamps.push(s);
  need(r.stamp===s,prefix+':STALE');
  need(modes.includes(r.reviewer_mode),prefix+':REVIEW_MODE');
  need(Array.isArray(r.stages)&&r.stages.length===stages.length&&stages.every((stage,j)=>r.stages[j]?.name===stage&&r.stages[j]?.stamp===s&&filled(r.stages[j]?.evidence)),prefix+':STAGE_ORDER_OR_STAMP');
  need(r.forward_uses_initial_state===true,prefix+':FORWARD_INITIAL_STATE');
  need(r.full_read===true,prefix+':FULL_READ');
  need(Array.isArray(r.issues),prefix+':ISSUES');
  const map=new Map();
  for(const q of Array.isArray(r.issues)?r.issues:[]){
   if(!q||!filled(q.id)||map.has(q.id)){errors.push(prefix+':ISSUE_ID');continue;}
   map.set(q.id,q);
   need(severity.includes(q.level),prefix+':LEVEL:'+q.id);
   need(filled(q.reverse?.anchor)&&r.body.includes(q.reverse.anchor)&&filled(q.reverse?.needed),prefix+':REVERSE_EVIDENCE:'+q.id);
   need(filled(q.forward?.anchor)&&(r.body.includes(q.forward.anchor)||bundle.context.includes(q.forward.anchor))&&filled(q.forward?.observed),prefix+':FORWARD_EVIDENCE:'+q.id);
   need(['confirmed','dismissed','unresolved'].includes(q.verdict)&&filled(q.comparison),prefix+':COMPARE:'+q.id);
  }
  checkQuantities(r.body,[...map.values()],prefix,need);
  if(i===0){need(r.repair==null,prefix+':EARLY_EDIT');continue;}
  const prev=rounds[i-1]||{}, old=Array.isArray(prev.issues)?prev.issues:[],rep=r.repair||{};
  need(r.body!==prev.body,prefix+':UNCHANGED_REPAIR');
  need(rep.from===actualStamps[i-1]&&rep.to===s&&filled(rep.reason)&&rep.after_comparison===true,prefix+':REPAIR_VERSION');
  const ids=Array.isArray(rep.issue_ids)?rep.issue_ids:[];
  need(ids.length>0&&new Set(ids).size===ids.length&&ids.every(id=>old.some(q=>q?.id===id&&q.verdict==='confirmed')),prefix+':UNVERIFIED_REPAIR');
  for(const issue of old.filter(q=>q&&q.verdict!=='dismissed'))need(map.has(issue.id),prefix+':MISSING_RECHECK:'+issue.id);
 }
 const last=rounds.at(-1)||{};
 need(bundle.final_stamp===stamp(last.body,bundle.context),'FINAL_STALE');
 const open=(Array.isArray(last.issues)?last.issues:[]).filter(q=>q&&['P0','P1'].includes(q.level)&&q.verdict!=='dismissed');
 if(bundle.mode==='write'&&open.length)errors.push('OPEN_MAJOR:'+open.map(q=>q.id).join(','));
 return {status:errors.length?'BLOCKED':bundle.mode==='review_only'?'REVIEW_ONLY':'RECORD_OK',errors,open_major:open.map(q=>q.id)};
}
module.exports={stamp,audit};
if(require.main===module){const r=audit(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(r,null,2));if(r.status==='BLOCKED')process.exitCode=1;}

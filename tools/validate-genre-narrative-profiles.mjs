import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const defaultFile=path.join(here,'..','docs','叙事设计','genre-narrative-profiles-v1.json');
const rewardCodes=new Set(['C1','C2','C3','C4','C5']);
export function validateProfileData(data){
 const errors=[],fail=x=>errors.push(x);
 if(!data||typeof data!=='object'||Array.isArray(data))return ['根节点必须是对象'];
 if(data.schema_version!=='1.0.0')fail('schema_version 必须为 1.0.0');
 if(data.status!=='RESEARCH_HYPOTHESES_NOT_QUANTIFIED')fail('状态必须明确标记为未量化研究假设');
 if(!Array.isArray(data.profiles)||data.profiles.length<5)fail('profiles 至少包含 5 个配置');
 if(!Array.isArray(data.evidence)||data.evidence.length<3)fail('至少登记 3 条证据');
 if(!Array.isArray(data.reward_channels)||data.reward_channels.join(',')!=='C1,C2,C3,C4,C5')fail('回报通道必须覆盖 C1-C5');
 const ids=new Set();
 for(const [i,p] of (data.profiles||[]).entries()){
  const tag='profiles['+i+']';
  if(!p||typeof p!=='object'){fail(tag+' 必须为对象');continue;}
  if(typeof p.id!=='string'||!p.id.trim())fail(tag+'.id 缺失');
  else if(ids.has(p.id))fail(tag+'.id 重复：'+p.id);else ids.add(p.id);
  for(const k of ['title','reader_promise','core_loop'])if(typeof p[k]!=='string'||!p[k].trim())fail(tag+'.'+k+' 缺失');
  if(!Array.isArray(p.genres)||!p.genres.length)fail(tag+'.genres 必须为非空数组');
  for(const k of ['primary_strands','supporting_strands','character_emotion','audience_emotion','hook_clock','failure_modes'])if(!Array.isArray(p[k])||!p[k].length)fail(tag+'.'+k+' 必须为非空数组');
  for(const k of ['short','medium','long'])if(typeof p.goal_horizons?.[k]!=='string'||!p.goal_horizons[k].trim())fail(tag+'.goal_horizons.'+k+' 缺失');
  if(!p.reward_channels||!Array.isArray(p.reward_channels.primary)||!Array.isArray(p.reward_channels.supporting))fail(tag+'.reward_channels 结构错误');
  else for(const c of [...p.reward_channels.primary,...p.reward_channels.supporting])if(!rewardCodes.has(c))fail(tag+' 含未知回报通道 '+c);
  if(p.evidence_status!=='HYPOTHESIS_NOT_MEASURED')fail(tag+'.evidence_status 必须明确为未测量假设');
  for(const k of Object.keys(p))if(/%|percent|percentage|ratio|share_pct|weight_pct/i.test(k))fail(tag+' 禁止预置比例字段：'+k);
 }
 if(typeof data.hybrid_rule!=='string'||!data.hybrid_rule.trim())fail('hybrid_rule 缺失');
 if(typeof data.calibration_rule!=='string'||!data.calibration_rule.includes('No numerical ratio'))fail('calibration_rule 必须声明未量化前不输出数值配比');
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=process.argv[2]?path.resolve(process.argv[2]):defaultFile;
 try{const errors=validateProfileData(JSON.parse(fs.readFileSync(file,'utf8')));
  if(errors.length){for(const e of errors)console.error('FAIL '+e);process.exitCode=1;}
  else console.log(JSON.stringify({verdict:'PASS',profiles:JSON.parse(fs.readFileSync(file,'utf8')).profiles.length}));
 }catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
}
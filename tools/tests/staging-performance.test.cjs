'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const {checkPlan,routeDraft}=require('../shot-design-gate.cjs');
const catalog=require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const {ref}=require('../staging-performance.cjs');
const base=JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'combat-cards.test.cjs'),'--demo'],{encoding:'utf8'}));
const p=structuredClone(base);
p.require_staging=true;
const cue=(event,shot,phase,lane,start,end,evidence,other={})=>({event,shot,phase,lane,start,end,
  min_frames:1,budget_basis:'纸面演出预算，未测视频',why:'让观众读懂同一事件',evidence,...other});
p.staging={version:p.script_version,fps:24,fps_basis:'已声明的纸面计划',
  shots:[{id:'06',start:0,end:24,single_take:false},{id:'09',start:24,end:48,single_take:true}],
  events:[{id:'cut',source_ref:'06',step_ids:['cut']},{id:'turn',source_ref:'09',step_ids:['turn']}],
  initial:{'黑衣.右手':'持道具','白衣.衣摆':'静止'},
  cues:[
    cue('cut','06','setup','camera',0,8,'白衣俯身让过'),
    cue('cut','06','trigger','black',8,16,'刀过稻秆',{requires:{'黑衣.右手':'持道具'}}),
    cue('cut','06','after','environment',16,24,'断穗迟落'),
    cue('cut','09','after','environment',24,28,'缺口'),
    cue('turn','09','trigger','white',28,36,'点穗折返',{changes:{'白衣.衣摆':{before:'静止',after:'飘动'}}}),
    cue('turn','09','reaction','white',36,48,'衣摆随后回甩',{requires:{'白衣.衣摆':'飘动'}})
  ]};
let total=0;
function pass(label,fn){fn();total++;}
function bad(label,edit,code){
  pass(label,()=>{const q=structuredClone(p);edit(q,q.staging);
    const r=checkPlan(q,catalog);assert([...r.pending,...r.errors].some(x=>x.code===code),label+' '+JSON.stringify(r));
    assert.notEqual(r.status,'CONTRACT_OK');});
}
pass('pre-route reference',()=>{const r=routeDraft(p,catalog);assert.equal(r.status,'ROUTE_CANDIDATES');assert(r.routes.includes(ref));});
pass('targeted pre-route reference',()=>assert(routeDraft(p,catalog,'turn').routes.includes(ref)));
pass('positive integration',()=>{const r=checkPlan(p,catalog);assert.equal(r.status,'CONTRACT_OK',JSON.stringify(r));assert.equal(r.staging.status,'TEXT_LINKED');assert(r.routes.includes(ref));});
pass('legacy record does not claim verification',()=>assert.equal(checkPlan(base,catalog).staging.status,'NOT_APPLICABLE'));
pass('scope protection',()=>assert.equal(checkPlan({...p,scope:'assets'},catalog).status,'NOT_APPLICABLE'));
bad('missing new contract',q=>delete q.staging,'S_MISSING');
bad('wrong script version',(q,s)=>s.version='changed','S_VERSION');
bad('unknown fps',(q,s)=>delete s.fps,'S_FPS');
bad('shot gap',(q,s)=>s.shots[1].start=25,'S_SHOT');
bad('shot out of bounds',(q,s)=>s.cues[3].end=49,'S_CUE');
bad('second activation of same event',(q,s)=>s.cues[3].phase='trigger','S_TRIGGER');
bad('missing source step',(q,s)=>s.events.pop(),'S_STEP');
bad('duplicate source step',(q,s)=>s.events[1].step_ids=['cut'],'S_STEP');
bad('wrong trigger shot',(q,s)=>{s.cues[1].phase='setup';s.cues[3].phase='trigger';},'S_TRIGGER_SHOT');
bad('effect before cause',(q,s)=>s.cues[0].phase='reaction','S_CAUSE');
bad('overloaded budget',(q,s)=>s.cues[2].min_frames=9,'S_BUDGET');
bad('overlapping same lane',(q,s)=>{s.cues[2].start=12;s.cues[2].lane='black';},'S_LANE');
pass('cut entering continuous shot allowed',()=>{const q=structuredClone(p);q.staging.cues[3].cut=true;assert.equal(checkPlan(q,catalog).status,'CONTRACT_OK');});
bad('hidden cut inside continuous shot',(q,s)=>s.cues[4].cut=true,'S_CUT');
bad('unexplained hand state change',(q,s)=>s.cues[1].requires['黑衣.右手']='空闲','S_STATE');
bad('state reset across shot',(q,s)=>s.cues[5].requires['白衣.衣摆']='静止','S_STATE');
bad('unknown slot',(q,s)=>s.cues[1].requires['黑衣.左手']='空闲','S_STATE_UNKNOWN');
bad('overlap while slot changing',(q,s)=>{s.cues[5].start=35;s.cues[5].lane='vfx';},'S_SLOT_BUSY');
bad('wrong evidence',(q,s)=>s.cues[0].evidence='伪造文本','S_READBACK');
pass('independent sound lane may overlap',()=>{
 const q=structuredClone(p),s=q.staging;s.cues.splice(2,0,cue('cut','06','continue','sound',8,12,'刀过稻秆'));
 assert.equal(checkPlan(q,catalog).status,'CONTRACT_OK');
});
console.log('Staging performance: '+total+'/'+total+' passed (declared records only)');

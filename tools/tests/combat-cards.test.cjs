'use strict';
const assert=require('node:assert/strict');
const {checkPlan,routeDraft}=require('../shot-design-gate.cjs');
const {prepare,audit,dimensions}=require('../scene-writing-gate.cjs');
const {findCards}=require('../combat-cards.cjs');
const catalog=require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const library=require('../../docs/知识体系/动作卡/index.json');
const base=require('./shot-design-gate-fixtures.json').find(f=>f.id==='impact_frame_on_explicit_emphasis').plan;
function example(){
 const p=structuredClone(base),seed=p.beats[0];
 p.scope_ref='风骨/折返习作';p.script_version='demo1';p.shot_ids=['06','09'];
 const steps=[
  {id:'cut',ref:'06–09',actor:'黑衣',target:'稻秆',rule:'横刀切过',requires:{稻田:'未断'},changes:{稻田:'断穗飘落'},
   play:{attack:'兵器',defense:'环境',cue:'横斩断穗',intent:'封平线',answer:'白衣俯身离线',next:'断穗形成参照'}},
  {id:'turn',ref:'09–12',actor:'白衣',target:'黑衣',rule:'轻功折返',requires:{稻田:'断穗飘落'},changes:{距离:'重新逼近'},
   play:{attack:'兵器',defense:'兵器',cue:'高速折返',intent:'抢回距离',answer:'黑衣转向截路',next:'再次逼近'}}];
 p.combat_chain={version:p.script_version,initial:{稻田:'未断',距离:'远'},steps,goal:{距离:'重新逼近'}};
 p.beats=steps.map(({id,ref,actor,target,rule},i)=>{
  const b=structuredClone(seed),shot=p.shot_ids[i],axis=i?['足尖','穗束']:['刀刃','稻秆'];
  const evidence=i?'白衣在缺口外点穗折返，衣摆随后回甩，沿原缺口再度逼近':'白衣俯身让过，刀过稻秆，断穗迟落';
  const relation=i?'折返逼近':'掠过断穗';
  Object.assign(b,{id,source_ref:ref,shot_ids:[shot],viewer_goal:steps[i].play.intent,observable_evidence:evidence,
    outcome:i?'none':'environment',features:['combat'],plain_alternative:'侧面全景',selection_reason:'保留缺口参照',
    combat_steps:[{id,actor,target,rule,after:i?{距离:'重新逼近'}:{稻田:'断穗飘落'}}]});
  Object.assign(b.source_read,{basis:evidence,world:'写意武侠',purpose:b.viewer_goal,result:b.outcome,target,path:rule,axis,relation});
  Object.assign(b.feedback,{axis,response:steps[i].play.answer,cost:'错身',carry:steps[i].play.next,review:'地标位置连续'});
  b.designs.vfx={state:'na',reason:'无独立特效'};
  b.designs.performance.methods[0].reason=evidence;
  Object.assign(b.views[0],{shot_id:shot,camera:'动作轴同侧平看',frame:i?'足尖与衣摆下缘近景':'侧全景',facing:i?'白衣朝画左':'黑衣朝画右',
   screen:i?'右向左':'左向右',start:i?'足尖压穗':'横刀入画',end:i?'穗束回弹':'断穗落下',
   relation,visible:i?[...axis,"衣摆下缘"]:axis,required:axis,offscreen:i?['脸']:[],occlusion:'留出切口'});
  return b;
 });
 return p;
}
function demo(){
 const p=example(),route=routeDraft(p,catalog);
 assert.equal(route.status,'ROUTE_CANDIDATES',JSON.stringify(route));
 for(const [i,row] of route.actions.entries()){
  const b=p.beats[i];
  b.combat_steps[0].use={id:i?'P5':'W7',token:row.token,reason:i?'只借制动与衣摆滞后':'切口保持可见',
   quote:i?'衣摆随后回甩':'断穗迟落',shot:b.shot_ids[0]};
 }
 return p;
}
function run(){
 const entries=Object.entries(library);
 assert.equal(entries.length,48);
 for(const [id,[[attack,defense='环境'],[cue]]] of entries){
   const hits=findCards({attack,defense,cue});
   assert.deepEqual(hits.map(x=>x.id),[id]);assert.ok(hits[0].action);
 }
 for(const [attack,defense,cue,id] of [['兵器','术式','刀破符墙','H6'],['术式','实体','画外火球','M7'],
  ['超能','巨兽','震荡破甲','P6'],['巨兽','实体','合围突围','G6'],['修仙','机械','飞剑对科技盾','H3']])
   assert.equal(findCards({attack,defense,cue})[0].id,id);
 assert.deepEqual(findCards({attack:'机械',defense:'修仙',cue:'飞剑对科技盾'}),[]);
 const p=demo(),a=routeDraft(p,catalog,'turn');
 assert.equal(a.beats.length,1);assert.equal(a.actions[0].cards[0].mode,'motion');
 assert(!JSON.stringify(a).includes('横斩断穗'));
 const checked=checkPlan(p,catalog);
 assert.equal(checked.status,'CONTRACT_OK',JSON.stringify(checked.errors));
 assert.deepEqual(checked.actions.map(x=>x.status),['TEXT_LINKED','TEXT_LINKED']);
 const check=(edit,code)=>{
   const q=structuredClone(p);edit(q,q.beats[0].combat_steps[0],q.combat_chain.steps[0]);
   const r=checkPlan(q,catalog);assert([...r.pending,...r.errors].some(e=>e.code===code),code);
 };
 check(q=>{delete q.combat_chain;q.beats.forEach(b=>delete b.combat_steps);},'C_MISSING');
 check((q,s)=>delete s.use,'A_UNDECIDED');
 check((q,s)=>s.use.id='X1','A_WRONG_SYSTEM');
 check((q,s)=>s.use.shot='09','A_SHOT');
 check((q,s)=>s.use.quote='虚构动作','A_EVIDENCE');
 check((q,s,t)=>t.play.intent='改稿','A_STALE');
 check((q,s,t)=>delete t.play,'A_ORPHAN');
 check((q,s,t)=>t.rule='?','C_RULE');
 check((q,s,t)=>t.play.cue='?','A_UNKNOWN');
 check(q=>q.combat_chain.steps[1].requires.稻田='未断','C_REVERSE');
 const q=example();q.combat_chain.steps[1].play.cue='独创';
 const plain=routeDraft(q,catalog);assert.equal(plain.actions[1].status,'NO_MATCH');
 q.beats.forEach((b,i)=>b.combat_steps[0].use={id:'skip',reason:'沿用已批准动作',token:plain.actions[i].token});
 assert.equal(checkPlan(q,catalog).status,'CONTRACT_OK');
 const scene=example();scene.scope='screenplay';scene.version=scene.script_version;
 const r=prepare(scene,'cut');assert(!r.actions[0].cards[0].camera);
 const reads=prepare(scene).actions;
 for(const [i,b] of scene.beats.entries()){
   Object.assign(b,{purpose:b.viewer_goal,before:'上一步',after:'下一步',confrontation:true,dramatic_change:false,major_change:true,
    designs:Object.fromEntries(dimensions.map(k=>[k,{state:'decide',reason:b.viewer_goal}])),
    events:[{id:b.id,trigger:'争夺主动',action:b.observable_evidence,result:b.feedback.response,evidence:b.observable_evidence,
     result_status:'resolved',next_state:b.feedback.carry,major_change:true,no_affected_reason:'反应已写入同拍'}]});
   b.combat_steps[0].use={id:reads[i].candidates[0],token:reads[i].token,reason:b.viewer_goal,quote:b.observable_evidence};
 }
 assert.equal(audit(scene).status,'CONTRACT_OK',JSON.stringify(audit(scene)));
 assert.equal(prepare({scope:'novel'}).status,'NOT_APPLICABLE');
}
if(require.main===module&&process.argv[2]==='--demo')console.log(JSON.stringify(demo(),null,2));
else {run();if(require.main===module)console.log('48 cards + stage handoffs and negative cases OK');}

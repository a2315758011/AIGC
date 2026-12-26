'use strict';
const assert=require('node:assert/strict');
const {checkPlan}=require('../shot-design-gate.cjs');
const {auditPrompt}=require('../visual-prompt.cjs');
const catalog=require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const f=require('./shot-design-gate-fixtures.json').find(x=>x.id==='impact_frame_on_explicit_emphasis');
const p=structuredClone(f.plan), b=p.beats[0],v=b.views[0];
p.scope='video';
const axis=['拳峰','狼肩'];
b.source_ref='试例/裂甲狼';b.source_read.axis=axis;b.feedback.axis=axis;
b.source_read.basis='陆沉右拳击中裂甲狼肩甲，狼被轰入废墟';
b.observable_evidence='只露右拳和狼肩，镜头跟狼离开';
v.required=v.visible=axis;v.offscreen=['陆沉','脚','废墟'];
v.visual={always_out:['陆沉','脚'],terms:{拳峰:['右拳','拳峰','护臂'],狼肩:['裂甲狼','肩甲'],陆沉:['主角','陆沉','战士','黑色短发','转髋','全身站姿'],脚:['左脚','蹬地'],废墟:['废墟']},
  critical:0,phases:[
    {show:[...axis],text:'右拳从画面右下压上裂甲狼肩甲，旧裂纹绽开。'},
    {show:[...axis],exits:['拳峰'],text:'拳峰与肩甲分离，右拳从右下退净。'},
    {show:['狼肩','废墟'],text:'镜头向左跟住倒飞的裂甲狼，撞进废墟，砖石向后崩落。'}
  ]};
const join=x=>x.text=x.phases.map(s=>s.text).join('');
join(v.visual);
let count=0;
function run(edit,code,status='REVIEW'){
  const plan=structuredClone(p),view=plan.beats[0].views[0];
  edit(view.visual,view,plan);
  const r=checkPlan(plan,catalog);
  assert.equal(r.status,code?status:'CONTRACT_OK',JSON.stringify([code,r.errors,r.pending]));
  if(code)assert([...r.errors,...r.pending].some(e=>e.code===code),code);
  else assert.equal(r.beats[0].visual_checks[0].phases,3);
  count++;
}
run(()=>{});
run((x,v)=>delete v.visual,'P_MISSING');
for(const t of ['陆沉','主 角','左脚蹬地','转髋','黑色短发','禁止战士入画']){
  run(x=>{x.phases[0].text+=t;join(x);},'P_LEAK');
}
run(x=>{x.phases[2].text+='护臂仍在右下。';join(x);},'P_LEAK');
run(x=>{x.phases[0].show=['狼肩'];},'P_REQUIRED','BLOCKED');
run(x=>{x.phases[0].show.push('陆沉');},'P_EXTRA','BLOCKED');
run(x=>x.text+='陆沉站定','P_TEXT','BLOCKED');
run(x=>delete x.terms.脚,'P_UNMAPPED');
run(x=>{x.phases[0].text='肩甲亮起。';join(x);},'P_OMITTED');
run((x,v,p)=>{p.scope='review';p.require_prompt=true;delete v.visual;},'P_MISSING');
run(x=>{x.phases[2].show.push('陆沉');x.phases[2].text+='陆沉入画';join(x);},'P_ALWAYS_OUT','BLOCKED');
run(x=>{x.phases[1].exits=['拳峰'];x.phases[2].show.push('拳峰');x.phases[2].text+='拳峰';join(x);},'P_REENTRY','BLOCKED');
run(x=>{x.phases[1].exits=['拳峰'];x.phases[2].show.push('拳峰');x.phases[2].enters=['拳峰'];x.phases[2].text+='拳峰再从右侧入画';join(x);});
const fire={shot_id:'05',visible:['火球','牧川'],required:['火球','牧川'],offscreen:['施法者'],
  visual:{always_out:['施法者'],critical:0,terms:{火球:['火球'],牧川:['牧川'],施法者:['烬凌空','施法者','半面具']},
  phases:[{text:'火球斜入，牧川侧闪，火尾卷起余烬。',show:['火球','牧川']}]}};
for(const [extra,want] of [['',[]],['烬凌空发射。',['P_LEAK']]]){
  const shot=structuredClone(fire),codes=[],log=c=>codes.push(c);
  shot.visual.phases[0].text+=extra;join(shot.visual);
  auditPrompt(p,{shot_ids:['05'],views:[shot],source_text:'烬凌空发射。',sound:'施法者的呼吸'},log,log);
  assert.deepEqual(codes,want);count++;
}
if(require.main===module)console.log('visual prompt cases:',count);

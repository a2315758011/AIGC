'use strict';
const assert=require('node:assert/strict');
const {checkPlan}=require('../shot-design-gate.cjs');
const {camera}=require('../shot-view.cjs');
const catalog=require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const cases=require('./shot-design-gate-fixtures.json');
const seed=structuredClone(cases.find(f=>f.id==='impact_frame_on_explicit_emphasis').plan);
const b=seed.beats[0],axis=['陆沉.右拳峰','裂甲狼.旧裂纹'];
b.source_ref='fixture://裂甲狼/第一重';
b.viewer_goal='证明原裂口被击中';
b.observable_evidence='右下拳峰贴上左上甲面，旧裂纹延长';
b.source_read={basis:'滑入后右拳触甲',world:'接触启动',purpose:'首重触甲',balance:'尚未破甲',
  path:'向左上短程直达',target:axis[1],mechanism:'physical',opposition:true,audible_event:false,result:'hit',relation:'转身迎击',faceTarget:axis[1],axis};
b.feedback={axis,response:'裂纹延长',cost:'手腕小幅回震',carry:'保持接触',review:'没有提前击飞'};
// Synthetic layout in arbitrary units. No camera calibration inferred from screenshots.
const cam={eye:[0,0,4],aim:[0,0,0],up:[0,1,0],vfov:40};
const item=(name,x)=>({name,visible:true,corners:[[x,-.12,0],[x+.24,.12,0]]});
const sample={camera:cam,items:[item(axis[0],0),item(axis[1],-.24)]};
const critical={...sample,pose:{origin:[1,-.4,.6],forward:[-1,.4,-.6],target:[0,0,0],side:'back'},
  stroke:{from:[.7,-.4,.2],to:[0,0,0],target:[0,0,0],dir:'L'},contact:{a:[0,0,0],b:[0,0,0],tolerance:.01}};
const view={faceTarget:axis[1],shot_id:'S01',camera:'动作轴侧后对准旧裂纹',frame:'拳甲接触特写',facing:'主角面向画左前，眼盯裂口，脸在画外',
  screen:'右下至左上',relation:'转身迎击',start:'拳在右下',end:'拳贴未离',visible:[...axis],required:[...axis],
  offscreen:['脚','脸'],occlusion:'护臂不盖裂纹',move:'固定',link:'首重',inPose:'加速',outPose:'贴甲',direction:'L',
  layout:{source:'fixture://synthetic',confirmed:true,aspect:'16:9',start:sample,critical,end:sample}};
b.views=[view];
let count=0;
function run(label,change,code,status='BLOCKED'){
  const p=structuredClone(seed),beat=p.beats[0],v=beat.views[0];
  change(v,v.layout.critical,beat,p);
  const result=checkPlan(p,catalog);
  assert.equal(result.status,code?status:'CONTRACT_OK',label+JSON.stringify(result.errors));
  if(code)assert([...result.pending,...result.errors].some(x=>x.code===code),label+' '+code);
  if(!v.layout&&result.beats.length)assert.equal(result.beats[0].projection[0].geometry,'NOT_RUN');
  count++;
}
run('图6 触甲可读',()=>{});
run('无机位描述',v=>delete v.camera,'V_FIELD','REVIEW');
run('漏整镜',(v,c,b)=>delete b.views,'V_MISSING','REVIEW');
run('图1 朝镜头举拳',(v,c)=>c.pose.forward=[0,0,1],'V_TARGET');
run('图2 身体展示侧相反',(v,c)=>c.pose.side='front','V_FACE');
run('图3 迎击写成追逐',v=>v.relation='同向追逐','V_RELATION');
run('图4 缺转身',(v,c,b,p)=>{
  const prev={...v,shot_id:'S00',outPose:'背向目标滑行'};b.views.unshift(prev);p.shot_ids.unshift('S00');b.shot_ids=['S00','S01'];
},'V_JUMP');
run('图5 丢失必见肩甲',v=>v.visible.pop(),'V_UNSEEN');
run('特写承诺脚入画',v=>v.visible.push('脚'),'V_CROP');
run('朝镜头挥空',(v,c)=>c.stroke.to=[.7,-.4,1],'V_AWAY');
run('运动方向反写',(v,c)=>c.stroke.dir='R','V_SCREEN');
run('正投影重合却有纵深间隙',(v,c)=>c.contact.b=[0,0,-1],'V_DEPTH');
run('被肩遮挡',(v,c)=>c.items[1].visible=false,'V_FRAME');
run('视点后方',(v,c)=>c.items[1].corners[0][2]=5,'V_LAYOUT');
run('缺必见点',(v,c)=>c.items.pop(),'V_BOUND');
run('无坐标仍做文字审核',v=>delete v.layout);
run('宽幅边缘物可见',v=>v.layout.start.items.push(item('参照物',1.2)));
run('直接裁竖屏出框',v=>{v.layout.start.items.push(item('参照物',1.2));v.layout.aspect='9:16';},'V_FRAME');
run('同机位核心接触可入竖屏',v=>v.layout.aspect='9:16');
run('反向切镜缺交代',(v,c,b,p)=>{
  b.views.push({...v,shot_id:'S02',inPose:'贴甲',direction:'R'});p.shot_ids.push('S02');b.shot_ids=['S01','S02'];
},'V_TURN','REVIEW');
run('动作连续切入特写',(v,c,b,p)=>{
  b.views.push({...v,shot_id:'S02',inPose:'贴甲'});p.shot_ids.push('S02');b.shot_ids=['S01','S02'];
});
run('漏作用锚点',(v,c,b)=>{delete b.source_read.axis;delete b.feedback.axis;},'V_ANCHORS','REVIEW');
run('空镜不能自证接触',(v,c,b)=>{delete v.layout;v.visible=v.required=['手背'];},'V_CONTACT','REVIEW');
run('有独立间接证据',(v,c,b)=>{delete v.layout;v.visible=v.required=['手背'];b.feedback.indirect='相邻镜已交代接点，本镜只读腕部反震';});
run('该看旧裂纹却朝摄影机',v=>{delete v.layout;v.faceTarget='摄影机';},'V_FACING');
run('漏朝向对象',v=>delete v.faceTarget,'V_FACING','REVIEW');
assert.deepEqual(camera(cam,'16:9')([0,0,0]),[8/9,.5,4]);
if(require.main===module)console.log('view cases:',count,'+ optical centre');

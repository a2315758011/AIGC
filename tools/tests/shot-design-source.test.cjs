'use strict';
const assert = require('node:assert/strict');
const {checkPlan,routeDraft} = require('../shot-design-gate.cjs');
const catalog = require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const cases = require('./shot-design-gate-fixtures.json');
const sample = id => structuredClone(cases.find(x=>x.id===id).plan);
let count=0;
function test(name,p,status,code,route=false){
  const r=(route?routeDraft:checkPlan)(p,catalog);
  assert.equal(r.status,status,name+JSON.stringify(r.errors));
  if(code)assert([...r.errors,...(r.pending||[])].some(x=>x.code===code),name);
  count++;
  return r;
}
const p=sample('impact_frame_on_explicit_emphasis'), b=p.beats[0];
b.source_ref='fixture://城外/46-48';
b.observable_evidence='第三重蓝白震荡从拳峰传入巨角，岩甲爆裂，护臂爆响';
delete b.source_read;
delete b.feedback;
test('旧稿漏标不能直接放行',p,'REVIEW','D_SOURCE_READ');
test('预路由也要复读',p,'REVIEW','D_SOURCE_READ',true);
b.source_read={basis:b.observable_evidence,world:'超能，接触后叠爆',purpose:'突破封锁且耗尽能力',
  mechanism:'release',opposition:true,audible_event:true,result:'hit',balance:'蓄满才可撼动',
  path:'右拳贴角向斜外侧传入震荡',target:'角根与头甲',state:{'陆沉/右臂':{before:'过热',after:'离线'}}};
test('独立取证发现漏报',p,'BLOCKED','D_SOURCE_ROUTE',true);
b.features.push('magic');
test('漏声音',p,'BLOCKED','D_SOURCE_ROUTE');
b.features.push('sound_event');
test('不能只加标签',p,'BLOCKED','D_REQUIRED_METHOD');
const routed=test('超能碰撞路由',p,'ROUTE_CANDIDATES',null,true);
for(const ref of ['fight-impact','skill-release','镜头导演专项'])assert(routed.routes.some(x=>x.includes(ref)));
b.designs.vfx.methods.push({id:'magic_release',reason:'呈现震荡传入角根'});
b.designs.sound={state:'choose',reason:'护臂损坏',methods:[{id:'source_sound',reason:'与壳体裂开同步'}]};
test('缺反馈复审',p,'REVIEW','D_FEEDBACK');
b.feedback={response:'头甲剥离，暴犀偏航',cost:'右臂离线',carry:'下一拍无法聚能',review:'偏航有侧向分量，护臂无复原'};
b.source_read.relation='正面拦截';
b.source_read.axis=['拳','角根'];b.feedback.axis=['拳','角根'];
b.views=[{shot_id:'S01',relation:'正面拦截',camera:'公路侧向对准角根',frame:'侧面近景',facing:'主角朝左盯角根，暴犀向右',
  screen:'右下至左上',start:'拳抵角根',end:'角向外偏',occlusion:'护臂低于角根',visible:['拳','角根'],required:['拳','角根'],offscreen:['脚']}];
test('暴犀完整',p,'CONTRACT_OK');
const next=structuredClone(b);
next.id='after';next.type='functional';next.features=['ordinary_motion'];next.outcome='none';
next.source_ref='fixture://城外/50';next.observable_evidence='陆沉拖着右臂逃跑';next.viewer_goal='只剩逃生';
next.source_read={basis:'右臂垂落',world:'超能',purpose:'逃生',mechanism:'physical',opposition:false,
  audible_event:false,result:'none',state:{'陆沉/右臂':{before:'完好',after:'离线'}}};
p.beats.push(next);
test('跨节拍错误恢复',p,'BLOCKED','D_STATE_RESET',true);
next.source_read.state['陆沉/右臂'].before='离线';
test('继承破损',p,'ROUTE_CANDIDATES',null,true);
p.beats.pop();
const a=b.source_read;
a.basis=b.observable_evidence='长老御剑刺向虚空大手，被掌力挡住';a.world='修仙';
a.path='剑尖先到，沿掌心法向逼近';a.target='虚空掌心';a.purpose='证实境界差距';
a.balance='对方占优';delete a.state;a.result='blocked';a.audible_event=false;
b.features=['combat','magic'];
test('御剑格挡误写命中',p,'BLOCKED','D_SOURCE_RESULT',true);
b.outcome='blocked';
test('御剑格挡',p,'ROUTE_CANDIDATES',null,true);
a.mechanism='uncertain';b.features=['combat'];
test('不知实物还是术法',p,'REVIEW','D_MECHANISM',true);
a.mechanism='physical';
test('御剑线索与普通物理声明冲突',p,'REVIEW','D_CUE_REVIEW',true);
a.basis=b.observable_evidence='大能一指抵爪，掌前金色涟漪托住巨爪';
a.world='超能';a.purpose='救人';a.balance='碾压';a.target='巨爪';a.path='指前涟漪截住下落';a.mechanism='release';
b.features=['combat','magic'];
const save=test('一指救人不强制特写重音',p,'ROUTE_CANDIDATES',null,true);
assert(!save.beats[0].candidate_methods.some(m=>m.id==='impact_frame'));
const d=sample('quiet_dialogue_no_fight'), q=d.beats[0];
q.source_text='她说：“当年他御剑斩向妖兽。”镜头只见她收手。';
test('疑似战斗只能提醒',d,'REVIEW','D_SOURCE_READ');
q.source_read={basis:'当下只在回忆',world:'修仙',purpose:'回避追问',opposition:false,mechanism:'other',
  audible_event:false,result:'none',exception:'台词提及往事，无画面重演或独立声效'};
const talk=test('修仙谈话不触发打斗',d,'CONTRACT_OK');
assert(!talk.routes.some(x=>/fight-impact|skill-release/.test(x)));
const sword=sample('impact_frame_on_explicit_emphasis'), blade=sword.beats[0];
blade.source_ref='fixture://御剑/触掌';
blade.observable_evidence='飞剑直刺虚空大手，剑尖触掌，掌心泛起波纹';
blade.viewer_goal='看清御剑首次触掌';
blade.features.push('magic');
blade.designs.vfx.methods.push({id:'magic_release',reason:'灵力从剑尖传至掌心'});
blade.source_read={basis:blade.observable_evidence,world:'仙侠御剑',purpose:blade.viewer_goal,
  mechanism:'release',opposition:true,audible_event:false,result:'hit',balance:'尚未分胜负',
  target:'掌心',path:'剑尖沿剑身长轴直刺',axis:['飞剑.剑尖','法相.掌心']};
blade.feedback={response:'掌心泛起波纹',cost:'尚未显露',carry:'剑尖受阻',review:'核对第一接触端'};
blade.source_read.relation='直刺触掌';
blade.views=[{shot_id:'S01',relation:'直刺触掌',camera:'剑路侧面',frame:'剑尖与掌面特写',facing:'掌心朝画左，剑尖向右',
  screen:'左至右',start:'剑尖逼近',end:'触掌',occlusion:'波纹未盖剑尖',visible:blade.source_read.axis,required:blade.source_read.axis,offscreen:['剑柄']}];
test('缺少可核方向',sword,'REVIEW','D_AXIS_REVIEW');
blade.feedback.axis=['飞剑.剑柄','法相.掌心'];
test('剑柄误作前端',sword,'BLOCKED','D_AXIS_CONFLICT');
blade.feedback.axis=['飞剑.剑尖','法相.掌心'];
test('剑尖触掌',sword,'CONTRACT_OK');
if(require.main===module) console.log('shot source checks:',count);

const test=require('node:test'),assert=require('node:assert/strict');
const {audit,dimensions}=require('../scene-writing-gate.cjs');
function plan(type='mixed'){
 const combat=type==='combat'||type==='mixed';
 return {scope:'screenplay',version:'fixture',beats:[{id:'s1',type,source_ref:'原创测试片段',purpose:'确认旧许可失效',before:'处分未撤',after:'撤令后放行',confrontation:combat,dramatic_change:type!=='combat',major_change:true,
 designs:Object.fromEntries(dimensions.map(d=>[d,{state:'decide',reason:'合成测试记录 '+d}])),
 events:[{id:'e1',major_change:true,trigger:'已知许可失效',action:'撤令',result:'放行',result_status:'resolved',evidence:'执行者让路',next_state:'主角可离开',
 affected:[{party:'长老',interest:'保留名额',aware:true,state:'changed',response:'撤令',evidence:'长老明确宣布撤令'}]}]}]};
}
for(const type of ['dialogue','combat','mixed','functional'])test('声明的'+type+'完整合同',()=>assert.equal(audit(plan(type)).status,'CONTRACT_OK'));
test('纯气氛过渡不强制冲突',()=>{const p=plan('atmosphere'),b=p.beats[0];b.major_change=false;b.dramatic_change=false;b.events=[];for(const d of ['parties','rules','knowledge','space','choices','action','outcome'])b.designs[d].state='na';assert.equal(audit(p).status,'CONTRACT_OK');});
test('小说、资产、分镜、视频不启动编剧合同',()=>{for(const scope of ['novel','asset','storyboard','video'])assert.equal(audit({scope}).status,'NOT_APPLICABLE')});
for(const [name,edit,code] of [
 ['武戏没反应',p=>p.beats[0].events[0].affected=[],'AFFECTED'],
 ['人物无理由提前反应',p=>p.beats[0].events[0].affected[0].aware=false,'PREMATURE_RESPONSE'],
 ['结果空缺',p=>delete p.beats[0].events[0].result,'EVENT_CHAIN'],
 ['无后续状态',p=>delete p.beats[0].events[0].next_state,'EVENT_CHAIN'],
 ['武戏规则不适用伪装',p=>p.beats[0].designs.rules.state='na','REQUIRED:rules'],
 ['空间条件漏做',p=>delete p.beats[0].designs.space,'DESIGN:space'],
 ['文武混合无关系变化',p=>p.beats[0].dramatic_change=false,'MIXED_NO_DRAMATIC_CHANGE'],
 ['普通功能动作被误判为对抗',p=>p.beats[0].type='functional','CONFRONTATION_ROUTE'],
 ['延迟反应无回收点',p=>p.beats[0].events[0].affected[0].state='deferred','DEFERRED_RESPONSE'],
 ['延迟结果无回收点',p=>p.beats[0].events[0].result_status='deferred','DEFERRED_NO_FOLLOWUP'],
 ['声音与对白不适用须有理由',p=>p.beats[0].designs.expression={state:'na'},'DESIGN:expression'],
 ['有重要结果却没有事件',p=>p.beats[0].events=[],'EVENTS']
])test(name,()=>{const p=plan();edit(p);const r=audit(p);assert.equal(r.status,'BLOCKED');assert.ok(r.errors.some(e=>e.includes(code)),r.errors.join(';'));});
test('结果未确认进入待审',()=>{const p=plan();p.beats[0].events[0].result_status='unresolved';assert.equal(audit(p).status,'REVIEW');});
test('关键维度待核不冒充通过',()=>{const p=plan();p.beats[0].designs.rules.state='blocked';assert.equal(audit(p).status,'REVIEW');});

test('重大结果与同场非关键动作分开，后者不凑反应',()=>{const p=plan();p.beats[0].events.push({id:'minor',trigger:'走到门边',action:'开门',result:'门开',result_status:'resolved',evidence:'门打开',next_state:'通道可用'});assert.equal(audit(p).status,'CONTRACT_OK');});

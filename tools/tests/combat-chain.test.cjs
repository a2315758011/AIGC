'use strict';
const assert = require('node:assert/strict');
const {auditChain} = require('../combat-chain.cjs');
const {audit} = require('../scene-writing-gate.cjs');
const {checkPlan,routeDraft} = require('../shot-design-gate.cjs');
const catalog = require('../../docs/知识体系/镜头技巧决策目录-V1.json');
const fixtures = require('./shot-design-gate-fixtures.json');
function step(id,actor,target,rule,requires,changes) {
  return {id,ref:'合成场次/'+id,actor,target,rule,requires,changes};
}
const sword = {
  version:'v1',initial:{剑:'完整',接触:'无'},goal:{剑:'破碎'},
  steps:[
    step('抵掌','长老','虚掌','御剑直刺',{剑:'完整',接触:'无'},{接触:'剑尖抵掌'}),
    step('合指','魔尊','飞剑','虚掌可握实体',{接触:'剑尖抵掌'},{接触:'夹紧'}),
    step('碎剑','魔尊','飞剑','夹碎',{接触:'夹紧',剑:'完整'},{剑:'破碎'})
  ]
};
function plan(chain) {
  return {script_version:chain.version,combat_chain:structuredClone(chain),
    beats:chain.steps.map(({id,actor,target,rule,changes})=>({id,
      combat_steps:[{id,actor,target,rule,after:{...changes}}]}))};
}
let count=0;
function check(chain,edit,codes=[]) {
  const p=plan(chain), errors=[];
  edit(p);
  const collect=(_,c)=>errors.push(c);
  auditChain(p,true,collect,collect);
  if (!codes.length) assert.deepEqual(errors,[]);
  for (const c of codes) assert(errors.includes(c),c+' '+errors);
  count++;
}
check(sword,()=>{});
check(sword,p=>p.beats.splice(1,1),['C_ORDER','C_COVERAGE']);
check(sword,p=>p.beats.reverse(),['C_ORDER']);
check(sword,p=>p.beats[2].combat_steps[0].after.剑='完整',['C_AFTER']);
check(sword,p=>p.beats[2].combat_steps[0].after.长老='吐血',['C_AFTER']);
check(sword,p=>p.combat_chain.steps.splice(1,1),['C_REVERSE','C_PRECONDITION']);
check(sword,p=>p.combat_chain.goal.剑='完整',['C_REVERSE','C_GOAL']);
check(sword,p=>p.combat_chain.steps[1].rule='?',['C_RULE']);
check(sword,p=>p.beats[1].combat_steps[0].actor='长老',['C_INTERACTION']);
check(sword,p=>p.script_version='v2',['C_VERSION']);
check(sword,p=>p.beats[2].source_read={state:{剑:{after:'完整'}}},['C_STATE']);
check(sword,p=>p.combat_chain.steps[0]=null,['C_STEP']);
const coin={version:'v1',initial:{在场:'两枚'},goal:{悬起:'一枚'},steps:[
  step('试举','林默','两枚硬币','念力试举',{在场:'两枚'},{悬起:'一枚'})]};
check(coin,()=>{});
check(coin,p=>p.combat_chain.initial.在场='一枚',['C_INITIAL','C_PRECONDITION']);
const mech={version:'v1',initial:{卡扣:'外露且可拨动'},goal:{卡扣:'打开'},steps:[
  step('拨动','林默','机械卡扣','念力拨扣',{卡扣:'外露且可拨动'},{卡扣:'打开'})]};
check(mech,()=>{});
check(mech,p=>p.beats[0].combat_steps[0].rule='御剑',['C_INTERACTION']);
check(mech,p=>p.beats[0].combat_steps[0].target='整台机甲',['C_INTERACTION']);
const draft=structuredClone(fixtures.find(f=>f.id==='impact_frame_on_explicit_emphasis').plan);
draft.require_chain=true;
assert.equal(routeDraft(draft,catalog).status,'REVIEW');
assert.equal(checkPlan(draft,catalog).status,'REVIEW');
const spar=plan({version:draft.script_version,initial:{守方:'原位'},goal:{守方:'退步'},
  steps:[step('触甲','攻方','护具','实体接触',{守方:'原位'},{守方:'退步'})]});
draft.combat_chain=spar.combat_chain;
draft.beats[0].combat_steps=spar.beats[0].combat_steps;
assert.equal(checkPlan(draft,catalog).status,'CONTRACT_OK');
delete draft.beats[0].combat_steps[0].after;
assert.equal(routeDraft(draft,catalog).status,'ROUTE_CANDIDATES');
assert.equal(checkPlan(draft,catalog).status,'REVIEW');
draft.beats[0].combat_steps[0].rule='剑气';
for(const fn of [routeDraft,checkPlan]) assert.equal(fn(draft,catalog).status,'BLOCKED');
assert(audit({...draft,scope:'screenplay',version:'v1'}).errors.some(e=>e.includes('C_VERSION')));
if(require.main===module)console.log(count+' chain cases + 8 gate assertions');

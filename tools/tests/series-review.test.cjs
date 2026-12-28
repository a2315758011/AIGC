'use strict';
const assert=require('node:assert/strict');
const {review,scan}=require('../series-review.cjs');
const scene='### 场1｜出场人物：甲·常服（CST-001）\n甲向乙借书至明晚。乙愿借一本，可再续一天。甲付款给乙。';
const files={a:'# 第01集\n'+scene,b:'# 第02集\n'+scene,
  x:'# 《书》第01集\n## 场1｜院\n### 01｜付款\n【画面】甲付乙\n【表演】甲推给乙\n【运镜】固定\n【声音】静默\n### CK01@V1｜01/场1 镜01–01｜院'};
const read=f=>files[f]??'rule';
const first={id:1,script:'a',beat:['借书','协商','信任']};
const loan={at:'1/S1',quote:'借书至明晚',item:'书',holder:'甲',from:'乙',action:'open',day:0,due:1,terms:'至明晚'};
const use={...loan,at:'2/S1',action:'use',day:2};
const plan={scope:'scripts',episodes:[first,{...first,id:2,script:'b',progress:'第二次由乙主动提出续借'}],
 resources:[loan,use],choices:[{at:'1/S1',actor:'乙',quote:'乙愿借一本',goal:'帮助',risk:'丢书',alternative:'拒绝',reason:'愿借一本'}]};
const board={scope:'boards',episodes:[{...first,board:'x'}],resources:[],choices:[],
 transfers:[{scene:'1/S1',shot:'1/M1',quote:'甲付款给乙',item:'钱',from:'甲',to:'乙',
  画面:{quote:'甲付乙',from:'甲',to:'乙'},表演:{quote:'甲推给乙',from:'甲',to:'乙'}}]};
let count=0;
function check(base,mutate,expected) {
  const p=structuredClone(base),src={...files};
  mutate(p,src);
  const load=f=>src[f]??read(f);
  p.baseline=review(p,load).fingerprints;
  const r=review(p,load);
  assert.deepEqual(r.issues.map(x=>x.code),expected);
  assert.equal(r.productionApproval,false);
  count++;
}
check(plan,()=>{},['OVERDUE']);
check(plan,p=>p.resources[1].day=1,[]);
check(plan,p=>p.resources.splice(1,0,{...loan,day:1,due:3,action:'extend',quote:'续一天'}),[]);
check(plan,p=>p.resources.shift(),['ORIGIN']);
check(plan,p=>p.resources[1].holder='丙',['CUSTODY']);
check(plan,p=>p.resources.splice(1,0,{...loan,action:'close'}),['ORIGIN']);
check(plan,p=>delete p.episodes[1].progress,['REPEAT','OVERDUE']);
check(plan,p=>delete p.choices[0].risk,['OVERDUE','CHOICE']);
check(plan,p=>p.choices[0].reason='不存在',['OVERDUE','EVIDENCE']);
check(board,()=>{},[]);
check(board,p=>p.transfers[0].画面.to='甲',['DIRECTION']);
check(board,p=>p.transfers[0].表演.quote='甲付乙',['CHANNEL_CHECK']);
check(board,(_,s)=>s.x=s.x.replace('01集','03集'),['BOARD_ID']);
check(board,(_,s)=>s.x=s.x.replace('镜01–01','镜02–02'),['KEY_COVERAGE']);
check(board,(_,s)=>s.x=s.x.replace('【声音】静默',''),['FIELD']);
check(board,(_,s)=>s.a=s.a.replace('·常服（CST-001）',''),['LOOK_CHECK']);
check(board,(_,s)=>s.x=s.x.replace('甲付乙','铜钱推向买方甲付乙'),['PAYMENT_RECHECK']);
const base={...board,baseline:review(board,read).fingerprints};
for(const name of ['AGENTS.md','a','x']) {
  assert.equal(review(base,f=>read(f)+(f===name?' ':'')).status,'BLOCKED');
  count++;
}
assert.equal(review({...base,transfers:[]},read).status,'BLOCKED'); count++;
assert.throws(()=>scan(['第01集-A.md','第01集-B.md']),/ambiguous/);count++;
assert.equal(scan(['第01集-A.md','第01集分镜脚本.md']).scope,'boards');count++;
console.log('series-review: '+count+' cases passed');

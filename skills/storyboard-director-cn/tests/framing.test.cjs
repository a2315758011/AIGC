'use strict'
const assert=require('node:assert/strict')
const {validate,ratio}=require('../scripts/check-framing.cjs')
let count=0
function run(p,expected) {
  const errors=validate(p)
  if(expected) assert.ok(errors.some(e=>e.includes(expected)),JSON.stringify({expected,errors}))
  else assert.deepEqual(errors,[])
  count++
}
function plan(aspect='9:16',span=.4) {
  const sample=[{name:'必须可读区域',box:[.04,.1,.04+span,.8],visible:true,minHeight:.6}]
  const s={id:'A',purpose:'保留停顿',aspect,move:'固定',start:sample,critical:sample,end:sample}
  return {source:'测试用户指定',confirmed:true,aspect,shots:[s]}
}
for (const r of ['9:16','2:3','3:4','4:5','1:1','4:3','3:2','16:9','1.85:1','2:1','21:9','2.39:1','5:7','1080×1920']) run(plan(r))
for(const r of ['9:16','16:9','2.39:1']) run(plan(r,2.4/.8),'出框')
run(plan('16:9',1.1/.8))
run(plan('9:16',1.1/.8),'出框')
run(plan('9:16',.48))
assert.notEqual(ratio('21:9'),ratio('2.39:1'))
for(const r of ['0:1','1:0','x','竖屏','-1:2'])run(plan(r),'画幅无效')
run({...plan(),confirmed:false},'需确认')
run({...plan(),source:''},'需确认')
run({...plan(),aspect:'16:9'},'版本画幅')
const one=changes=>({...plan(),shots:[{...plan().shots[0],...changes}]})
run(one({critical:[]}), '缺必见')
run(one({critical:plan('16:9',1).shots[0].start}),'critical')
run(one({insets:[0,0,.3,0]}),'覆盖')
run(one({move:'推近'}),'缺触发')
run(one({move:'推近',trigger:'开口',stop:'眼神清晰'}))
const subj=plan().shots[0].start[0]
run(one({critical:[{...subj,visible:false}]}),'遮挡')
run(one({critical:[{...subj,minHeight:.8}]}),'尺度')
const skill=(...items)=>({...plan(),shots:items.map((f,i)=>({...plan().shots[0],id:String(i),fx:[{event:'E1',...f}]}))})
const out={exit:'R'}, hit={enter:'L',result:'被盾挡散'}
run(skill(out,hit))
run(skill(out,{...hit,enter:'R'}),'入边')
run(skill(out),'未接')
run(skill(out,out),'重复发射')
run(skill(out,{enter:'L'}),'缺技能结果')
run(skill(out,{enter:'L',exit:'T'}),'偏转缺依据')
run(skill(out,{enter:'L',exit:'T',turn:'掌缘拍向上方'},{enter:'B',result:'散去'}))
console.log('PASS',count,'画幅、投影与跨镜案例')

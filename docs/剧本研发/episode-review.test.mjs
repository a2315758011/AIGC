import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {audit,fingerprint} from './episode-review.mjs'
import {countBody} from './episode-gate.mjs'
const cases=JSON.parse(readFileSync(new URL('./episode-cases.json',import.meta.url),'utf8'))
// All metadata used below is synthetic test data. Never reuse as research evidence.
const method={url:'https://example.org/test',method:'样例',change:'补行动',limit:'片段'}
const refs=['甲','乙','丙'].map(work=>({work,heat:method.url,text:method.url,period:'测试期',
  platform:'模拟平台',author:work,metric:'示例',passage:'模拟',method:'试验',limit:'测试'}))
const turn={id:'Q1',mode:'research',question:'样题',answer:'自填',date:'测试日',query:'例',context:'模拟',
  refs,options:[1,2,3,4,5].map(i=>({work:'甲',basis:'自填',action:'行动'+i,result:'结果'+i}))}
function setup(c,body){
  const {statement,source,require:required,forbid,shown,known,need,forward}=c
  const d={writer:'draft',revision:'fixture1',historyComplete:true,turns:[structuredClone(turn)],
    prep:{repoVersion:'fixture',read:['导师'],author:method,project:method,
      market:['一','二'].map(publisher=>({publisher,url:method.url,period:'测试期',evidence:'模拟'}))},
    facts:[{id:'F1',source,statement,require:required,forbid,turn:null}]}
  const r={reviewer:'editor',open:[],stamp:fingerprint(body,d),
    checks:[{id:'F1',verdict:'matched',quote:body,reason:shown}],
    beats:[{truth:statement,known,shown,quote:body,need,forward,agree:true}]}
  return {d,r}
}
for(const c of cases) test(c.name+'：反例拦截，候选仅片段',()=>{
  for(const body of [c.before,c.after]){
    const {d,r}=setup(c,body)
    const out=audit(body,d,r,{sample:true})
    assert.equal(out.status,body===c.before?'BLOCKED':'SAMPLE_ONLY')
    if(body===c.before) assert(out.errors.includes('forbid:F1'))
    assert.equal(out.form,undefined)
    assert(audit(body,d,r).errors.includes('LENGTH'))
  }
})
const body=cases[0].after+'测'.repeat(2200-countBody(cases[0].after))
test('结构正确只证明记录完整',()=>{
 const {d,r}=setup(cases[0],body)
 assert.equal(audit(body,d,r).status,'RECORD_OK')
 assert.deepEqual(audit(body,d,r).form.options,['结束','继续'])
 assert(audit(body+'改',d,r).errors.includes('STALE_REVIEW'))
 d.facts[0].statement+='改'
 assert(audit(body,d,r).errors.includes('STALE_REVIEW'))
})
for(const [expected,edit] of [
  ['HISTORY_OR_LIMIT',d=>d.turns=Array.from({length:20},(_,i)=>({...turn,id:'q'+i}))],
  ['HISTORY_OR_LIMIT',d=>d.historyComplete=false],
  ['COVERAGE',(d,r)=>r.checks=[]],
  ['FACT:F1',(d,r)=>r.checks[0].quote='不存在的证据'],
  ['REVIEWER',(d,r)=>r.reviewer=d.writer],
  ['UNRESOLVED_P0_P1',(d,r)=>r.open=['P1']],
  ['CAUSE:',(d,r)=>r.beats[0].agree=false],
  ['SOURCE:F1',d=>{d.turns[0].mode='replaced';d.facts[0].turn='Q1'}],
  ['TRACE:Q1',d=>d.turns[0].options[0].work='无来源'],
  ['OPTIONS:Q1',d=>d.turns[0].options[1].result='结果1'],
  ['WORKS:Q1',d=>d.turns[0].refs.pop()],
  ['REF:甲',d=>d.turns[0].refs[0].text=''],
  ['CONSENT:Q1',d=>d.turns[0].mode='limited'],
  ['METHOD:project',d=>delete d.prep.project],
  ['MARKET',d=>d.prep.market.pop()],
  ['DIRECT:Q1',d=>d.turns[0].mode='direct']
])test('拦截 '+expected,()=>{
 const {d,r}=setup(cases[0],body)
 edit(d,r)
 r.stamp=fingerprint(body,d)
 const out=audit(body,d,r)
 assert(out.errors.some(key=>key.startsWith(expected)))
 assert.equal(out.form,undefined)
})
test('合法长度的重复单字不能当剧情',()=>{
 const repeat='字'.repeat(2300)
 const {d,r}=setup(cases[0],repeat)
 assert(audit(repeat,d,r).errors.includes('REPEATED_CHARACTER'))
})
test('仅自填、未推荐剧情，允许零轮',()=>{
 const {d,r}=setup(cases[0],body)
 d.turns=[]
 r.stamp=fingerprint(body,d)
 assert.equal(audit(body,d,r).status,'RECORD_OK')
})
test('记录破损不发按钮',()=>{
 const {d,r}=setup(cases[0],body)
 d.turns=[null]
 assert.equal(audit(body,d,r).status,'BLOCKED')
})
test('有限参考必须保留学员同意及缺口',()=>{
 const {d,r}=setup(cases[0],body)
 Object.assign(d.turns[0],{mode:'limited',gap:'缺第三部',consent:'按两部继续',refs:refs.slice(0,2)})
 r.stamp=fingerprint(body,d)
 assert.deepEqual(audit(body,d,r).gaps,['缺第三部'])
 assert.equal(audit(body,d,r).status,'RECORD_OK')
})
test('十九轮上限，改选保留历史，旧事实失效',()=>{
 const {d,r}=setup(cases[0],body)
 d.turns=Array.from({length:19},(_,i)=>({...turn,id:'q'+i}))
 d.turns[0]={...d.turns[0],mode:'replaced',by:'q18'}
 d.facts[0].turn='q18'
 r.stamp=fingerprint(body,d)
 assert.equal(audit(body,d,r).status,'RECORD_OK')
 d.facts[0].turn='q0'
 assert(audit(body,d,r).errors.includes('SOURCE:F1'))
})
test('识别原稿粗体审核标题，不误伤故事叙述',()=>{
 for(const [line,reject] of [['## **交付审核**',true],['> __审核报告__',true],['审核报告被他撕掉了。',false]]){
   const s=body+'\n'+line
   const {d,r}=setup(cases[0],s)
   assert.equal(audit(s,d,r).errors.includes('BODY_ONLY'),reject)
 }
})

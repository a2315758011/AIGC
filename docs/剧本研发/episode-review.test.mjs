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

import {band} from './episode-format.mjs'
import {submit} from './episode-gate.mjs'
const plans=JSON.parse(readFileSync(new URL('./episode-format-cases.json',import.meta.url),'utf8'))
function exercise(plan,change=()=>{},suffix=''){
  const body=plan.parts.map(x=>x[2]).join('\n')+suffix
  const {d,r}=setup(cases[0],body)
  d.facts[0].require=['完全相同','另一个自己']
  d.format={mode:'adaptive',medium:'动态漫',genre:'科幻悬疑',structure:'连续',
    seconds:plan.seconds,episodes:12,endingQuote:plans[0].parts.at(-1)[2],
    segments:plan.parts.map(([seconds,purpose,quote])=>({seconds,purpose,quote}))}
  change(d.format,d,r)
  r.stamp=fingerprint(body,d)
  return audit(body,d,r)
}
for(const plan of plans)test('外壳同结尾 '+plan.seconds,()=>{
 const x=exercise(plan)
 assert.equal(x.status,'RECORD_OK')
 assert.equal(x.formatResult.plannedSeconds,plan.seconds)
 assert.equal(x.formatResult.timing,'PLANNED_ONLY')
 assert(x.count<2200)
})
test('五档边界明确且无硬上限',()=>{
 assert.deepEqual([15,59,60,179,180,479,480,899,900,2400].map(band),
 ['超短','超短','短','短','中短','中短','中长','中长','长','长'])
})
for(const [code,edit] of [
 ['TIME_BUDGET',f=>f.segments[0].seconds++],
 ['SEGMENT',f=>f.segments.reverse()],
 ['SECONDS',f=>f.seconds=-1],
 ['SEASON_BUDGET',f=>f.seasonSeconds=120],
 ['DIMENSIONS',f=>f.structure=''],
 ['EPISODES',f=>f.episodes=1.2],
 ['SINGLE',f=>f.structure='单篇'],
 ['LENGTH',f=>f.mode='detail'],
 ['BOUNDS',f=>Object.assign(f,{mode:'custom',min:99,max:20})],
 ['MODE',f=>f.mode='unknown'],
 ['UNSET_DURATION',f=>f.seconds=null],
 ['ENDING',f=>f.endingQuote='另一个世界里，没有人。']
])test('规格阻断 '+code,()=>assert(exercise(plans[0],edit).errors.includes(code)))
test('不追加解释冲掉结尾',()=>assert(exercise(plans[1],undefined,'他终于明白了。').errors.includes('ENDING')))
test('总长相同，分集不同',()=>{
 const a=exercise(plans[0],f=>f.episodes=80)
 const b=exercise(plans[1],f=>{f.seconds=600;f.segments.forEach(p=>p.seconds*=2)})
 assert.equal(a.formatResult.equalEpisodeTotal,7200)
 assert.equal(b.formatResult.equalEpisodeTotal,7200)
 assert.notEqual(a.formatResult.band,b.formatResult.band)
})
test('未定时长不假装测过',()=>{
 const x=exercise(plans[1],f=>Object.assign(f,{seconds:null,pendingReason:'作者先试写',segments:[]}))
 assert.equal(x.formatResult.timing,'NOT_ESTIMATED')
 assert.equal(x.status,'RECORD_OK')
})
test('单篇没有下一集入口，定制字数边界可用',()=>{
 const n=exercise(plans[0]).count
 const a=exercise(plans[0],f=>Object.assign(f,{structure:'单篇',episodes:1,mode:'custom',min:n,max:n}))
 assert.deepEqual(submit(a.form,{submitted:true,choice:'继续',revision:a.form.revision}).options,['修改本集','写本集正式剧本'])
})
test('新卡不能删掉规格退回旧契约',()=>{
 assert(exercise(plans[0],(_,d)=>{d.schema='2.1';delete d.format}).errors.includes('FORMAT_REQUIRED'))
})
test('自适应长集可超过2500字，指定详细版仍限长',()=>{
 const plan=structuredClone(plans[2])
 plan.parts[0][2]+='测'.repeat(2501)
 assert.equal(exercise(plan).status,'RECORD_OK')
 assert(exercise(plan,f=>f.mode='detail').errors.includes('LENGTH'))
})
test('结构尚未确定须注明原因',()=>{
 assert(exercise(plans[1],f=>f.structure='待定').errors.includes('STRUCTURE_REASON'))
 assert.equal(exercise(plans[1],f=>Object.assign(f,{structure:'待定',structureReason:'仅试写本集'})).status,'RECORD_OK')
})

import {planTurn, DEFAULT_SECONDS} from './episode-gate.mjs'
const init={asked:0,phase:'creating'}
const complete=s=>({...s,pending_id:null})
test('有完整首集走向，零创作题交稿',()=>{
 const d=planTurn(init,{ready:true})
 assert.equal(d.phase,'draft')
 assert.equal(d.asked,0)
 assert.equal(planTurn(d,{id:'stop',finish:true}).asked,1)
})
test('一句修仙种子，选定后不再问姓名、集数或时长',()=>{
 const q=complete(planTurn(init,{id:'林拙如何避开第二掌'}))
 assert.equal(q.show,true)
 const d=planTurn(q,{id:'全季集数'})
 assert.equal(d.phase,'draft')
 assert.equal(d.asked,1)
 assert.equal(DEFAULT_SECONDS,90)
})
test('最多补问一次，主动换一组不占主动追问额度',()=>{
 let t=complete(planTurn(init,{id:'a'}))
 t=complete(planTurn(t,{id:'b',requestQuote:'换一组'}))
 assert.equal(t.proactive,1)
 t=complete(planTurn(t,{id:'c',blocker:'两个结尾互斥'}))
 assert.equal(t.show,true)
 assert.equal(t.asked,3)
 assert.equal(planTurn(t,{id:'d',blocker:'再问'}).show,false)
})
function quick(turns,extra={}){
 return exercise(plans[0],(_,d)=>Object.assign(d,{schema:'2.2',scope:'first',interview:'quick',turns,...extra}))
}
const second={...turn,id:'other'}
test('新首集记录允许零题和一题，有依据才补问',()=>{
 for(const turns of [[],[turn],[turn,{...second,blocker:'方向冲突'}]])
   assert.equal(quick(turns).status,'RECORD_OK')
 assert(quick([turn,second]).errors.includes('MISSING_BLOCKER'))
 assert(quick([turn,second,{...turn,id:'third'}]).errors.includes('TOO_MANY_QUESTIONS'))
})
test('显式深入共创保留原有题额',()=>{
 assert(quick([],{interview:'extended'}).errors.includes('EXTENDED_REASON'))
 assert.equal(quick([turn,second],{interview:'extended',extendedReason:'用户要求逐步细选'}).status,'RECORD_OK')
})
import {focusForRequest} from './episode-gate.mjs'
test('相同篇幅，不同需求选择不同问题',()=>{
 for(const [known,target] of [[[],'seed'],[['genre'],'opening'],[['character'],'decision'],
   [['ending','genre'],'path'],[['world'],'incident'],[['scene'],'consequence'],[['ending','decision'],null]])
   assert.equal(focusForRequest({known,seconds:300}),target)
})
test('已有故事、明确交付或纯技术细节不重开访谈',()=>{
 for(const task of ['review','direct','rewrite','continue'])
   assert.equal(focusForRequest({task,known:['genre']}),null)
 assert.equal(focusForRequest({task:'rewrite',conflict:true}),'resolve')
 assert.equal(focusForRequest({ready:true}),null)
 assert.equal(focusForRequest({authorNeeded:false}),null)
 assert.equal(focusForRequest({known:['genre'],gap:'relationship',interview:'extended'}),'relationship')
})

test('90秒首集只问观众体验，已有场面和情绪不再追问阻碍',()=>{
 for(const [known,expected] of [[[],'momentAndFeeling'],[['genre'],'momentAndFeeling'],
  [['emotion'],'desiredMoment'],[['ending'],'viewerFeeling'],[['scene','emotion'],null]])
    assert.equal(focusForRequest({known,gap:'obstacle'}),expected)
 assert.equal(focusForRequest({known:['ending'],scope:'season'}),'path')
 assert.equal(focusForRequest({known:['ending'],seconds:91}),'path')
 assert.equal(focusForRequest({task:'direct'}),null)
})
function experience(edit=()=>{},plan=plans[0]){
 return exercise(plan,(_,d,r)=>{
   d.schema='2.3';d.format.timingPolicy='approx';d.interview='quick';d.scope='first'
   d.experience={source:'想看停机后反而心里一凉',moment:'机器停下',feeling:'松气后不安',origin:'author',
     design:'derived',goal:'停机',cause:'调度转移',change:'把认知落差移到装置',work:'甲',refTurn:'Q1',
     obstacleQuote:'隔壁的机械臂却接过货箱',responseQuote:'选中整批撤销',payoffQuote:'另一个自己',hookQuote:'对方没动',openQuestion:'为何不再同步？'}
   edit(d.experience,d,r)
 })
}
test('后台检索不增加一道学员题',()=>{
 assert.equal(experience().status,'RECORD_OK')
 const result=experience((e,d)=>{e.research=d.turns[0];d.turns=[];delete e.refTurn})
 assert.equal(result.status,'RECORD_OK')
})
test('其他时长和用户自带阻碍不强加推荐',()=>{
 assert.equal(experience((e,d)=>delete d.experience,plans[1]).status,'RECORD_OK')
 assert.equal(experience(e=>Object.assign(e,{design:'provided',providedSource:'停机后调度转移',obstacleSource:'调度转移'})).status,'RECORD_OK')
})
for(const [code,change] of [
 ['EXPERIENCE',e=>delete e.feeling],['OBSTACLE_SOURCE',e=>e.refTurn='Q99'],
 ['TRANSFER',e=>e.work='未核验作品'],['EXPERIENCE_SEQUENCE',e=>e.obstacleQuote=e.payoffQuote],
 ['PROVIDED_SOURCE',e=>e.design='provided'],
 ['WORKS:design',(e,d)=>{e.research=d.turns[0];delete e.refTurn;d.turns=[];e.research.refs.pop()}]
]) test('90秒审稿拦截 '+code,()=>assert(experience(change).errors.includes(code)))
test('连载首集须有结果后的悬念，已指定闭合结尾除外',()=>{
 assert(experience(e=>delete e.openQuestion).errors.includes('HOOK'))
 assert(experience(e=>e.hookQuote=e.obstacleQuote).errors.includes('HOOK'))
 assert.equal(experience((e,d)=>{d.format.episodes=1;delete e.hookQuote}).status,'RECORD_OK')
})
test('平台无直接证据只列假设，公开信号需要链接',()=>{
 const x={name:'示例',test:'检查开场',metric:'观看时长',evidence:'unknown'}
 assert.equal(experience(e=>e.platforms=[x]).status,'RECORD_OK')
 for(const evidence of ['public','indirect','保证推荐'])
   assert(experience(e=>e.platforms=[{...x,evidence}]).errors.includes('PLATFORM_EVIDENCE'))
})
for(const seconds of [76,90,104])test('自然断点 '+seconds+' 秒，不为时长增删情节',()=>{
 const x=experience((e,d)=>{d.format.segments[2].seconds+=seconds-90})
 assert.equal(x.status,'RECORD_OK')
 assert.equal(x.formatResult.plannedSeconds,seconds)
 assert.equal(x.formatResult.deltaSeconds,seconds-90)
 assert.equal(x.formatResult.equalEpisodeTotal,seconds*12)
})
test('仅明确硬限制时卡秒，不能超过与必须等于分开判断',()=>{
 for(const [policy,delta,allowed] of [['exact',-1,false],['exact',0,true],['exact',1,false],['max',-1,true],['max',1,false]]){
  const result=experience((e,d)=>{d.format.timingPolicy=policy;d.format.segments[1].seconds+=delta})
  assert.equal(result.status==='RECORD_OK',allowed)
 }
})

function reversal(edit=()=>{}){
 const body='长老命弟子押人。缚索反卷。外使供出交易。长老抢纸。弟子把纸交还师兄。师兄让长老按印。'
 const {d,r}=setup({statement:'逐徒受阻',source:'测试',known:'弟子听见供词',shown:'交还',
   need:'押人',forward:'旧令失效'},body)
 d.schema='2.4'
 d.reversals=[{id:'T',trigger:'缚索反卷',parties:['外使','长老','弟子']}]
 r.reactions=[['外使','自保','被制','外使供出交易','暴露交易'],['长老','保名额','听到揭发','长老抢纸','争夺证据'],
   ['弟子','免背锅','听见供词','弟子把纸交还师兄','旧令失效']].map(([party,stake,known,quote,effect])=>
     ({id:'T',party,stake,known,quote,effect,mode:'shown',agree:true}))
 edit(d,r)
 r.stamp=fingerprint(body,d)
 return audit(body,d,r,{sample:true})
}
test('宗门三方齐全仍仅为片段',()=>assert.equal(reversal().status,'SAMPLE_ONLY'))
for(const [code,edit] of [
 ['MISSING',(_,r)=>r.reactions.pop()],['MISSING',(_,r)=>r.reactions.shift()],
 ['PARTY',(_,r)=>r.reactions[1]=r.reactions[0]],['ORDER',(_,r)=>r.reactions[1].quote='长老命弟子押人'],
 ['EVIDENCE',(_,r)=>r.reactions[0].quote='众人震惊'],['EVIDENCE',(_,r)=>r.reactions[0].agree=false],
 ['EXCEPTION',(_,r)=>r.reactions[2].mode='deferred'],['TURN',d=>d.reversals[0].trigger='亮剑'],
 ['REVERSALS',d=>delete d.reversals],['TURN',d=>d.reversals[0].parties.push('长老')],
 ['MISSING',d=>d.reversals.push({id:'T2',trigger:'长老抢纸',parties:['弟子']})]
]) test('反转拦截 '+code+' '+String(edit),()=>{
 const a=reversal(edit);assert.equal(a.status,'BLOCKED');assert(a.errors.some(x=>x.startsWith(code)))
})
test('允许有证据的延迟',()=>assert.equal(reversal((d,r)=>Object.assign(r.reactions[1],
 {mode:'deferred',reason:'先抢纸保住证据，尚未答复',resume:'被要求按印时回应'})).status,'SAMPLE_ONLY'))
test('2.4 普通场景保留原体验审核',()=>{
 const change=(_,d)=>Object.assign(d,{schema:'2.4',reversals:[],noReversalReason:'独处无对手'})
 assert(experience(change).errors.includes('REACTIONS'))
 assert(experience((e,d)=>{change(e,d);delete d.experience}).errors.includes('EXPERIENCE'))
})
test('2.4 无群体事件的新卡可通过，空理由不得跳过',()=>{
 const run=reason=>experience((e,d,r)=>{
   Object.assign(d,{schema:'2.4',reversals:[],noReversalReason:reason})
   r.reactions=[]
 })
 assert.equal(run('本人独处且不知对方能否看见').status,'RECORD_OK')
 assert(run('').errors.includes('REVERSALS'))
})

// Read only the playable scene. Editorial notes cannot supply missing anchors.
function sceneReview(edit=()=>{}){
 const body=readFileSync(new URL('./剧本质量审查标准-V1.md',import.meta.url),'utf8')
   .split('### 对照练习')[1].split('改稿：')[1].split('复核：')[0].trim()
 const {d,r}=setup({statement:'长老撤回亲见离开的说法',source:'测试',known:'师徒知情',
   shown:'当众作证',need:'长老知情',forward:'关系疏远'},body)
 d.schema='2.5'
 const lines=[
 ['求证','师兄','待会儿大人问起来，师父说','药一放下，人就走了','您是不是把日子记岔了','盼师父作证','先承认送药又否认守夜','仍想相信只是记错','不愿立刻指控师父，给他纠正的机会','追问后看见预签担保'],
 ['揭印','外使','谁敢动巡天司','索头反扣在自己胸前','属下不知是您','保住官位','看见倒缚','认出上级，威吓失效','再发号施令会得罪上级','转而推责'],
 ['揭印','长老','还伸着手想扶外使','深深低下了头','长老的手停在半空','保住靠山','亲见上级向徒弟低头','尚未弄清身份，先不敢再扶','继续示好可能站错队','先观察'],
 ['揭印','右师弟','把师兄的右手往前送','倒缚……掌印使','把刚才帮着按人的手藏到背后','避免牵连','听见称谓','怕被记住','不敢继续帮忙','退避'],
 ['护纸','左师弟','悄悄松了两指','纸裂了一声','刚才是我按着他的','不愿伤害师兄','眼见担保将毁','亲手逼供，无法再默认自愿','退开虽保自身却放任假话','承认参与'],
 ['改口','长老','药一放下，人就走了','一起送巡天司复查','没看见。','降低假证风险','听到需签名复查','口头谎话要变成第二份书证','先推说时辰不准，仍被追问是否亲见','撤回亲见，未证实守夜']
 ]
 d.reversals=[{id:'求证',trigger:'药一放下，人就走了',parties:['师兄']},
  {id:'揭印',trigger:'缚索反卷',parties:['外使','长老','右师弟']},
  {id:'护纸',trigger:'纸裂了一声',parties:['左师弟']},{id:'改口',trigger:'一起送巡天司复查',parties:['长老']}]
 r.reactions=lines.map(([id,party,before,cue,quote,stake,known,reading,alternative,effect])=>
   ({id,party,before,cue,quote,stake,known,reading,alternative,effect,mode:'shown',agree:true}))
 edit(r.reactions,d)
 r.stamp=fingerprint(body,d)
 return audit(body,d,r,{sample:true})
}
test('2.5 宗门练习只取正文，五人各有不同刺激',()=>{
 const a=sceneReview();assert.deepEqual(a.errors,[]);assert.equal(a.status,'SAMPLE_ONLY')
})
for(const [name,change,code] of [
 ['只写行为',rows=>delete rows[1].reading,'MOTIVE'],
 ['漏掉代价较低的选择',rows=>delete rows[4].alternative,'MOTIVE'],
 ['误取稿外说明',rows=>rows[0].before='守夜由徒弟说','MOTIVE'],
 ['主角缺失',rows=>rows.shift(),'MISSING'],
 ['个人刺激晚于反应',rows=>rows[2].cue='不问时辰了','CUE_ORDER'],
 ['同一引文填满三处',rows=>rows[1].before=rows[1].cue=rows[1].quote,'SAME_ANCHOR']
]) test('2.5 阻断'+name,()=>assert(sceneReview(change).errors.some(x=>x.startsWith(code))))
test('2.5 无重要心理变化时不加戏',()=>{
 const a=experience((e,d,r)=>{
  Object.assign(d,{schema:'2.5',reversals:[],noReversalReason:'仅展示装置状态变化'})
  r.reactions=[]
 })
 assert.equal(a.status,'RECORD_OK')
})

test('长老改口必须另验，揭印时的震惊不能代替之后的让步',()=>{
 assert(sceneReview(rows=>rows.pop()).errors.includes('MISSING:["改口","长老"]'))
 assert(sceneReview(rows=>rows.at(-1).quote='长老的手停在半空').errors.some(e=>e.startsWith('ORDER:')))
})
test('宗门例不能把徒弟的陈述当成长老的自认',()=>{
 const body=readFileSync(new URL('./剧本质量审查标准-V1.md',import.meta.url),'utf8')
   .split('### 对照练习')[1].split('改稿：')[1].split('复核：')[0]
 assert.match(body,/师兄：“师父，库银丢的那晚，[^”]*守到天亮/)
 assert.doesNotMatch(body,/长老[^。\n]*：“[^”]*(?:守了为师一夜|一整夜|守到天亮)/)
 const anchors=['替他理了理','待会儿大人问起来','确实来给我送药了','师兄松了口气','药一放下，人就走了','记岔了','这就签好了','一起送巡天司复查','时辰怕是记不准了','没看见。']
 let pos=-1
 for(const phrase of anchors){pos=body.indexOf(phrase,pos+1);assert(pos>=0,phrase)}
})

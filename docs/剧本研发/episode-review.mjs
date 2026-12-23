// Node 20+. Validates a recorded review, never infers meaning from prose.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {checkFormat} from './episode-format.mjs'
import {countBody, review, MAX_QUESTIONS, DEFAULT_SECONDS, quickErrors, first90} from './episode-gate.mjs'

const hash = s => createHash('sha256').update(s).digest('hex')
export const fingerprint = (body, dossier) => hash(JSON.stringify([body, dossier]))
const filled = s => typeof s === 'string' && !!s.trim()
const list = a => Array.isArray(a) ? a : []
const unique = a => a.every(filled) && new Set(a).size === a.length
const link = s => filled(s) && /^https?:\/\/[^\s/]+(\/\S*)?$/i.test(s)
export function audit(body, dossier, report, {sample=false}={}) {
  try { return inspect(body,dossier,report,sample) }
  catch(err) {
    if (!(err instanceof TypeError)) throw err
    return {status:'BLOCKED',errors:['INVALID_RECORD']}
  }
}
function inspect(body,dossier,report,sample) {
  const d = dossier ?? {}, r = report ?? {}, errors = []
  const check = (ok,msg) => { if (!ok) errors.push(msg) }
  const count = countBody(body)
  const stamp = fingerprint(body,d)
  check(filled(d.revision) && filled(d.writer), 'VERSION')
  check(r.stamp === stamp, 'STALE_REVIEW')
  check(filled(r.reviewer) && r.reviewer !== d.writer, 'REVIEWER')
  check(Array.isArray(r.open) && r.open.length === 0, 'UNRESOLVED_P0_P1')
  const facts = list(d.facts), turns = list(d.turns), checks = list(r.checks)
  const formatResult = sample ? null : checkFormat(body,count,d.format)
  if (!sample) {
    if (['2.2','2.3','2.4','2.5'].includes(d.schema)) {
      if(['2.3','2.4','2.5'].includes(d.schema) && d.format?.seconds!=null)
        check(['exact','max','approx'].includes(d.format?.timingPolicy),'TIMING_POLICY')
      check(['quick','extended'].includes(d.interview),'INTERVIEW')
      if(d.interview==='quick') errors.push(...quickErrors(turns))
      if(d.interview==='extended') check(filled(d.extendedReason),'EXTENDED_REASON')
      check(d.scope==='first','SCOPE')
    }
    const prep=d.prep??{}
    check(filled(prep.repoVersion) && list(prep.read).length>0 && list(prep.read).every(filled),'READ_LOG')
    check((list(prep.market).length>=2 && unique(prep.market.map(m=>m.publisher)) &&
      prep.market.every(m=>link(m.url) && filled(m.period) && filled(m.evidence))) ||
      (filled(prep.gap) && filled(prep.consent)), 'MARKET')
    for(const kind of ['author','project']) {
      const x=prep[kind]??{}
      check(link(x.url) && [x.method,x.limit,x.change].every(filled),'METHOD:'+kind)
    }
    check(new Set(body.match(/[\p{L}\p{N}]/gu)).size>1,'REPEATED_CHARACTER')
    if (d.schema!=null && !d.format && d.schema!=='2.0') errors.push('FORMAT_REQUIRED')
    errors.push(...formatResult.errors)
    const heading = line => line.trim().replace(/^[>#*_\s]+|[*_\s]+$/gu,'')
    check(!body.split(/\r?\n/).map(heading).some(line=>
      /^(?:交付审核|审核报告|下集预告|第[一二三四五六七八九十0-9]+集剧情线)(?:$|[：:｜|])/u.test(line)),'BODY_ONLY')
    check(d.historyComplete === true && Array.isArray(d.turns) && turns.length <= MAX_QUESTIONS-1, 'HISTORY_OR_LIMIT')
  }
  check(unique(turns.map(t=>t.id)), 'TURN_IDS')
  const verifyResearch=(t,refs,limited,id)=>{
    check(filled(t.context) && filled(t.query) && filled(t.date),'SEARCH:'+id)
    check((limited ? refs.length>0 : refs.length>=3) && unique(refs.map(x=>x.work)) && (limited || new Set(refs.map(x=>x.author)).size>=3),'WORKS:'+id)
    for(const x of refs) check(link(x.heat) && link(x.text) &&
      [x.metric,x.period,x.author,x.platform,x.passage,x.method,x.limit].every(filled),'REF:'+x.work)
  }
  const accepted = new Set()
  for (const t of turns) {
    check(filled(t.answer) && filled(t.question), 'TURN:'+t.id)
    check(['direct','research','limited','replaced'].includes(t.mode), 'MODE:'+t.id)
    if (t.mode === 'replaced') {
      check(turns.slice(turns.indexOf(t)+1).some(n=>n.id===t.by),'REPLACEMENT:'+t.id)
      continue
    }
    accepted.add(t.id)
    if(t.mode === 'direct') {
      check(filled(t.reason) && t.recommended===false && !list(t.options).length,'DIRECT:'+t.id)
      continue
    }
    const refs = list(t.refs), choices = list(t.options)
    const limited = t.mode === 'limited'
    if(limited) check(filled(t.gap) && filled(t.consent),'CONSENT:'+t.id)
    verifyResearch(t,refs,limited,t.id)
    check((limited ? choices.length>0 && choices.length<=5 : choices.length===5) && unique(choices.map(o=>o.action)) &&
      unique(choices.map(o=>o.result)), 'OPTIONS:'+t.id)
    for (const o of choices) check(filled(o.basis) && refs.some(x=>x.work===o.work),'TRACE:'+t.id)
  }
  const useExperience=!sample && ['2.3','2.4','2.5'].includes(d.schema) && first90({scope:d.scope,seconds:d.format?.seconds??null,interview:d.interview})
  if(useExperience){
    const e=d.experience??{}
    check([e.source,e.moment,e.feeling].every(filled),'EXPERIENCE')
    check(['author','interpreted'].includes(e.origin),'EXPERIENCE_ORIGIN')
    const closure=d.format?.structure==='单篇'||d.format?.episodes===1||filled(e.closedByAuthor)
    if(!closure) {
      check(filled(e.openQuestion) && filled(e.hookQuote) &&
        d.format?.endingQuote?.includes(e.hookQuote) && body.lastIndexOf(e.hookQuote)>=body.indexOf(e.payoffQuote),'HOOK')
    }
    const quotes=[e.obstacleQuote,e.responseQuote,e.payoffQuote]
    let pos=0
    for(const q of quotes){
      const start=filled(q)?body.indexOf(q,pos):-1
      check(start>=0,'EXPERIENCE_SEQUENCE')
      if(start>=0) pos=start+q.length
    }
    if(e.platforms!==undefined){
      check(Array.isArray(e.platforms) && e.platforms.length>0,'PLATFORMS')
      for(const x of list(e.platforms)) check([x.name,x.test,x.metric].every(filled)
        && ['public','indirect','unknown'].includes(x.evidence)
        && (x.evidence==='unknown'||(link(x.url)&&filled(x.signal)&&filled(x.date))), 'PLATFORM_EVIDENCE')
    }
    if(e.design==='provided'){
      check(filled(e.providedSource) && e.providedSource.includes(e.obstacleSource) && filled(e.obstacleSource),'PROVIDED_SOURCE')
    } else {
      const evidence=e.refTurn ? turns.find(t=>t.id===e.refTurn && ['research','limited'].includes(t.mode)) : e.research
      check(e.design==='derived' && !!evidence,'OBSTACLE_SOURCE')
      const refs=list(evidence?.refs)
      if(evidence && !e.refTurn) {
        const limited=evidence.mode==='limited'
        if(limited) check(filled(evidence.gap)&&filled(evidence.consent),'CONSENT:design')
        verifyResearch(evidence,refs,limited,'design')
      }
      check(filled(e.work) && refs.some(x=>x.work===e.work) && [e.change,e.goal,e.cause].every(filled),'TRANSFER')
    }
  }
  check(facts.length && unique(facts.map(f=>f.id)) && unique(checks.map(c=>c.id)) &&
    checks.length===facts.length,'COVERAGE')
  for (const f of facts) {
    const c = checks.find(c=>c.id===f.id)
    check(filled(f.statement) && filled(f.source) && (f.turn===null || accepted.has(f.turn)), 'SOURCE:'+f.id)
    check(c?.verdict==='matched' && filled(c?.quote) && body.includes(c.quote) && filled(c?.reason),'FACT:'+f.id)
    for(const key of ['require','forbid']) {
      check(f[key]===undefined || Array.isArray(f[key]),'FORMAT:'+f.id)
      for (const word of list(f[key])) check(filled(word) && body.includes(word)===(key==='require'),key+':'+f.id)
    }
  }
  const beats = list(r.beats)
  check(beats.length>0,'NO_BEAT')
  for(const b of beats) check([b.truth,b.known,b.shown,b.need,b.forward,b.quote].every(filled) &&
    body.includes(b.quote) && b.agree===true, 'CAUSE:'+String(b.quote))
  // Match a declared turn against independent evidence, never infer the cast from prose.
  if(['2.4','2.5'].includes(d.schema) || d.reversals!==undefined || r.reactions!==undefined){
    const events=list(d.reversals), rows=list(r.reactions)
    check(Array.isArray(d.reversals) && unique(events.map(e=>e.id)) &&
      (events.length>0 || filled(d.noReversalReason)), 'REVERSALS')
    const exact=q=>filled(q) && body.includes(q)
    const expected=new Set()
    for(const e of events){
      const parties=list(e.parties)
      check(exact(e.trigger) && parties.length>0 && unique(parties) &&
        parties.every(p=>p===p.trim()),'TURN:'+e.id)
      for(const p of parties) expected.add(JSON.stringify([e.id,p]))
    }
    const seen=new Set()
    check(Array.isArray(r.reactions),'REACTIONS')
    for(const x of rows){
      const key=JSON.stringify([x.id,x.party])
      check(expected.has(key) && !seen.has(key),'PARTY:'+key)
      seen.add(key)
      const e=events.find(v=>v.id===x.id)
      check([x.stake,x.known,x.effect].every(filled) && exact(x.quote) && x.agree===true,
        'EVIDENCE:'+key)
      if(d.schema==='2.5'){
        // A character's cue can follow the public reveal. Use the character's own timeline.
        check(exact(x.before) && exact(x.cue) && filled(x.reading) && filled(x.alternative),
          'MOTIVE:'+key)
        if(x.mode==='shown' && exact(x.before) && exact(x.cue) && exact(x.quote)){
          const cue=body.indexOf(x.cue,body.indexOf(x.before))
          check(cue>=0 && body.indexOf(x.quote,cue)>=0,'CUE_ORDER:'+key)
          check(new Set([x.before,x.cue,x.quote]).size>1,'SAME_ANCHOR:'+key)
        }
      }
      if(x.mode==='shown'){
        // Same sentence can carry both stimulus and action. For repeated lines use longer quotes.
        const start=e && body.indexOf(e.trigger)
        check(start>=0 && exact(x.quote) && body.indexOf(x.quote,start)>=0,'ORDER:'+key)
      }else{
        check(['deferred','unaware','nonlinear'].includes(x.mode) &&
          filled(x.reason) && filled(x.resume),'EXCEPTION:'+key)
      }
    }
    for(const key of expected) check(seen.has(key),'MISSING:'+key)
  }
  const gaps = [...(d.prep?.gap?[d.prep.gap]:[]), ...turns.filter(t=>t.mode==='limited').map(t=>t.gap)]
  if(useExperience && d.experience?.research?.mode==='limited') gaps.push(d.experience.research.gap)
  const status = errors.length ? 'BLOCKED' : sample ? 'SAMPLE_ONLY' : 'RECORD_OK'
  return {status, count, stamp, errors, gaps, formatResult, ...(status==='RECORD_OK'?{form:review(body,d.revision,d.format)}:{})}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [file,log,report]=process.argv.slice(2)
  if (file==='--init') {
    const method={url:'',method:'',limit:'',change:''}
    const draft={schema:'2.5',reversals:[],noReversalReason:'',scope:'first',interview:'quick',revision:'',writer:'',historyComplete:false,
      format:{mode:'adaptive',medium:'漫剧',genre:'待定',structure:'待定',structureReason:'只写第一集，未锁定全季结构',episodes:null,seconds:DEFAULT_SECONDS,timingPolicy:'approx',
        pendingReason:'',segments:[],endingQuote:''},prep:{repoVersion:'',read:[],
      market:[{publisher:'',url:'',period:'',evidence:''}],author:method,project:method},
      turns:[],facts:[{id:'F1',statement:'',source:'',turn:null}]}
    console.log(JSON.stringify(draft,null,2))
    process.exitCode=0
  } else {
    if (!file || !log) throw Error('node episode-review.mjs body.txt dossier.json [report.json]')
    const body=readFileSync(file,'utf8'), read=f=>JSON.parse(readFileSync(f,'utf8')), d=read(log)
    const out=report ? audit(body,d,read(report)) : {status:'NOT_REVIEWED',count:countBody(body),stamp:fingerprint(body,d)}
    if (!report) out.template={stamp:out.stamp,reviewer:'',open:[],
      checks:list(d.facts).map(f=>({id:f.id,quote:'',reason:'',verdict:'pending'})),
      ...(['2.4','2.5'].includes(d.schema)||d.reversals!==undefined ? {reactions:list(d.reversals).flatMap(e=>
        list(e.parties).map(party=>({id:e.id,party,...(d.schema==='2.5'?{before:'',cue:'',reading:'',alternative:''}:{}),stake:'',known:'',quote:'',effect:'',mode:'shown',reason:'',resume:'',agree:false})))} : {}),
      beats:[{truth:'',known:'',shown:'',need:'',forward:'',quote:'',agree:false}]}
    console.log(JSON.stringify(out,null,2))
    if(out.errors?.length) process.exitCode=1
  }
}

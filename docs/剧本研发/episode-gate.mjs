import {checkFormat} from './episode-format.mjs'
// Pass only the story body. The host renders the form and persists the returned state.
export const MAX_QUESTIONS = 20
export const DEFAULT_SECONDS = 90
// Only author-initiated retries are exempt from the two proactive questions.
export function quickErrors(turns) {
  const asked=turns.filter(t=>!(t.requestedByUser===true && typeof t.requestQuote==='string' && t.requestQuote.trim()))
  if(asked.length>2) return ['TOO_MANY_QUESTIONS']
  if(asked.length===2 && !(typeof asked[1].blocker==='string' && asked[1].blocker.trim())) return ['MISSING_BLOCKER']
  return []
}
// The mentor supplies semantic judgements. Do not infer confirmation from a possible consequence.
export function nextDecision({ready=false, known=[], candidates=[]}) {
  if (ready) return null
  const resolved = new Set(known)
  const viable = candidates.filter(q => q.id && !resolved.has(q.id) &&
    q.requiresAuthor && q.changesStory && !q.bundled)
  const value = q => new Set((q.avoids || []).filter(id =>
    id !== q.id && !resolved.has(id))).size
  viable.sort((a,b) => Number(!!b.blocking)-Number(!!a.blocking) ||
    value(b)-value(a) || (a.effort ?? 1)-(b.effort ?? 1))
  return viable[0]?.id ?? null
}
// Persist the returned counter across revisions. Only render on show=true.
export function planTurn(state, {id, ready=false, finish=false, blocker, requestQuote}) {
  const {asked, pending_id, phase} = state
  if (!Number.isInteger(asked) || asked < 0 || asked > MAX_QUESTIONS)
    throw new RangeError('Restore question history first')
  const hold = {...state, show:false}
  if (phase === 'finished' || asked === MAX_QUESTIONS || pending_id) return hold
  if (!finish && (ready || phase === 'draft' || asked >= MAX_QUESTIONS-1))
    return {...hold, phase:'draft'}
  const quick=state.interview!=='extended'
  const used=state.proactive??asked
  const requested=typeof requestQuote==='string' && !!requestQuote.trim()
  if(!finish && quick && !requested && (used>=2 || (used===1 && !(typeof blocker==='string' && blocker.trim()))))
    return {...hold,phase:'draft'}
  if (!id || (finish ? phase !== 'draft' : phase !== 'creating')) return hold
  return {...state, proactive:used+Number(!requested&&!finish), asked:asked+1, pending_id:id, phase:finish?'finished':'creating', show:true}
}
export const countBody = body => (body.match(/[\p{L}\p{N}]/gu) || []).length
export function review(body, revision, format) {
  const count = countBody(body)
  const result=checkFormat(body,count,format)
  if(result.errors.length) throw new RangeError(format===undefined?String(count):result.errors.join(','))
  const standalone=format?.structure==='单篇'||format?.episodes===1
  return { revision, count, ...(standalone?{standalone:true}:{}), status:'waiting', options:['结束','继续'] }
}
export function submit(state, event) {
  if (state.status !== 'waiting' || event.revision !== state.revision || !event.submitted) return state
  const input = (event.text || '').trim()
  const choice = event.choice || ''
  if (input && choice && choice !== input) return {...state,status:'clarify'}
  const value = input || choice
  if (!value) return state
  const status = value === '结束' ? 'paused' : value === '继续' ? 'choose_next' : 'review_input'
  return {...state,status,value,options:status === 'choose_next' ? (state.standalone ? ['修改本集','写本集正式剧本'] : ['修改本集','写第一集正式剧本','共创第二集剧情线']) : []}
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('episode-gate.mjs') && process.argv[2] === '--test') {
  const {default:assert} = await import('node:assert/strict')
  for(const n of [2199,2501]) assert.throws(()=>review('字'.repeat(n),1), RangeError)
  for(const n of [2200,2500]) assert.equal(review('字'.repeat(n)+' ，。\n',1).count,n)
  const s = review('字'.repeat(2300),2)
  const e = {revision:2,submitted:true,choice:'继续'}
  for(const change of [{revision:1},{submitted:false},{choice:'',text:' '}]) assert.equal(submit(s,{...e,...change}),s)
  const next = submit(s,e)
  assert.equal(next.status,'choose_next')
  assert.equal(submit(next,e),next)
  assert.equal(submit(s,{...e,choice:'结束'}).status,'paused')
  assert.equal(submit(s,{...e,choice:'',text:'改结尾'}).status,'review_input')
  assert.equal(submit(s,{...e,text:'结束'}).status,'clarify')
  let t={asked:0,phase:'creating',interview:'extended'}
  for (let n=1;n<=19;n++) {
    t=planTurn(t,{id:n})
    assert.equal(t.asked,n)
    assert.equal(t.show,true)
    assert.equal(planTurn(t,{id:n}).show,false)
    t={...JSON.parse(JSON.stringify(t)),pending_id:null}
  }
  t=planTurn(t,{id:20})
  assert.equal(t.phase,'draft')
  assert.equal(t.show,false)
  const done=planTurn(t,{id:'stop',finish:true})
  assert.equal(done.asked,20)
  assert.equal(done.show,true)
  assert.equal(planTurn({...done,pending_id:null},{id:21}).show,false)
  const early=planTurn({asked:4,phase:'creating'},{ready:true})
  assert.equal(early.phase,'draft')
  assert.equal(planTurn(early,{id:5,finish:true}).asked,5)
  assert.throws(()=>planTurn({},{id:1}),RangeError)
  const q = id => ({id,requiresAuthor:true,changesStory:true})
  const action = {...q('delivery'),avoids:['priority','risk','risk']}
  const result = q('outcome')
  const candidates = [result,action,{...q('name'),requiresAuthor:false},
    {...q('repeat'),changesStory:false},{...q('survey'),bundled:true}]
  assert.equal(nextDecision({candidates}),'delivery')
  assert.equal(nextDecision({candidates,known:['delivery','priority','risk']}),'outcome')
  assert.equal(nextDecision({candidates,known:['delivery','outcome']}),null)
  assert.equal(nextDecision({candidates,ready:true}),null)
  assert.equal(nextDecision({candidates:[action,{...result,blocking:true}]}),'outcome')
  assert.equal(nextDecision({candidates:[action,{...result,effort:0}],known:['priority','risk']}),'outcome')
  const fields=['priority','risk','delivery']
  const old=fields.map(q)
  const count = entries => {
    const known=[]
    let n=0
    while (true) {
      const id=nextDecision({candidates:entries,known})
      if (!id) return n
      known.push(id)
      if (id==='delivery') known.push('priority','risk') // explicit in this selected option
      n++
    }
  }
  assert.equal(count(old),3)
  assert.equal(count([action,...old.slice(0,2)]),1)
  console.log('Decision cases passed: split vs contextual fixture 3 -> 1')
  console.log('Story length, submission and question limits passed')
}

// The host reads intent and marks what is known. This never classifies free text.
export function first90({task='assist',scope='first',seconds=DEFAULT_SECONDS,interview='quick'}={}) {
  return task==='assist' && scope==='first' && seconds===90 && interview==='quick'
}
export function focusForRequest({seconds=DEFAULT_SECONDS,scope='first',interview='quick',task='assist', ready=false, conflict=false,
  known=[], gap, authorNeeded=true, stakesChange=true}={}) {
  if(['review','rewrite','direct','continue'].includes(task))
    return conflict?'resolve':null
  if(conflict) return 'resolve'
  if(ready || !authorNeeded || !stakesChange) return null
  const has=x=>known.includes(x)
  if(first90({task,seconds,scope,interview})) {
    const moment=['moment','scene','ending','opening','incident'].some(has)
    if(moment && has('emotion')) return null
    if(moment) return 'viewerFeeling'
    if(has('emotion')) return 'desiredMoment'
    return 'momentAndFeeling'
  }
  if(gap && !has(gap) && !['duration','season','name','medium','platform'].includes(gap))
    return gap
  if(has('ending')) return has('decision')?null:'path'
  if(has('scene')) return has('consequence')?null:'consequence'
  if(has('character')) return has('decision')?null:'decision'
  if(has('world')) return has('incident')?null:'incident'
  if(has('genre')) return has('opening')?null:'opening'
  return known.length?null:'seed'
}

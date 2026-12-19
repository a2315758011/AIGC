// Pass only the story body. The host renders the form and persists the returned state.
export const MAX_QUESTIONS = 20
// Persist the returned counter across revisions. Only render on show=true.
export function planTurn(state, {id, ready=false, finish=false}) {
  const {asked, pending_id, phase} = state
  if (!Number.isInteger(asked) || asked < 0 || asked > MAX_QUESTIONS)
    throw new RangeError('Restore question history first')
  const hold = {...state, show:false}
  if (phase === 'finished' || asked === MAX_QUESTIONS || pending_id) return hold
  if (!finish && (ready || phase === 'draft' || asked >= MAX_QUESTIONS-1))
    return {...hold, phase:'draft'}
  if (!id || (finish ? phase !== 'draft' : phase !== 'creating')) return hold
  return {...state, asked:asked+1, pending_id:id, phase:finish?'finished':'creating', show:true}
}
export const countBody = body => (body.match(/[\p{L}\p{N}]/gu) || []).length
export function review(body, revision) {
  const count = countBody(body)
  if (count < 2200 || count > 2500) throw new RangeError(String(count))
  return { revision, count, status:'waiting', options:['结束','继续'] }
}
export function submit(state, event) {
  if (state.status !== 'waiting' || event.revision !== state.revision || !event.submitted) return state
  const input = (event.text || '').trim()
  const choice = event.choice || ''
  if (input && choice && choice !== input) return {...state,status:'clarify'}
  const value = input || choice
  if (!value) return state
  const status = value === '结束' ? 'paused' : value === '继续' ? 'choose_next' : 'review_input'
  return {...state,status,value,options:status === 'choose_next' ? ['修改本集','写第一集正式剧本','共创第二集剧情线'] : []}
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
  let t={asked:0,phase:'creating'}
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
  console.log('Story length, submission and question limits passed')
}

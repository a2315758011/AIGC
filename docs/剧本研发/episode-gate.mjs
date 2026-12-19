// Pass only the story body. The host renders the form and persists the returned state.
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
  console.log('12 checks passed')
}

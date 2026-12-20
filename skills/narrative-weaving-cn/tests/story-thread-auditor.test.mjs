import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { auditStoryThreadLedger } from '../scripts/story-thread-auditor.mjs'

const examplePath = fileURLToPath(new URL('../examples/story_thread_ledger.example.json', import.meta.url))
const base = JSON.parse(readFileSync(examplePath, 'utf8'))

test('valid ledger retains distinct goals, state tracks and causal intersections', () => {
  const result = auditStoryThreadLedger(base)
  assert.equal(result.ok, true)
  assert.equal(result.metrics.threadCount, 4)
  assert.equal(result.metrics.beatsWithCausalIntersections, 3)
  assert.ok(result.warnings.some(x => x.code === 'AUDIENCE_INTENT_UNTESTED'))
})

test('duplicate thread IDs fail', () => {
  const data = structuredClone(base)
  data.threads.push(structuredClone(data.threads[0]))
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'THREAD_ID_DUPLICATE'))
})

test('goal lines must include short, medium and long horizons', () => {
  const data = structuredClone(base)
  delete data.threads[0].goal_horizons.long
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'GOAL_HORIZON_MISSING'))
})

test('unknown thread references fail', () => {
  const data = structuredClone(base)
  data.beats[0].touched_thread_ids.push('T_UNKNOWN')
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'BEAT_THREAD_UNKNOWN'))
})

test('co-presence without a causal edge is warned, not counted as weaving', () => {
  const data = structuredClone(base)
  data.beats[2].interaction_ids = []
  const result = auditStoryThreadLedger(data)
  assert.ok(result.warnings.some(x => x.code === 'CO_PRESENCE_NOT_WEAVING' && x.ref === 'E01S03'))
  assert.equal(result.metrics.beatsWithCausalIntersections, 2)
})

test('an intersection needs both endpoint threads present in the beat', () => {
  const data = structuredClone(base)
  data.beats[2].touched_thread_ids = ['T_SIBLING']
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'EDGE_ENDPOINT_NOT_TOUCHED'))
})

test('an advance cannot claim identical before and after states', () => {
  const data = structuredClone(base)
  data.beats[0].advances[0].after_state = data.beats[0].advances[0].before_state
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'ADVANCE_NO_STATE_CHANGE'))
})

test('an active thread exceeding its own dormancy window is warned', () => {
  const data = structuredClone(base)
  data.threads[0].max_dormancy_units = 1
  data.beats[2].advances = data.beats[2].advances.filter(x => x.thread_id !== 'T_ESCAPE')
  const result = auditStoryThreadLedger(data)
  assert.ok(result.warnings.some(x => x.code === 'THREAD_DORMANT_TOO_LONG' && x.ref === 'T_ESCAPE'))
})

test('a beat without a state change needs an explicit hold reason', () => {
  const data = structuredClone(base)
  data.beats[1].advances = []
  delete data.beats[1].hold_reason
  const result = auditStoryThreadLedger(data)
  assert.ok(result.warnings.some(x => x.code === 'BEAT_WITHOUT_ADVANCE' && x.ref === 'E01S02'))
})

test('untested audience intent is never presented as observed effect', () => {
  const data = structuredClone(base)
  data.beats[0].audience_intent.evidence_status = 'hypothesis'
  const result = auditStoryThreadLedger(data)
  assert.ok(result.warnings.some(x => x.code === 'AUDIENCE_INTENT_UNTESTED'))
})


test('a hook without a clear question fails', () => {
  const data = structuredClone(base)
  data.beats[0].hook.question = null
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'HOOK_QUESTION_MISSING'))
})

test('reader-tested audience claims need evidence references', () => {
  const data = structuredClone(base)
  data.beats[0].audience_intent.evidence_status = 'reader_tested'
  const result = auditStoryThreadLedger(data)
  assert.ok(result.errors.some(x => x.code === 'AUDIENCE_TEST_EVIDENCE_MISSING'))
})

test('an unlinked third thread is called out even when another pair intersects', () => {
  const data = structuredClone(base)
  data.beats[2].touched_thread_ids.push('T_TESTIMONY')
  const result = auditStoryThreadLedger(data)
  assert.ok(result.warnings.some(x => x.code === 'CO_PRESENCE_UNLINKED_THREAD'))
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {measure} from './story-mix.mjs'
const a={unit:'计划秒',segments:[
  {size:20,lead:'行动',evidence:'得知只剩一席'},
  {size:15,lead:'亲情',also:['行动'],evidence:'姐姐表明不作证也会送走弟弟',links:[{from:'亲情',to:'行动',change:'放弃亲自陪同'}],rewards:['C2','C3']},
  {size:25,lead:'行动',also:['亲情'],evidence:'送弟弟登船',rewards:['C1']},
  {size:15,lead:'亲情',also:['证词'],evidence:'弟弟主动递交证词',rewards:['C2']},
  {size:15,lead:'证词',evidence:'出现新的疑问'}
]}
test('同一兑现同时改变关系和决定，只算一次',()=>{
  const m=measure(a)
  assert.equal(m.total,90)
  assert.deepEqual(m.lines.行动,{leadPct:50,involvedPct:66.67})
  assert.equal(m.linkedPct,20)
  assert.deepEqual(m.rewards,{count:3,first:35,longest:35,tail:15})
  assert.equal(m.channels.C2.count,2)
  assert.equal(m.channels.C4.first,null)
})
test('同配比，改变信息可见的时点，最长等待不同',()=>{
  const b=structuredClone(a)
  b.segments[1].rewards=[]
  b.segments[1].evidence='此时只听见弟弟提问'
  b.segments[1].links=[]
  b.segments[2].evidence='登船才看到姐姐的选择'
  b.segments[2].links=a.segments[1].links
  b.segments[2].rewards=['C1','C2','C3']
  assert.deepEqual(measure(a).lines,measure(b).lines)
  assert.equal(measure(b).rewards.longest,60)
})
test('没有回报不能报成零等待',()=>{
  const m=measure({unit:'字',segments:[{size:300,lead:'等待',evidence:'等候'}]})
  assert.deepEqual(m.rewards,{count:0,first:null,longest:300,tail:300})
})
for(const patch of [{size:0},{also:['行动']},{links:[{from:'亲情',to:'行动',change:'无依据'}]},{rewards:['C9']},{evidence:''}])
  test('拒绝 '+JSON.stringify(patch),()=>assert.throws(()=>measure({unit:'秒',segments:[{...a.segments[0],...patch}]})))

import { readFileSync } from 'node:fs'

const pilot = JSON.parse(readFileSync(new URL('./story-mix.pilot.json', import.meta.url), 'utf8'))
test('正版首章两例：复算分母及主导比例，不把缺失的追读拿去评分', () => {
  assert.equal(pilot.status, 'PILOT')
  assert.equal(pilot.works.length, 2)
  const expected = [[1753, {行动:49.86, 关系:49.06, 信息:1.08}], [2145, {关系:43.64, 生活:15.8, 信息:40.56}]]
  for (const [i, work] of pilot.works.entries()) {
    const [total, shares] = expected[i]
    const result = measure(work)
    assert.equal(work.observedChapterFollowRate, null)
    assert.equal(result.total, total)
    assert.deepEqual(Object.fromEntries(Object.entries(result.lines).map(([key, stats]) => [key, stats.leadPct])), shares)
    const windows = work.segments.map(x => x.captureLineRange)
    assert.ok(windows.every(([start,end],j)=>start<=end && (!j || start===windows[j-1][1]+1)))
  }
})

#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const isText = value => typeof value === 'string' && value.trim().length > 0
const unique = values => new Set(values).size === values.length

export function auditStoryThreadLedger(ledger) {
  const errors = []
  const warnings = []
  const error = (code, message, ref = null) => errors.push({ code, message, ref })
  const warn = (code, message, ref = null) => warnings.push({ code, message, ref })

  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) {
    return { ok: false, errors: [{ code: 'LEDGER_INVALID', message: '账本必须是 JSON 对象', ref: null }], warnings, metrics: {} }
  }

  const threads = Array.isArray(ledger.threads) ? ledger.threads : []
  const intersections = Array.isArray(ledger.intersections) ? ledger.intersections : []
  const beats = Array.isArray(ledger.beats) ? ledger.beats : []
  const threadMap = new Map()

  if (threads.length === 0) error('THREADS_EMPTY', '至少需要一条故事线')
  if (beats.length === 0) error('BEATS_EMPTY', '至少需要一个节拍记录')

  for (const thread of threads) {
    if (!thread || !isText(thread.thread_id)) {
      error('THREAD_ID_MISSING', '故事线缺少稳定 thread_id')
      continue
    }
    if (threadMap.has(thread.thread_id)) {
      error('THREAD_ID_DUPLICATE', \`重复 thread_id：\${thread.thread_id}\`, thread.thread_id)
      continue
    }
    threadMap.set(thread.thread_id, thread)

    if (!isText(thread.name)) error('THREAD_NAME_MISSING', '故事线名称不能为空', thread.thread_id)
    if (!thread.trajectory || !isText(thread.trajectory.current_state) ||
        !isText(thread.trajectory.desired_state) || !isText(thread.trajectory.next_forcing_event)) {
      error('THREAD_TRAJECTORY_INCOMPLETE', '故事线必须记录当前状态、期望状态和下一次强制推进事件', thread.thread_id)
    }
    if (!thread.reader_contract || !isText(thread.reader_contract.question)) {
      error('READER_QUESTION_MISSING', '故事线必须记录读者正在等待回答的问题', thread.thread_id)
    }

    if (['external_goal', 'antagonist_counterplay'].includes(thread.kind)) {
      const horizons = thread.goal_horizons
      for (const horizon of ['short', 'medium', 'long']) {
        if (!horizons || !horizons[horizon] || !isText(horizons[horizon].goal) ||
            !isText(horizons[horizon].target_window)) {
          error('GOAL_HORIZON_MISSING', \`目标型故事线缺少\${horizon}目标或目标窗口\`, thread.thread_id)
        }
      }
    }
    if (thread.kind === 'relationship' && !thread.relationship_axis) {
      error('RELATIONSHIP_AXIS_MISSING', '关系线必须记录当前关系、期望变化和可观察测试', thread.thread_id)
    }
    if (thread.kind === 'character_emotion' && !thread.emotion_trajectory) {
      error('EMOTION_TRAJECTORY_MISSING', '角色情绪线必须记录触发、应对策略、压力点和可观察行为', thread.thread_id)
    }
  }

  const intersectionMap = new Map()
  for (const edge of intersections) {
    if (!edge || !isText(edge.intersection_id)) {
      error('INTERSECTION_ID_MISSING', '交汇关系缺少 intersection_id')
      continue
    }
    if (intersectionMap.has(edge.intersection_id)) {
      error('INTERSECTION_ID_DUPLICATE', \`重复交汇 ID：\${edge.intersection_id}\`, edge.intersection_id)
      continue
    }
    intersectionMap.set(edge.intersection_id, edge)
    if (!threadMap.has(edge.from_thread_id)) error('EDGE_SOURCE_UNKNOWN', \`交汇起点不存在：\${edge.from_thread_id}\`, edge.intersection_id)
    if (!threadMap.has(edge.to_thread_id)) error('EDGE_TARGET_UNKNOWN', \`交汇终点不存在：\${edge.to_thread_id}\`, edge.intersection_id)
    if (edge.from_thread_id === edge.to_thread_id) error('EDGE_SELF_LINK', '故事线不能与自身构成交汇边', edge.intersection_id)
    for (const field of ['trigger', 'changed_choice', 'consequence']) {
      if (!isText(edge[field])) error('EDGE_CAUSAL_EVIDENCE_MISSING', \`交汇关系缺少 \${field}\`, edge.intersection_id)
    }
    if (!Array.isArray(edge.evidence_refs) || edge.evidence_refs.length === 0 || !edge.evidence_refs.every(isText)) {
      error('EDGE_EVIDENCE_REF_MISSING', '交汇关系必须有可追溯证据引用', edge.intersection_id)
    }
  }

  const sortedBeats = [...beats].sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
  const lastAdvanceOrder = new Map()
  const touchedThreadIds = new Set()
  const linkedBeatIds = new Set()
  let previousOrder = 0

  for (const beat of sortedBeats) {
    const ref = beat?.unit_id ?? null
    if (!Number.isInteger(beat?.order) || beat.order <= previousOrder) {
      error('BEAT_ORDER_INVALID', '节拍 order 必须是严格递增的正整数', ref)
    } else {
      previousOrder = beat.order
    }

    const touched = Array.isArray(beat?.touched_thread_ids) ? beat.touched_thread_ids : []
    if (!unique(touched)) error('BEAT_THREAD_DUPLICATE', '同一节拍不能重复列出故事线', ref)
    for (const id of touched) {
      if (!threadMap.has(id)) error('BEAT_THREAD_UNKNOWN', \`节拍引用了不存在的故事线：\${id}\`, ref)
      touchedThreadIds.add(id)
    }

    if (beat?.dominant_thread_id !== null && beat?.dominant_thread_id !== undefined) {
      if (!threadMap.has(beat.dominant_thread_id)) error('DOMINANT_THREAD_UNKNOWN', \`主导线不存在：\${beat.dominant_thread_id}\`, ref)
      else if (!touched.includes(beat.dominant_thread_id)) {
        error('DOMINANT_THREAD_NOT_TOUCHED', '主导线必须包含在 touched_thread_ids 中', ref)
      }
    }

    const advances = Array.isArray(beat?.advances) ? beat.advances : []
    for (const advance of advances) {
      if (!threadMap.has(advance?.thread_id)) {
        error('ADVANCE_THREAD_UNKNOWN', \`推进记录引用了不存在的故事线：\${advance?.thread_id}\`, ref)
        continue
      }
      if (!touched.includes(advance.thread_id)) error('ADVANCE_NOT_TOUCHED', '被推进的故事线必须在本节拍中出现', ref)
      if (!isText(advance.before_state) || !isText(advance.after_state) ||
          advance.before_state.trim() === advance.after_state.trim()) {
        error('ADVANCE_NO_STATE_CHANGE', '推进记录必须写出可辨认的前后状态变化', ref)
      }
      if (!isText(advance.evidence_ref) || !isText(advance.changed_choice_or_consequence)) {
        error('ADVANCE_EVIDENCE_MISSING', '推进记录必须包含证据和选择/后果变化', ref)
      }
      lastAdvanceOrder.set(advance.thread_id, beat.order)
    }

    if (beat?.hook?.present === true && !isText(beat.hook.question)) {
      error('HOOK_QUESTION_MISSING', 'Hook 标记为存在时必须提出一个明确问题', ref)
    }
    if (beat?.audience_intent?.evidence_status === 'reader_tested' && !isText(beat.audience_intent.evidence_ref)) {
      error('AUDIENCE_TEST_EVIDENCE_MISSING', '标记为 reader_tested 时必须提供可追溯测试证据', ref)
    }

    const interactionIds = Array.isArray(beat?.interaction_ids) ? beat.interaction_ids : []
    if (interactionIds.length > 0) linkedBeatIds.add(ref)
    const beatEdges = interactionIds.map(id => intersectionMap.get(id))
    const connectedThreads = new Set()
    for (let i = 0; i < interactionIds.length; i++) {
      const id = interactionIds[i]
      const edge = beatEdges[i]
      if (!edge) {
        error('BEAT_EDGE_UNKNOWN', \`节拍引用了不存在的交汇边：\${id}\`, ref)
        continue
      }
      connectedThreads.add(edge.from_thread_id)
      connectedThreads.add(edge.to_thread_id)
      if (!touched.includes(edge.from_thread_id) || !touched.includes(edge.to_thread_id)) {
        error('EDGE_ENDPOINT_NOT_TOUCHED', \`交汇边 \${id} 的两端必须出现在 touched_thread_ids 中\`, ref)
      }
    }

    if (touched.length >= 2 && interactionIds.length === 0) {
      warn('CO_PRESENCE_NOT_WEAVING', '多条线同时在场，但没有声明因果交汇；目前只能证明并列，不能证明交织', ref)
    } else if (touched.length >= 2) {
      const unconnected = touched.filter(id => !connectedThreads.has(id))
      if (unconnected.length > 0) {
        warn('CO_PRESENCE_UNLINKED_THREAD', \`本节拍中的部分故事线未连接到任何交汇边：\${unconnected.join(', ')}\`, ref)
      }
    }
    if (advances.length === 0 && !isText(beat?.hold_reason)) {
      warn('BEAT_WITHOUT_ADVANCE', '本节拍没有状态推进；请说明留白、反应、铺垫或氛围的必要性', ref)
    }
    if (beat?.audience_intent?.evidence_status === 'hypothesis') {
      warn('AUDIENCE_INTENT_UNTESTED', '观众体验目前只是创作假设，不能报告为已验证效果', ref)
    }
  }

  const maxOrder = sortedBeats.reduce((max, beat) => Math.max(max, Number(beat?.order) || 0), 0)
  for (const thread of threads) {
    const id = thread.thread_id
    if (!touchedThreadIds.has(id)) {
      if (thread.status === 'active') warn('ACTIVE_THREAD_UNUSED', \`活跃故事线未出现在任何节拍：\${id}\`, id)
      continue
    }
    if (thread.status === 'active' && Number.isInteger(thread.max_dormancy_units)) {
      const last = lastAdvanceOrder.get(id)
      if (last === undefined) {
        warn('ACTIVE_THREAD_NEVER_ADVANCED', \`活跃故事线尚无任何实质推进记录：\${id}\`, id)
      } else if (maxOrder - last > thread.max_dormancy_units) {
        warn('THREAD_DORMANT_TOO_LONG', \`故事线 \${id} 已超过自定义休眠窗口：距最后推进 \${maxOrder - last} 个单位，阈值 \${thread.max_dormancy_units}\`, id)
      }
    }
  }

  const metrics = {
    threadCount: threads.length,
    beatCount: beats.length,
    intersectionCount: intersections.length,
    beatsWithCausalIntersections: linkedBeatIds.size,
    coPresenceOnlyBeats: warnings.filter(x => x.code === 'CO_PRESENCE_NOT_WEAVING').length,
    activeThreads: threads.filter(x => x.status === 'active').length
  }
  return { ok: errors.length === 0, errors, warnings, metrics }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const inputPath = process.argv[2]
  if (!inputPath || inputPath === '--help') {
    console.log('用法：node scripts/story-thread-auditor.mjs <story_thread_ledger.json>')
    process.exitCode = inputPath ? 0 : 2
  } else {
    try {
      const result = auditStoryThreadLedger(JSON.parse(readFileSync(inputPath, 'utf8')))
      console.log(JSON.stringify(result, null, 2))
      if (!result.ok) process.exitCode = 1
    } catch (error) {
      console.error(\`无法读取或解析账本：\${error.message}\`)
      process.exitCode = 2
    }
  }
}

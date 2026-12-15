#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

function validate(plan) {
  const errors = [];
  const need = (ok, message) => { if (!ok) errors.push(message); };
  need(!!plan && typeof plan === 'object', 'plan must be an object');
  if (!plan || typeof plan !== 'object') return errors;
  need(typeof plan.scene_id === 'string' && plan.scene_id.trim().length > 0, 'scene_id is required');
  need(typeof plan.scene_type === 'string' && plan.scene_type.trim().length > 0, 'scene_type is required');
  need(Array.isArray(plan.dialogue_source), 'dialogue_source must be an array');
  need(Array.isArray(plan.dialogue_output), 'dialogue_output must be an array');
  if (Array.isArray(plan.dialogue_source) && Array.isArray(plan.dialogue_output)) {
    need(JSON.stringify(plan.dialogue_source) === JSON.stringify(plan.dialogue_output), 'dialogue_output must exactly preserve dialogue_source and order');
  }
  need(Array.isArray(plan.added_facts) && plan.added_facts.length === 0, 'added_facts must be an empty array');
  need(Array.isArray(plan.characters) && plan.characters.length > 0, 'at least one character is required');
  for (const [i, c] of (plan.characters || []).entries()) {
    for (const key of ['id','goal','obstacle','strategy']) need(typeof c[key] === 'string' && c[key].trim(), `characters[${i}].${key} is required`);
    for (const [j, change] of (c.strategy_changes || []).entries()) {
      need(typeof change.trigger === 'string' && change.trigger.trim(), `characters[${i}].strategy_changes[${j}] requires trigger`);
    }
  }
  need(Array.isArray(plan.beats) && plan.beats.length > 0, 'at least one dramatic beat is required');
  for (const [i, b] of (plan.beats || []).entries()) {
    for (const key of ['id','trigger','intent','landing']) need(typeof b[key] === 'string' && b[key].trim(), `beats[${i}].${key} is required`);
    need(Number.isFinite(b.trigger_index) && Number.isFinite(b.reaction_index), `beats[${i}] requires numeric trigger_index and reaction_index`);
    if (Number.isFinite(b.trigger_index) && Number.isFinite(b.reaction_index)) need(b.reaction_index >= b.trigger_index, `beats[${i}] reaction cannot precede its trigger`);
    need(Array.isArray(b.visible_cues) && b.visible_cues.length >= 1 && b.visible_cues.length <= 3, `beats[${i}] must use 1-3 visible cues`);
    need(b.shot_readability === true, `beats[${i}] visible performance must be readable in the planned shot`);
    for (const [j, r] of (b.listener_reactions || []).entries()) {
      need(Number.isFinite(r.trigger_index) && Number.isFinite(r.reaction_index), `beats[${i}].listener_reactions[${j}] requires trigger/reaction indices`);
      if (Number.isFinite(r.trigger_index) && Number.isFinite(r.reaction_index)) need(r.reaction_index >= r.trigger_index, `beats[${i}].listener_reactions[${j}] reacts before receiving enough information`);
    }
  }
  need(Array.isArray(plan.silences), 'silences must be an array');
  for (const [i, s] of (plan.silences || []).entries()) {
    need(typeof s.trigger === 'string' && s.trigger.trim(), `silences[${i}].trigger is required`);
    need(typeof s.function === 'string' && s.function.trim(), `silences[${i}].function is required`);
    need(s.unresolved === true || (typeof s.end_condition === 'string' && s.end_condition.trim()), `silences[${i}] needs an end_condition or unresolved=true`);
  }
  return errors;
}

const file = process.argv[2] || path.join(__dirname, '..', 'tests', '文戏导演回归样例-V1.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
let failures = 0;
for (const item of data.test_cases || []) {
  const errors = validate(item.plan);
  const actual = errors.length === 0 ? 'PASS' : 'FAIL';
  const ok = actual === item.expected;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${item.id}: expected=${item.expected}, actual=${actual}`);
  if (!ok) {
    failures++;
    for (const error of errors) console.log(`  - ${error}`);
  }
}
const total = (data.test_cases || []).length;
console.log(`\n${total - failures}/${total} expected outcomes matched`);
if (failures) process.exitCode = 1;

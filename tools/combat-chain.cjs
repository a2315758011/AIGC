'use strict';
// Compare the approved requirements with an independent read of the draft.
// Only tracked properties are in scope. Neither pass extracts facts from prose.
const word = x => typeof x === 'string' && x.trim().length > 0;
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const facts = x => record(x) && Object.keys(x).length > 0 &&
  Object.entries(x).every(([k,v]) => word(k) && word(v));

function auditChain(plan, final, fail, review) {
  const c = plan.combat_chain;
  const beats = Array.isArray(plan.beats) ? plan.beats : [];
  const opposing=beats.filter(b=>b?.type==='combat'||b?.confrontation===true||
    b?.source_read?.opposition===true||Array.isArray(b?.features)&&b.features.includes('combat'));
  if (c === undefined) {
    const scenes=new Set();
    const multiple=opposing.some(b=>{
      const key=b.scene_id??plan.scope_ref;
      if(scenes.has(key))return true;
      scenes.add(key);return false;
    });
    if (plan.require_chain || multiple || opposing.some(b=>b?.source_read?.cross_system===true ||
        Array.isArray(b.events)&&b.events.filter(e=>e?.major_change===true).length>1) || beats.some(b => b?.combat_steps !== undefined))
      review('plan','C_MISSING','read the approved source before design');
    return;
  }
  if (!record(c) || !facts(c.initial) || !facts(c.goal) || !Array.isArray(c.steps) ||
      !c.steps.length || !word(c.version)) return fail('plan','C_SCHEMA','version, initial, steps, goal');
  if (c.version !== (plan.scope === 'screenplay' ? plan.version : plan.script_version))
    fail('plan','C_VERSION','source version differs');
  const ids = new Set();
  for (const s of c.steps) {
    if (!record(s) || ![s.id,s.ref,s.actor,s.target,s.rule].every(word) ||
        !facts(s.requires) || !facts(s.changes) || ids.has(s.id))
      return fail('plan','C_STEP','unique id, ref, actor, target, rule, requires, changes');
    ids.add(s.id);
    if (s.rule === '?') review(s.id,'C_RULE','confirm the interaction before choosing effects');
  }

  for(const b of opposing){
    if(!Array.isArray(b.combat_steps)||!b.combat_steps.length){
      if(!word(b.continuation_of)||!ids.has(b.continuation_of))
        review(b.id,'C_UNBOUND','bind a decisive event or an existing continuation');
    }
  }
  // Regress the goal across the last writes. Intermediate conditions also
  // matter when their output is later overwritten (e.g. contact before release).
  const needed = new Map(Object.entries(c.goal));
  for (const s of [...c.steps].reverse()) {
    for (const [k,v] of Object.entries(s.changes)) {
      if (needed.has(k) && needed.get(k) !== v) fail(s.id,'C_REVERSE',k);
      needed.delete(k);
    }
    for (const [k,v] of Object.entries(s.requires)) {
      if (needed.has(k) && needed.get(k) !== v) fail(s.id,'C_REQUIREMENT',k);
      needed.set(k,v);
    }
  }
  for (const [k,v] of needed)
    if (!Object.hasOwn(c.initial,k) || c.initial[k] !== v) fail('initial','C_INITIAL',k);

  // Replay independently from the declared initial facts, never seed with goal.
  const state = new Map(Object.entries(c.initial));
  for (const s of c.steps) {
    for (const [k,v] of Object.entries(s.requires))
      if (state.get(k) !== v) fail(s.id,'C_PRECONDITION',k);
    for (const [k,v] of Object.entries(s.changes)) state.set(k,v);
  }
  for (const [k,v] of Object.entries(c.goal)) if (state.get(k) !== v) fail('goal','C_GOAL',k);

  // One scene event may span several shots. Bind at its decisive beat only.
  let i = 0;
  for (const b of beats) {
    if (b?.combat_steps === undefined) continue;
    if (!Array.isArray(b.combat_steps)) {fail(b.id,'C_BINDING','expected array');continue;}
    const last = new Map();
    for (const actual of b.combat_steps) {
      const s = c.steps[i++];
      if (!s || !record(actual) || s.id !== actual.id) {
        fail(b.id,'C_ORDER','expected '+(s?.id ?? 'end'));continue;
      }
      for (const key of ['actor','target','rule'])
        if (actual[key] !== s[key]) fail(s.id,'C_INTERACTION',key);
      for (const [k,v] of Object.entries(s.changes)) last.set(k,v);
      if (!final) continue;
      if (actual.after === undefined) {review(s.id,'C_READBACK','read final state from draft');continue;}
      if (!facts(actual.after)) {fail(s.id,'C_AFTER','invalid observed state');continue;}
      const keys = new Set([...Object.keys(s.changes),...Object.keys(actual.after)]);
      for (const k of keys)
        if (!Object.hasOwn(s.changes,k) || !Object.hasOwn(actual.after,k) || actual.after[k] !== s.changes[k])
          fail(s.id,'C_AFTER',k);
    }
    for (const [k,v] of last) {
      const track = b.source_read?.state;
      if (record(track) && Object.hasOwn(track,k) && track[k]?.after !== v)
        fail(b.id,'C_STATE',k);
    }
  }
  if (i < c.steps.length) fail('plan','C_COVERAGE',c.steps[i].id);
}
module.exports = {auditChain};

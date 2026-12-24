'use strict';
// Declared, fictional screen performance audit: no inference from script or rendered footage.
const word=x=>typeof x==='string'&&x.trim()!=='';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const ref='docs/知识体系/武戏跨镜演出与声画时序-V1.md';
const active=p=>p.require_staging===true||p.staging!==undefined;
function audit(p,fail,review){
  if(!active(p))return {status:'NOT_APPLICABLE'};
  const s=p.staging;
  if(!obj(s)){review('staging','S_MISSING','complex performance requires an event timeline');return {status:'REVIEW'};}
  let n=0,r=0;
  const err=(c,d)=>{n++;fail('staging',c,d);},wait=(c,d)=>{r++;review('staging',c,d);};
  const result=()=>({status:n?'BLOCKED':r?'REVIEW':'TEXT_LINKED',events:s.events?.length||0});
  if(!word(s.version)||s.version!==p.script_version)err('S_VERSION','script version mismatch');
  if(!Number.isSafeInteger(s.fps)||s.fps<=0||!word(s.fps_basis))wait('S_FPS','confirm or label planned frame rate');
  if(!Array.isArray(s.shots)||!Array.isArray(s.events)||!Array.isArray(s.cues)||!obj(s.initial)){
    err('S_FORMAT','shots/events/cues/initial required');return result();
  }
  const shots=new Map(),events=new Map(),stepIds=new Set(),lanes=new Map();
  const steps=new Map((Array.isArray(p.combat_chain?.steps)?p.combat_chain.steps:[]).map(x=>[x?.id,x]));
  const beats=Array.isArray(p.beats)?p.beats:[];
  const sourceShots=Array.isArray(p.shot_ids)?p.shot_ids:[];
  let end=0;
  for(const [i,x] of s.shots.entries()){
    if(!obj(x)||!word(x.id)||shots.has(x.id)||x.id!==sourceShots[i]||
       !integer(x.start)||!integer(x.end)||x.start!==end||x.end<=x.start||typeof x.single_take!=='boolean'){
      err('S_SHOT','invalid, noncontiguous or out of order shot '+i);continue;
    }
    shots.set(x.id,x);end=x.end;
  }
  if(shots.size!==sourceShots.length||!shots.size)err('S_SHOT','shot coverage mismatch');
  for(const e of s.events){
    if(!obj(e)||!word(e.id)||events.has(e.id)||!word(e.source_ref)||!Array.isArray(e.step_ids)||
      !e.step_ids.length){err('S_EVENT','invalid event or source link');continue;}
    for(const id of e.step_ids){
      if(!steps.has(id)||stepIds.has(id))err('S_STEP','missing or repeated step '+id);
      stepIds.add(id);
    }
    events.set(e.id,{...e,triggers:[],cues:[]});
  }
  for(const id of steps.keys())if(!stepIds.has(id))err('S_STEP','uncovered step '+id);
  if(!events.size)err('S_EVENT','no event timeline');
  let start=-1;
  const state=new Map(Object.entries(s.initial));
  for(const [k,v] of state)if(!word(k)||!word(v))err('S_STATE','invalid initial slot');
  // State changes commit at cue end; another cue can use the new state only after that point.
  const outstanding=[];
  const flush=t=>{
    outstanding.sort((a,b)=>a.end-b.end);
    while(outstanding.length&&outstanding[0].end<=t){
      const x=outstanding.shift();for(const [k,v] of Object.entries(x.changes))state.set(k,v.after);
    }
  };
  for(const [i,c] of s.cues.entries()){
    if(!obj(c)){err('S_CUE','not a cue');continue;}
    const shot=shots.get(c.shot),event=events.get(c.event);
    if(!shot||!event||!['setup','trigger','continue','reaction','after'].includes(c.phase)||
       !word(c.lane)||!integer(c.start)||!integer(c.end)||c.start<start||c.start<shot.start||c.end>shot.end||c.end<=c.start){
      err('S_CUE','invalid cue, shot bounds or chronological order '+i);continue;
    }
    start=c.start;flush(start);
    if(!integer(c.min_frames)||c.min_frames===0||!word(c.budget_basis))wait('S_BUDGET','missing estimated budget '+i);
    else if(c.end-c.start<c.min_frames)err('S_BUDGET','cue exceeds declared budget '+i);
    if((lanes.get(c.lane)??-1)>c.start)err('S_LANE','overlap in exclusive lane '+c.lane);
    lanes.set(c.lane,c.end);
    if(c.cut===true&&c.start!==shot.start)err('S_CUT','cut inside continuous shot '+c.shot);
    if(!word(c.evidence)||!word(c.why)||!beats.some(b=>b?.shot_ids?.includes(c.shot)&&word(b.observable_evidence)&&b.observable_evidence.includes(c.evidence)))
      wait('S_READBACK','locate actual evidence in shot '+c.shot);
    event.cues.push(c);
    if(c.phase==='trigger')event.triggers.push(c);
    const requires=c.requires===undefined?{}:c.requires,changes=c.changes===undefined?{}:c.changes;
    if(!obj(requires)||!obj(changes)){err('S_STATE','invalid cue state maps');continue;}
    const keys=new Set([...Object.keys(requires),...Object.keys(changes)]);
    for(const k of keys){
      if(outstanding.some(x=>Object.hasOwn(x.changes,k)))err('S_SLOT_BUSY','pending overlapping slot '+k);
      if(!state.has(k))wait('S_STATE_UNKNOWN','unknown slot '+k);
      if(Object.hasOwn(requires,k)&&(!word(requires[k])||state.has(k)&&requires[k]!==state.get(k)))
        err('S_STATE','incompatible slot '+k);
      if(Object.hasOwn(changes,k)){
        const v=changes[k];
        if(!obj(v)||!word(v.before)||!word(v.after)||state.has(k)&&v.before!==state.get(k))
          err('S_STATE','slot reset '+k);
      }
    }
    if(Object.keys(changes).every(k=>obj(changes[k])&&word(changes[k].after))&&Object.keys(changes).length)
      outstanding.push({end:c.end,changes});
  }
  for(const e of events.values()){
    if(e.triggers.length!==1){err('S_TRIGGER','event must trigger once '+e.id);continue;}
    const t=e.triggers[0];
    // Every step must have a decisive cue in one of its declared beat shots.
    for(const id of e.step_ids)if(!beats.some(b=>b?.shot_ids?.includes(t.shot)&&b.combat_steps?.some(x=>x.id===id)))
      err('S_TRIGGER_SHOT','wrong decisive shot for '+id);
    for(const c of e.cues){
      if(c.phase==='setup'&&c.end>t.start)err('S_CAUSE','setup after trigger '+e.id);
      if(['continue','reaction','after'].includes(c.phase)&&c.start<t.start)err('S_CAUSE','effect before cause '+e.id);
    }
  }
  return result();
}
module.exports={audit,active,ref};

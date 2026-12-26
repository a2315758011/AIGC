'use strict';
// Declared visual evidence, not automatic analysis of footage or real choreography.
const data=require('../docs/知识体系/武戏机位决策目录-V1.json');
const ref='docs/知识体系/武戏机位与构图决策-V1.md';
const dataRef='docs/知识体系/武戏机位决策目录-V1.json';
const word=x=>typeof x==='string'&&x.trim()!=='';
const valid=new Set([...data.modes,...data.techniques].flatMap(x=>[...x.requires,...x.forbids]));
const active=p=>p.require_camera_choice===true||p.beats?.some?.(b=>b?.camera_choices!==undefined);
const combat=b=>b.type==='combat'||b.features?.includes?.('combat')||b.source_read?.opposition===true;
const filter=(rows,s)=>rows.filter(x=>x.requires.every(t=>s.has(t))&&!x.forbids.some(t=>s.has(t)));
function candidates(signals){
 const s=new Set(signals);
 const modes=filter(data.modes,s);
 const techniques=filter(data.techniques,s).filter(t=>modes.some(m=>t.modes.includes(m.id)));
 return {modes,techniques};
}
function audit(p,final,fail,review){
 if(!active(p))return [];
 const rows=[];
 for(const b of Array.isArray(p.beats)?p.beats:[]){
  if(!b||!combat(b))continue;
  const where='camera:'+b.id,err=(c,d)=>fail(where,c,d),wait=(c,d)=>review(where,c,d);
  if(!Array.isArray(b.camera_choices)||!b.camera_choices.length){
    wait('CAM_MISSING','declare shot-level visual evidence');continue;
  }
  const remaining=new Set(b.shot_ids||[]);
  for(const x of b.camera_choices){
    if(!x||!remaining.delete(x.shot)){err('CAM_SHOT','duplicate or unknown shot');continue;}
    if(!word(x.goal)||!word(x.source_ref)||!Array.isArray(x.signals)||x.signals.some(t=>!valid.has(t))||new Set(x.signals).size!==x.signals.length){
      err('CAM_INPUT','goal, source, unique known labels');continue;
    }
    const s=new Set(x.signals);
    if(s.has('critical_occluded')&&(s.has('frame_clear')||s.has('critical_pose_readable'))){
      err('CAM_CONFLICT','critical evidence cannot be both obscured and readable');continue;
    }
    const c=candidates(x.signals),ids=c.modes.map(m=>m.id),row={beat:b.id,shot:x.shot,goal:x.goal,
      candidate_modes:c.modes,candidate_techniques:c.techniques,status:ids.length?'CANDIDATES':'REVIEW'};
    rows.push(row);
    if(!ids.length){wait('CAM_NO_MODE','reframe or resolve missing visual prerequisites');continue;}
    if(!final)continue;
    if(!word(x.chosen_mode)||!word(x.reason)||!word(x.alternative)){wait('CAM_DECISION','compare fixed with an alternative; select with reason');continue;}
    if(!ids.includes(x.chosen_mode)){err('CAM_MODE','chosen mode lacks applicable evidence');continue;}
    if(!word(x.evidence)||!word(b.observable_evidence)||!b.observable_evidence.includes(x.evidence)){
      wait('CAM_READBACK','locate actual shot evidence');continue;
    }
    if(!Array.isArray(x.techniques)){wait('CAM_TECHNIQUES','choose or skip appropriate techniques');continue;}
    if(!x.techniques.length&&!word(x.skip_reason)){wait('CAM_SKIP','explain why none needed');continue;}
    const used=new Set();
    for(const t of x.techniques){
      if(!t||used.has(t.id)||!c.techniques.some(k=>k.id===t.id&&k.modes.includes(x.chosen_mode))){
        err('CAM_TECHNIQUE','ineligible, duplicate or incompatible technique');continue;
      }
      used.add(t.id);
      if(!word(t.reason)||!word(t.evidence)||!b.observable_evidence.includes(t.evidence))wait('CAM_READBACK','technique evidence missing');
    }
    // Cut INTO a shot may be legitimate. The staging checker still owns internal cuts;
    // first shot cannot be a new cut within this declared scene.
    if(x.chosen_mode==='cut_to_locked'&&p.shot_ids?.[0]===x.shot&&!word(x.prior_shot_ref))wait('CAM_CUT','identify prior shot outside declared sequence');
    if(x.chosen_mode==='moving'&&!b.features?.includes?.('camera_motion'))err('CAM_ROUTE','moving requires the existing camera_motion route');
    const view=b.views?.find?.(v=>v.shot_id===x.shot);
    if(['locked','cut_to_locked'].includes(x.chosen_mode)&&view?.move&&!(view.move==='固定'||view.move==='锁定'||view.move==='locked'||view.move==='static'))wait('CAM_VIEW','verify declared view motion agrees with locked shot');
    row.status='DECLARED_LINK';row.mode=x.chosen_mode;row.techniques=[...used];
  }
  if(remaining.size)wait('CAM_COVERAGE','uncovered shots '+[...remaining].join(','));
 }
 return rows;
}
module.exports={active,audit,candidates,ref,dataRef,valid};

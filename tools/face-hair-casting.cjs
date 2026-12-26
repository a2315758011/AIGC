'use strict';
// Declared casting design checks; not face detection, geometry measurement or a beauty score.
const ref='docs/知识体系/人物脸型发型与美型选角依赖-V1.md';
const research='docs/Deepresearch/女频人物脸型与发型设计及观众反馈研究-V1.md';
const signals=['appeal_casting','face_redesign','hair_redesign','candidate_lineup'];
const face=['length','width','forehead','cheek','jaw','chin','eye','brow','nose','mouth'];
const hair=['hairline','part','outline','fringe','sides','nape','flow'];
const word=x=>typeof x==='string'&&x.trim()!=='';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canon=x=>x.trim().replace(/\s+/g,'').toLowerCase();
const signature=(x,keys)=>keys.map(k=>canon(x[k])).join('|');
const applicable=a=>a.kind==='character'&&a.signals.some(s=>signals.includes(s));
function audit(a,final,fail,wait,delivery){
  if(!applicable(a))return {status:'NOT_APPLICABLE'};
  const h=a.face_hair;let e=0,r=0;
  const err=(code,detail)=>{e++;fail(a.id,code,detail);},pending=(code,detail)=>{r++;wait(a.id,code,detail);};
  const result=()=>({status:e?'BLOCKED':r?'REVIEW':'DECLARED_ONLY',reference:ref,research,visual_validation:'NOT_RUN_BY_TOOL'});
  if(!final&&h===undefined)return {status:'DESIGN_REQUIRED',reference:ref,research,visual_validation:'NOT_RUN_BY_TOOL'};
  if(!obj(h)){pending('FH_MISSING','design face and hair before final');return result();}
  if(!Number.isSafeInteger(h.requested_count)||h.requested_count<1||!['both','face_only','hair_only'].includes(h.variation)){
    err('FH_SCOPE','requested_count and variation required');return result();
  }
  if(!Array.isArray(h.profiles)||h.profiles.length!==h.requested_count){
    pending('FH_COUNT','candidate count disagrees with request');return result();
  }
  const ids=new Set(),faces=new Set(),hairs=new Set();
  const faceStructure=['length','width','forehead','cheek','jaw','chin'];
  const hairStructure=['part','outline','fringe','sides','nape'];
  const fs=new Set(),hs=new Set();
  for(const p of h.profiles){
    if(!obj(p)||!word(p.id)||ids.has(p.id)||!word(p.aura)||!obj(p.face)||!obj(p.hair)||face.some(k=>!word(p.face[k]))||hair.some(k=>!word(p.hair[k]))){
      err('FH_PROFILE','missing or duplicate profile, face or hair structure');continue;
    }
    ids.add(p.id);
    faces.add(signature(p.face,face));hairs.add(signature(p.hair,hair));
    fs.add(signature(p.face,faceStructure));hs.add(signature(p.hair,hairStructure));
  }
  if(h.requested_count>1&&ids.size===h.requested_count){
    if(['both','face_only'].includes(h.variation)&&fs.size<h.requested_count)
      pending('FH_FACE_REPEAT','declared bone/outline combination repeats; visually compare, do not change just features or accessories');
    if(['both','hair_only'].includes(h.variation)&&hs.size<h.requested_count)
      pending('FH_HAIR_REPEAT','declared hair construction repeats; do not rely on color or accessory variation');
    if(h.variation==='hair_only'&&faces.size!==1)err('FH_FACE_DRIFT','hair-only request must preserve the face');
    if(h.variation==='face_only'&&hairs.size!==1)err('FH_HAIR_DRIFT','face-only request must preserve the hair');
    const cmp=h.compare;
    if(!obj(cmp)||!['independent','existing_refs'].includes(cmp.method)||
       ['view','lighting','scale','wardrobe','expression'].some(k=>!word(cmp[k])))
      pending('FH_COMPARE','same-condition independent comparison required');
  }
  // Actual-art review records are separate from prompt labels. The caller must visually
  // group the finished candidates, including duplicates reported by the user. No computer vision.
  if(final&&delivery==='image'&&h.requested_count>1&&ids.size===h.requested_count){
    const v=h.visual_compare;
    if(!obj(v)||v.status!=='reviewed'||!word(v.reviewer)||!word(v.board_ref)||v.board_ref!==a.image_review?.ref||!Array.isArray(v.rows)||v.rows.length!==h.requested_count){
      pending('FH_ACTUAL_COMPARE','review all actual images on the same version, not only prompt profiles');
    }else{
      const seen=new Set(), images=new Set(), groups={face:new Map(),hair:new Map()};
      for(const row of v.rows){
        if(!obj(row)||!ids.has(row.id)||seen.has(row.id)||!word(row.image_ref)||!word(row.face_group)||!word(row.hair_group)||!word(row.face_evidence)||!word(row.hair_evidence)){
          err('FH_ACTUAL_ROW','each actual candidate needs an ID, image reference and evidence for both visual groups');continue;
        }
        if(images.has(row.image_ref))err('FH_ACTUAL_IMAGE_REPEAT','the same actual image/cell was recorded twice');
        seen.add(row.id);images.add(row.image_ref);
        for(const dim of ['face','hair']){
          const g=canon(row[dim+'_group']);
          if(!groups[dim].has(g))groups[dim].set(g,[]);
          groups[dim].get(g).push(row.id);
        }
      }
      if(seen.size===ids.size){
        for(const dim of ['face','hair']){
          const changed=h.variation==='both'||h.variation===dim+'_only';
          if(changed){
            const repeated=[...groups[dim].values()].filter(g=>g.length>1);
            if(repeated.length)pending('FH_ACTUAL_'+dim.toUpperCase()+'_REPEAT',repeated.map(g=>g.join(',')).join('; ')+' visually repeat, return to the earliest design variable');
          }else if(groups[dim].size!==1){
            pending('FH_ACTUAL_'+dim.toUpperCase()+'_DRIFT','the preserved visual feature drifted in actual images');
          }
        }
      }
      if(v.user_repeats!==undefined){
        if(!Array.isArray(v.user_repeats)||v.user_repeats.some(g=>!obj(g)||!['face','hair'].includes(g.dimension)||!Array.isArray(g.ids)||g.ids.length<2||new Set(g.ids).size!==g.ids.length||g.ids.some(id=>!ids.has(id))||!word(g.evidence))){
          err('FH_FEEDBACK_FORMAT','user-reported repeats must reference this board and valid candidate IDs');
        }else for(const g of v.user_repeats){
          if(h.variation==='both'||h.variation===g.dimension+'_only')
            pending('FH_USER_REPEAT',g.dimension+': '+g.ids.join(',')+' – confirmed user-observed similarity; cannot claim fully distinct');
        }
      }
    }
  }
  if(h.selected_id!==undefined&&!ids.has(h.selected_id))err('FH_SELECTION','unknown selected candidate');
  if(h.claimed_master===true){
    if(!ids.has(h.selected_id)||!word(h.approval_ref))pending('FH_APPROVAL','selection and user approval evidence required');
    if(a.image_review?.status!=='reviewed')pending('FH_VISUAL','actual image review declaration required');
  }
  return result();
}
module.exports={audit,applicable,ref,research,face,hair};

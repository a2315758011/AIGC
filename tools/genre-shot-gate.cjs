// Declared fictional visual-event contract only. No natural-language inference, real-world combat or 3D simulation.
const fs=require('node:fs');
const filled=s=>typeof s==='string'&&s.trim().length>0;
function audit(p){
 if(!p||!['script','storyboard','video','assets'].includes(p.scope))return {status:'BLOCKED',errors:['SCOPE']};
 if(p.scope==='assets')return {status:'NOT_APPLICABLE',errors:[]};
 const errors=[],pending=[],need=(ok,e)=>{if(!ok)errors.push(e);};
 need(filled(p.script_version),'VERSION');
 const items=Array.isArray(p.beats)?p.beats:[];
 need(items.length>0,'BEATS');
 const ids=new Set();
 for(const b of items){
  const l='BEAT:'+(b?.id||'?');
  if(!b||!filled(b.id)||ids.has(b.id)){errors.push(l+':ID');continue;}ids.add(b.id);
  need(filled(b.source_ref)&&filled(b.genre)&&filled(b.medium)&&filled(b.promise),l+':GENRE_FIELDS');
  need(['confirmed','inferred','unknown','conflict'].includes(b.genre_status)&&filled(b.genre_evidence),l+':GENRE_EVIDENCE');
  need(typeof b.genre_sensitive==='boolean'&&typeof b.supernatural==='boolean'&&typeof b.interaction==='boolean',l+':FLAGS');
  if(b.genre_sensitive&&['unknown','conflict'].includes(b.genre_status))pending.push(l+':GENRE_REVIEW');
  need(filled(b.world_rule)&&filled(b.expression)&&filled(b.exclusions),l+':VISUAL_CONTRACT');
  if(b.supernatural)need(filled(b.mechanism_evidence),l+':MECHANISM');
  if(!b.supernatural)need(!b.magical_overlay_added,l+':UNFOUNDED_MAGIC');
  if(!b.supernatural||!b.interaction){need(b.clash==null,l+':UNTRIGGERED_CLASH');continue;}
  const c=b.clash||{};
  need(filled(c.event_ref)&&filled(c.source_a)&&filled(c.source_b)&&c.source_a!==c.source_b,l+':SOURCES');
  need(filled(c.before_a)&&filled(c.before_b)&&filled(c.approach),l+':PRE_STATE');
  need(['tip_leading_direct','arc','sweep','static','remote','other'].includes(c.motion_type),l+':MOTION');
  if(p.scope!=='script'){
   need(filled(c.world_path)&&filled(c.orientation_evidence),l+':ORIENTATION_EVIDENCE');
   if(c.motion_type==='tip_leading_direct')need(c.visual_orientation==='tip_toward_target',l+':TIP_DIRECTION');
   if(c.motion_type!=='tip_leading_direct')need(filled(c.orientation_reason),l+':OTHER_ORIENTATION');
   need(typeof c.camera_reprojected==='boolean',l+':PROJECTION_STATUS');
   if(c.camera_changed===true&&!c.camera_reprojected)pending.push(l+':PROJECTION_REVIEW');
  }
  need(['contact','remote','miss','unknown'].includes(c.contact),l+':CONTACT');
  if(c.contact==='unknown')pending.push(l+':CONTACT_REVIEW');
  if(c.contact==='contact')need(filled(c.contact_evidence),l+':CONTACT_PROOF');
  if(c.contact==='remote')need(filled(c.remote_rule),l+':REMOTE_RULE');
  need(['blocked','deflected','caught','destroyed','absorbed','miss','continuous','other','unknown'].includes(c.outcome),l+':OUTCOME');
  if(c.outcome==='unknown')pending.push(l+':RESULT_REVIEW');
  if(c.contact==='miss')need(c.outcome==='miss'&&!c.contact_feedback,l+':MISS_FALSE_HIT');
  if(c.outcome==='destroyed')need(c.contact==='contact'||c.contact==='remote',l+':DESTRUCTION_CAUSE');
  if(c.outcome==='destroyed')need(filled(c.destruction_evidence)&&['a','b','both'].includes(c.destroyed),l+':DESTRUCTION_STATE');
  for(const side of ['a','b']){
   const f=c['feedback_'+side];
   need(f&&['changed','stable','unknown'].includes(f.state)&&filled(f.evidence)&&filled(f.end_state),l+':FEEDBACK_'+side);
   if(f?.state==='unknown')pending.push(l+':FEEDBACK_REVIEW_'+side);
   if(c.outcome==='destroyed'&&[side,'both'].includes(c.destroyed))need(f?.state==='changed'&&f.destroyed===true,l+':DESTROYED_RESETS_'+side);
  }
  need(filled(c.control_feedback)&&filled(c.energy_feedback)&&filled(c.next_state),l+':TAIL');
  if(p.scope!=='script'){
   need(filled(c.environment_feedback)&&filled(c.sound_feedback)&&filled(c.visual_readability),l+':AV_FEEDBACK');
   if(c.contact==='miss')need(!c.contact_sound,l+':MISS_FALSE_SOUND');
  }
 }
 return {status:errors.length?'BLOCKED':pending.length?'REVIEW':'CONTRACT_OK',errors,pending};
}
module.exports={audit};
if(require.main===module){const r=audit(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(r,null,2));if(r.status==='BLOCKED')process.exitCode=1;else if(r.status==='REVIEW')process.exitCode=2;}

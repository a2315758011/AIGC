'use strict';
// Four-view environment declaration gate; no image/camera geometry analysis.
const word=x=>typeof x==='string'&&!!x.trim();
const uniq=a=>new Set(a).size===a.length;
const arr=a=>Array.isArray(a)&&a.every(word)&&uniq(a);
const ids=['V01','V02','V03','V04'];
const roles=new Set(['overall','reverse','route','zone','detail','connection','side','height']);
function audit(p){
 const errors=[],pending=[],bad=m=>errors.push(m),wait=m=>pending.push(m);
 const result=()=>({status:errors.length?'BLOCKED':pending.length?'REVIEW':p?.delivery==='images'?'DECLARATIONS_OK':'PLAN_OK',errors,pending,visual_validation:'NOT_RUN_BY_TOOL'});
 if(!p||!['plan','images'].includes(p.delivery)||p.layout!=='2x2'||!['scene_id','scene_name','version','state','source_ref'].every(k=>word(p[k]))||
 !Array.isArray(p.anchors)||!arr(p.required_anchors)||!p.required_anchors.length||!Array.isArray(p.views)||p.views.length!==4){bad('need named/versioned scene, required anchors, 2x2 and four views');return result();}
 const anchor=new Set();
 for(const a of p.anchors){if(!a||!word(a.id)||!word(a.name)||anchor.has(a.id))bad('invalid/duplicate anchor');else anchor.add(a.id);}
 for(const k of p.required_anchors)if(!anchor.has(k))bad('unknown required anchor '+k);
 if(p.blocking_unknowns!==undefined){if(!arr(p.blocking_unknowns))bad('invalid blocking_unknowns');else for(const x of p.blocking_unknowns)wait(x);}
 const seen=new Set(),cams=new Set(),refs=new Set(),claims=new Map(),plan=new Map();
 for(const v of p.views){
  if(!v||!ids.includes(v.view_id)||seen.has(v.view_id)||v.scene_id!==p.scene_id||v.version!==p.version||v.state!==p.state||!word(v.camera)||cams.has(v.camera)||!word(v.purpose)||!roles.has(v.role)||v.empty_scene!==true||!arr(v.covers)||!v.covers.length){
   bad('invalid/duplicate/mismatched scene, view, camera or purpose');continue;
  }
  seen.add(v.view_id);cams.add(v.camera);
  if(v.view_id==='V01'&&v.role!=='overall')bad('V01 must establish overall space');
  if(v.covers.some(x=>!anchor.has(x)))bad(v.view_id+' unknown planned anchor');
  plan.set(v.view_id,new Set(v.covers));
  if(p.delivery==='images'){
   if(!word(v.image_ref)||refs.has(v.image_ref)){bad(v.view_id+' needs independent unique image ref');continue;}
   refs.add(v.image_ref);
   const r=v.visual_review;
   if(!r||!word(r.evidence)||!arr(r.visible_anchors)||!r.visible_anchors.length){wait(v.view_id+' independent visible evidence missing');continue;}
   if(r.visible_anchors.some(x=>!anchor.has(x)))bad(v.view_id+' unknown observed anchor');
   for(const x of v.covers)if(!r.visible_anchors.includes(x))wait(v.view_id+' planned anchor not visible: '+x);
   claims.set(v.view_id,new Set(r.visible_anchors));
  }
 }
 if(seen.size!==4)bad('must cover V01-V04 exactly');
 const check=(map,label)=>{
  const all=new Set([...map.values()].flatMap(v=>[...v]));
  for(const a of p.required_anchors)if(!all.has(a))wait(label+' missing required evidence: '+a);
  if(map.size!==4)return;
  const pendingViews=new Set(ids.slice(1)),connected=new Set(['V01']);let changed=true;
  while(changed){changed=false;for(const id of [...pendingViews])if([...connected].some(c=>[...map.get(id)].some(a=>map.get(c).has(a)))){
    connected.add(id);pendingViews.delete(id);changed=true;
  }}
  for(const id of pendingViews){const v=p.views.find(x=>x.view_id===id);if(!word(p.geometry_ref)||!word(v?.geometry_evidence))wait(label+' disconnected view: '+id);}
 };
 check(plan,'plan');
 if(p.delivery==='images'){
  if(!word(p.sheet_ref)||refs.has(p.sheet_ref))bad('sheet ref must differ from individual files');
  check(claims,'observed');
 }
 return result();
}
module.exports={audit};
if(require.main===module){try{const r=audit(JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(r,null,2));if(r.status==='BLOCKED')process.exitCode=1;else if(r.status==='REVIEW')process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}}

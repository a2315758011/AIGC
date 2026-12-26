'use strict';
// Declared requirements -> asset design card dependencies. No image generation/vision.
const D=require('../docs/知识体系/资产设计决策目录-V1.json');
const casting=require('./face-hair-casting.cjs');
const cards=new Map(D.cards.map(c=>[c.id,c])),signals=new Set(D.cards.flatMap(c=>c.signals));
const word=x=>typeof x==='string'&&x.trim()!=='';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const scopes=['assets','script','screenplay','novel','storyboard','video','postproduction','layout','research','previs'];
const output=(errors,pending,items)=>({status:errors.length?'BLOCKED':pending.length?'REVIEW':'CONTRACT_OK',errors,pending,items,visual_validation:'NOT_RUN_BY_TOOL'});
function resolve(a){
 const selected=new Set(['art_direction','asset_identity',...D.base_by_kind[a.kind]]);
 for(const c of cards.values())if(c.kinds.includes(a.kind)&&c.media.includes(a.medium)&&c.signals.some(t=>a.signals.includes(t)))selected.add(c.id);
 // Costume color is a specific intersection, not a new default for all palettes.
 if((a.kind==='costume'||(['character','creature'].includes(a.kind)&&a.signals.includes('wardrobe')))&&a.signals.includes('palette'))selected.add('costume_palette');
 const result=[],done=new Set(),stack=new Set();
 function visit(id){
  if(done.has(id))return;
  if(stack.has(id))throw Error('cycle '+id);
  const c=cards.get(id);if(!c)throw Error('unknown dependency '+id);
  stack.add(id);c.depends.forEach(visit);stack.delete(id);done.add(id);result.push(c);
 }
 selected.forEach(visit);return result;
}
function audit(plan,final=false){
 const errors=[],pending=[],items=[];const fail=(asset,code,detail)=>errors.push({asset,code,detail}),wait=(asset,code,detail)=>pending.push({asset,code,detail});
 if(!obj(plan)||!scopes.includes(plan.scope)){fail('plan','A_SCOPE','unknown scope');return output(errors,pending,items);}
 if(plan.scope!=='assets')return {...output(errors,pending,items),status:'NOT_APPLICABLE'};
 if(!word(plan.version)||!['prompt','image'].includes(plan.delivery)||!Array.isArray(plan.assets)||!plan.assets.length){
  fail('plan','A_INPUT','version, delivery and assets required');return output(errors,pending,items);
 }
 const ids=new Set();
 for(const a of plan.assets){
  if(!obj(a)||!word(a.id)||ids.has(a.id)||!D.kinds.includes(a.kind)||!D.media.includes(a.medium)||!word(a.source_ref)||!word(a.purpose)||!Array.isArray(a.signals)||new Set(a.signals).size!==a.signals.length||a.signals.some(t=>!signals.has(t))){
   fail(a?.id||'?', 'A_ASSET','invalid/duplicate identity, medium, evidence or labels');continue;
  }
  ids.add(a.id);
  for(const t of a.signals)if(!D.cards.some(c=>c.kinds.includes(a.kind)&&c.media.includes(a.medium)&&c.signals.includes(t)))
    fail(a.id,'A_LABEL_SCOPE','label has no applicable card: '+t);
  if(a.unknowns!==undefined){
   if(!Array.isArray(a.unknowns)||a.unknowns.some(x=>!obj(x)||!word(x.detail)||typeof x.blocking!=='boolean'))fail(a.id,'A_UNKNOWN_FORMAT','unknowns require detail and blocking');
   else for(const x of a.unknowns)if(x.blocking)wait(a.id,'A_UNKNOWN',x.detail);
  }
  const chosen=resolve(a);
  const row={asset:a.id,source_ref:a.source_ref,cards:chosen.map(c=>({id:c.id,terms:c.terms,output:c.output,check:c.check,exclude:c.exclude,sources:c.sources,rating:c.rating,depends:c.depends,specialized_reference:c.specialized_reference,specialized_research:c.specialized_research})),read_only_source:D.source};
  items.push(row);
  if(casting.applicable(a))row.face_hair=casting.audit(a,final,fail,wait,plan.delivery);
  if(!final)continue;
  if(!Array.isArray(a.results)){wait(a.id,'A_RESULT','missing card readback');continue;}
  const remaining=new Set(chosen.map(c=>c.id));
  for(const r of a.results){
   if(!obj(r)||!remaining.delete(r.id)){fail(a.id,'A_WRONG_CARD','unknown, extra or duplicate card');continue;}
   if(!word(r.evidence)||!word(r.output_ref))wait(a.id,'A_EVIDENCE','missing readback '+r.id);
  }
  if(remaining.size)wait(a.id,'A_COVERAGE',[...remaining].join(','));
  if(plan.delivery==='image'){
   const im=a.image_review;
   if(!obj(im)||im.status!=='reviewed'||!word(im.ref)||!word(im.evidence))wait(a.id,'A_IMAGE','actual image review missing');
   row.image_review_status=im?.status==='reviewed'?'DECLARED_ONLY':'NOT_RUN';
  }
 }
 const out=output(errors,pending,items);
 if(!final&&out.status==='CONTRACT_OK')out.status='ROUTE_CANDIDATES';
 return out;
}
module.exports={audit,resolve,D};
if(require.main===module){
 const fs=require('node:fs'),p=process.argv;
 try{
  const route=p[2]==='--route';
  const r=audit(JSON.parse(fs.readFileSync(p[route?3:2],'utf8')),!route);console.log(JSON.stringify(r,null,2));
  if(r.status==='BLOCKED')process.exitCode=1;else if(r.status==='REVIEW')process.exitCode=2;
 }catch(e){console.error(e.message);process.exitCode=1;}
}

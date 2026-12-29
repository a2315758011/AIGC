'use strict';
// Optional declared decision contract. No NLP, image or audience quality assessment.
const fs=require('node:fs');
const DOC='docs/知识体系/商业视觉创意增强与按需调用-V1.md';
const scopes=['idea','script','storyboard','shot','video','review','assets','layout'];
const eligible=new Set(['idea','script','storyboard','shot','video','review']);
const methods=new Set(Array.from({length:12},(_,i)=>'VC'+String(i+1).padStart(2,'0')));
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
function route(p){
  if(!p||!scopes.includes(p.scope)) return 'BLOCKED';
  if(!eligible.has(p.scope)||p.disabled===true||p.style_conflict===true) return 'OFF';
  if(p.explicit===true) return 'ON';
  if(p.creative_permission===true&&nonempty(p.gap)) return 'ON';
  return 'OFF';
}
function audit(p){
  const decision=route(p), errors=[];
  const add=x=>errors.push(x);
  const d=p?.design;
  if(decision==='BLOCKED') add('C_SCOPE');
  if(decision==='OFF'&&d!==undefined&&d!==null) add('C_DISABLED_DESIGN');
  if(decision==='ON'){
    if(!d||typeof d!=='object'||Array.isArray(d))add('C_DESIGN');
    else {
      for(const k of ['source_ref','viewer_goal','plain','alternative','gain','entry','change','exit','fallback'])
        if(!nonempty(d[k]))add('C_FIELD:'+k);
      if(!methods.has(d.primary))add('C_METHOD');
      if(d.support!==undefined&&(!methods.has(d.support)||d.support===d.primary))add('C_SUPPORT');
      if(!['restrained','moderate','high_concept'].includes(d.intensity))add('C_INTENSITY');
      if(!['diegetic','subjective','symbolic'].includes(d.layer))add('C_LAYER');
      if(d.layer!=='diegetic'&&!nonempty(d.return_anchor))add('C_RETURN');
      if(d.facts_preserved!==true)add('C_FACTS');
      if(d.scope_expanded!==false)add('C_SCOPE_EXPANSION');
      if(p.scope==='review'&&d.proposed_only!==true)add('C_REVIEW_ONLY');
      if(d.claims_verified!==true&&d.claims_verified!=='not_applicable')add('C_CLAIMS');
      if(d.brand_assets_protected!==true&&d.brand_assets_protected!=='not_applicable')add('C_BRAND');
      if(d.independent_review!=='NOT_RUN'&&d.independent_review!=='DECLARED')add('C_REVIEW_STATE');
    }
  }
  return {status:errors.length?'BLOCKED':decision==='OFF'?'OFF':'CONTRACT_OK',decision,errors,routes:decision==='ON'?[DOC]:[],actual_visual:'NOT_RUN_BY_TOOL',audience_test:'NOT_RUN_BY_TOOL'};
}
module.exports={route,audit};
if(require.main===module){try{const p=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const r=audit(p);console.log(JSON.stringify(r,null,2));process.exitCode=r.errors.length?1:0;}catch(e){console.error(e.message);process.exitCode=1;}}

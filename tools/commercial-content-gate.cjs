'use strict';
// Declaration-only gate; does not judge actual copy, law, image truth or conversion.
const fs=require('node:fs');
const DOC='docs/剧本研发/商业内容创作与门店获客依赖-V1.md';
const scopes=['idea','script','review','assets','storyboard','video','layout','research'];
const purposes=['awareness','understanding','trust','lead','booking','redemption','purchase','series','education'];
const modes=['MC01','MC02','MC03','MC04','MC05','MC06'];
const str=x=>typeof x==='string'&&x.trim().length>0;
const list=x=>Array.isArray(x)&&x.length>0;
function audit(p){
  if(!p||!scopes.includes(p.scope))return {status:'BLOCKED',errors:['B_SCOPE'],routes:[]};
  const route=p.commercial_content===true&&['idea','script','review'].includes(p.scope)&&p.disabled!==true;
  const downstream=p.commercial_content===true&&['assets','storyboard','video'].includes(p.scope);
  const errors=[], pending=[];
  const err=x=>errors.push(x), wait=x=>pending.push(x);
  const d=p.design;
  if(!route){
    if(d!==undefined&&d!==null)err('B_UNREQUESTED_CREATION');
    return {status:errors.length?'BLOCKED':downstream?'INHERIT_ONLY':'OFF',errors,pending,routes:[],actual_effect:'NOT_RUN_BY_TOOL'};
  }
  if(!d||typeof d!=='object'||Array.isArray(d))err('B_DESIGN');
  else {
    if(!modes.includes(d.mode))err('B_MODE');
    if(!purposes.includes(d.objective))err('B_OBJECTIVE');
    for(const k of ['audience','viewer_goal','brief_ref','core_message','concept','payoff','verification_plan'])if(!str(d[k]))err('B_FIELD:'+k);
    if(d.scope_expanded!==false)err('B_SCOPE_EXPANSION');
    if(p.scope==='review'&&d.proposed_only!==true)err('B_REVIEW_ONLY');
    if(d.fabricated_experience!==false||d.fabricated_crowd!==false||d.fake_core_visual!==false)err('B_FALSE_EXPERIENCE');
    if(d.unsubstantiated_claim!==false)err('B_UNSUBSTANTIATED');
    if(!['verified','pending','not_applicable'].includes(d.platform_check))err('B_PLATFORM_STATE');
    if(d.platform_check==='pending')wait('B_PLATFORM_PENDING');
    if(!['verified','pending','not_applicable'].includes(d.source_assets))err('B_ASSET_STATE');
    if(d.source_assets==='pending')wait('B_ASSET_PENDING');
    if(!['not_applicable','verified','pending'].includes(d.special_category_review))err('B_CATEGORY_STATE');
    if(d.special_category_review==='pending')wait('B_CATEGORY_PENDING');
    if(d.regulated_category===true&&d.special_category_review==='not_applicable')err('B_CATEGORY_REQUIRED');
    if(['lead','booking','redemption','purchase'].includes(d.objective)&&(!str(d.cta)||!['verified','pending'].includes(d.cta_status)))err('B_CTA');
    if(d.cta_status==='pending')wait('B_CTA_PENDING');
    if(!Array.isArray(d.claims))err('B_CLAIMS');
    else for(const c of d.claims){
      if(!str(c?.text)||!['verified','pending'].includes(c.status))err('B_CLAIM_RECORD');
      else if(c.status==='verified'&&!str(c.source))err('B_CLAIM_SOURCE');
      else if(c.status==='pending')wait('B_CLAIM_PENDING');
    }
    if(d.creative_layer===true&&!str(d.layer_boundary))err('B_LAYER');
    if(d.visual_module_called===true&&!(d.visual_requested===true||(d.visual_permission===true&&str(d.visual_gap))))err('B_VISUAL_TRIGGER');
    if(d.actual_effect!=='NOT_RUN'&&d.actual_effect!=='EXTERNAL_EVIDENCE_DECLARED')err('B_EFFECT_STATE');
    if(d.actual_effect==='EXTERNAL_EVIDENCE_DECLARED'&&!str(d.effect_source))err('B_EFFECT_SOURCE');
  }
  return {status:errors.length?'BLOCKED':pending.length?'DRAFT_ONLY':'CONTRACT_OK',errors,pending,routes:[DOC],actual_effect:'NOT_RUN_BY_TOOL'};
}
module.exports={audit};
if(require.main===module){try{const r=audit(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='BLOCKED'?1:0;}catch(e){console.error(e.message);process.exitCode=1;}}

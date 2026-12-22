'use strict';
// Declared-evidence preflight only. Does not parse or score natural-language scripts.
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const nonempty = x => typeof x === 'string' && x.trim().length > 0;
const strArray = x => Array.isArray(x) && x.every(nonempty);
const unique = x => new Set(x).size === x.length;
function checkPlan(plan, catalog) {
  const errors = [], pending = [], routes = new Set(), results = [];
  const err = (where, code, detail) => errors.push({where,code,detail});
  const wait = (where, code, detail) => pending.push({where,code,detail});
  if (!plain(plan) || !catalog.scopes.includes(plan.scope)) {
    return {status:'BLOCKED',errors:[{where:'plan',code:'D_SCOPE',detail:'unknown scope'}],pending,routes:[],beats:[]};
  }
  if (['script','assets'].includes(plan.scope)) {
    return {status:'NOT_APPLICABLE',errors,pending,routes:[],beats:[]};
  }
  const features = catalog.features, methods = new Map(catalog.methods.map(x=>[x.id,x]));
  const authorizedPaths = new Set([...Object.values(features).flatMap(x=>x.routes),...catalog.methods.flatMap(x=>x.routes)]);
  const types = ['dialogue','combat','functional','mixed','transition'];
  const tags = new Set([...Object.keys(features),...catalog.declared_tags]);
  const use = (paths, selected) => paths.forEach(p=>{routes.add(p);selected.add(p);});
  if (!nonempty(plan.script_version) || !nonempty(plan.scope_ref)) err('plan','D_REFERENCE','script_version and scope_ref required');
  if (!strArray(plan.shot_ids) || !plan.shot_ids.length || !unique(plan.shot_ids)) err('plan','D_SHOTS','unique source shot_ids required');
  const shotIds = new Set(strArray(plan.shot_ids)?plan.shot_ids:[]);
  if (!Array.isArray(plan.beats) || plan.beats.length===0) err('plan','D_BEATS','no decision beats declared');
  const ids = new Set(), covered = new Set();
  for (const [i,b] of (Array.isArray(plan.beats)?plan.beats:[]).entries()) {
    const where = 'beat:'+(nonempty(b?.id)?b.id:i);
    const selected = new Set(), selectedMethods = new Set(), chosen = new Set(), customFeatures = new Set();
    if (!plain(b)) {err(where,'D_RECORD','not an object');continue;}
    if (!nonempty(b.id)||ids.has(b.id)) err(where,'D_ID','missing or duplicate beat id'); else ids.add(b.id);
    if (!strArray(b.shot_ids)||!b.shot_ids.length||!unique(b.shot_ids)||b.shot_ids.some(x=>!shotIds.has(x))) err(where,'D_SHOT_REFERENCE','beat must reference source shots');
    else b.shot_ids.forEach(x=>covered.add(x));
    for (const field of ['source_ref','viewer_goal','observable_evidence','plain_alternative','selection_reason'])
      if(!nonempty(b[field])) err(where,'D_EVIDENCE',field+' missing');
    if (!types.includes(b.type)) err(where,'D_TYPE','unknown semantic type');
    if (!catalog.declared_outcomes.includes(b.outcome)) err(where,'D_OUTCOME','unknown outcome');
    if (!strArray(b.features)||!unique(b.features)||b.features.some(x=>!tags.has(x))) err(where,'D_FEATURES','unknown or duplicate features');
    const fs = new Set(strArray(b.features)?b.features:[]);
    // "combat" means a fictional combat beat; mixed is also a valid coexistence label.
    if (b.type==='combat'&&!fs.has('combat')) err(where,'D_TYPE_FEATURE','combat beat missing combat feature');
    if (fs.has('combat')&&!['combat','mixed'].includes(b.type)) err(where,'D_TYPE_FEATURE','combat feature conflicts with type');
    if (['hit','blocked','deflected','miss'].includes(b.outcome)&&!fs.has('combat')&&!fs.has('magic'))
      err(where,'D_OUTCOME_FEATURE','combat/magic outcome needs source feature');
    if (fs.has('combat')&&b.outcome==='unknown') wait(where,'D_UNRESOLVED_OUTCOME','result unconfirmed; related effect cannot be locked');
    for (const feature of fs) if (features[feature]) use(features[feature].routes,selected);
    const designs = plain(b.designs)?b.designs:{};
    for (const dimension of catalog.dimensions) {
      const v = designs[dimension], loc=where+'/'+dimension;
      if (!plain(v)||!['choose','keep','na','blocked'].includes(v.state)||!nonempty(v.reason)) {err(loc,'D_DESIGN','state and concrete reason required');continue;}
      if (v.state==='blocked') wait(loc,'D_DESIGN_BLOCKED',v.reason);
      if (v.state!=='choose') {
        if (v.methods!==undefined&&(!Array.isArray(v.methods)||v.methods.length)) err(loc,'D_UNUSED_METHOD','methods only with choose');
        continue;
      }
      chosen.add(dimension);
      if (!Array.isArray(v.methods)||!v.methods.length) {err(loc,'D_METHODS','choose requires methods');continue;}
      const local=new Set();
      for (const choice of v.methods) {
        if (!plain(choice)||!nonempty(choice.id)||!nonempty(choice.reason)) {err(loc,'D_METHOD_EVIDENCE','method id and gain required');continue;}
        if (local.has(choice.id)) {err(loc,'D_DUP_METHOD',choice.id);continue;}
        local.add(choice.id);
        const method=methods.get(choice.id);
        if (!method) {
          // Extensible rather than a universal closed list, but no unchecked custom bypass.
          if (!choice.id.startsWith('custom:')||!nonempty(choice.source)||!strArray(choice.routes)||!choice.routes.length||choice.routes.some(p=>!authorizedPaths.has(p))||!strArray(choice.covers)||choice.covers.some(f=>!fs.has(f))||!nonempty(choice.review_ref)) {
            err(loc,'D_CUSTOM','custom requires authorized paths, source, declared feature coverage and review reference');continue;
          }
          for(const f of choice.covers) customFeatures.add(f);
          use(choice.routes,selected);
          wait(loc,'D_CUSTOM_REVIEW','human/independent semantic review needed for '+choice.id);
          continue;
        }
        if (method.dimension!==dimension) {err(loc,'D_DIMENSION',choice.id+' belongs to '+method.dimension);continue;}
        selectedMethods.add(choice.id);
        use(method.routes,selected);
        for(const f of method.requires) if(!fs.has(f)) err(loc,'D_PREREQ',choice.id+' requires '+f);
        for(const f of method.forbids||[]) if(fs.has(f)) err(loc,'D_CONFLICT',choice.id+' conflicts with '+f);
        if (method.outcomes&&!method.outcomes.includes(b.outcome)) err(loc,'D_BRANCH',choice.id+' incompatible with '+b.outcome);
        for (const k of method.capabilities||[]) {
          const capability=b.capabilities?.[k];
          if (!plain(capability)||capability.status!=='verified'||!nonempty(capability.reference))
            wait(loc,'D_CAPABILITY',choice.id+' lacks verified '+k);
        }
      }
    }
    for(const f of fs) if(features[f]) {
      for(const dimension of features[f].require||[]) {
        if(designs[dimension]?.state==='blocked') continue;
        if(!chosen.has(dimension)) err(where,'D_REQUIRED_DESIGN',f+' needs '+dimension);
      }
      if(features[f].one_of&&!features[f].one_of.some(x=>selectedMethods.has(x))&&!customFeatures.has(f)) {
        const relevant=features[f].one_of.map(x=>methods.get(x)?.dimension);
        if (!relevant.some(x=>designs[x]?.state==='blocked')) err(where,'D_REQUIRED_METHOD',f+' needs one matching expression or reviewed custom');
      }
    }
    results.push({beat_id:b.id,shot_ids:b.shot_ids,read_references:[...selected].sort()});
  }
  for(const s of shotIds) if(!covered.has(s)) err('plan','D_UNCOVERED_SHOT',s);
  return {status:errors.length?'BLOCKED':pending.length?'REVIEW':'CONTRACT_OK',errors,pending,routes:[...routes].sort(),beats:results};
}
// First pass: select references and candidate methods from declared plot features.
// This does not select a technique or authorize execution.
function routeDraft(plan,catalog) {
  if(!plain(plan)||!catalog.scopes.includes(plan.scope))return {status:'BLOCKED',errors:['unknown scope'],routes:[],beats:[]};
  if(['script','assets'].includes(plan.scope))return {status:'NOT_APPLICABLE',errors:[],routes:[],beats:[]};
  const routes=new Set(),errors=[],beats=[];
  if(!nonempty(plan.script_version)||!nonempty(plan.scope_ref)||!Array.isArray(plan.beats)||!plan.beats.length)errors.push('missing script version/scope/beat evidence');
  const tags=new Set([...Object.keys(catalog.features),...catalog.declared_tags]);
  for(const b of Array.isArray(plan.beats)?plan.beats:[]){
    if(!plain(b)||!nonempty(b.id)||!nonempty(b.source_ref)||!nonempty(b.viewer_goal)||!nonempty(b.observable_evidence)||!strArray(b.features)||!unique(b.features)||b.features.some(f=>!tags.has(f))||!catalog.declared_outcomes.includes(b.outcome)){
      errors.push('invalid beat evidence or declared feature');continue;
    }
    const fs=new Set(b.features),refs=new Set(),required=new Set();
    if(!['dialogue','combat','functional','mixed','transition'].includes(b.type)||(b.type==='combat'&&!fs.has('combat'))||(fs.has('combat')&&!['combat','mixed'].includes(b.type))||(['hit','blocked','deflected','miss'].includes(b.outcome)&&!fs.has('combat')&&!fs.has('magic'))){errors.push('inconsistent declared type/outcome for '+b.id);continue;}
    for(const feature of b.features){const rule=catalog.features[feature];if(!rule)continue;rule.routes.forEach(p=>{routes.add(p);refs.add(p);});rule.require.forEach(x=>required.add(x));}
    const candidate_methods=catalog.methods.filter(m=>m.requires.every(f=>fs.has(f))&&!(m.forbids||[]).some(f=>fs.has(f))&&(!m.outcomes||m.outcomes.includes(b.outcome))).map(m=>({id:m.id,dimension:m.dimension,capabilities_to_check:m.capabilities||[],read_if_selected:m.routes}));
    beats.push({beat_id:b.id,read_references:[...refs].sort(),required_designs:[...required],candidate_methods});
  }
  return {status:errors.length?'BLOCKED':'ROUTE_CANDIDATES',errors,routes:[...routes].sort(),beats};
}
function runFixtures(fixtures,catalog) {
  return fixtures.map(f=>{
    const actual=f.mode==='route'?routeDraft(f.plan,catalog):checkPlan(f.plan,catalog);
    const codes=[...actual.errors,...(actual.pending||[])].map(e=>typeof e==='string'?e:e.code);
    const pass=actual.status===f.expect.status &&
      (f.expect.codes||[]).every(x=>codes.includes(x)) &&
      (f.expect.has_routes||[]).every(x=>actual.routes.includes(x)) &&
      (f.expect.no_routes||[]).every(x=>!actual.routes.includes(x)) &&
      (f.expect.has_candidates||[]).every(x=>actual.beats.some(b=>b.candidate_methods?.some(m=>m.id===x))) &&
      (f.expect.no_candidates||[]).every(x=>!actual.beats.some(b=>b.candidate_methods?.some(m=>m.id===x)));
    return {id:f.id,pass,actual:actual.status,codes,routes:actual.routes};
  });
}
module.exports={checkPlan,runFixtures,routeDraft};
if(require.main===module) {
  const fs=require('node:fs'),path=require('node:path');
  const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../docs/知识体系/镜头技巧决策目录-V1.json'),'utf8'));
  const arg=process.argv[2];
  if(arg==='--self-test'){
    const fixtures=JSON.parse(fs.readFileSync(path.join(__dirname,'tests/shot-design-gate-fixtures.json'),'utf8'));
    const results=runFixtures(fixtures,catalog);
    console.log(JSON.stringify({count:results.length,passed:results.filter(r=>r.pass).length,results},null,2));
    if(results.some(r=>!r.pass)) process.exitCode=1;
  } else if(arg==='--route' && process.argv[3]) {
    const output=routeDraft(JSON.parse(fs.readFileSync(process.argv[3],'utf8')),catalog);
    console.log(JSON.stringify(output,null,2));
    if(output.status==='BLOCKED')process.exitCode=1;
  } else if(arg && !arg.startsWith('--')) {
    const output=checkPlan(JSON.parse(fs.readFileSync(arg,'utf8')),catalog);
    console.log(JSON.stringify(output,null,2));
    if(output.status==='BLOCKED') process.exitCode=1;
    else if(output.status==='REVIEW') process.exitCode=2;
  } else {console.error('usage: node tools/shot-design-gate.cjs --route draft.json | plan.json | --self-test');process.exitCode=2;}
}

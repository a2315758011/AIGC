// Scene-level screenplay writing contract. Checks declarations, not story semantics or filming.
const {auditChain}=require('./combat-chain.cjs');
const fs=require('node:fs');
const dimensions=['purpose','parties','rules','knowledge','space','choices','action','emotion','expression','outcome','timing','continuity'];
const base=['purpose','timing','continuity'];
const core=[...base,'parties','knowledge','choices','action','emotion','expression','outcome'];
const required={
 dialogue:core, combat:[...core,'rules','space'],mixed:[...core,'rules','space'],
 functional:[...base,'space','action','outcome'],atmosphere:[...base,'emotion','expression'],transition:base
};
const filled=x=>typeof x==='string'&&!!x.trim();
function audit(plan){
 if(!plan||!['screenplay','novel','asset','storyboard','video'].includes(plan.scope))return {status:'BLOCKED',errors:['SCOPE']};
 if(plan.scope!=='screenplay')return {status:'NOT_APPLICABLE',errors:[]};
 const errors=[],pending=[],need=(ok,msg)=>{if(!ok)errors.push(msg);};
 need(filled(plan.version),'VERSION');
 const beats=Array.isArray(plan.beats)?plan.beats:[];
 need(beats.length>0,'BEATS');
 auditChain(plan,true,(id,c,d)=>errors.push([id,c,d].join(':')),
   (id,c,d)=>pending.push([id,c,d].join(':')));
 const actions=errors.length||pending.length?[]:require('./combat-cards.cjs').inspect(plan,true,(id,c,d)=>errors.push([id,c,d].join(':')),(id,c,d)=>pending.push([id,c,d].join(':')));
 const ids=new Set();
 for(const b of beats){
  const loc='BEAT:'+(b?.id||'?');
  if(!b||!filled(b.id)||ids.has(b.id)){errors.push(loc+':ID');continue;}ids.add(b.id);
  need(Object.hasOwn(required,b.type),loc+':TYPE');
  need(filled(b.source_ref)&&filled(b.purpose)&&filled(b.before)&&filled(b.after),loc+':EVIDENCE');
  for(const d of dimensions){
   const item=b.designs?.[d];
   need(item&&['decide','keep','na','blocked'].includes(item.state)&&filled(item.reason),loc+':DESIGN:'+d);
   if(item?.state==='blocked')pending.push(loc+':BLOCKED:'+d);
   if(required[b.type]?.includes(d))need(item?.state!=='na',loc+':REQUIRED:'+d);
  }
  // Semantic labels must be separately supplied. A tell-only word "打" doesn't set the flag.
  need(typeof b.confrontation==='boolean'&&typeof b.dramatic_change==='boolean'&&typeof b.major_change==='boolean',loc+':FLAGS');
  need(b.confrontation===['combat','mixed'].includes(b.type),loc+':CONFRONTATION_ROUTE');
  if(b.type==='mixed')need(b.dramatic_change===true,loc+':MIXED_NO_DRAMATIC_CHANGE');
  const events=Array.isArray(b.events)?b.events:[];
  if(b.major_change||['combat','mixed','dialogue','functional'].includes(b.type))need(events.length>0,loc+':EVENTS');
  if(b.major_change)need(events.some(e=>e?.major_change===true),loc+':MAJOR_EVENT');
  const eids=new Set();
  for(const e of events){
   const at=loc+':EVENT:'+(e?.id||'?');
   if(!e||!filled(e.id)||eids.has(e.id)){errors.push(at+':ID');continue;}eids.add(e.id);
   need([e.trigger,e.action,e.result,e.evidence,e.next_state].every(filled),at+':EVENT_CHAIN');
   need(['resolved','unresolved','deferred'].includes(e.result_status),at+':RESULT_STATUS');
   if(e.result_status==='unresolved')pending.push(at+':UNKNOWN_RESULT');
   if(e.result_status==='deferred')need(filled(e.followup),at+':DEFERRED_NO_FOLLOWUP');
   if(e.major_change)need((Array.isArray(e.affected)&&e.affected.length>0)||filled(e.no_affected_reason),at+':AFFECTED');
   for(const a of Array.isArray(e.affected)?e.affected:[]){
    need(a&&[a.party,a.interest,a.response,a.evidence].every(filled),at+':RESPONSE_EVIDENCE');
    need(a&&['changed','keep','deferred','unaware'].includes(a.state)&&typeof a.aware==='boolean',at+':RESPONSE_STATE');
    if(a?.state==='changed')need(a.aware===true,at+':PREMATURE_RESPONSE');
    if(a?.state==='unaware')need(a.aware===false,at+':KNOWLEDGE_CONFLICT');
    if(a?.state==='deferred')need(filled(a.followup),at+':DEFERRED_RESPONSE');
    if(a?.aware===false&&a.state!=='unaware'&&a.state!=='keep'&&a.state!=='deferred')need(false,at+':UNAWARE_RESPONSE');
   }
  }
 }
 return {status:errors.length?'BLOCKED':pending.length?'REVIEW':'CONTRACT_OK',errors,pending,actions};
}
function prepare(plan,focus){
 const errors=[],pending=[];
 if(plan?.scope!=='screenplay')return {status:'NOT_APPLICABLE',errors,pending};
 const err=(id,c,d)=>errors.push([id,c,d].join(':')),wait=(id,c,d)=>pending.push([id,c,d].join(':'));
 if(!filled(plan.version))err('plan','VERSION','missing');
 auditChain(plan,false,err,wait);
 const actions=errors.length||pending.length?[]:require('./combat-cards.cjs').inspect(plan,false,err,wait,focus);
 if(focus!==undefined&&!actions.length&&!errors.length&&!pending.length)errors.push('unknown or unplanned action');
 return {status:errors.length?'BLOCKED':pending.length?'REVIEW':'ROUTE_CANDIDATES',errors,pending,actions:errors.length||pending.length?[]:actions};
}
module.exports={audit,dimensions,prepare};
if(require.main===module){const route=process.argv[2]==='--route';const input=JSON.parse(fs.readFileSync(process.argv[route?3:2],'utf8'));const r=route?prepare(input,process.argv[4]):audit(input);console.log(JSON.stringify(r,null,2));if(r.status==='BLOCKED')process.exitCode=1;else if(r.status==='REVIEW')process.exitCode=2;}

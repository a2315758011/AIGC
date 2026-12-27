'use strict';
// Declared continuity contract, not image recognition, age recognition or semantic review.
const word=x=>typeof x==='string'&&!!x.trim();
const state=x=>x&&word(x.look)&&word(x.state);
const same=(a,b)=>state(a)&&state(b)&&a.look===b.look&&a.state===b.state;
function audit(plan){
 const errors=[],pending=[],fail=(id,msg)=>errors.push({id,msg}),wait=(id,msg)=>pending.push({id,msg});
 const ret=()=>({status:errors.length?'BLOCKED':pending.length?'REVIEW':'CONTRACT_OK',errors,pending,visual_validation:'NOT_RUN_BY_TOOL'});
 if(!plan||!Array.isArray(plan.looks)||!Array.isArray(plan.scenes)||!plan.scenes.length)return (fail('plan','looks/scenes required'),ret());
 const looks=new Map(),last=new Map(),sceneIds=new Set();
 for(const l of plan.looks){if(!l||!word(l.id)||!word(l.owner)||!word(l.name)||looks.has(l.id)){fail('look','invalid or duplicate look');continue;}looks.set(l.id,l);}
 function valid(id,c,x){if(!state(x)||looks.get(x.look)?.owner!==c){fail(id,'missing/unknown/wrong-owner look or state: '+c);return false;}return true;}
 function change(id,c,from,to,e,mode){
  if(!e||!same(e.from,from)||!same(e.to,to)||!word(e.reason)||!word(e.evidence)||!mode(e)){fail(id,'unexplained or inconsistent change: '+c);return false;}return true;
 }
 for(const sc of plan.scenes){
  if(!sc||!word(sc.id)||!word(sc.timeline)||sceneIds.has(sc.id)||!Array.isArray(sc.cast)){fail('scene','invalid scene');continue;}
  sceneIds.add(sc.id);const cid=new Set(),cast=new Map();
  for(const entry of sc.cast){
   const c=entry?.character;if(!word(c)||cid.has(c)){fail(sc.id,'missing or duplicate cast member');continue;}cid.add(c);
   if(!valid(sc.id,c,entry.entry)||!valid(sc.id,c,entry.exit))continue;
   const key=JSON.stringify([sc.timeline,c]),prior=last.get(key);
   if(prior&&!same(prior,entry.entry))change(sc.id,c,prior,entry.entry,entry.boundary,x=>['offscreen','onscreen'].includes(x.mode));
   else if(entry.boundary)fail(sc.id,'boundary without established change: '+c);
   const es=entry.events??[];if(!Array.isArray(es)){fail(sc.id,'events must be array');continue;}
   let cur=entry.entry;
   for(const ev of es){if(!ev||!valid(sc.id,c,ev.to)||same(cur,ev.to)){fail(sc.id,'invalid/no-op event: '+c);continue;}change(sc.id,c,cur,ev.to,ev,x=>word(x.beat));cur=ev.to;}
   if(!same(cur,entry.exit))fail(sc.id,'exit does not follow events: '+c);
   last.set(key,entry.exit);cast.set(c,{...entry,events:es});
  }
  if(plan.require_board&&!Array.isArray(sc.board))wait(sc.id,'board readback missing');
  if(Array.isArray(sc.board)){
   const seen=new Set();for(const row of sc.board){
    const c=row?.character,src=cast.get(c);if(!src||seen.has(c)){fail(sc.id,'unknown/duplicate board cast: '+c);continue;}seen.add(c);
    if(!same(src.entry,row.entry)||!same(src.exit,row.exit)||!word(row.source_ref))fail(sc.id,'board differs from scene: '+c);
    if(!Array.isArray(row.events)||row.events.length!==src.events.length){fail(sc.id,'board event coverage: '+c);continue;}
    row.events.forEach((e,i)=>{const original=src.events[i];if(!e||!word(e.shot)||e.beat!==original.beat||!same(e.from,original.from)||!same(e.to,original.to))fail(sc.id,'board event differs: '+c);});
   }
   for(const c of cast.keys())if(!seen.has(c))fail(sc.id,'missing board cast: '+c);
  }
  if(sc.shots!==undefined){
   if(!Array.isArray(sc.shots)){fail(sc.id,'shots must be array');continue;}
   const states=new Map([...cast].map(([c,v])=>[c,v.entry])),board=new Map((sc.board??[]).map(b=>[b.character,b])),ids=new Set();
   for(const sh of sc.shots){
    if(!sh||!word(sh.id)||ids.has(sh.id)||!Array.isArray(sh.cast)){fail(sc.id,'invalid shot');continue;}
    ids.add(sh.id);const visible=new Set();
    for(const r of sh.cast){
     if(!r||!cast.has(r.character)||visible.has(r.character)||!same(states.get(r.character),r.entry))fail(sc.id,'shot entry/identity mismatch '+sh.id);
     if(r)visible.add(r.character);
    }
    // Events can occur while the actor is off camera (e.g. first rain insert).
    for(const [c,b] of board)for(const ev of b.events??[])if(ev.shot===sh.id){
     if(!same(states.get(c),ev.from))fail(sc.id,'shot event precondition differs '+sh.id);
     states.set(c,ev.to);
    }
    for(const r of sh.cast)if(r&&!same(states.get(r.character),r.exit))fail(sc.id,'shot exit mismatch '+sh.id);
   }
   for(const [c,b] of board)for(const ev of b.events??[])if(!ids.has(ev.shot))fail(sc.id,'event shot absent: '+c);
   for(const [c,v] of cast)if(!same(states.get(c),v.exit))fail(sc.id,'shot sequence exit differs: '+c);
  }
 }
 return ret();
}
module.exports={audit};
if(require.main===module){try{const r=audit(JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(r,null,2));if(r.status!=='CONTRACT_OK')process.exitCode=r.status==='BLOCKED'?1:2;}catch(e){console.error(e.message);process.exitCode=1;}}

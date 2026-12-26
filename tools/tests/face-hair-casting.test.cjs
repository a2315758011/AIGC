'use strict';
const assert=require('node:assert/strict');
const {audit,resolve}=require('../asset-design-route.cjs');
const {face,hair,ref}=require('../face-hair-casting.cjs');
const a0={id:'C1',kind:'character',medium:'anime2d',signals:['appeal_casting','candidate_lineup'],purpose:'成人主角设计',source_ref:'已批准年龄和身份'};
const profile=(id,f,h)=>({id,aura:'智性',face:Object.fromEntries(face.map(k=>[k,f+k])),hair:Object.fromEntries(hair.map(k=>[k,h+k]))});
const p={scope:'assets',version:'v1',delivery:'prompt',assets:[{...a0,face_hair:{requested_count:2,variation:'both',profiles:[profile('1','窄','直'),profile('2','宽','卷')],compare:{view:'正面',lighting:'中性',scale:'等比例',wardrobe:'同服装',expression:'中性',method:'independent'}}}]};
p.assets[0].results=resolve(p.assets[0]).map(c=>({id:c.id,evidence:'设计记录',output_ref:'C1'}));
let n=0;const test=(name,fn)=>{fn();n++;};
const bad=(edit,code)=>{const q=structuredClone(p);edit(q.assets[0],q.assets[0].face_hair);const r=audit(q,true);assert([...r.pending,...r.errors].some(x=>x.code===code),JSON.stringify(r));assert.notEqual(r.status,'CONTRACT_OK');};
test('route requires specialized card',()=>{const r=audit({scope:'assets',version:'v1',delivery:'prompt',assets:[a0]});assert.equal(r.status,'ROUTE_CANDIDATES');assert.equal(r.items[0].face_hair.reference,ref);assert(r.items[0].cards.some(x=>x.specialized_reference===ref));});
test('valid both design',()=>assert.equal(audit(p,true).status,'CONTRACT_OK'));
test('missing profile',()=>bad(a=>delete a.face_hair,'FH_MISSING'));
test('missing compare',()=>bad((a,h)=>delete h.compare,'FH_COMPARE'));
test('count mismatch',()=>bad((a,h)=>h.requested_count=10,'FH_COUNT'));
test('same face bones',()=>bad((a,h)=>{h.profiles[1].face={...h.profiles[0].face,eye:'不一样'};},'FH_FACE_REPEAT'));
test('same hairstyle construction',()=>bad((a,h)=>{h.profiles[1].hair={...h.profiles[0].hair,flow:'不一样'};},'FH_HAIR_REPEAT'));
test('hair-only not change face',()=>bad((a,h)=>h.variation='hair_only','FH_FACE_DRIFT'));
test('face-only not change hair',()=>bad((a,h)=>h.variation='face_only','FH_HAIR_DRIFT'));
test('hair-only valid',()=>{const q=structuredClone(p),h=q.assets[0].face_hair;h.variation='hair_only';h.profiles[1].face=h.profiles[0].face;assert.equal(audit(q,true).status,'CONTRACT_OK');});
test('face-only valid',()=>{const q=structuredClone(p),h=q.assets[0].face_hair;h.variation='face_only';h.profiles[1].hair=h.profiles[0].hair;assert.equal(audit(q,true).status,'CONTRACT_OK');});
test('duplicate id',()=>bad((a,h)=>h.profiles[1].id='1','FH_PROFILE'));
test('wrong selection',()=>bad((a,h)=>h.selected_id='3','FH_SELECTION'));
test('not approved master',()=>bad((a,h)=>h.claimed_master=true,'FH_APPROVAL'));
test('valid single candidate',()=>{const q=structuredClone(p),h=q.assets[0].face_hair;h.requested_count=1;h.profiles.pop();delete h.compare;assert.equal(audit(q,true).status,'CONTRACT_OK');});
test('scene does not load casting',()=>assert(!resolve({kind:'environment',medium:'anime2d',signals:[]}).some(c=>c.id==='face_hair_casting')));
// The observed image comparison is required only for multi-candidate image delivery.
const imagePlan=(variation='both',count=2)=>{
  const q=structuredClone(p),a=q.assets[0],h=a.face_hair;
  q.delivery='image';
  h.variation=variation;h.requested_count=count;
  h.profiles=Array.from({length:count},(_,i)=>profile(String(i+1),variation==='hair_only'?'F':'F'+i,variation==='face_only'?'H':'H'+i));
  a.image_review={status:'reviewed',ref:'board-v2',evidence:'actual board inspected'};
  h.visual_compare={status:'reviewed',reviewer:'human/visual reviewer',board_ref:'board-v2',rows:h.profiles.map((x,i)=>({
    id:x.id,image_ref:'board-v2#'+x.id,
    face_group:variation==='hair_only'?'face-fixed':'face-'+i,
    hair_group:variation==='face_only'?'hair-fixed':'hair-'+i,
    face_evidence:'observed cheek and jaw '+i,hair_evidence:'observed part and silhouette '+i
  }))};
  return q;
};
const badImage=(q,edit,code)=>{
  edit(q.assets[0],q.assets[0].face_hair,q.assets[0].face_hair.visual_compare);
  const r=audit(q,true);
  assert([...r.pending,...r.errors].some(x=>x.code===code),JSON.stringify(r));
  assert.notEqual(r.status,'CONTRACT_OK');
};
test('actual both passes declared review',()=>assert.equal(audit(imagePlan(),true).status,'CONTRACT_OK'));
test('actual review missing despite prompt difference',()=>badImage(imagePlan(),(a,h)=>delete h.visual_compare,'FH_ACTUAL_COMPARE'));
test('actual wrong board revision',()=>badImage(imagePlan(),(a,h,v)=>v.board_ref='board-v1','FH_ACTUAL_COMPARE'));
test('actual rows missing',()=>badImage(imagePlan(),(a,h,v)=>v.rows.pop(),'FH_ACTUAL_COMPARE'));
test('actual evidence missing',()=>badImage(imagePlan(),(a,h,v)=>delete v.rows[0].hair_evidence,'FH_ACTUAL_ROW'));
test('actual repeated cell',()=>badImage(imagePlan(),(a,h,v)=>v.rows[1].image_ref=v.rows[0].image_ref,'FH_ACTUAL_IMAGE_REPEAT'));
test('actual repeated candidate ID',()=>badImage(imagePlan(),(a,h,v)=>v.rows[1].id=v.rows[0].id,'FH_ACTUAL_ROW'));
test('actual face repeat despite distinct prompts',()=>badImage(imagePlan(),(a,h,v)=>v.rows[1].face_group=v.rows[0].face_group,'FH_ACTUAL_FACE_REPEAT'));
test('actual four out of ten hair silhouettes collide',()=>badImage(imagePlan('both',10),(a,h,v)=>[0,2,5,9].forEach(i=>v.rows[i].hair_group='same wave and nape'),'FH_ACTUAL_HAIR_REPEAT'));
test('user-reported repeated hair prevents false pass from model grouping',()=>badImage(imagePlan('both',10),(a,h,v)=>v.user_repeats=[{dimension:'hair',ids:['1','3','6','10'],evidence:'user inspected finished board'}],'FH_USER_REPEAT'));
test('invalid user group cannot pass',()=>badImage(imagePlan(),(a,h,v)=>v.user_repeats=[{dimension:'hair',ids:['1','999'],evidence:'wrong candidate'}],'FH_FEEDBACK_FORMAT'));
test('hair-only valid actual visual compare',()=>assert.equal(audit(imagePlan('hair_only'),true).status,'CONTRACT_OK'));
test('hair-only actual face drift',()=>badImage(imagePlan('hair_only'),(a,h,v)=>v.rows[1].face_group='new face','FH_ACTUAL_FACE_DRIFT'));
test('face-only valid actual visual compare',()=>assert.equal(audit(imagePlan('face_only'),true).status,'CONTRACT_OK'));
test('face-only actual hair drift',()=>badImage(imagePlan('face_only'),(a,h,v)=>v.rows[1].hair_group='new hair','FH_ACTUAL_HAIR_DRIFT'));
test('single image not forced into multi-candidate grouping',()=>{const q=imagePlan('both',1);delete q.assets[0].face_hair.visual_compare;delete q.assets[0].face_hair.compare;assert.equal(audit(q,true).status,'CONTRACT_OK');});
console.log('Face/hair casting: '+n+'/'+n+' passed (declared profiles, no real image assessment)');

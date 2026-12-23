'use strict';
// World points -> the existing framing validator's top-left, height-unit convention.
const {ratio,validate}=require('../skills/storyboard-director-cn/scripts/check-framing.cjs');
const word=x=>typeof x==='string'&&x.trim().length>0;
const names=x=>Array.isArray(x)&&x.every(word);
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const sub=(a,b)=>a.map((n,i)=>n-b[i]);
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function unit(v){
  const n=Math.hypot(...v);
  if(!Number.isFinite(n)||n<1e-9)throw Error('degenerate camera or axis');
  return v.map(x=>x/n);
}
function camera(c,aspect){
  const w=ratio(aspect);
  if(![c?.eye,c?.aim,c?.up].every(vec)||!Number.isFinite(w)||!Number.isFinite(c.vfov)||c.vfov<=0||c.vfov>=180)
    throw Error('invalid camera');
  const f=unit(sub(c.aim,c.eye)),r=unit(cross(f,c.up)),u=cross(r,f);
  const scale=0.5/Math.tan(c.vfov*Math.PI/360);
  return p=>{
    if(!vec(p))throw Error('missing world point');
    const v=sub(p,c.eye),z=dot(v,f);
    if(!(z>0))throw Error('behind camera');
    const x=w/2+scale*dot(v,r)/z,y=0.5-scale*dot(v,u)/z;
    if(![x,y,z].every(Number.isFinite))throw Error('invalid projection');
    return [x,y,z];
  };
}
function geometry(v,err){
  const g=v.layout;
  if(!word(g?.source)||!word(g.aspect)||!word(v.move))throw Error('missing layout source, aspect or motion');
  const shot={...v,id:v.shot_id,aspect:g.aspect,purpose:v.frame,insets:g.insets};
  const phases=['start','critical','end'];
  for(const key of phases){
    const s=g[key],project=camera(s.camera,g.aspect);
    if(!Array.isArray(s.items)||!s.items.length)throw Error('missing bounds '+key);
    const ids=new Set();
    shot[key]=s.items.map(item=>{
      if(!Array.isArray(item?.corners)||item.corners.length<2||ids.has(item.name))throw Error('invalid bounds');
      ids.add(item.name);
      const points=item.corners.map(project),x=points.map(p=>p[0]),y=points.map(p=>p[1]);
      return {name:item.name,visible:item.visible,minHeight:item.minHeight,
        box:[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]};
    });
    if(key==='critical')for(const id of v.required)if(!ids.has(id))err('V_BOUND',id);
    if(s.pose){
      const {origin,forward,target,side}=s.pose;
      if(![origin,forward,target].every(vec)||!['front','back','side'].includes(side))throw Error('invalid pose');
      const heading=unit(forward),face=dot(heading,unit(sub(s.camera.eye,origin)));
      if(side==='front'&&face<=0||side==='back'&&face>=0)err('V_FACE',key);
      if(dot(heading,unit(sub(target,origin)))<=0)err('V_TARGET',key);
    }
    if(s.stroke){
      const {from,to,target,dir}=s.stroke;
      if(![from,to,target].every(vec))throw Error('invalid stroke');
      if(dot(unit(sub(to,from)),unit(sub(target,from)))<=0)err('V_AWAY',key);
      const dx=project(to)[0]-project(from)[0];
      if(!['L','R','depth'].includes(dir))throw Error('missing screen direction');
      if(dir==='L'&&dx>=0||dir==='R'&&dx<=0)err('V_SCREEN',key);
    }
    if(s.contact){
      const {a,b,tolerance}=s.contact;
      if(!vec(a)||!vec(b)||!Number.isFinite(tolerance)||tolerance<0)throw Error('invalid contact');
      if(Math.hypot(...sub(a,b))>tolerance)err('V_DEPTH',key);
    }
  }
  for(const issue of validate({aspect:g.aspect,confirmed:g.confirmed,source:g.source,shots:[shot]}))
    err('V_FRAME',issue);
}
function auditViews(b,links,err,wait){
  const fight=b.type==='combat'||(Array.isArray(b.features)&&b.features.includes('combat'))||b.source_read?.opposition===true;
  if(!fight&&b.views===undefined)return;
  if(!Array.isArray(b.views)||!b.views.length){wait('V_MISSING','read shot from camera');return;}
  const shots=new Set(names(b.shot_ids)?b.shot_ids:[]);
  const rel=b.source_read?.relation;
  if(fight&&!word(rel))wait('V_RELATION','source action relationship missing');
  const contact=fight&&['hit','blocked','deflected'].includes(b.outcome);
  if(contact&&!Array.isArray(b.source_read?.axis)&&!word(b.feedback?.indirect))
    wait('V_ANCHORS','identify both action points or explain indirect proof');
  let shown=false;
  for(const [i,v] of b.views.entries()){
    if(v?.shot_id!==b.shot_ids?.[i])err('V_ORDER','view order differs from shot order');
    if(fight&&b.views.length>1&&!word(v?.link))wait('V_LINK','connect poses across cuts');
    if(!shots.delete(v?.shot_id)){err('V_SHOT','duplicate or unknown view');continue;}
    for(const k of ['camera','frame','facing','screen','start','end','relation','occlusion'])
      if(!word(v[k]))wait('V_FIELD',v.shot_id+' '+k);
    if(word(rel)&&v.relation!==rel)err('V_RELATION',v.shot_id);
    if(!names(v.visible)||!v.visible.length||!names(v.required)||!v.required.length||!names(v.offscreen)){
      err('V_LIST',v.shot_id);continue;
    }
    for(const name of v.required)if(!v.visible.includes(name))err('V_UNSEEN',name);
    for(const name of v.offscreen)if(v.visible.includes(name))err('V_CROP',name);
    const axis=b.source_read?.axis;
    if(Array.isArray(axis)&&axis.length===2&&axis.every(id=>v.required.includes(id)&&v.visible.includes(id)))shown=true;
    if(word(b.source_read?.faceTarget)){
      if(!word(v.faceTarget))wait('V_FACING','target not established');
      else if(v.faceTarget!==b.source_read.faceTarget)err('V_FACING',v.shot_id);
    }
    if(v.link!==undefined){
      if(!word(v.link)||!word(v.inPose)||!word(v.outPose))err('V_LINK',v.shot_id);
      else{
        const prev=links.get(v.link);
        if(prev&&prev.outPose!==v.inPose)err('V_JUMP',v.shot_id);
        if(prev&&prev.direction!==v.direction&&!word(v.reorient))wait('V_TURN',v.shot_id);
        if(!['L','R','depth','still'].includes(v.direction))err('V_DIRECTION',v.shot_id);
        links.set(v.link,v);
      }
    }
    if(v.layout!==undefined){
      try{geometry(v,err);}catch(e){err('V_LAYOUT',e.message);}
    }
  }
  for(const id of shots)wait('V_MISSING',id);
  if(contact&&Array.isArray(b.source_read?.axis)&&!shown&&!word(b.feedback?.indirect))
    wait('V_CONTACT','show both anchors or explain indirect proof');
}
module.exports={auditViews,camera};

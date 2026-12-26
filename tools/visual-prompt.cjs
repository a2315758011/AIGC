'use strict';
// Inspect the exact positive visual text. Never export the world ledger, audio or exclusions.
const word=x=>typeof x==='string'&&x.trim().length>0;
const list=x=>Array.isArray(x)&&x.every(word);
const norm=x=>x.normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200d\ufeff]/gu,'');
function auditPrompt(plan,b,fail,review) {
  const views=Array.isArray(b.views)?b.views:[];
  if(plan.scope!=='video'&&plan.require_prompt!==true&&!views.some(v=>v?.visual!==undefined))return [];
  const out=[];
  for(const id of list(b.shot_ids)?b.shot_ids:[]){
    const v=views.find(x=>x?.shot_id===id),p=v?.visual;
    if(!p){review('P_MISSING',id);continue;}
    if(!list(p.always_out)||!word(p.text)||!Array.isArray(p.phases)||!p.phases.length||
       !Number.isInteger(p.critical)||!p.phases[p.critical]||!list(v.offscreen)||!list(v.required)||!list(v.visible)){
      fail('P_SCHEMA',id);continue;
    }
    const terms=p.terms;
    if(!terms||typeof terms!=='object'||Array.isArray(terms)||
       Object.entries(terms).some(([k,a])=>!word(k)||!list(a)||!a.length||a.some(x=>!norm(x)))){
      fail('P_TERMS',id);continue;
    }
    const known=Object.keys(terms);
    for(const key of new Set([...p.always_out,...v.visible,...v.offscreen,...v.required]))
      if(!Object.hasOwn(terms,key))review('P_UNMAPPED',id+' '+key);
    const counts=[],exited=new Set();
    for(const [i,s] of p.phases.entries()){
      const loc=id+'#'+i;
      if(!word(s?.text)||!list(s.show)||!s.show.length||s.show.some(k=>!Object.hasOwn(terms,k))){
        fail('P_PHASE',loc);continue;
      }
      const text=norm(s.text),show=new Set(s.show);
      if(!list(s.enters??[])||!list(s.exits??[])){fail('P_EDGE',loc);continue;}
      for(const key of s.enters??[]){
        if(!show.has(key))fail('P_EDGE',loc+' '+key);
        exited.delete(key);
      }
      for(const key of show)if(exited.has(key))fail('P_REENTRY',loc+' '+key);
      for(const key of s.exits??[]){
        if(!show.has(key))fail('P_EDGE',loc+' '+key);
        exited.add(key);
      }
      for(const key of p.always_out)if(show.has(key))fail('P_ALWAYS_OUT',loc+' '+key);
      if(i===p.critical){
        for(const key of v.required)if(!show.has(key))fail('P_REQUIRED',loc+' '+key);
        for(const key of show)if(!v.visible.includes(key))fail('P_EXTRA',loc+' '+key);
      }
      for(const key of known){
        const found=terms[key].some(alias=>text.includes(norm(alias)));
        if(found&&!show.has(key))review('P_LEAK',loc+' '+key);
        if(!found&&show.has(key))review('P_OMITTED',loc+' '+key);
      }
      counts.push(show.size);
    }
    if(p.text!==p.phases.map(s=>s?.text).join(''))fail('P_TEXT',id);
    out.push({shot_id:id,phases:counts.length,checked:'declared visual terms only'});
  }
  return out;
}
module.exports={auditPrompt};

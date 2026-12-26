'use strict';
// Only read matching families after the existing reverse/forward check.
const {createHash}=require('node:crypto');
const root='../docs/知识体系/动作卡/';
const systems=['实体','兵器','修仙','术式','超能','机械','巨兽','环境','其他'];
const word=x=>typeof x==='string'&&x.trim()!=='';
const digest=x=>createHash('sha256').update(JSON.stringify(x,(_,v)=>
  v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v)).digest('hex');
function findCards(play){
  const matches=[];
  for(const [id,[need,cues]] of Object.entries(require(root+'index.json'))){
    if(!cues.includes(play.cue))continue;
    const native=need.length===2
      ? need[0]===play.attack&&need[1]===play.defense
      : need[0]===play.attack;
    // Transfer only the movement cue, never a foreign power, prop or effect.
    if(!native&&id==='P5'&&play.attack==='兵器'){
      matches.push({id,mode:'motion',action:'用同一地标证明折返，脚先制动，衣摆迟一拍回甩。'});
    }else if(native){
      const entry=require(root+id[0]+'.json')[id];
      if(!entry)throw Error('missing card '+id);
      matches.push({id,mode:'reference',...entry});
    }
  }
  return matches;
}
function inspect(plan,final,fail,review,focus){
  const steps=plan.combat_chain?.steps;
  if(!Array.isArray(steps)||!Array.isArray(plan.beats))return [];
  const records=[],version=plan.scope==='screenplay'?plan.version:plan.script_version;
  const byId=new Map(steps.map(s=>[s?.id,s]));
  for(const beat of plan.beats){
    if(!Array.isArray(beat?.combat_steps))continue;
    for(const seen of beat.combat_steps){
      const step=byId.get(seen?.id);
      if(!step)continue;
      const p=step.play,loc=step.id;
      const fight=beat.type==='combat'||beat.confrontation===true||(Array.isArray(beat.features)&&beat.features.includes('combat'))||beat.source_read?.opposition===true;
      if(!p){
        if(seen.use!==undefined)fail(loc,'A_ORPHAN','selection has no request');
        if(fight&&steps.length>1)review(loc,'A_PLAY','identify attack, defense and change of initiative');
        continue;
      }
      if(![p.attack,p.defense].every(x=>systems.includes(x))||![p.cue,p.intent,p.answer,p.next].every(word)){
        fail(loc,'A_FIELDS','attack/defense/cue/intent/answer/next');continue;
      }
      if([p.cue,p.intent,p.answer,p.next].includes('?')){
        review(loc,'A_UNKNOWN','resolve the disputed premise only');continue;
      }
      if(focus!==undefined&&loc!==focus)continue;
      const cards=findCards(p);
      const token=digest([plan.scope,version,beat.id,step,cards]);
      const row={beat:beat.id,step:loc,ref:step.ref,actor:step.actor,target:step.target,
        candidates:cards.map(c=>c.id),token,status:cards.length?'CANDIDATE':'NO_MATCH'};
      records.push(row);
      if(focus!==undefined)Object.assign(row,{play:p,requires:step.requires,changes:step.changes,rule:step.rule,
        cards:plan.scope==='screenplay'?cards.map(({id,mode,action})=>({id,mode,action})):cards});
      if(!final)continue;
      const pick=seen.use;
      if(!pick||!word(pick.reason)||!word(pick.token)){review(loc,'A_UNDECIDED','record a choice or skip reason');continue;}
      if(pick.token!==token){fail(loc,'A_STALE','source or candidate changed');continue;}
      if(pick.id==='skip'){row.status='SKIPPED';row.reason=pick.reason;continue;}
      if(!cards.some(c=>c.id===pick.id)){fail(loc,'A_WRONG_SYSTEM','not among eligible cards');continue;}
      const lines=plan.scope==='screenplay'?(Array.isArray(beat.events)?beat.events.flatMap(e=>[e?.action,e?.result,e?.evidence]):[]):[beat.observable_evidence];
      if(!word(pick.quote)||!lines.some(s=>word(s)&&s.includes(pick.quote))){
        review(loc,'A_EVIDENCE','locate in independent readback');continue;
      }
      if(plan.scope!=='screenplay'&&(!Array.isArray(beat.shot_ids)||!beat.shot_ids.includes(pick.shot))){
        fail(loc,'A_SHOT','wrong shot');continue;
      }
      Object.assign(row,{status:'TEXT_LINKED',card:pick.id,reason:pick.reason,quote:pick.quote,shot:pick.shot});
    }
  }
  return records;
}
module.exports={inspect,findCards};

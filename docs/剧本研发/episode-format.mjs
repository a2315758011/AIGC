// V2.1. Duration bands are editorial presets, never platform requirements.
const filled = x => typeof x === 'string' && x.trim().length > 0
const positive = x => Number.isSafeInteger(x) && x > 0
const ms = x => Number.isFinite(x) && x > 0 && Number.isSafeInteger(Math.round(x*1000))
  && Math.round(x*1000)>0 && Math.abs(x*1000-Math.round(x*1000))<1e-6 ? Math.round(x*1000) : null
export function band(seconds) {
  if(!ms(seconds)) return null
  return seconds<60?'超短':seconds<180?'短':seconds<480?'中短':seconds<900?'中长':'长'
}
export function checkFormat(body,count,format) {
  // V2 cards did not store format. Retain their original contract.
  if(format===undefined) return {mode:'legacy',errors:count<2200||count>2500?['LENGTH']:[]}
  const errors=[]
  const fail=code=>errors.push(code)
  if(!format || typeof format!=='object'||Array.isArray(format)) return {errors:['FORMAT']}
  const {mode,medium,genre,structure,episodes,seconds,segments,endingQuote,seasonSeconds}=format
  if(!filled(medium)||!filled(genre)||!['单篇','单元','连续','章节','混合','待定'].includes(structure)) fail('DIMENSIONS')
  if(structure==='待定' && !filled(format.structureReason)) fail('STRUCTURE_REASON')
  if(episodes!==null && !positive(episodes)) fail('EPISODES')
  if(structure==='单篇' && episodes!==1) fail('SINGLE')
  if(!['adaptive','detail','custom'].includes(mode)) fail('MODE')
  if(mode==='detail' && (count<2200 || count>2500)) fail('LENGTH')
  if(mode==='custom'){
    const {min,max}=format
    if(!positive(min)||!positive(max)||min>max) fail('BOUNDS')
    else if(count<min||count>max) fail('LENGTH')
  } else if(format.min!==undefined || format.max!==undefined) fail('BOUNDS')
  if(!filled(endingQuote)||!body.trimEnd().endsWith(endingQuote.trim())) fail('ENDING')
  if(seconds===null) {
    if(!filled(format.pendingReason) || !Array.isArray(segments) || segments.length || seasonSeconds!=null) fail('UNSET_DURATION')
    return {mode,band:null,timing:'NOT_ESTIMATED',errors}
  }
  const target=ms(seconds)
  if(!target) fail('SECONDS')
  let total=0, offset=0
  if(!Array.isArray(segments)||!segments.length) fail('SEGMENTS')
  else for(const part of segments) {
    const time=ms(part?.seconds)
    const index=filled(part?.quote)?body.indexOf(part.quote,offset):-1
    if(!time || !filled(part?.purpose) || index<0) fail('SEGMENT')
    if(index>=0) offset=index+part.quote.length
    total+=time||0
  }
  const policy=format.timingPolicy??'exact'
  if(!['approx','exact','max'].includes(policy)) fail('TIMING_POLICY')
  if((policy==='exact' && total!==target)||(policy==='max' && total>target)) fail('TIME_BUDGET')
  const basis=policy==='exact'?target:total
  const estimate=positive(episodes)&&basis&&Number.isSafeInteger(episodes*basis)?episodes*basis:null
  if(seasonSeconds!=null && (!estimate||ms(seasonSeconds)!==estimate)) fail('SEASON_BUDGET')
  return {mode,band:band(seconds),policy,targetSeconds:seconds,deltaSeconds:(total-target)/1000,timing:errors.length?'UNVERIFIED':'PLANNED_ONLY',
    plannedSeconds:total/1000,equalEpisodeTotal:estimate===null?null:estimate/1000,errors}
}

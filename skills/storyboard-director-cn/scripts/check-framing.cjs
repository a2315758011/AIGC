#!/usr/bin/env node
// 只校验由已批准镜头派生的投影数据。坐标以画面高为单位，从左上向右下。
'use strict'
const fs = require('node:fs')
function ratio(s) {
  const m = typeof s === 'string' && s.trim().match(/^(\d+(?:\.\d+)?)\s*[:：×x]\s*(\d+(?:\.\d+)?)$/)
  if (!m || +m[1]<=0 || +m[2]<=0) return NaN
  const n = +m[1]/+m[2]
  return Number.isFinite(n) && n>0 ? n : NaN
}
function validate(plan) {
  const errors=[]
  const add=(id,why)=>errors.push(id+' '+why)
  const W=ratio(plan?.aspect)
  if (plan?.confirmed!==true || !plan?.source?.trim?.()) add('PLAN','需确认观看比例及出处')
  if (!Number.isFinite(W)) add('PLAN','画幅无效')
  if (!Array.isArray(plan?.shots) || !plan.shots.length) return errors.concat('PLAN 缺镜头')
  const ids=new Set(), flight=new Map()
  const opposite={R:'L',L:'R',T:'B',B:'T'}
  const label=x=>typeof x==='string' && x.trim().length>0
  for (const shot of plan.shots) {
    const id=shot?.id
    if (!label(id)||ids.has(id)) {add('PLAN','缺失或重复镜号');continue}
    ids.add(id)
    if (!(Math.abs(ratio(shot.aspect)-W)<1e-8)) add(id,'版本画幅不符')
    const pad=shot.insets===undefined?[0,0,0,0]:shot.insets
    if (!Array.isArray(pad)||pad.length!==4||!pad.every(n=>Number.isFinite(n)&&n>=0)
        ||pad[0]+pad[2]>=1||pad[1]+pad[3]>=1) {add(id,'留边无效');continue}
    const [l,t,r,b]=pad
    if (!label(shot.purpose)||!label(shot.move)) add(id,'缺戏眼或运动选择')
    if (shot.move!=='固定' && (!label(shot.trigger)||!label(shot.stop))) add(id,'缺触发或停点')
    for (const moment of ['start','critical','end']) {
      const sample=shot[moment]
      if (!Array.isArray(sample)||!sample.length) {add(id,moment+' 缺必见项');continue}
      for(const item of sample) {
        const box=item?.box
        if (!label(item?.name)||!Array.isArray(box)||box.length!==4||!box.every(Number.isFinite)
            ||box[2]<=box[0]||box[3]<=box[1]) {add(id,moment+' 投影框无效');continue}
        const [x,y,X,Y]=box
        if(x<l*W-1e-8||X>W*(1-r)+1e-8||y<t-1e-8||Y>1-b+1e-8)
          add(id,moment+' '+item.name+' 出框或被界面覆盖')
        if(item.visible!==true) add(id,moment+' '+item.name+' 遮挡未排除')
        if(item.minHeight!==undefined && (!Number.isFinite(item.minHeight)||item.minHeight<=0||Y-y+1e-8<item.minHeight))
          add(id,moment+' '+item.name+' 尺度不符')
      }
    }
    // 仅同轴侧、同向跨切。转向必须在交接镜内可见。
    if (shot.fx!==undefined && !Array.isArray(shot.fx)) {add(id,'技能交接格式');continue}
    for(const f of shot.fx||[]) {
      if(!label(f?.event)||(!f.enter&&!f.exit)) {add(id,'技能编号或边界缺失');continue}
      const prev=flight.get(f.event)
      if(f.enter!==undefined && (!Object.hasOwn(opposite,f.enter)||!prev||opposite[prev]!==f.enter)) add(id,'技能入边不连续 '+f.event)
      if(prev&&!f.enter) add(id,'技能重复发射 '+f.event)
      if(f.enter && f.exit && opposite[f.enter]!==f.exit && !label(f.turn)) add(id,'偏转缺依据 '+f.event)
      if(f.exit!==undefined && !Object.hasOwn(opposite,f.exit)) add(id,'技能出边无效')
      flight.delete(f.event)
      if(f.exit) flight.set(f.event,f.exit)
      else if(!label(f.result)) add(id,'缺技能结果 '+f.event)
    }
  }
  for(const key of flight.keys()) add('PLAN','未接在途技能 '+key)
  return errors
}
module.exports={validate,ratio}
if(require.main===module){
  try{
    const errors=validate(JSON.parse(fs.readFileSync(process.argv[2]||0,'utf8')))
    console.log(JSON.stringify({scope:'projection_and_cut_only',errors},null,2))
    if(errors.length) process.exitCode=1
  }catch(err){console.error(err.message); process.exitCode=2}
}

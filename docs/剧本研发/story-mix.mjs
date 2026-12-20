// 连续片段的人工标注统计。位置从零开始，兑现按段末计算，需要精确位置时在兑现处切段。
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const valid = s => typeof s === 'string' && s.trim().length>0
function requireValue(ok, msg) { if (!ok) throw new Error(msg) }
export function measure({unit,segments}) {
  requireValue(['字','秒','计划秒'].includes(unit) && Array.isArray(segments) && segments.length,'计量单位或片段缺失')
  const primary=new Map(), involved=new Map(), times=[], channels={C1:[],C2:[],C3:[],C4:[],C5:[]}
  let total=0, linked=0
  const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v)
  for (const [i,s] of segments.entries()) {
    const {size,lead,also=[],links=[],rewards=[],evidence}=s
    requireValue(Number.isFinite(size)&&size>0&&(unit!=='字'||Number.isInteger(size))&&valid(lead)&&valid(evidence),'片段 '+i+' 缺长度、主线或依据')
    requireValue([also,links,rewards].every(Array.isArray),'列表格式')
    const lines=new Set([lead,...also])
    requireValue(lines.size===also.length+1&&also.every(valid),'重复或空线名')
    total+=size
    add(primary,lead,size)
    for (const key of lines) add(involved,key,size)
    for(const {from,to,change} of links)
      requireValue(lines.has(from)&&lines.has(to)&&from!==to&&valid(change),'交汇缺少有效线名或改变')
    if(links.length) linked++
    for(const code of new Set(rewards)){
      requireValue(Object.hasOwn(channels,code),'回报通道不明')
      channels[code].push(total)
    }
    if(rewards.length) times.push(total)
  }
  const percent=n=>Number((100*n/total).toFixed(2))
  function gaps(points) {
    let last=0,longest=0
    for(const p of points){ longest=Math.max(longest,p-last); last=p }
    return {count:points.length,first:points[0]??null,longest:Math.max(longest,total-last),tail:total-last}
  }
  return {unit,total,lines:Object.fromEntries([...involved].map(([key,n])=>[key,{leadPct:percent(primary.get(key)||0),involvedPct:percent(n)}])),
    linkedSegments:linked,segments:segments.length,linkedPct:Number((100*linked/segments.length).toFixed(2)),
    rewards:gaps(times),channels:Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,gaps(v)]))}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(measure(JSON.parse(readFileSync(process.argv[2],'utf8'))),null,2))

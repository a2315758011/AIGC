// 在 AIGC 根目录执行 node tools/validate-skill-handoffs.cjs。只检查可达性和文件合同。
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto')
const root=path.resolve(__dirname,'..')
const read=p=>fs.readFileSync(path.join(root,p),'utf8')
const json=p=>JSON.parse(read(p))
const hash=p=>{
  const b=fs.readFileSync(path.join(root,p))
  return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
}
let failures=0, checks=0
function expect(ok,message){
  checks++
  if(!ok){failures++; console.error('FAIL',message)}
}
function contains(p,terms){
  const s=read(p)
  for(const x of terms) expect(s.includes(x),p+' 缺 '+x)
}
function dirs(p){return fs.readdirSync(path.join(root,p),{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name)}
const skills=dirs('skills').filter(n=>fs.existsSync(path.join(root,'skills',n,'SKILL.md')))
const templates=dirs('skills/ai-manju-genre-templates').filter(n=>fs.existsSync(path.join(root,'skills/ai-manju-genre-templates',n,'SKILL.md')))
for(const n of skills){
  contains('AGENTS.md',[n])
  const p='skills/'+n+'/SKILL.md'
  for(const [,dst] of read(p).matchAll(/skills\/([a-z0-9-]+-cn)\/SKILL\.md/g)) expect(skills.includes(dst),p+' -> '+dst)
}
const genre=json('skills/ai-manju-genre-templates/SOURCE_LOCK.json').files
for(const t of templates){
  const p=t+'/SKILL.md'
  expect(genre['skills/'+p]?.target_git_blob_sha===hash('skills/ai-manju-genre-templates/'+p),p)
}
const actor='skills/actor-performance-cn/SKILL.md'
for(const p of ['AGENTS.md','剧本转分镜指令','剧本转分镜自检指令','AIGC人物资产指令','skills/storyboard-contact-sheet-cn/SKILL.md']){
  contains(p,[actor,'无人空景','纯道具'])
}
contains('剧本转分镜指令',['单张分镜图','听者不提前反应','【表演】','【声音】'])
contains('剧本转分镜自检指令',['相邻镜','仅重做受影响画格','只审不改'])
contains('skills/storyboard-contact-sheet-cn/SKILL.md',['纯排版跳过表演','触发点','复查前后格','退回分镜自检'])
contains('学员分镜双规则完整版.md',[read(actor),read('剧本转分镜指令'),read('剧本转分镜自检指令')].map((s,i)=>i?s:s.split('## 提示词写法')[0]))
for(const n of ['screenplay-development','storyboard-director','manju-director','creative-writing-router','novel-development']){
  const d='skills/'+n+'-cn/'
  const l=json(d+'SOURCE_LOCK.json')
  if(['screenplay-development','storyboard-director','manju-director'].includes(n)){
    contains(d+'SKILL.md',[actor,'references/表演指导.md'])
    const source=d+'references/表演指导.md'
    expect(hash(source)===hash(actor),source)
    for(const [,ref] of read(source).matchAll(/\]\(((?:references|tests)\/[^)]+)\)/g)){
      expect(l.files.some(x=>x.package_path==='references/'+ref),source+' -> '+ref)
    }
  }
  for(const e of l.files){
    expect(hash(e.source_path)===e.git_blob_sha,e.source_path)
    expect(hash(d+e.package_path)===e.git_blob_sha,d+e.package_path)
  }
}
for(const n of ['director-previs','live-action-safety-storyboard','storyboard-contact-sheet']){
  const j=json('skills/'+n+'-cn/SOURCE_LOCK.json')
  for(const e of j.local_dependencies||j.upstream_sources){
    expect(hash(e.path)===e.git_blob_sha,n+' -> '+e.path)
    if(e.source_lock_path)expect(hash(e.source_lock_path)===e.source_lock_git_blob_sha,n+' -> '+e.source_lock_path)
  }
}
// 画幅与镜头交接。这里验证可达性，不把关键词检查当作画面验收。
for(const file of ['AGENTS.md','剧本转分镜自动调用指令','剧本转分镜指令',
  ...['camera-motion-director','skill-release-vfx','manju-director','storyboard-director','storyboard-contact-sheet','director-previs'].map(n=>'skills/'+n+'-cn/SKILL.md')]){
  contains(file,['9:16','拆镜前'])
}
contains('剧本转分镜自检指令',['画幅复检','最挤帧','偏转','只审不改'])
const camera='skills/camera-motion-director-cn/'
for(const e of json(camera+'SOURCE_LOCK.json').framing_sources)expect(hash(e.path)===e.git_blob_sha,e.path)
for(const e of json('分镜规则清单.json').supplemental_references.filter(x=>x.git_blob_sha))expect(hash(e.path)===e.git_blob_sha,e.path)
contains('学员分镜双规则完整版.md',[read(camera+'references/画幅与运镜.md'),read('docs/技能释放与法术VFX提示词规范-V1.md')])
// 色彩/光影依赖的在线及离线可达性合同；不判断生成影像的美学质量。
const colorPath='docs/知识体系/分镜色彩圣经与ColorKey依赖-V1.md'
const lightingPath='docs/知识体系/镜头导演专项决策-V1.md'
const colorRoute=json('分镜规则清单.json').supplemental_references.find(e=>e.path===colorPath)
expect(Boolean(colorRoute && colorRoute.git_blob_sha===hash(colorPath) && colorRoute.required_when.includes('正式分镜')), '色彩动态清单强制入口与源SHA')
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','剧本转分镜总控-学员技能优先版-V3.0.md','docs/知识体系/分镜后镜头设计与制作依赖-V1.md','docs/知识体系/AIGC知识结构总图与跨技能调用规范-V1.md'])
  contains(p,['分镜色彩圣经与ColorKey依赖-V1.md'])
for(const n of ['storyboard-director-cn','manju-director-cn']){
  const d='skills/'+n+'/'
  const lock=json(d+'SOURCE_LOCK.json')
  for(const source of [colorPath,lightingPath]){
    const local='references/'+path.basename(source)
    contains(d+'SKILL.md',[local])
    expect(lock.files.some(e=>e.source_path===source&&e.package_path===local&&e.git_blob_sha===hash(source)),n+' 色彩/光影来源锁 '+local)
    expect(hash(d+local)===hash(source),n+' 色彩/光影离线原文 '+local)
  }
}
contains('学员分镜双规则完整版.md',[read(colorPath),read(lightingPath),'【正式分镜色彩依赖附录开始】','【正式分镜色彩依赖附录结束】'])
// 背景反推入口与交接合同。语义案例需按资产指令独立推演，实图另验。
contains('AGENTS.md',['资产指令 §03.1','仅做分镜'])
const assets=read('AIGC人物资产指令')
const start=assets.indexOf('### 03.1｜')
const end=assets.indexOf('## 04｜')
expect(start>assets.indexOf('## 03｜') && end>start,'背景反推须在资产规格前')
for(const term of ['时间线','反例','明确事实','高可信推断','美术补全','待确认设定','例外 ID','实际生效','受影响项']){
  expect(assets.slice(start,end).includes(term),'背景反推缺 '+term)
}
contains('AIGC人物资产指令',['背景验收','无图不判通过'])
contains('docs/知识体系/漫剧资产与分镜生产SOP-空间先行-V1.md',['§03.1','例外 ID'])
contains('skills/storyboard-director-cn/SKILL.md',['references/AIGC人物资产指令.md','背景编号','例外 ID'])
// 已声明的镜头设计路由：检查入口、目录、实际可读规则与正反例。
const catalog=json('docs/知识体系/镜头技巧决策目录-V1.json')
const gate=require('./shot-design-gate.cjs')
contains('AGENTS.md',['镜头导演专项决策-V1.md','tools/shot-design-gate.cjs'])
contains('docs/知识体系/分镜后镜头设计与制作依赖-V1.md',['镜头技巧决策目录-V1.json','tools/shot-design-gate.cjs'])
for(const p of new Set([...Object.values(catalog.features).flatMap(f=>f.routes),...catalog.methods.flatMap(m=>m.routes)]))expect(fs.existsSync(path.join(root,p)),'decision dependency '+p)
for(const result of gate.runFixtures(json('tools/tests/shot-design-gate-fixtures.json'),catalog))expect(result.pass,'shot decision fixture '+result.id+' '+result.actual)
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','docs/知识体系/分镜后镜头设计与制作依赖-V1.md'])
  contains(p,['题材与战斗反馈复审-V1.md'])
contains('AGENTS.md',['tools/combat-chain.cjs','require_chain'])
require('./tests/combat-chain.test.cjs')
require('./tests/shot-design-source.test.cjs')
require('./tests/shot-view.test.cjs')
require('./tests/visual-prompt.test.cjs')
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','docs/知识体系/题材与战斗反馈复审-V1.md'])
  contains(p,['交锋编排与按需取卡.md'])
require('./tests/combat-cards.test.cjs')
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','docs/知识体系/交锋编排与按需取卡.md','docs/知识体系/分镜后镜头设计与制作依赖-V1.md'])contains(p,['武戏跨镜演出与声画时序-V1.md'])
require('./tests/staging-performance.test.cjs')
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','docs/知识体系/武戏跨镜演出与声画时序-V1.md','docs/知识体系/分镜后镜头设计与制作依赖-V1.md'])contains(p,['武戏机位与构图决策-V1.md'])
require('./tests/camera-choice.test.cjs')
for(const p of ['AGENTS.md','README.md','docs/知识体系/按需能力调用与任务范围路由-V1.md','docs/知识体系/AIGC知识结构总图与跨技能调用规范-V1.md'])contains(p,['资产设计专业术语与任务依赖-V1.md'])
require('./tests/asset-design-route.test.cjs')
for(const p of ['AGENTS.md','docs/知识体系/资产设计专业术语与任务依赖-V1.md'])contains(p,['人物脸型发型与美型选角依赖-V1.md'])
require('./tests/face-hair-casting.test.cjs')
for(const p of ['AGENTS.md','skills/screenplay-development-cn/SKILL.md','剧本转分镜自动调用指令','docs/知识体系/服装设计与分区色彩依赖-V1.md'])contains(p,['剧本服装调度与跨阶段连续性-V1.md'])
require('./tests/wardrobe-continuity.test.cjs')
contains('AGENTS.md',['环境资产四视角选取与空间互证研究-V1.md','tools/environment-view-plan.cjs'])
contains('AIGC人物资产指令',['场景四视角资产生成规范','4张独立无人空景图','2列×2行','每次生图一个场景对象、一个机位、一张独立图'])
require('./tests/environment-view-plan.test.cjs')
for(const p of ['AGENTS.md','剧本转分镜自动调用指令','docs/知识体系/分镜后镜头设计与制作依赖-V1.md','docs/知识体系/按需能力调用与任务范围路由-V1.md'])contains(p,['商业视觉创意增强与按需调用-V1.md'])
require('./tests/visual-creative-gate.test.cjs')
for(const p of ['AGENTS.md','skills/screenplay-development-cn/SKILL.md','skills/creative-writing-router-cn/SKILL.md','docs/知识体系/按需能力调用与任务范围路由-V1.md'])contains(p,['商业内容创作与门店获客依赖-V1.md'])
require('./tests/commercial-content-gate.test.cjs')
contains('AGENTS.md',['跨集与旧稿复核.md','tools/series-review.cjs'])
require('./tests/series-review.test.cjs')
// Historical drafts may have known gaps. Report drift without failing unrelated builds.
const projectsDir=path.join(root,'projects','漫剧项目')
if(fs.existsSync(projectsDir)) for(const proj of fs.readdirSync(projectsDir,{withFileTypes:true})){
  if(!proj.isDirectory())continue
  for(const subdir of ['审核与测试','临时文件/剧本后台']){
    const auditDir=path.join(projectsDir,proj.name,subdir)
    if(!fs.existsSync(auditDir))continue
    for(const name of fs.readdirSync(auditDir).filter(n=>n.endsWith('跨集复核.json'))){
      try{
        const report=require('./series-review.cjs').run(JSON.parse(fs.readFileSync(path.join(auditDir,name),'utf8')))
        const stale=report.issues.filter(x=>x.code==='STALE').map(x=>x.at)
        console.log(JSON.stringify({project:proj.name,subdir,name,series_review:report.status,issues:report.issues.length,stale}))
        if(stale.length)console.warn('::warning::Historical series review needs refresh after source changes')
      }catch(e){ console.warn('::warning::Historical series review unavailable',JSON.stringify([proj.name,name,e.message])) }
    }
  }
}
console.log(JSON.stringify({skills:skills.length,templates:templates.length,checks,failures}))
if(failures)process.exitCode=1

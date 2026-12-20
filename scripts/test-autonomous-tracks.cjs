// 从仓库根目录运行。只检查入口、关键约束与离线副本，不验证市场或模型输出。
const fs = require('node:fs'), assert = require('node:assert/strict')
const read = p => fs.readFileSync(p,'utf8')
const rule = 'docs/剧本研发/自主创作赛道推荐.md'
for (const key of ['只问一题','男频、女频、男女通吃','当下热门','小众热门','统计期','实时热度未核实','等用户选','跳过选择','不启动市场调查','只委托推荐的到此停']) {
  assert.ok(read(rule).includes(key),key)
}
for (const entry of ['AGENTS.md','创作模式入口.md','docs/创作研发/创作模式与文体路由-V1.md']) {
  assert.ok(read(entry).includes(rule),entry)
}
for (const n of ['screenplay-development','creative-writing-router']) {
  const dir = 'skills/'+n+'-cn/'
  const route = read(dir+'SKILL.md')
  assert.ok(route.includes('仅有大题材仍推荐细分赛道') && route.includes(rule))
  const ref = JSON.parse(read(dir+'SOURCE_LOCK.json')).files.find(e=>e.source_path===rule)
  assert.ok(ref && route.includes(ref.package_path))
  assert.equal(read(dir+ref.package_path),read(rule))
}
console.log('PASS autonomous recommendation routes and offline copies')

// 从仓库根目录运行。只验证规则挂接与示例的简化几何、时序、端点，不分析视频。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = p => fs.readFileSync(p, 'utf8');
const asset = read('AIGC人物资产指令');
for (const p of ['AGENTS.md','AIGC人物资产指令','剧本转分镜指令','剧本转分镜自检指令',
  'skills/manju-director-cn/SKILL.md','skills/storyboard-director-cn/SKILL.md']) {
  assert.ok(read(p).includes('机械接口与装配'), p);
}
for (const e of JSON.parse(read('skills/manju-director-cn/SOURCE_LOCK.json')).files) {
  const s = read(e.source_path);
  assert.equal(read('skills/manju-director-cn/'+e.package_path), s);
  assert.equal(s.length, e.characters);
  assert.equal(require('node:child_process').execFileSync('git',['hash-object',e.source_path],{encoding:'utf8'}).trim(),e.git_blob_sha);
}
for (const e of JSON.parse(read('分镜规则清单.json')).rules) {
  assert.ok(read('学员分镜双规则完整版.md').includes(read(e.path)));
  assert.ok(read('学员分镜双规则完整版.md').includes(e.git_blob_sha));
}
const [,diameter,length,bore,stop] = asset.match(/圆芯直径 (\d+)、长度 (\d+)，净孔直径 (\d+)，止挡深度 (\d+)/).map(Number);
const good = {bore,stop,offset:0,depth:[0,50,100,100,100],lock:3,power:4};
function check({bore,stop,offset,depth,lock,power}) {
  if (bore-diameter <= 2*Math.abs(offset)) return '干涉';
  if (stop!==length || depth.at(-1)!==stop) return '不齐平';
  if (depth.some((z,i)=>z<0||z>stop||(i>0&&z<depth[i-1]))) return '行程错误';
  if (depth[lock-1]!==stop) return '提前锁止';
  if (power<=lock) return '提前通电';
  return '通过';
}
for (const [patch,expected] of [[{},'通过'],[{bore:79},'干涉'],[{offset:2},'干涉'],
  [{stop:90},'不齐平'],[{lock:2},'提前锁止'],[{power:2},'提前通电'],
  [{depth:[0,105,100,100,100]},'行程错误'],[{depth:[0,50,100,90,100]},'行程错误']]) {
  assert.equal(check({...good,...patch}),expected);
}
assert.deepEqual(good.depth.slice(0,3).map(z=>length-z),[100,50,0]);
assert.match(asset,/城端释放、岸端保留/);
const bridge = (base, retained, released) => base==='浮岛承台' && retained==='岸端' && released==='城端';
assert.ok(bridge('浮岛承台','岸端','城端'));
assert.ok(!bridge('浮岛承台','城端','岸端'));
assert.ok(!bridge('悬空','岸端','城端'));
console.log('PASS 规则入口、快照、8 个能源芯样例、外露长度与 3 个悬桥样例');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateProfileData} from './validate-genre-narrative-profiles.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const data=JSON.parse(fs.readFileSync(path.join(root,'docs/叙事设计/genre-narrative-profiles-v1.json'),'utf8'));
test('类型配置完整且标记为未量化假设',()=>{assert.deepEqual(validateProfileData(data),[]);});
test('热血与休闲的主要驱动明确不同',()=>{
 const h=data.profiles.find(x=>x.id==='hot-blooded-progression'),s=data.profiles.find(x=>x.id==='slice-of-life-healing');
 assert.ok(h.primary_strands.includes('行动与对抗'));
 assert.ok(h.primary_strands.includes('能力/策略成长'));
 assert.ok(s.primary_strands.includes('关系与生活状态'));
 assert.ok(s.primary_strands.includes('意义与归属'));
});
test('类型配置不得含固定比例字段',()=>{
 for(const p of data.profiles)assert.equal(Object.keys(p).some(k=>/%|percent|percentage|ratio|share_pct|weight_pct/i.test(k)),false);
});
test('未知回报通道应失败',()=>{const x=structuredClone(data);x.profiles[0].reward_channels.primary.push('C9');assert.ok(validateProfileData(x).some(e=>e.includes('未知回报通道')));});
test('缺失长期目标应失败',()=>{const x=structuredClone(data);delete x.profiles[0].goal_horizons.long;assert.ok(validateProfileData(x).some(e=>e.includes('goal_horizons.long')));});

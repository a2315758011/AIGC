#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = process.cwd();
const skillRoot = path.join(root, 'skills', 'wenxi-director-cn');
const lockPath = path.join(skillRoot, 'SOURCE_LOCK.json');
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
let failures = 0;
let checked = 0;
function fail(message) { failures++; console.error('FAIL ' + message); }
function gitBlobSha(buffer) {
  const header = Buffer.from('blob ' + buffer.length + '\0', 'utf8');
  return crypto.createHash('sha1').update(Buffer.concat([header, buffer])).digest('hex');
}
for (const item of lock.files || []) {
  const file = path.join(skillRoot, item.path);
  if (!fs.existsSync(file)) { fail('missing package file: ' + item.path); continue; }
  const buffer = fs.readFileSync(file);
  const text = buffer.toString('utf8');
  const sha = gitBlobSha(buffer);
  if (sha !== item.git_blob_sha) fail('blob SHA mismatch: ' + item.path + ' expected=' + item.git_blob_sha + ' actual=' + sha);
  if (text.length !== item.characters) fail('character count mismatch: ' + item.path + ' expected=' + item.characters + ' actual=' + text.length);
  checked++;
}
const authorityPath = path.join(root, lock.authority_source.path);
if (!fs.existsSync(authorityPath)) fail('missing authority source: ' + lock.authority_source.path);
else {
  const authority = fs.readFileSync(authorityPath);
  const text = authority.toString('utf8');
  const sha = gitBlobSha(authority);
  if (sha !== lock.authority_source.git_blob_sha) fail('authority blob SHA mismatch');
  if (text.length !== lock.authority_source.characters) fail('authority character count mismatch');
  const snapshot = fs.readFileSync(path.join(skillRoot, 'references', '文戏导演专项指令-V1.md'));
  if (!snapshot.equals(authority)) fail('offline reference snapshot differs from authority source');
  checked++;
}
try {
  JSON.parse(fs.readFileSync(path.join(skillRoot, 'tests', '文戏导演回归样例-V1.json'), 'utf8'));
  checked++;
} catch (error) { fail('regression fixture JSON parse failed: ' + error.message); }
for (const [file, marker] of [
  ['README.md', 'wenxi-director-cn'],
  ['skills/README.md', 'wenxi-director-cn'],
  ['docs/知识体系/按需能力调用与任务范围路由-V1.md', '文戏专项任务路由']
]) {
  const target = path.join(root, file);
  if (!fs.existsSync(target) || !fs.readFileSync(target, 'utf8').includes(marker)) fail('missing route/index marker in ' + file);
  else checked++;
}
if (failures) {
  console.error(`Wenxi package verification failed: ${failures} error(s), ${checked} check(s) completed`);
  process.exit(1);
}
console.log(`PASS: ${checked} package/source/index checks; ${(lock.files || []).length} pinned package files verified`);

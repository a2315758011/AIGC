'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {checkLocalFile} = require('../本地文件核验.js');

function project(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'aigc-local-'));
  t.after(() => fs.rmSync(temp, {recursive:true, force:true}));
  const root = path.join(temp, '剧');
  fs.mkdirSync(path.join(root, '测试'), {recursive:true});
  return {
    root, temp,
    write: (name, data) => fs.writeFileSync(path.join(root, name), data),
    code: (name, hash) => checkLocalFile(root, name, hash).code
  };
}
const sha = data => createHash('sha256').update(data).digest('hex');

test('只接受项目相对路径，拒绝空文件、目录及缺失文件', t => {
  const {write, code} = project(t);
  write('测试/a.txt', '中文');
  assert.equal(code('测试\\a.txt'), null);
  for (const p of [null, '', '/absolute', 'C:\\x', 'C:x', '\\\\server\\share', 'https://host/a']) {
    assert.equal(code(p), 'FILE_PATH_INVALID');
  }
  assert.equal(code('..\\other'), 'FILE_OUTSIDE_PROJECT');
  assert.equal(code('测试'), 'FILE_NOT_REGULAR');
  assert.equal(code('缺失'), 'FILE_NOT_FOUND');
  write('空', '');
  assert.equal(code('空'), 'FILE_EMPTY');
});

test('实际路径越界时拒绝读取', t => {
  const {root, temp, code} = project(t);
  const outside = path.join(temp, '剧备份');
  fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'x'), 'x');
  fs.symlinkSync(outside, path.join(root, '指向外部'), 'junction');
  assert.equal(code('指向外部/x'), 'FILE_OUTSIDE_PROJECT');
});

test('LFS 指针即使摘要匹配也不充当图片', t => {
  const {write, code} = project(t);
  const pointer = 'version https://git-lfs.github.com/spec/v1\r\noid sha256:' + '0'.repeat(64) + '\r\nsize 68\r\n';
  write('a.png', pointer);
  assert.equal(code('a.png', sha(pointer)), 'FILE_LFS_POINTER');
});

test('分块核对完整摘要，拒绝非法与错配的 SHA-256', t => {
  const {write, code} = project(t);
  const data = Buffer.alloc(524289, 9);
  write('长.bin', data);
  assert.equal(code('长.bin', 'SHA256:' + sha(data).toUpperCase()), null);
  for (const v of ['', '123', 42, []]) assert.equal(code('长.bin', v), 'FILE_HASH_INVALID');
  data[data.length - 1] = 8;
  assert.equal(code('长.bin', sha(data)), 'FILE_HASH_MISMATCH');
});

test('PNG、WebP 和 JPEG 基础封装检查，截断和错后缀均拒绝', t => {
  const {write, code} = project(t);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const webp = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
  // 合成的 JPEG 首尾标记只用于测试封装，不提供像素解码证据。
  const jpeg = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');
  for (const [file, data] of [['a.PNG', png], ['a.webp', webp], ['a.jpeg', jpeg], ['a.jpg', jpeg]]) {
    write(file, data);
    assert.equal(code(file, sha(data)), null);
    const cut = data.subarray(0, data.length - 1);
    write(file, cut);
    assert.equal(code(file, sha(cut)), 'FILE_IMAGE_STRUCTURE_INVALID');
  }
  write('a.png', webp);
  assert.equal(code('a.png'), 'FILE_IMAGE_STRUCTURE_INVALID');
});

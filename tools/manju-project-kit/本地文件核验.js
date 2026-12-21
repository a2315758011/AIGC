'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

// 只核对常见图片的基本封装。不能证明像素可解码、画面合格或软件兼容。
function plausibleImage(ext, head, tail, size) {
  switch (ext) {
    case '.png':
      return size >= 57 && head.toString('hex', 0, 16) === '89504e470d0a1a0a0000000d49484452'
        && head.readUInt32BE(16) > 0 && head.readUInt32BE(20) > 0
        && tail.toString('hex') === '0000000049454e44ae426082';
    case '.jpg':
    case '.jpeg':
      return size >= 12 && head.toString('hex', 0, 3) === 'ffd8ff'
        && tail.readUInt16BE(10) === 0xffd9;
    case '.webp':
      return size >= 20 && head.toString('latin1', 0, 4) === 'RIFF'
        && head.readUInt32LE(4) + 8 === size && head.toString('latin1', 8, 12) === 'WEBP'
        && ['VP8 ', 'VP8L', 'VP8X'].includes(head.toString('latin1', 12, 16))
        && head.readUInt32LE(16) > 0 && head.readUInt32LE(16) <= size - 20;
    default:
      return true;
  }
}

function checkLocalFile(root, relativePath, expectedSha256) {
  if (typeof relativePath !== 'string' || !relativePath.trim()
      || /[:\0]/.test(relativePath) || path.win32.isAbsolute(relativePath)) {
    return {code:'FILE_PATH_INVALID'};
  }
  const parts = relativePath.split(/[\\/]/);
  if (parts.includes('..')) return {code:'FILE_OUTSIDE_PROJECT'};
  let fd;
  try {
    const base = fs.realpathSync(root);
    const file = fs.realpathSync(path.join(base, ...parts));
    const rel = path.relative(base, file);
    if (path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep)) {
      return {code:'FILE_OUTSIDE_PROJECT'};
    }
    if (!fs.statSync(file).isFile()) return {code:'FILE_NOT_REGULAR'};
    fd = fs.openSync(file, 'r');
    const {size} = fs.fstatSync(fd);
    if (!size) return {code:'FILE_EMPTY'};
    const head = Buffer.alloc(Math.min(128, size));
    const tail = Buffer.alloc(Math.min(12, size));
    if (fs.readSync(fd, head, 0, head.length, 0) !== head.length ||
        fs.readSync(fd, tail, 0, tail.length, size - tail.length) !== tail.length) {
      return {code:'FILE_READ_FAILED'};
    }
    if (/^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\n/.test(head.toString('latin1'))) {
      return {code:'FILE_LFS_POINTER'};
    }
    if (!plausibleImage(path.extname(relativePath).toLowerCase(), head, tail, size)) {
      return {code:'FILE_IMAGE_STRUCTURE_INVALID'};
    }
    if (expectedSha256 != null) {
      const expected = typeof expectedSha256 === 'string' && expectedSha256.trim().toLowerCase().replace(/^sha256:/, '');
      if (!expected || !/^[a-f0-9]{64}$/.test(expected)) return {code:'FILE_HASH_INVALID'};
      const hash = createHash('sha256');
      const chunk = Buffer.allocUnsafe(Math.min(size, 256 * 1024));
      for (let offset = 0; offset < size;) {
        const n = fs.readSync(fd, chunk, 0, Math.min(size - offset, chunk.length), offset);
        if (!n) return {code:'FILE_READ_FAILED'};
        hash.update(chunk.subarray(0, n));
        offset += n;
      }
      if (fs.fstatSync(fd).size !== size || hash.digest('hex') !== expected) return {code:'FILE_HASH_MISMATCH'};
    }
    return {code:null};
  } catch (err) {
    return {code:err.code === 'ENOENT' ? 'FILE_NOT_FOUND' : 'FILE_READ_FAILED'};
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}
module.exports = {checkLocalFile};

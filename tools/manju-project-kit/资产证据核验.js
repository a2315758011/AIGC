'use strict';

const path = require('node:path');
const {approved} = require('./项目验收.js');
const {checkLocalFile} = require('./本地文件核验.js');
const list = value => Array.isArray(value) ? value : [];
const field = value => typeof value === 'string' ? value.trim() : '';
const key = value => field(value).replaceAll('\\','/').replace(/^\.\//,'');
const known = id => field(id) && !/待分配|待填写/.test(id);

// 限定到模板所在目录的顶层记录或记录数组。不要把历史、内嵌引用当作新的批准记录。
function checkAssets(root, parsed, errors, warnings, projectId) {
  const ids = new Set(), current = [], jobs = [], reviews = [], manifest = [];
  const checked = new Map();
  for (const [file, data] of parsed) {
    const dir = path.relative(root,file).split(path.sep)[0];
    for (const o of Array.isArray(data) ? data : [data]) {
      if (!o || typeof o !== 'object') continue;
      if (dir === '10_生成记录' && known(o.生成任务编号)) {
        if (['失败','技术失败','已取消','已废弃','平台拒绝','质量不合格'].includes(o.结果状态)) continue;
        if (projectId && known(o.关联项目编号) && o.关联项目编号 !== projectId) {
          warnings.push({code:'TASK_PROJECT_UNRESOLVED', task:o.生成任务编号});
          continue;
        }
        jobs.push(o);
      }
      if (dir === '11_验收记录' && known(o.验收编号)) {
        if (projectId && known(o.项目编号) && o.项目编号 !== projectId) {
          warnings.push({code:'REVIEW_PROJECT_UNRESOLVED', review:o.验收编号});
          continue;
        }
        reviews.push(o);
      }
      function register(id, version, status, files) {
        if (!known(id)) return;
        ids.add(id);
        if (approved(status)) current.push({id, version:field(version), files});
      }
      if (dir === '02_人物资产') register(o.人物编号, o.外观母版版本, o.资产验收状态, list(o.人物参考图));
      if (dir === '05_道具资产') register(o.道具编号, o.资产版本, o.验收状态, o.外观母版 ? [o.外观母版] : []);
      if (dir === '03_场景空间母版') register(o.场景编号, o.版本, o.验收状态, list(o.资产文件));
      if (dir === '12_归档与版本' && path.basename(file) === '项目资产清单.json') {
        if (projectId && known(o.项目编号) && o.项目编号 !== projectId) {
          warnings.push({code:'MANIFEST_PROJECT_UNRESOLVED'});
          continue;
        }
        for (const item of list(o.文件)) if (known(item?.资产编号)) {
          ids.add(item.资产编号);
          manifest.push(item);
        }
      }
    }
  }

  // 声音、风格等可能来自外部库。未解析的引用只能交给人工复核。
  for (const job of jobs) {
    if (job.参考资产编号 != null && !Array.isArray(job.参考资产编号)) {
      warnings.push({code:'REFERENCE_LIST_INVALID', task:job.生成任务编号});
      continue;
    }
    for (const ref of list(job.参考资产编号)) {
      if (!ids.has(ref)) warnings.push({code:'REFERENCE_UNRESOLVED', task:job.生成任务编号, ref});
    }
  }

  for (const {id, version, files} of current) {
    const context = {asset:id, version:version || null};
    const paths = new Set(files.map(key).filter(Boolean));
    const compatible = o => !version || !field(o.资产版本) || version === field(o.资产版本);
    const sameVersion = o => version && version === field(o.资产版本);
    const sameFile = o => list(o.证据文件).some(f => paths.has(key(f)));
    const matches = reviews.filter(o => o.资产编号 === id && compatible(o) && (sameVersion(o) || sameFile(o)));
    const sources = jobs.filter(o => o.关联资产编号 === id && compatible(o) &&
      ['已生成','已通过','验收通过','已验收','成功'].includes(o.结果状态));
    const entries = manifest.filter(o => o.资产编号 === id &&
      (!version || !field(o.版本) || version === field(o.版本)));
    if (!version) {
      const versions = new Set([
        ...matches.map(o => field(o.资产版本)),
        ...sources.filter(o => list(o.结果文件).some(f => paths.has(key(f)))).map(o => field(o.资产版本)),
        ...entries.filter(o => paths.has(key(o.相对路径))).map(o => field(o.版本))
      ].filter(Boolean));
      if (versions.size > 1) warnings.push({code:'ASSET_VERSION_AMBIGUOUS', ...context, versions:[...versions]});
    }
    const accepted = matches.filter(o => approved(o.结论) && o.是否允许作为正式参考母版 === true);
    if (!accepted.length) warnings.push({code:'APPROVAL_UNRESOLVED', ...context});
    for (const review of matches) {
      if (['拒收','已驳回','不通过','未通过'].includes(review.结论) ||
          (approved(review.结论) && review.是否允许作为正式参考母版 === false)) {
        // 未标版本的旧档案或同版多次复验不能自动断言哪次生效。
        const target = accepted.length || !sameVersion(review) ? warnings : errors;
        target.push({code:'APPROVAL_CONFLICT', ...context, review:review.验收编号});
      }
    }
    if (!paths.size || files.some(f => !key(f))) warnings.push({code:'MASTER_PATH_UNRESOLVED', ...context});
    for (const review of accepted) {
      const proof = list(review.证据文件);
      if (!proof.length) warnings.push({code:'PROOF_MISSING', ...context, review:review.验收编号});
      for (const file of proof) {
        if (key(file)) paths.add(key(file));
        else warnings.push({code:'PROOF_PATH_UNRESOLVED', ...context, review:review.验收编号});
      }
    }

    // 只核实当前选用路径。失败任务、旧版以及同批未采用的候选均不要求落盘。
    for (const file of paths) {
      if (/^[a-z][a-z0-9+.-]*:\/\//i.test(file)) {
        warnings.push({code:'EXTERNAL_FILE_UNVERIFIED', ...context});
        continue;
      }
      const hashes = new Set();
      function addHash(value) {
        if (value != null) hashes.add(typeof value === 'string' ? value.trim().toLowerCase().replace(/^sha256:/,'') : value);
      }
      for (const item of entries) if (key(item.相对路径) === file) addHash(item['SHA-256']);
      for (const job of sources) {
        list(job.结果文件).forEach((result, i) => {
          if (key(result) === file) addHash(list(job.文件哈希)[i]);
        });
      }
      if (!hashes.size && files.some(f => key(f) === file)) warnings.push({code:'MASTER_HASH_UNVERIFIED', ...context, file});
      if (hashes.size > 1) warnings.push({code:'MASTER_HASH_AMBIGUOUS', ...context, file});
      const hash = hashes.size === 1 ? [...hashes][0] : undefined;
      const cacheKey = JSON.stringify([file,hash]);
      if (!checked.has(cacheKey)) checked.set(cacheKey,checkLocalFile(root,file,hash));
      const {code} = checked.get(cacheKey);
      if (code) errors.push({code, ...context, file});
    }
  }
  return {approvedRecords:current.length, localChecks:checked.size};
}
module.exports = {checkAssets};

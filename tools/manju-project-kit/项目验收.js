'use strict';

const checks = Object.keys(require('./templates/镜头与分镜/镜头状态继承.json').连续性检查);
const approved = status => ['已验收','已通过','通过'].includes(status);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && !/待分配|待填写|待确认|待核实|^未知$/.test(value.trim()) ? value.trim() : '';

function checkShot({id, o}, errors) {
  if (!approved(o.验收状态)) return;
  const result = record(o.连续性检查) ? o.连续性检查 : {};
  const fields = [...new Set([...checks, ...Object.keys(result)])].filter(k => result[k] !== true);
  if (fields.length) errors.push({code:'CONTINUITY_CHECK_INCOMPLETE', shot:id, fields});
}

// 只比较显式名称或编号，不从场景名称推测空间拓扑。
function namedList(items, fields, minimum) {
  if (!Array.isArray(items) || items.length < minimum) return false;
  const keys = items.map(item => record(item)
    ? [...fields,'编号','id','名称','name'].map(k => text(item[k])).find(Boolean)
    : text(item));
  return keys.every(Boolean) && new Set(keys).size === keys.length;
}
function checkScene({id, o}, errors) {
  if (!['已锁定','SPACE_BASELINE_LOCKED'].includes(o.锁定状态)) return;
  const fail = code => errors.push({code, scene:id});
  const b = o.空间边界 || {};
  const open = o.空间类型 === '开放';
  if (o.空间类型 != null && !open && o.空间类型 !== '室内') fail('LOCKED_SCENE_TYPE_UNKNOWN');
  const positive = n => ['string','number'].includes(typeof n) && Number.isFinite(Number(n)) && Number(n)>0;
  const relative = open && b.长 == null && b.宽 == null && text(b.尺度依据);
  if (!relative && !(positive(b.长) && positive(b.宽))) fail('LOCKED_SCENE_DIMENSIONS_INVALID');
  if (!namedList(o.区域列表,['区域编号','区域名称','region_id'],1)) fail('LOCKED_SCENE_REGIONS_MISSING');
  if (open) {
    if (!namedList(b.边界锚点,['锚点编号','锚点名称','anchor_id'],2)) fail('OPEN_SCENE_BOUNDARY_MISSING');
    if (!namedList(b.支撑面,['支撑面编号','支撑面名称','surface_id'],1)) fail('OPEN_SCENE_SUPPORT_MISSING');
  } else if (!namedList(b.墙体列表,['墙体编号','墙体名称','墙面编号','方位','方向','wall_id'],4)) {
    fail('LOCKED_SCENE_WALLS_INCOMPLETE');
  }
}

module.exports = {checkScene, checkShot, approved};

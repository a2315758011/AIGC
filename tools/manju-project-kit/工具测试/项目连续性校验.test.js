'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {validateProject,REQUIRED_DIRS}=require('../项目连续性校验.js');
function fixture(){const prefixes=[path.join(os.homedir(),'AppData','LocalLow','Temp','temp-manju-vault-'),path.join(os.tmpdir(),'temp-manju-vault-')];let root=null;const failures=[];for(const prefix of prefixes){try{const probe=fs.mkdtempSync(prefix);fs.rmSync(probe,{recursive:true,force:true});if(fs.existsSync(probe))throw new Error('临时目录不可清理：'+probe);root=fs.mkdtempSync(prefix);break;}catch(e){failures.push(e.message);}}if(!root)throw new Error('无法创建可清理的测试临时目录：'+failures.join('；'));for(const d of REQUIRED_DIRS)fs.mkdirSync(path.join(root,d),{recursive:true});fs.writeFileSync(path.join(root,'00_项目档案','项目档案.json'),JSON.stringify({项目编号:'剧集-TEST-001',项目名称:'测试剧'}));fs.writeFileSync(path.join(root,'03_场景空间母版','scene-001.json'),JSON.stringify({场景编号:'场景-001',锁定状态:'待确认',合法通行路径:[{路径编号:'路径-001',起点场景编号:'场景-001',终点场景编号:'场景-002'}]}));fs.writeFileSync(path.join(root,'03_场景空间母版','scene-002.json'),JSON.stringify({场景编号:'场景-002',锁定状态:'待确认'}));return root;}
function write(root,rel,obj){const p=path.join(root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(obj,null,2));}
function shot(id,scene,prev=null,start=null,end=null,extra={}){return{镜头编号:id,场景编号:scene,上一镜编号:prev,本镜开始状态快照编号:start,本镜结束状态快照编号:end,场景切换依据:{是否切换:false,切换事件编号:null,剧本依据:'',通行路径编号:null},...extra};}
function clean(root){fs.rmSync(root,{recursive:true,force:true});}
test('空白项目通过基础检查并提示待完善',()=>{const r=fixture();try{const x=validateProject(r);assert.equal(x.valid,true);assert.equal(x.status,'PASS_WITH_WARNINGS');assert.ok(x.warnings.some(w=>w.code==='NO_SHOTS_YET'));}finally{clean(r);}});
test('重复镜头编号必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001'));write(r,'08_镜头与分镜/b.json',shot('镜头-001','场景-001'));assert.ok(validateProject(r).errors.some(e=>e.code==='DUPLICATE_ASSET_ID'));}finally{clean(r);}});
test('上一镜不存在必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-002','场景-001','镜头-001'));assert.ok(validateProject(r).errors.some(e=>e.code==='PREVIOUS_SHOT_NOT_FOUND'));}finally{clean(r);}});
test('场景切换缺少剧本依据必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001',null,null,'状态-001'));write(r,'08_镜头与分镜/b.json',shot('镜头-002','场景-002','镜头-001','状态-001','状态-002'));assert.ok(validateProject(r).errors.some(e=>e.code==='SCENE_SWITCH_WITHOUT_EVIDENCE'));}finally{clean(r);}});
test('镜头状态快照断链必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001',null,null,'状态-001'));write(r,'08_镜头与分镜/b.json',shot('镜头-002','场景-001','镜头-001','状态-999','状态-002'));assert.ok(validateProject(r).errors.some(e=>e.code==='SHOT_STATE_CHAIN_MISMATCH'));}finally{clean(r);}});
test('有剧本事件编号与依据后允许场景切换',()=>{const r=fixture();try{write(r,'02_人物资产/person.json',{人物编号:'人物-001'});write(r,'07_人物站位与姿态/s1.json',{记录编号:'状态-001',人物编号:'人物-001',场景编号:'场景-001',镜头编号:'镜头-001',时间点:'结束'});write(r,'07_人物站位与姿态/s2.json',{记录编号:'状态-002',人物编号:'人物-001',场景编号:'场景-002',镜头编号:'镜头-002',时间点:'开始',继承来源状态编号:'状态-001'});write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001',null,null,'状态-001'));write(r,'08_镜头与分镜/b.json',shot('镜头-002','场景-002','镜头-001','状态-001','状态-002',{场景切换依据:{是否切换:true,切换事件编号:'事件-003',剧本依据:'原剧本明确写出人物从走廊进入教室',通行路径编号:'路径-001'}}));assert.equal(validateProject(r).valid,true);}finally{clean(r);}});
test('损坏 JSON 必须失败',()=>{const r=fixture();try{fs.writeFileSync(path.join(r,'08_镜头与分镜','bad.json'),'{broken');assert.ok(validateProject(r).errors.some(e=>e.code==='JSON_INVALID'));}finally{clean(r);}});
test('已锁定场景必须具备尺寸、四面墙和区域',()=>{const r=fixture();try{write(r,'03_场景空间母版/scene.json',{场景编号:'场景-001',锁定状态:'已锁定',空间边界:{长:0,宽:4,墙体列表:[]},区域列表:[]});const x=validateProject(r);assert.ok(x.errors.some(e=>e.code==='LOCKED_SCENE_DIMENSIONS_INVALID'));assert.ok(x.errors.some(e=>e.code==='LOCKED_SCENE_WALLS_INCOMPLETE'));assert.ok(x.errors.some(e=>e.code==='LOCKED_SCENE_REGIONS_MISSING'));}finally{clean(r);}});

test('镜头引用不存在的场景母版必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-不存在'));assert.ok(validateProject(r).errors.some(e=>e.code==='SHOT_SCENE_NOT_FOUND'));}finally{clean(r);}});
test('已验收镜头必须完成全部连续性检查',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001',null,null,null,{验收状态:'已通过',连续性检查:{人物位置继承:true,身体朝向继承:false,头部视线继承:true,手脚接触继承:true,道具持有继承:true,场景空间母版一致:true,摄影轴线成立:true}}));assert.ok(validateProject(r).errors.some(e=>e.code==='CONTINUITY_CHECK_INCOMPLETE'));}finally{clean(r);}});
test('人物状态继承来源必须存在',()=>{const r=fixture();try{write(r,'02_人物资产/person.json',{人物编号:'人物-001'});write(r,'07_人物站位与姿态/state.json',{记录编号:'状态-001',人物编号:'人物-001',继承来源状态编号:'状态-不存在',世界位置:{X:0,Y:0,Z:0}});assert.ok(validateProject(r).errors.some(e=>e.code==='INHERITED_PERSON_STATE_NOT_FOUND'));}finally{clean(r);}});

test('人物状态不得继承其他人物的状态',()=>{const r=fixture();try{write(r,'02_人物资产/a.json',{人物编号:'人物-001'});write(r,'02_人物资产/b.json',{人物编号:'人物-002'});write(r,'07_人物站位与姿态/a.json',{记录编号:'状态-A',人物编号:'人物-001'});write(r,'07_人物站位与姿态/b.json',{记录编号:'状态-B',人物编号:'人物-002',继承来源状态编号:'状态-A'});assert.ok(validateProject(r).errors.some(e=>e.code==='PERSON_STATE_INHERITANCE_MISMATCH'));}finally{clean(r);}});
test('镜头引用不存在的人物状态快照必须失败',()=>{const r=fixture();try{write(r,'08_镜头与分镜/a.json',shot('镜头-001','场景-001',null,null,'状态-不存在'));assert.ok(validateProject(r).errors.some(e=>e.code==='SHOT_END_STATE_NOT_FOUND'));}finally{clean(r);}});
test('已验收人物状态必须具备人物、场景、镜头、时间和三维坐标',()=>{const r=fixture();try{write(r,'02_人物资产/person.json',{人物编号:'人物-001'});write(r,'07_人物站位与姿态/state.json',{记录编号:'状态-001',人物编号:'人物-001',状态可信度:'已验收',世界位置:{X:0,Y:null,Z:0}});const x=validateProject(r);assert.ok(x.errors.some(e=>e.code==='VERIFIED_STATE_POSITION_INCOMPLETE'));assert.ok(x.errors.some(e=>e.code==='VERIFIED_STATE_SHOT_MISSING'));assert.ok(x.errors.some(e=>e.code==='VERIFIED_STATE_SCENE_MISSING'));assert.ok(x.errors.some(e=>e.code==='VERIFIED_STATE_TIME_MISSING'));}finally{clean(r);}});

// 与现有 CI 共用入口；每项使用一次性项目，不改真实项目。
require('./本地文件核验.cases.js');
const {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const shotTemplate = require('../templates/镜头与分镜/镜头状态继承.json');
const sceneTemplate = require('../templates/场景空间母版/空间母版.json');
const okChecks = Object.fromEntries(Object.keys(shotTemplate.连续性检查).map(k=>[k,true]));
function example(t) {
  const root=fixture();
  t.after(()=>clean(root));
  const s={...shot('H','场景-001'),验收状态:'已验收',连续性检查:{...okChecks}};
  const save=()=>write(root,'08_镜头与分镜/shot.json',s);
  save();
  return {root,s,save,run:()=>validateProject(root)};
}
const codes = r => r.errors.map(x=>x.code);
test('完整七项可验收，草稿不强制；删除整表、单项漏填和非布尔值不得放行', t=>{
  const {s,save,run}=example(t);
  assert.equal(Object.keys(okChecks).length,7);
  assert.equal(run().status,'PASS');
  for(const checks of [undefined,{},[],null,'通过']) {
    s.连续性检查=checks; save();
    assert.equal(run().errors.find(x=>x.code==='CONTINUITY_CHECK_INCOMPLETE').fields.length,7);
  }
  for(const k of Object.keys(okChecks)) {
    for(const value of [undefined,'true',false]) {
      s.连续性检查={...okChecks,[k]:value}; save();
      assert.deepEqual(run().errors[0].fields,[k]);
    }
  }
  s.验收状态='待验收';save();
  assert.equal(run().valid,true);
});
test('中文和英文锁定均检查有效墙体、区域，旧项目可沿用室内数据', t=>{
  const {root,run}=example(t);
  const walls=['东','西','南','北'];
  for(const lock of ['已锁定','SPACE_BASELINE_LOCKED']) {
    function check(w,areas=['大厅']) {
      write(root,'03_场景空间母版/scene-001.json',{场景编号:'场景-001',锁定状态:lock,空间边界:{长:8,宽:4,墙体列表:w},区域列表:areas});
      return run();
    }
    assert.equal(check(walls).status,'PASS');
    assert.equal(check(walls.map(方向=>({方向}))).valid,true);
    for(const w of [[],[null,null,null,null],['东','东','南','北'],[{},'西','南','北']])
      assert.ok(codes(check(w)).includes('LOCKED_SCENE_WALLS_INCOMPLETE'));
    assert.ok(codes(check(walls,[' '])).includes('LOCKED_SCENE_REGIONS_MISSING'));
  }
});
test('悬桥明确声明开放空间后允许无墙，仍核边界、支撑、区域与相对尺度证据',t=>{
  const {root,run}=example(t);
  function check(change={},type='开放') {
    const b={...sceneTemplate.空间边界,边界锚点:['城端','岸端'],支撑面:['桥面'],尺度依据:'批准总览图中的粮车宽度',...change};
    write(root,'03_场景空间母版/scene-001.json',{...sceneTemplate,场景编号:'场景-001',场景名称:'露天悬桥',空间类型:type,锁定状态:'已锁定',区域列表:['桥头'],空间边界:b});
    return run();
  }
  assert.equal(check().status,'PASS');
  assert.equal(check({长:12,宽:3,尺度依据:''}).status,'PASS');
  assert.ok(codes(check({边界锚点:['岸端','岸端']})).includes('OPEN_SCENE_BOUNDARY_MISSING'));
  assert.ok(codes(check({支撑面:[]})).includes('OPEN_SCENE_SUPPORT_MISSING'));
  assert.ok(codes(check({尺度依据:''})).includes('LOCKED_SCENE_DIMENSIONS_INVALID'));
  assert.ok(codes(check({},'室内')).includes('LOCKED_SCENE_WALLS_INCOMPLETE'));
  assert.ok(codes(check({},'不明')).includes('LOCKED_SCENE_TYPE_UNKNOWN'));
});
function media(t) {
  const {root,run}=example(t);
  const file='05_道具资产/信封.png';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
  const hash=createHash('sha256').update(png).digest('hex');
  fs.writeFileSync(path.join(root,file),png);
  const asset={道具编号:'P',资产版本:'v2',外观母版:file,验收状态:'已验收'};
  const job={生成任务编号:'G',关联资产编号:'P',资产版本:'v2',结果状态:'已生成',参考资产编号:['场景-001'],结果文件:['未选中.png',file],文件哈希:['0'.repeat(64),hash]};
  const qa={验收编号:'A',资产编号:'P',资产版本:'v2',结论:'通过',是否允许作为正式参考母版:true,证据文件:[file]};
  function save() {
    write(root,'05_道具资产/p.json',asset);
    write(root,'10_生成记录/g.json',job);
    write(root,'11_验收记录/a.json',qa);
  }
  save();
  return {root,file,hash,asset,job,qa,save,run};
}
test('校验采用的实物及索引对应的摘要，忽略废弃候选、失败任务和旧版拒收',t=>{
  const {root,file,job,qa,save,run}=media(t);
  write(root,'10_生成记录/failed.json',{...job,生成任务编号:'G0',结果状态:'技术失败',文件哈希:['x','x']});
  write(root,'11_验收记录/old.json',{...qa,资产版本:'v1',结论:'拒收',是否允许作为正式参考母版:false});
  assert.equal(run().status,'PASS');
  assert.equal(run().assetEvidence.localChecks,1);
  job.文件哈希[1]='0'.repeat(64);save();
  assert.deepEqual(codes(run()),['FILE_HASH_MISMATCH']);
  fs.writeFileSync(path.join(root,file),'坏图');
  assert.deepEqual(codes(run()),['FILE_IMAGE_STRUCTURE_INVALID']);
  fs.unlinkSync(path.join(root,file));
  assert.deepEqual(codes(run()),['FILE_NOT_FOUND']);
});
test('通过与同版拒收冲突要阻断；旧档无明确版本时只提示，不能把旧版审批转给新版',t=>{
  const {asset,qa,save,run}=media(t);
  qa.结论='拒收'; qa.是否允许作为正式参考母版=false;save();
  assert.ok(codes(run()).includes('APPROVAL_CONFLICT'));
  delete asset.资产版本;save();
  assert.equal(run().valid,true);
  assert.ok(run().warnings.some(x=>x.code==='APPROVAL_CONFLICT'));
  qa.结论='通过';qa.是否允许作为正式参考母版=true;save();
  assert.equal(run().status,'PASS');
  qa.证据文件=['其他版本.png'];save();
  assert.deepEqual(run().warnings.map(x=>x.code),['APPROVAL_UNRESOLVED']);
  asset.资产版本='v2';save();
  assert.deepEqual(codes(run()),['FILE_NOT_FOUND']);
});
test('外部参考待核实，普通模式保留警告，严格模式以 2 返回，真实错误返回 1',t=>{
  const {root,job,save,run,file}=media(t);
  const cli=(...opts)=>spawnSync(process.execPath,[require.resolve('../项目连续性校验.js'),'--project',root,...opts]).status;
  assert.equal(cli('--strict'),0);
  job.参考资产编号.push('外部音色');save();
  assert.deepEqual(run().warnings.map(x=>x.code),['REFERENCE_UNRESOLVED']);
  assert.equal(cli(),0);assert.equal(cli('--strict'),2);
  fs.unlinkSync(path.join(root,file));
  assert.equal(cli('--strict'),1);
});
test('手工母版可用项目清单佐证，跨项目记录不能替代本项目；缺摘要提示复核',t=>{
  const {root,job,hash,file,save,run}=media(t);
  job.文件哈希=[];save();
  assert.equal(run().warnings[0].code,'MASTER_HASH_UNVERIFIED');
  const item={资产编号:'P',版本:'v2',相对路径:file,'SHA-256':hash};
  const manifest=id=>write(root,'12_归档与版本/项目资产清单.json',{项目编号:id,文件:[item]});
  manifest('另一个项目');
  assert.ok(run().warnings.some(w=>w.code==='MANIFEST_PROJECT_UNRESOLVED'));
  manifest('剧集-TEST-001');assert.equal(run().status,'PASS');
  item['SHA-256']='0'.repeat(64);manifest('剧集-TEST-001');
  assert.deepEqual(codes(run()),['FILE_HASH_MISMATCH']);
});
test('未采用的道具草稿无需落盘；当前外部母版不下载，明确提示待复核',t=>{
  const {root,asset,qa,save,run,file}=media(t);
  fs.unlinkSync(path.join(root,file));
  asset.验收状态='待验收'; save();
  assert.equal(run().assetEvidence.localChecks,0);
  assert.equal(run().status,'PASS');
  asset.验收状态='已验收';asset.外观母版='https://example.invalid/reference.png';
  qa.证据文件=[asset.外观母版];save();
  assert.deepEqual(run().warnings.map(w=>w.code),['EXTERNAL_FILE_UNVERIFIED']);
  assert.equal(run().assetEvidence.localChecks,0);
});
test('无版本旧档不能用同路径 v1 审批证明 v2 生成结果',t=>{
  const {asset,qa,save,run}=media(t);
  delete asset.资产版本;qa.资产版本='v1';save();
  assert.ok(run().warnings.some(w=>w.code==='ASSET_VERSION_AMBIGUOUS'));
});
test('其他项目的验收记录不能证明当前项目同名同版资产',t=>{
  const {qa,save,run}=media(t);
  qa.项目编号='另一个项目';save();
  assert.ok(run().warnings.some(w=>w.code==='APPROVAL_UNRESOLVED'));
});
test('有值但未按数组提供的参考编号需要复核',t=>{
  const {job,save,run}=media(t);
  job.参考资产编号='错误格式';save();
  assert.ok(run().warnings.some(w=>w.code==='REFERENCE_LIST_INVALID'));
});
test('空项目模板保持草稿，人物与场景正式文件单独核对',t=>{
  const root=fixture();
  t.after(()=>clean(root));
  for (const dir of REQUIRED_DIRS) {
    const name=dir.slice(3),src=path.join(__dirname,'..','templates',name);
    if (!fs.existsSync(src)) continue;
    for (const f of fs.readdirSync(src).filter(f=>f.endsWith('.json')))
      fs.copyFileSync(path.join(src,f),path.join(root,dir,f));
  }
  const blank=validateProject(root);
  assert.equal(blank.status,'PASS_WITH_WARNINGS');
  assert.equal(blank.assetEvidence.localChecks,0);
  write(root,'02_人物资产/a.json',{人物编号:'A',外观母版版本:'v1',资产验收状态:'已通过',人物参考图:['人物.png']});
  write(root,'03_场景空间母版/b.json',{场景编号:'B',版本:'v1',验收状态:'已验收',资产文件:['场景.png']});
  assert.deepEqual(validateProject(root).errors.filter(x=>x.code==='FILE_NOT_FOUND').map(e=>e.asset).sort(),['A','B']);
});

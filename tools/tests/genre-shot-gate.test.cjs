const test=require('node:test'),assert=require('node:assert/strict');
const {audit}=require('../genre-shot-gate.cjs');
function plan(scope='storyboard'){
 return {scope,script_version:'test',beats:[{id:'b1',source_ref:'合成御剑示意',genre:'修仙',medium:'真人CG',promise:'看见虚构能力差距',genre_status:'confirmed',genre_evidence:'御剑和虚空掌',genre_sensitive:true,supernatural:true,interaction:true,world_rule:'已设虚构灵力作用',expression:'相遇和双边状态',exclusions:'无反噬设定不加',mechanism_evidence:'两种法术已出现',clash:{event_ref:'F1',source_a:'剑',source_b:'虚空掌',before_a:'整剑发光',before_b:'掌轮廓稳定',approach:'剑尖领先接近掌',motion_type:'tip_leading_direct',world_path:'朝向掌',orientation_evidence:'先见剑尖',visual_orientation:'tip_toward_target',camera_reprojected:true,contact:'contact',contact_evidence:'相遇处灵光扰动',contact_feedback:true,outcome:'destroyed',destroyed:'a',destruction_evidence:'剑出现裂纹后碎裂',feedback_a:{state:'changed',evidence:'剑势消失、剑碎',end_state:'碎裂',destroyed:true},feedback_b:{state:'stable',evidence:'轮廓保持',end_state:'掌仍在'},control_feedback:'无已证反噬',energy_feedback:'灵光在相遇点扰动、散尽',next_state:'剑碎、掌仍在',environment_feedback:'近处受光，不强加破坏',sound_feedback:'灵气及断裂声按事件',contact_sound:true,visual_readability:'作用点可读'}}]};
}
test('直射御剑，另一方稳定也合法',()=>assert.equal(audit(plan()).status,'CONTRACT_OK'));
test('只写剧本不必相机和视听',()=>{const p=plan('script');const c=p.beats[0].clash;for(const k of ['camera_reprojected','world_path','orientation_evidence','visual_orientation','environment_feedback','sound_feedback','visual_readability'])delete c[k];assert.equal(audit(p).status,'CONTRACT_OK');});
test('有依据的弧线例外',()=>{const p=plan();const c=p.beats[0].clash;c.motion_type='arc';c.visual_orientation='other';c.orientation_reason='原剧情让剑转向，不是直射';assert.equal(audit(p).status,'CONTRACT_OK');});
test('修仙安静日常无需超常反馈',()=>{const p=plan(),b=p.beats[0];b.supernatural=false;b.interaction=false;b.genre_sensitive=false;delete b.clash;assert.equal(audit(p).status,'CONTRACT_OK');});
test('资产单项跳过分镜题材门禁',()=>assert.equal(audit({scope:'assets'}).status,'NOT_APPLICABLE'));
for(const [name,edit,code] of [
 ['缺题材依据',p=>delete p.beats[0].genre_evidence,'GENRE_EVIDENCE'],
 ['真人不等于写实，不能漏机制',p=>delete p.beats[0].mechanism_evidence,'MECHANISM'],
 ['直射御剑横着或方向反',p=>p.beats[0].clash.visual_orientation='reversed','TIP_DIRECTION'],
 ['接触位置未知却称已命中',p=>delete p.beats[0].clash.contact_evidence,'CONTACT_PROOF'],
 ['无接触破坏却无超常规则',p=>p.beats[0].clash.contact='remote','REMOTE_RULE'],
 ['缺被作用体状态',p=>delete p.beats[0].clash.feedback_b,'FEEDBACK_b'],
 ['缺主作用体状态',p=>delete p.beats[0].clash.feedback_a,'FEEDBACK_a'],
 ['剑碎却尾态完好',p=>p.beats[0].clash.feedback_a.destroyed=false,'DESTROYED_RESETS_a'],
 ['落空却有命中反馈',p=>p.beats[0].clash.contact='miss','MISS_FALSE_HIT'],
 ['落空却有碰撞声',p=>{const c=p.beats[0].clash;c.contact='miss';c.outcome='miss';c.contact_feedback=false},'MISS_FALSE_SOUND'],
 ['无魔法根据却添加魔法',p=>{const b=p.beats[0];b.supernatural=false;b.magical_overlay_added=true;delete b.clash},'UNFOUNDED_MAGIC'],
 ['漏掉环境视听交接',p=>delete p.beats[0].clash.sound_feedback,'AV_FEEDBACK']
])test(name,()=>{const p=plan();edit(p);const r=audit(p);assert.equal(r.status,'BLOCKED');assert.ok(r.errors.some(e=>e.includes(code)),r.errors.join(';'));});
test('题材冲突待核不冒充通过',()=>{const p=plan();p.beats[0].genre_status='conflict';assert.equal(audit(p).status,'REVIEW')});
test('切机位未重投影待核',()=>{const p=plan(),c=p.beats[0].clash;c.camera_changed=true;c.camera_reprojected=false;assert.equal(audit(p).status,'REVIEW')});
test('未知末态可继续设计但不放行',()=>{const p=plan();p.beats[0].clash.outcome='unknown';assert.equal(audit(p).status,'REVIEW')});

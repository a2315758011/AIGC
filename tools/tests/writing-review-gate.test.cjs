const test=require('node:test'),assert=require('node:assert/strict');
const {stamp,audit}=require('../writing-review-gate.cjs');
const context='旧令须经长老撤销。';
const bad='外使停手。长老攥着逐徒令。主角离开。';
const good='外使停手。长老撤销逐徒令。弟子让路。主角离开。';
const make=(body,verdict,mode='self_review')=>{
 const s=stamp(body,context);
 return {body,stamp:s,reviewer_mode:mode,stages:['reverse','forward','compare','whole_read'].map(name=>({name,stamp:s,evidence:'示例记录：'+name})),forward_uses_initial_state:true,full_read:true,issues:[{id:'A',level:'P1',reverse:{anchor:'主角离开',needed:'撤销命令才能构成放行'},forward:{anchor:'外使停手',observed:verdict==='confirmed'?'不代表旧令撤销':'核正文撤销、弟子让路'},verdict,comparison:'仅为合成记录，测试结构'}]};
};
function bundle(){
 const a=make(bad,'confirmed'),b=make(good,'dismissed','independent');
 b.repair={from:a.stamp,to:b.stamp,after_comparison:true,issue_ids:['A'],reason:'补撤令和放行'};
 return {context,mode:'write',rounds:[a,b],final_stamp:b.stamp};
}
test('先双向核实再改、新版重新复查',()=>assert.equal(audit(bundle()).status,'RECORD_OK'));
test('无问题原稿不必强改',()=>{const a=make(good,'dismissed');assert.equal(audit({context,mode:'write',rounds:[a],final_stamp:a.stamp}).status,'RECORD_OK')});
test('只审不改可列重大问题，不是终稿',()=>{const a=make(bad,'confirmed');const r=audit({context,mode:'review_only',rounds:[a],final_stamp:a.stamp});assert.equal(r.status,'REVIEW_ONLY');assert.deepEqual(r.open_major,['A'])});
for(const [name,edit,code] of [
 ['缺正推',b=>b.rounds[0].stages.splice(1,1),'STAGE_ORDER_OR_STAMP'],
 ['先改再核验',b=>b.rounds[1].repair.after_comparison=false,'REPAIR_VERSION'],
 ['未遮住预期结果',b=>b.rounds[0].forward_uses_initial_state=false,'FORWARD_INITIAL_STATE'],
 ['误修已排除疑点',b=>b.rounds[0].issues[0].verdict='dismissed','UNVERIFIED_REPAIR'],
 ['误修待核疑点',b=>b.rounds[0].issues[0].verdict='unresolved','UNVERIFIED_REPAIR'],
 ['新稿复审漏失旧问题',b=>b.rounds[1].issues=[],'MISSING_RECHECK'],
 ['新稿仍有必修问题',b=>b.rounds[1].issues[0].verdict='confirmed','OPEN_MAJOR'],
 ['待核重大问题冒充终稿',b=>b.rounds[1].issues[0].verdict='unresolved','OPEN_MAJOR'],
 ['旧稿审核冒充新版',b=>b.rounds[1].body+='他忽然回到门里。','STALE'],
 ['凭空引用',b=>b.rounds[0].issues[0].reverse.anchor='原文不存在','REVERSE_EVIDENCE'],
 ['跳过全稿复读',b=>b.rounds[1].full_read=false,'FULL_READ'],
 ['只审擅改',b=>b.mode='review_only','REVIEW_ONLY_MODIFIED'],
 ['最后交付版本不符',b=>b.final_stamp=b.rounds[0].stamp,'FINAL_STALE']
])test(name,()=>{const b=bundle();edit(b);const r=audit(b);assert.equal(r.status,'BLOCKED');assert.ok(r.errors.some(e=>e.includes(code)),r.errors.join(';'))});

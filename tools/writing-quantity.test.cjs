const {test}=require('node:test');
const assert=require('node:assert/strict');
const {stamp,audit}=require('./writing-review-gate.cjs');
function run(body,anchor,prior,verdict='dismissed',mode='write'){
 const context='当场初次试用能力',s=stamp(body,context);
 const issues=anchor?[{id:'q1',level:'P1',reverse:{anchor,needed:'有对应数量的尝试或可信的非事实表达依据'},
 forward:{anchor:prior,observed:prior},comparison:'核对前文动作或说话意图与断言的关系',verdict}]:[];
 return audit({context,mode,final_stamp:s,rounds:[{body,stamp:s,reviewer_mode:'self_review',issues,
 forward_uses_initial_state:true,full_read:true,stages:['reverse','forward','compare','whole_read'].map(name=>({name,stamp:s,evidence:'测试记录'}))}]});
}
const line='连两枚硬币都举不起来',bad='检测台上的一枚硬币缓缓悬浮起来。下一秒，硬币掉落。「靠！'+line+'？」';
test('漏报的一枚变两枚不能放行',()=>assert.ok(run(bad).errors.some(e=>e.includes('UNCHECKED_QUANTITY'))));
test('一枚短暂悬浮支持维持失败',()=>assert.equal(run(bad.replace(line,'就这么一会儿')).status,'RECORD_OK'));
test('确认缺口后写稿阻断，只审保留报告',()=>{
 assert.equal(run(bad,line,'一枚硬币','confirmed').status,'BLOCKED');
 assert.deepEqual(run(bad,line,'一枚硬币','confirmed','review_only').open_major,['q1']);
});
test('双枚同试与故意藏拙可凭依据排除',()=>{
 for(const prior of ['他试着同时托起两枚硬币，两枚都没动','他故意装弱骗过监考官'])
 assert.equal(run(prior+'。「'+line+'！」',line,prior).status,'RECORD_OK');
});
test('跨题材、阿拉伯数字与同句重复',()=>{
 for(const b of ['连三柄飞剑都控制不了','连2台机甲都带不动','最多只能撑三秒'])
 assert.equal(run(b).status,'BLOCKED');
 assert.equal(run(bad+bad,line,'一枚硬币').status,'BLOCKED');
});
test('普通数量改变无需登记',()=>assert.equal(run('一枚落下。他又取出一枚，凑齐两枚。').status,'RECORD_OK'));

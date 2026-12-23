const test=require('node:test'), assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {route}=require('../writing-profile-route.cjs');
const common={participation_mode:'autonomous',scope:'draft'};
const base=(format,profile,extras={})=>({...common,format,profile,...extras});
const cases=[
 ['修仙短篇不套剧本',base('novel','novel_short'), 'novel-development-cn',null,false],
 ['慢热完结小说',base('novel','novel_complete'), 'novel-development-cn',null,false],
 ['连载小说自主',base('novel','novel_serial'), 'novel-development-cn',null,false],
 ['连载小说辅助',base('novel','novel_serial',{participation_mode:'assisted'}), 'novel-development-cn',null,false],
 ['45秒完整短片',base('screenplay','screen_short_film',{duration_sec:45,presentation:'manju'}),'screenplay-development-cn',null,false],
 ['电影辅助',base('screenplay','screen_feature',{participation_mode:'assisted',presentation:'animation'}),'screenplay-development-cn',null,false],
 ['长剧辅助',base('screenplay','screen_series',{participation_mode:'assisted',presentation:'live'}),'screenplay-development-cn',null,false],
 ['新漫剧自主',base('screenplay','screen_micro_serial',{presentation:'manju',new_project:true}),'screenplay-development-cn',90,false],
 ['新漫剧辅助',base('screenplay','screen_micro_serial',{presentation:'manju',new_project:true,participation_mode:'assisted'}),'original-story-mentor-cn',90,true],
 ['指定70秒不覆盖',base('screenplay','screen_micro_serial',{presentation:'manju',new_project:true,duration_sec:70}),'screenplay-development-cn',null,false],
 ['真人微短剧不默认漫剧秒数',base('screenplay','screen_micro_serial',{presentation:'live',new_project:true}),'screenplay-development-cn',null,false],
 ['只审不启动导师',base('screenplay','screen_micro_serial',{presentation:'manju',participation_mode:'assisted',new_project:true,scope:'review'}),'screenplay-development-cn',null,false],
 ['未知规格片段可继续',base('screenplay','unknown'),'screenplay-development-cn',null,false],
];
for(const [name,p,skill,duration,mentor] of cases)test(name,()=>{
 const r=route(p);assert.equal(r.skills[0],skill);assert.equal(r.first_episode_default_sec,duration);assert.equal(r.first_episode_mentor,mentor);
 assert.equal(r.actual_duration_sec,p.duration_sec??null);
 assert.equal(r.reads.includes('docs/剧本研发/漫剧多规格写作-V2.1.md'),p.profile==='screen_micro_serial');
 assert.ok(r.reads.every(f=>fs.existsSync(path.resolve(__dirname,'../..',f))));
 assert.equal(r.status,p.profile==='unknown'?'PROVISIONAL':'ROUTE_OK');
});
test('拒绝错误文体、呈现、时长和交付',()=>{
 for(const p of [base('novel','screen_feature'),base('novel','novel_serial',{presentation:'live'}),base('novel','novel_serial',{duration_sec:90}),base('screenplay','screen_feature',{duration_sec:-1}),base('screenplay','screen_series',{scope:'video'})])assert.equal(route(p).status,'BLOCKED');
});
test('只按需取题材索引，不把小说或动画电影套成漫剧',()=>{
 assert.ok(route(base('screenplay','screen_micro_serial',{presentation:'manju',needs_genre_reference:true})).reads.some(x=>x.includes('ai-manju-genre-templates')));
 assert.ok(!route(base('screenplay','screen_feature',{presentation:'animation',needs_genre_reference:true})).reads.some(x=>x.includes('ai-manju-genre-templates')));
});
test('主入口、专业入口、导师及离线副本存在规则',()=>{
 const r='docs/创作研发/文体规格与叙事驱动依赖-V1.md',root=path.resolve(__dirname,'../..'), read=p=>fs.readFileSync(path.join(root,p),'utf8');
 for(const p of ['AGENTS.md','创作模式入口.md','skills/creative-writing-router-cn/SKILL.md','skills/screenplay-development-cn/SKILL.md','skills/novel-development-cn/SKILL.md','skills/original-story-mentor-cn/SKILL.md'])assert.ok(read(p).includes(r),p);
 for(const n of ['creative-writing-router','screenplay-development','novel-development'])assert.equal(read('skills/'+n+'-cn/references/文体规格与叙事驱动依赖-V1.md'),read(r));
});

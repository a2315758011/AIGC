// Explicit metadata router; no natural-language parsing or literary scoring.
const fs = require('node:fs');
const shared='docs/创作研发/文体规格与叙事驱动依赖-V1.md';
const profiles={
 novel:['novel_short','novel_complete','novel_serial'],
 screenplay:['screen_short_film','screen_micro_serial','screen_feature','screen_series']
};
function route(p){
 if(!p||!Object.hasOwn(profiles,p.format)||!['autonomous','assisted'].includes(p.participation_mode))return {status:'NEEDS_SELECTION',skills:[],reads:[]};
 if(!['concept','outline','draft','continue','revise','review'].includes(p.scope))return {status:'BLOCKED',skills:[],reads:[]};
 const profile=p.profile||'unknown';
 if(profile!=='unknown'&&!profiles[p.format].includes(profile))return {status:'BLOCKED',skills:[],reads:[]};
 if(p.format==='novel'&&p.presentation&&p.presentation!=='prose')return {status:'BLOCKED',skills:[],reads:[]};
 if(p.format==='screenplay'&&p.presentation==='prose')return {status:'BLOCKED',skills:[],reads:[]};
 const micro=profile==='screen_micro_serial';
 const mentor=micro&&p.participation_mode==='assisted'&&p.scope!=='review';
 const main=p.format==='novel'?'novel-development-cn':'screenplay-development-cn';
 const skills=mentor?['original-story-mentor-cn',main]:[main];
 const reads=[shared,p.format==='novel'?'docs/小说研发/小说创作与质量审查标准-V1.md':'docs/剧本研发/剧本质量审查标准-V1.md'];
 if(micro)reads.push('docs/剧本研发/漫剧多规格写作-V2.1.md');
 if(mentor)reads.push('docs/剧本研发/AI互动编剧导师工作流-V1.md');
 if(p.presentation==='manju'&&p.format==='screenplay'&&p.needs_genre_reference===true)reads.push('skills/ai-manju-genre-templates/README.md');
 const manjuDefault=micro&&p.presentation==='manju'&&p.new_project===true&&p.scope!=='review'&&p.duration_sec==null;
 if(p.duration_sec!=null&&(!Number.isFinite(p.duration_sec)||p.duration_sec<=0||p.format==='novel'))return {status:'BLOCKED',skills:[],reads:[]};
 return {status:profile==='unknown'?'PROVISIONAL':'ROUTE_OK',skills,reads,
   profile,first_episode_default_sec:manjuDefault?90:null,
   actual_duration_sec:p.duration_sec??null,first_episode_mentor:mentor,
   scope:p.scope};
}
module.exports={route};
if(require.main===module){
 const p=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));const result=route(p);
 console.log(JSON.stringify(result,null,2));if(result.status==='BLOCKED')process.exitCode=1;
}

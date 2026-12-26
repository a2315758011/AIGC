// Project-only regression fixture: structural comparison and reference integrity.
// Does not parse cinematic quality, check world-space lighting, or certify video.
const fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n.includes('ColorBible')?'视觉设计':'分镜脚本',n),'utf8');
const cases=[
 {ep:1,original:'第01集分镜脚本草案-V0.2.md',draft:'第01集分镜脚本-光影色彩测试稿-V0.1.md',nums:25,shots:25,duration:120,map:i=>i<=4?1:i<=7?2:i<=11?3:i<=15?4:i<=21?5:6},
 {ep:2,original:'第02集-山里的蘑菇-分镜脚本-V1.0.md',draft:'第02集分镜脚本-光影色彩测试稿-V0.1.md',nums:34,shots:33,duration:160,map:i=>i<=11?7:i<=17?8:i<=21?9:i<=24?10:i<=30?11:12}
];
const bible=read('第01-02集ColorBible与场景ColorKey提案-V0.1.md');
const ids=new Set([...bible.matchAll(/^### (CK\d{2}@V0\.1)｜/gm)].map(m=>m[1]));
if(ids.size!==12){console.error('Expected 12 unique scene color keys, got '+ids.size);process.exit(1);}
const getFields=s=>s.split(/\r?\n/).filter(l=>/^【(?:画面|表演|运镜|声音)】/.test(l)).map(l=>l.trimEnd());
const getHeaders=s=>s.split(/\r?\n/).filter(l=>/^(?:### |\*\*)\d{2}｜/.test(l));
function check(c,draft){
 const orig=read(c.original),fields=getFields(draft),old=getFields(orig),h=getHeaders(draft),oh=getHeaders(orig),errors=[];
 if(fields.length!==c.nums*4||old.length!==fields.length)errors.push('fields');
 if(JSON.stringify(h)!==JSON.stringify(oh))errors.push('headers');
 let pos=0,notes=0;
 fields.forEach((l,i)=>{
   if(l.startsWith('【画面】')){
     pos++;
     const ms=l.match(/^(.*?)(?:【光影\/色彩｜(CK\d{2}@V0\.1)】)(.+)$/);
     if(!ms){errors.push('missing_note_'+pos);return;}
     notes++;
     const id='CK'+String(c.map(pos)).padStart(2,'0')+'@V0.1';
     if(!ids.has(ms[2]))errors.push('unknown_ck_'+pos);
     if(ms[2]!==id)errors.push('wrong_key_'+pos);
     if(ms[1]!==old[i]&&ms[1]!==old[i]+'。')errors.push('source_changed_'+pos);
     if(c.ep===2&&pos===17&&!/0秒.*不新增独立画面/.test(ms[3]))errors.push('overlay_invalid');
   }else if(l!==old[i])errors.push('source_field_changed_'+i);
 });
 const pairs=h.flatMap(l=>{const m=l.match(/(\d\d):(\d\d)[–—-](\d\d):(\d\d)/);return m?[[Number(m[1])*60+Number(m[2]),Number(m[3])*60+Number(m[4])]]:[];});
 const duration=pairs.reduce((s,[a,b])=>s+b-a,0);
 if(pairs.length!==c.shots||duration!==c.duration||pairs[0]?.[0]!==0||pairs.some(([a,b],i)=>b<=a||i>0&&a!==pairs[i-1][1]))errors.push('timecode');
 return {ep:c.ep,units:h.length,actualShots:pairs.length,fields:fields.length,noteCount:notes,duration,errors};
}
const [a,b]=cases,one=read(a.draft),two=read(b.draft);
const positive=cases.map(c=>check(c,read(c.draft)));
const negative=[
 ['missing note',a,one.replace(/【光影\/色彩｜CK01@V0\.1】[^\n]*/,''),'missing_note_1'],
 ['unknown key',a,one.replace('CK01@V0.1','CK99@V0.1'),'unknown_ck_1'],
 ['wrong existing key',b,two.replace('CK07@V0.1','CK08@V0.1'),'wrong_key_1'],
 ['dialogue changed',b,two.replace('【声音】钱峰：「人呢？」','【声音】钱峰：「换一句话。」'),'source_field_changed_7'],
 ['overlay expanded',b,two.replace('本项0秒，附着既有镜头或后期声音，不新增独立画面','独立新增画面'),'overlay_invalid'],
 ['timecode changed',a,one.replace('00:00–00:04','00:00–00:05'),'headers']
].map(([name,c,draft,expected])=>{const detected=check(c,draft).errors;return {name,expected,detected,pass:detected.includes(expected)};});
const pass=positive.every(r=>!r.errors.length)&&negative.every(r=>r.pass);
console.log(JSON.stringify({sceneKeys:ids.size,positive,negative,pass},null,2));
process.exitCode=pass?0:1;

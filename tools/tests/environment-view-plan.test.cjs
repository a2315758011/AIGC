'use strict';
const assert=require('node:assert/strict'),{audit}=require('../environment-view-plan.cjs');
const a=(id,name)=>({id,name});
function room(){const p={scene_id:'SCN-DEMO',scene_name:'示范草屋',version:'V0.1',state:'day',source_ref:'原创结构提案',layout:'2x2',delivery:'plan',
 anchors:[a('BED','床'),a('DOOR','门'),a('WINDOW','窗'),a('TABLE','桌'),a('PATH','门床通路'),a('OLD','床旁置衣区')],required_anchors:['BED','DOOR','WINDOW','TABLE','PATH','OLD']};
 p.views=[['overall','入口内侧向内','全览',['BED','DOOR','WINDOW','TABLE']],['reverse','床边回看门','补对墙',['BED','DOOR','TABLE']],['route','桌侧沿通路','通路',['DOOR','PATH','TABLE']],['detail','窗边看床旁','关键局部',['WINDOW','BED','OLD']]].map(([role,camera,purpose,covers],i)=>({view_id:'V0'+(i+1),role,camera,purpose,covers,scene_id:p.scene_id,version:p.version,state:p.state,empty_scene:true}));return p;}
function landscape(){const p=room();p.scene_name='示范山溪';p.anchors=[a('CLIFF','山崖'),a('POOL','水潭'),a('BANK','岸地'),a('ROCK','岸石'),a('PATH','岸路'),a('FALL','瀑布')];p.required_anchors=p.anchors.map(x=>x.id);p.views.forEach((v,i)=>{v.covers=[['CLIFF','POOL','BANK','FALL'],['BANK','POOL','ROCK'],['BANK','PATH','ROCK'],['ROCK','POOL','FALL']][i];v.camera=['对岸高处','岸线另一端','岸路向水潭','近岸侧面'][i];v.role=['overall','reverse','route','zone'][i]});return p;}
function image(p){p.delivery='images';p.sheet_ref='sheet.png';for(const v of p.views){v.image_ref=v.view_id+'.png';v.visual_review={evidence:'测试声明，不是实际图片',visible_anchors:[...v.covers]};}return p;}
let n=0;function t(p,status,mut=()=>{}){mut(p);const r=audit(p);assert.equal(r.status,status,JSON.stringify(r));assert.equal(r.visual_validation,'NOT_RUN_BY_TOOL');n++;}
t(room(),'PLAN_OK');t(landscape(),'PLAN_OK');
t(room(),'BLOCKED',p=>p.views.pop());t(room(),'BLOCKED',p=>p.layout='3x2');
t(room(),'BLOCKED',p=>p.views[1].scene_id='SCN-OTHER');t(room(),'BLOCKED',p=>p.views[1].version='v2');
t(room(),'BLOCKED',p=>p.views[1].camera=p.views[0].camera);t(room(),'BLOCKED',p=>p.views[2].empty_scene=false);
t(room(),'REVIEW',p=>p.views[3].covers=['WINDOW','BED']);
t(room(),'REVIEW',p=>p.views[3].covers=['OLD']);
t(room(),'PLAN_OK',p=>{p.views[3].covers=['OLD'];p.geometry_ref='同版平面图';p.views[3].geometry_evidence='床边节点定位';});
t(room(),'REVIEW',p=>p.blocking_unknowns=['门所在墙面未知']);
t(image(room()),'DECLARATIONS_OK');t(image(room()),'BLOCKED',p=>p.views[0].image_ref=p.views[1].image_ref);
t(image(room()),'REVIEW',p=>delete p.views[3].visual_review);
t(image(room()),'REVIEW',p=>p.views[3].visual_review.visible_anchors=['BED']);
t(image(room()),'BLOCKED',p=>p.sheet_ref=p.views[0].image_ref);
console.log('Environment four-view coverage: '+n+'/'+n+' declared-record cases passed; actual image QA NOT_RUN');

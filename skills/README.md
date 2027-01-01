# 技能目录

[画幅与运镜](./camera-motion-director-cn/references/画幅与运镜.md) 成片观看比例在拆镜前确认。默认推荐 9:16，未确认只问一次，用户明确指定或本版已确认直接沿用。双版共用剧情与站位，分开设计机位、景别、切点和时长。

## 统一创作入口（先选文体，再选 AI 参与方式）

- [creative-writing-router-cn](./creative-writing-router-cn/SKILL.md) V1.0.0：所有写作任务的统一入口；分别识别“剧本/小说”和“自主构思/辅助创作”，再路由到专业能力。
- [小说创作模式与质量标准](../docs/小说研发/小说创作与质量审查标准-V1.md)：短篇、中篇、长篇和网络连载的独立小说规范。
- [学员创作模式入口](../创作模式入口.md)：给仓库访问者和学员使用的统一选择说明。

## 小说创作专项

- [novel-development-cn](./novel-development-cn/SKILL.md) V1.0.0：短篇、中篇、长篇、网络连载的自主构思、辅助共创、正文写作、续写、改稿和文本质量审查。
- 权威规则与离线完整快照见 `novel-development-cn/references/`；来源 Git Blob SHA 见 `novel-development-cn/SOURCE_LOCK.json`。

## 从剧本开始的总控入口

- [screenplay-development-cn](./screenplay-development-cn/SKILL.md)：从创意立项、Story Bible、全季架构、分集剧本、P0–P3 审核、状态 Canon 到批准剧本交接的唯一上游编剧入口。默认先读取 `docs/剧本研发/` 中的流程和质量标准，再按题材调用一个模板。
- 完整总流程见 [漫剧从创意到成片生产总流程](../docs/剧本研发/漫剧从创意到成片生产总流程-V1.md)；新建项目与校验见 [漫剧项目工具包](../tools/manju-project-kit/README.md)。

本仓库的 Skills 统一遵循 [SKILL_UPDATE_PROTOCOL.md](./SKILL_UPDATE_PROTOCOL.md)。

**版本维护顺序：先修订和验收权威指令 → 冻结源文件 SHA → 更新对应 Skill 与 references → 检查一致性 → 验收后发布。**

## 知识体系与路由

跨领域分类、依赖关系、共享事实合同和统一质量门禁以 [AIGC知识结构总图与跨技能调用规范](../docs/知识体系/AIGC知识结构总图与跨技能调用规范-V1.md) 为准。本目录只维护专业技能，不复制总索引中的跨域规则。完整漫剧资产+分镜的场景空间先行顺序见 [生产 SOP](../docs/知识体系/漫剧资产与分镜生产SOP-空间先行-V1.md)。每次任务按 [按需能力调用与任务范围路由](../docs/知识体系/按需能力调用与任务范围路由-V1.md) 选择最小必要 Skill；不得因仓库拥有完整生产链就默认全量加载。

## 程序化代码视频制作专项

- [video-director-cn](./video-director-cn/) V1.0.0：下游代码动画/MP4 制作、HTML/Canvas/SVG/Three.js/Remotion 渲染、事件时间表投影、时间轴检查和成片 QA；不替代正式分镜、SCG、真人表演或视频模型提示词。
- [代码动画与程序化视频制作规范](../docs/代码动画与程序化视频制作规范-V1.md)：唯一权威指令源；明确时间表只能从已批准事件时间账本派生。

## 场景真实性专项

- [scene-realism-director-cn](./scene-realism-director-cn/)：场景图真实性控制、建筑拓扑、功能布局、透视尺度、接触遮挡、光照/色彩/曝光、物体级形状纹理、局部编辑物理副作用、参考图保真、全景检查与独立质检；包含 8 场景空间基准和 5 项光色物理专项回归。

## AI 漫剧题材创作模板（独立于专业漫画出版）

- [ai-manju-genre-templates](./ai-manju-genre-templates/) V1.0.0：21 个题材化 AI 漫剧模板，覆盖幻想、古代、现代和类型片；输出企划、资产提示词、分集剧本、导演手册与发布包。
- 本目录是题材创作模板，不替代 `manju-director-cn` 的漫剧资产/分镜生产流程、`storyboard-director-cn` 的正式分镜，也不替代 `comic-production-director-cn` 的漫画页面与出版规则。
- 来源和逐文件 Git Blob SHA 见 [SOURCE_LOCK](./ai-manju-genre-templates/SOURCE_LOCK.json)；MIT 许可证见该目录 LICENSE。上游未逐一实测的题材仍保持未验证状态。

## 专业漫画制作专项
- [TT_AutoManga 安全隔离审查](./comic-production-director-cn/references/TT_AutoManga安全隔离审查-V1.md)：使用外部漫画工具前先审查启动清理、数据目录、认证和网络暴露边界。
- 第二批外部工具与读者测试：见 [第二批研究](../docs/Deepresearch/2026-11-02_漫画专业工具第二批研究与工作流验证.md) 和 [读者测试/页面质检清单](./comic-production-director-cn/references/读者测试与页面质检清单-V1.md)。

- [comic-production-director-cn](./comic-production-director-cn/) V1.2.6：独立漫画生产总控，覆盖漫画脚本、页面节奏、分格、角色/场景连续性、逐格返工、源画格保真修复、独立排字、平台规则和网漫/分页出版。
- [漫画专业制作与出版总规范](../docs/漫画专业制作与出版总规范-V1.md)：漫画生产权威规范。
- [外部专业漫画项目研究](../docs/Deepresearch/2026-11-02_专业漫画制作外部项目与技能研究.md)：OpenManga、agent-comic-kit、manga-text-removal、Comic Pipeline、Manga Editor Desu、Sloom Studio 等外部来源审查与许可证记录。
- [第二批上色/翻译/排字研究](../docs/Deepresearch/2026-11-02_漫画上色翻译与排字工具第二批.md)：Comtexia、MangaColorAI、Speech Bubble Editor、Free Comic Panel Maker 等工具的授权和适用性审查。
- [MOONKEEP 第一话实物基准](../docs/Deepresearch/2026-11-02_MOONKEEP第一话无文字修复与排字工具实物基准测试.md)：源画格/重生成图区分、气泡遮罩、OCR 预检和工具运行限制。
- [漫画平台规格与 AI 商业化规则](../docs/Deepresearch/2026-11-02_欧美漫画平台规格与AI商业化规则研究.md)：Tapas、WEBTOON、GlobalComix、KDP 的官方规格、AI 披露、变现门槛与提现规则。
- [平台导出配置登记表](./comic-production-director-cn/references/平台导出配置登记表-V1.json)：机器可读的平台导出参数、AI 披露和商业化状态。
- [专业欧美漫画排字与页面阅读规则](../docs/专业欧美漫画排字与页面阅读规则-V1.md)：对白阅读顺序、气泡尾巴、字数密度、字体、SFX 和移动端检查。

## 分镜视觉生产工具

- [多宫格视觉分镜联系表工具](../tools/storyboard-contact-sheet/README.md)：将已批准的独立画格按权威镜头顺序排成 2×2、3×3、3×4、4×3、5×5 联系表；不替代分镜导演或正式漫画页面制作。

## 文戏导演专项

- [wenxi-director-cn](./wenxi-director-cn/) 0.1.0 prototype：场面动力、话轮策略、表演可视化、听者反应、沉默、节奏和正式分镜交接。规则原文与离线快照均随包提供；真实模型生图/视频与学员端安装仍未验证。

## 分镜专项

- [storyboard-director-cn](./storyboard-director-cn/)：分镜导演与独立自检技能，保留原有版本和程序校验资产。

## 系统 UI 与程序化特效专项

- [system-ui-vfx-cn](./system-ui-vfx-cn/) V1.0.1：系统 UI、全息 HUD、属性/技能面板、程序化粒子、能量纹理、透明 Alpha、人物锚点/遮挡与跨镜连续性。
- [掌心系统面板交互原型](./system-ui-vfx-cn/examples/palm-system-panel-demo.html)：可编辑 DOM/SVG/Canvas 原型，支持数值升级、粒子控制、主题色、面板锚点和前景手指 matte。
- [回归样例](./system-ui-vfx-cn/tests/系统UI与粒子回归样例.md)：覆盖参数控制、动画状态、遮挡、透明导出和移动端布局。
- [权威制作规范](../docs/漫剧系统UI与程序化特效制作规范-V1.md)：内容真值、分层、参数、时间复现、空间合成和验收门禁。
- [专项研究档案](../docs/Deepresearch/2026-11-02_漫剧粒子特效与系统UI可控制作Skill专项研究.md)：第三方技能、许可证、ChatCut 官方能力和技术路线研究。
- 调用口令：`制作漫剧系统UI特效`。自动加载 system-ui-vfx-cn，并按镜头事实调用 ChatCut Motion Graphics；不要求用户记住技能名。
- [技能包 SHA-256 清单](./system-ui-vfx-cn/artifact-manifest.json)：用于暂存、压缩、解压后的完整性核验。
- 当前状态：原型源码已提交；目标 ChatCut 运行、Alpha 导出、真实人物遮挡和跨镜验收仍待实测。



- [system-ui-vfx-cn](./system-ui-vfx-cn/) V1.0.0：系统 UI、全息 HUD、属性/技能面板、程序化粒子、能量纹理、透明 Alpha、人物锚点/遮挡与跨镜连续性；以 ChatCut 直接 JSX 为首选，不重复建设时间线。
- [权威制作规范](../docs/漫剧系统UI与程序化特效制作规范-V1.md)：系统 UI/VFX 内容真值、分层、参数、时间复现、空间合成和验收门禁。
- [专项研究档案](../docs/Deepresearch/2026-11-02_漫剧粒子特效与系统UI可控制作Skill专项研究.md)：第三方技能、许可证、ChatCut 官方能力和技术路线研究。
- 当前状态：技能文件与结构已建立；真实 ChatCut 运行、Alpha 导出、人物遮挡和跨镜验收尚未完成。

## 漫剧粒子特效与系统 UI（研究候选，未正式采纳）

- [漫剧粒子特效与系统 UI 可控制作 Skill 专项研究](../docs/Deepresearch/2026-11-02_漫剧粒子特效与系统UI可控制作Skill专项研究.md)：第三方 Motion Graphics、UI Animation、After Effects 合成、Niagara、Shader、Remotion 候选技能的来源、能力、许可证边界、适配判断与下一轮验证计划。当前属于研究资料，不代表已安装或真实镜头验收通过。

## 漫剧专项

- [manju-director-cn](./manju-director-cn/)：AI 漫剧专用，剧本转分镜、独立自检、自动修复、重新输出完整修订终稿及人物/场景/道具资产规则。

## 跨专业导演与制作能力

- [director-previs-cn](./director-previs-cn/)：导演意图、共享事实底稿、专业技能路由、跨域冲突消解和场面预演；不替代下游专业技能。
- [camera-motion-director-cn](./camera-motion-director-cn/)：摄影机运动、图生视频源画面可行性、运镜执行单、模型适配与审片。
- [fight-impact-vfx-cn](./fight-impact-vfx-cn/)：打斗动作因果、受击反馈、打击节奏、命中特效、环境反馈、声画同步与特效审片。
- [skill-release-vfx-cn](./skill-release-vfx-cn/) V1.1.0：技能释放、法术、奥术爆炸、冲击波脉冲、元素能量、体积纵深、环境/光照反馈和视频提示词编译；与 fight-impact-vfx-cn 分工，不重写打斗受力因果。
- [技能释放与法术 VFX 权威规范](../docs/技能释放与法术VFX提示词规范-V1.md)；同行/开源/平台研究见 [专项研究](../docs/Deepresearch/2026-12-20_技能释放与法术VFX提示词专项研究.md)。目标模型 A/B 仍 NOT_RUN。

**说明：** 错误创建的跨领域 `ai-production-director-cn` 已撤回；不得在漫剧 Skill 中混入小游戏或通用软件工程规则。场景真实性是独立技能，与人物站位/运镜技能协作，不替代它们。

已安装在学员设备上的 Skills 属于快照；仓库更新不会自动替换本地技能。

- [多宫格视觉分镜联系表 Skill](storyboard-contact-sheet-cn/README.md)：编排分镜导演、真人视觉锁定、逐格生产、独立质检与联系表排版。当前为 1.1.1 beta。

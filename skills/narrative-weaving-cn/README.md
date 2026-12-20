# narrative-weaving-cn｜多线交织叙事引擎

把小说/剧本中的目标线、关系线、角色内心线、信息悬念线、对抗线和主题线组织成可追踪的因果网络。

## 入口

- [SKILL.md](./SKILL.md)：触发条件、执行流程、质量门与交付边界。
- [多线交织叙事编排协议](./references/多线交织叙事编排协议-V1.md)：方法、示例和证据来源。
- [故事线账本 Schema](./schemas/story_thread_ledger.schema.json)：JSON Schema Draft 2020-12。
- [最小样例](./examples/story_thread_ledger.example.json)：含短中长期目标和跨线因果。
- [故事线审计器](./scripts/story-thread-auditor.mjs)：纯 Node.js，无第三方依赖。
- [回归测试](./tests/story-thread-auditor.test.mjs)：Node 内置测试框架。

## 使用原则

本 Skill 是 `novel-development-cn` 和 `screenplay-development-cn` 的高级架构插件，不替代两者。普通单场或短篇只做轻量检查；长篇、连载、群像或用户明确要求多线拆解时再建立账本。

不提供固定黄金百分比。比例必须来自可比作品的连续正文/成片或经过标注的真实样本；没测过就标为假设。

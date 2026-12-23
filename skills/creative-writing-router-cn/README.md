# Creative Writing Router CN V1.2.1

AIGC 的统一创作入口。用于所有剧本/小说写作任务，先识别两个彼此独立的维度，再路由到专业 Skill：

1. 创作文体：剧本 `screenplay` / 小说 `novel`
2. AI 参与方式：自主构思 `autonomous` / 辅助创作 `assisted`

## 调用方式

根目录 `AGENTS.md` 强制要求所有访问仓库的 AI 在写作任务开始前读取本 Skill 和完整规则源：

- `references/创作模式与文体路由-V1.md`
- `../../docs/创作研发/创作模式与文体路由-V1.md`

仅缺一个选择时只询问该项；两个都缺失时一次询问两项。已知选择不得重复询问。

## 下游能力

- 剧本：`screenplay-development-cn`
- 零基础剧本辅助选题与动态访谈：`original-story-mentor-cn` → `screenplay-development-cn`
- 小说：`novel-development-cn`

## 来源与发布边界

- 权威规则源：`docs/创作研发/创作模式与文体路由-V1.md`
- Git Blob SHA、版本与日期：`SOURCE_LOCK.json`
- 当前是首版；跨模型、离线 ZIP、实际本地 Agent 自动路由尚未做端到端验收。
- 仓库更新不会自动更新用户已下载的本地 Skill 快照。

写作前读取 references/文体规格与叙事驱动依赖-V1.md。按实际文体和规格选择叙事驱动、正文表达与去水标准，不把微短剧首集约束套给所有作品。

最终交稿依文体规格规则§七执行双向复审与版本绑定。

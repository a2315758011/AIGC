# 漫剧项目模板与连续性工具包

本工具包从原有漫剧资产资料库迁入 AIGC，项目启动、模板、校验器和测试现在统一保存在本仓库。所有新项目建立于 `projects/漫剧项目/`，不再要求 AI 读取其他资料仓库。

## 新建项目

Windows PowerShell：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/manju-project-kit/新建漫剧项目.ps1 -ProjectName "项目名称"
```

不传 `-ProjectName` 时会提示输入。脚本只在 AIGC 仓库的 `projects/漫剧项目/` 下新建目录，不会上传外部仓库，不会覆盖已有目录。

## 连续性检查

```powershell
node tools/manju-project-kit/项目连续性校验.js --project "projects/漫剧项目/项目目录名"
```

严格模式（警告也阻断）：

```powershell
node tools/manju-project-kit/项目连续性校验.js --project "projects/漫剧项目/项目目录名" --strict
```

## 剧本状态批量审计

Review Apply 会输出场景契约数组，必须使用批量审计器逐场检查；不能把 JSON 数组直接传给只接收单场对象的底层 Auditor：

```powershell
python tools/manju-project-kit/剧本状态审计.py "项目路径/当前状态.json" "项目路径/approved_episode_delta.json" "项目路径/approved_scene_contracts.json" "项目路径/audit_report.json"
python tools/manju-project-kit/剧本状态审计.py --self-test
```

回归测试：

```powershell
node --test tools/manju-project-kit/工具测试/项目连续性校验.test.js tools/manju-project-kit/工具测试/连续性校验V12.test.js
```

## 目录

```text
tools/manju-project-kit/
  新建漫剧项目.ps1
  项目连续性校验.js
  templates/
  工具测试/
projects/漫剧项目/
  项目索引.json
  <单部漫剧>_<项目编号>/
```

## 数据范围

剧本原文、世界/人物 Canon、人物资产、场景空间、道具、镜头、连续性状态、生成记录和验收证据分剧归档。原始模板 JSON 的字段结构保持来源一致；每次更新母版保留旧版本和变更原因。

## 验收边界

校验器覆盖 JSON、唯一 ID、镜头链、状态快照、场景切换依据、通行路径、人物/道具事件及特定空间结构。它不是完整物理模拟器，不能自动证明穿墙、抓握、遮挡、人物运动真实或生成视频合格。没有图像/视频/几何证据时，视觉层必须人工复核。

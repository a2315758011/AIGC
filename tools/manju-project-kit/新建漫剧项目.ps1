param(
  [string]$ProjectName = ""
)
$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$projectsRoot = Join-Path $repoRoot "projects/漫剧项目"
$templates = Join-Path $PSScriptRoot "templates"
$indexPath = Join-Path $projectsRoot "项目索引.json"
$utf8 = [System.Text.UTF8Encoding]::new($false)

function Write-Utf8([string]$Path, [string]$Content) {
  [System.IO.File]::WriteAllText($Path, $Content, $utf8)
}
function Write-Json([string]$Path, $Value) {
  $json = $Value | ConvertTo-Json -Depth 40
  Write-Utf8 $Path ($json + [Environment]::NewLine)
}
function Copy-Template([string]$RelativeSource, [string]$RelativeTarget) {
  $source = Join-Path $templates $RelativeSource
  $target = Join-Path $projectRoot $RelativeTarget
  if (!(Test-Path -LiteralPath $source -PathType Leaf)) {
    throw "缺少模板文件：$RelativeSource"
  }
  Copy-Item -LiteralPath $source -Destination $target
}

try {
  if ([string]::IsNullOrWhiteSpace($ProjectName)) {
    $ProjectName = Read-Host "请输入漫剧项目名称"
  }
  $ProjectName = $ProjectName.Trim()
  if ([string]::IsNullOrWhiteSpace($ProjectName)) {
    Write-Host "未输入项目名称，未创建项目。"
    exit 0
  }

  $invalid = [System.IO.Path]::GetInvalidFileNameChars()
  $safeName = (-join ($ProjectName.ToCharArray() | ForEach-Object {
    if ($invalid -contains $_ -or $_ -eq '/' -or $_ -eq [char]92) { '_' } else { $_ }
  })).Trim().TrimEnd('.')
  if ([string]::IsNullOrWhiteSpace($safeName)) { throw "项目名称无效。" }
  if ($safeName.Length -gt 48) { $safeName = $safeName.Substring(0,48).Trim() }

  New-Item -ItemType Directory -Force -Path $projectsRoot | Out-Null
  if (!(Test-Path -LiteralPath $indexPath)) {
    Write-Json $indexPath @{
      schema_version = 1
      项目总数 = 0
      最后更新 = $null
      项目列表 = @()
    }
  }

  $now = [DateTimeOffset]::Now
  $projectId = "MANJU-" + $now.ToString("yyyyMMdd-HHmmss") + "-" + ([guid]::NewGuid().ToString("N").Substring(0,8))
  $folderName = $safeName + "_" + $projectId
  $projectRoot = Join-Path $projectsRoot $folderName
  if (Test-Path -LiteralPath $projectRoot) { throw "目标项目目录已存在，停止以避免覆盖：$projectRoot" }

  $directories = @(
    "00_项目档案","01_剧本与剧情","02_人物资产","03_场景空间母版",
    "04_场景资产图","05_道具资产","06_系统空间资产","07_人物站位与姿态",
    "08_镜头与分镜","09_连续性状态记录","10_生成记录","11_验收记录","12_归档与版本"
  )
  New-Item -ItemType Directory -Path $projectRoot | Out-Null
  foreach ($directory in $directories) {
    New-Item -ItemType Directory -Path (Join-Path $projectRoot $directory) | Out-Null
  }

  Copy-Template "项目档案.json" "00_项目档案/项目档案.json"
  Copy-Template "人物资产/人物档案.json" "02_人物资产/人物档案.json"
  Copy-Template "场景空间母版/空间母版.json" "03_场景空间母版/空间母版.json"
  Copy-Template "道具资产/道具档案.json" "05_道具资产/道具档案.json"
  Copy-Template "系统空间资产/系统空间图谱.json" "06_系统空间资产/系统空间图谱.json"
  Copy-Template "人物站位与姿态/人物状态记录.json" "07_人物站位与姿态/人物状态记录.json"
  Copy-Template "镜头与分镜/镜头状态继承.json" "08_镜头与分镜/镜头状态继承.json"
  Copy-Template "生成记录/生成任务记录.json" "10_生成记录/生成任务记录.json"
  Copy-Template "验收记录/资产验收记录.json" "11_验收记录/资产验收记录.json"

  Get-ChildItem -LiteralPath (Join-Path $templates "连续性状态记录") -File |
    Copy-Item -Destination (Join-Path $projectRoot "09_连续性状态记录")

  $archivePath = Join-Path $projectRoot "00_项目档案/项目档案.json"
  $archive = Get-Content -LiteralPath $archivePath -Raw -Encoding UTF8 | ConvertFrom-Json
  $archive.'项目编号' = $projectId
  $archive.'项目名称' = $ProjectName
  $archive.'创建时间' = $now.ToString("o")
  $archive.'最后维护时间' = $now.ToString("o")
  $archive.'状态' = "准备中"
  $archive.'剧本版本' = "未建立"
  $archive.'当前制作断点' = "等待录入剧本原文"
  Write-Json $archivePath $archive

  Write-Utf8 (Join-Path $projectRoot "01_剧本与剧情/剧本原文.md") @"
# 剧本原文

项目编号：$projectId
项目名称：$ProjectName

请将用户确认的原始剧本完整放在此处。保留原稿，不在此文件直接覆盖已批准版本。
"@
  Write-Json (Join-Path $projectRoot "01_剧本与剧情/剧情时间线.json") @{
    项目编号 = $projectId
    版本 = "1.0.0"
    事件列表 = @()
    说明 = "只记录原始剧本明确支持的事件与因果；未知内容保持未知。"
  }
  Write-Json (Join-Path $projectRoot "01_剧本与剧情/场次清单.json") @{
    项目编号 = $projectId
    场次列表 = @()
    说明 = "场次编号按批准剧本顺序分配，每场引用唯一场景母版。"
  }
  Write-Json (Join-Path $projectRoot "01_剧本与剧情/人物关系图谱.json") @{
    项目编号 = $projectId
    人物节点 = @()
    关系边 = @()
    说明 = "只记录剧本明确给出的关系；未知关系不推断。"
  }
  Write-Utf8 (Join-Path $projectRoot "README.md") @"
# $ProjectName

项目编号：$projectId
创建时间：$($now.ToString("o"))
状态：准备中

本项目只归档本剧的剧本、Canon、角色、场景、道具、分镜、连续性、生成与验收证据。

开工顺序：剧本原文 → 故事 Bible/分集剧本 → 剧本质量审核 → 批准 Canon → 状态账本 → 资产需求 → 场景空间基线 → 人物/道具母版 → 正式分镜 → 生成 → 成片验收。

流程规则与工具统一从 AIGC 根目录加载。不得复制另一套流程规范到本项目。
"@
  Write-Json (Join-Path $projectRoot "12_归档与版本/项目资产清单.json") @{
    项目编号 = $projectId
    生成时间 = $now.ToString("o")
    文件 = @()
    说明 = "正式资产应登记相对路径、版本、来源、SHA-256、验收状态与关联镜头。"
  }

  $index = Get-Content -LiteralPath $indexPath -Raw -Encoding UTF8 | ConvertFrom-Json
  $entry = [ordered]@{
    项目编号 = $projectId
    项目名称 = $ProjectName
    项目目录 = $folderName
    相对路径 = "projects/漫剧项目/$folderName"
    创建时间 = $now.ToString("o")
    最后维护时间 = $now.ToString("o")
    状态 = "准备中"
    当前版本 = "1.0.0"
    剧本版本 = "未建立"
    人物数 = 0
    场景数 = 0
    镜头数 = 0
    当前制作断点 = "等待录入剧本原文"
  }
  $index.项目列表 = @($index.项目列表) + @($entry)
  $index.项目总数 = $index.项目列表.Count
  $index.最后更新 = $now.ToString("yyyy-MM-dd")
  Write-Json $indexPath $index

  $validator = Join-Path $PSScriptRoot "项目连续性校验.js"
  if (!(Get-Command node -ErrorAction SilentlyContinue)) {
    throw "项目文件已创建，但找不到 Node.js，连续性基础校验未运行（NOT_RUN）。项目目录已保留：$projectRoot"
  }
  & node $validator --project $projectRoot
  if ($LASTEXITCODE -ne 0) {
    throw "项目文件已创建，但基础校验未通过。项目目录已保留，请修复后重跑校验：$projectRoot"
  }

  Write-Host ""
  Write-Host "漫剧项目初始化完成。" -ForegroundColor Green
  Write-Host "项目目录：$projectRoot"
  Write-Host "项目编号：$projectId"
  Write-Host "状态：准备中（基础目录和 JSON 校验通过；剧本和资产尚未验收）"
  exit 0
}
catch {
  Write-Host ("初始化未完全完成：" + $_.Exception.Message) -ForegroundColor Red
  exit 2
}

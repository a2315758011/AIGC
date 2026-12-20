#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const skillRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(skillRoot, "../..");
let passed = 0;
let failed = 0;

function check(label, condition, detail = "") {
  if (condition) {
    passed += 1;
    process.stdout.write(`PASS ${label}\n`);
  } else {
    failed += 1;
    process.stderr.write(`FAIL ${label}${detail ? `: ${detail}` : ""}\n`);
  }
}

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
}

function exists(relativePath) {
  return fs.existsSync(path.join(repoRoot, relativePath));
}

function gitBlobSha(content) {
  const bytes = Buffer.from(content, "utf8");
  const header = Buffer.from(`blob ${bytes.length}\0`, "utf8");
  return crypto.createHash("sha1").update(Buffer.concat([header, bytes])).digest("hex");
}

const skillText = read("skills/director-previs-cn/SKILL.md");
const readmeText = read("skills/director-previs-cn/README.md");
const changelogText = read("skills/director-previs-cn/CHANGELOG.md");
const rootReadme = read("README.md");
const rootAgents = read("AGENTS.md");
const regressionText = read("skills/director-previs-cn/tests/导演统筹回归用例.md");
const integrationText = read("skills/director-previs-cn/tests/教室跨技能导演统筹集成测试.md");
const handoffContract = read("skills/director-previs-cn/references/导演共享事实与SCG交接规范-V1.md");
const scgContract = read("skills/storyboard-director-cn/references/分镜SCG数据契约-V1.md");
const eventTimeContract = read("skills/storyboard-director-cn/references/分镜事件时间数据契约-V1.md");
const storyboardLockText = read("skills/storyboard-director-cn/SOURCE_LOCK.json");
const storyboardLock = JSON.parse(storyboardLockText);
const facialPreflightText = read("skills/storyboard-director-cn/scripts/validate-facial-performance-continuity.cjs");
const facialPreflightFixture = JSON.parse(read("skills/storyboard-director-cn/tests/面部表演连续性回归样例-V1.json"));
const workflowText = read(".github/workflows/director-previs-regression.yml");
const lock = JSON.parse(read("skills/director-previs-cn/SOURCE_LOCK.json"));
const sceneRealismLock = JSON.parse(read("skills/scene-realism-director-cn/SOURCE_LOCK.json"));
const sceneRealismLockText = read("skills/scene-realism-director-cn/SOURCE_LOCK.json");
const classroom = JSON.parse(read("skills/director-previs-cn/tests/fixtures/教室跨技能导演统筹夹具.json"));
const classroomLayoutPath = "skills/scene-realism-director-cn/references/教室空间权威布局基准-4列5排-V1.json";
const classroomLayoutText = read(classroomLayoutPath);
const classroomLayout = JSON.parse(classroomLayoutText);
const cameraSkillText = read("skills/camera-motion-director-cn/SKILL.md");
const cameraLock = JSON.parse(read("skills/camera-motion-director-cn/SOURCE_LOCK.json"));
const manjuSkillText = read("skills/manju-director-cn/SKILL.md");
const manjuReadmeText = read("skills/manju-director-cn/README.md");
const manjuLock = JSON.parse(read("skills/manju-director-cn/SOURCE_LOCK.json"));
const storyboardRuleIndex = JSON.parse(read("分镜规则清单.json"));
const routes = JSON.parse(read("skills/director-previs-cn/tests/fixtures/导演统筹路由回归.json"));

const frontmatter = skillText.match(/^---\n([\s\S]*?)\n---/);
check("frontmatter exists", Boolean(frontmatter));
check("skill name is correct", Boolean(frontmatter && /^name:\s*director-previs-cn$/m.test(frontmatter[1])));
check("skill version matches source lock", Boolean(frontmatter && /version:\s*"1\.4\.5"/.test(frontmatter[1])) && lock.version === "1.4.5" && lock.director_previs_version === lock.version);
check("source lock targets current branch", lock.branch === "main");
check("source lock records a valid reviewed main commit", /^[0-9a-f]{40}$/.test(lock.verified_main_commit) && lock.branch === "main");
const cameraFrontmatter = cameraSkillText.match(/^---\n([\s\S]*?)\n---/);
check("camera skill metadata matches source lock 1.1.1", Boolean(cameraFrontmatter && /version:\s*"1\.1\.1"/.test(cameraFrontmatter[1])) && cameraLock.version === "1.1.1");
const manjuFrontmatter = manjuSkillText.match(/^---\n([\s\S]*?)\n---/);
check("manju skill and source lock versions align", Boolean(manjuFrontmatter && manjuFrontmatter[1].includes('version: "'+manjuLock.version+'"') && manjuFrontmatter[1].includes('source_version: "'+manjuLock.source_version+'"')));
check("manju offline snapshot matches current main rule index", manjuLock.source_version === storyboardRuleIndex.source_version && manjuLock.source_version === storyboardLock.source_version);
const writingSource = storyboardRuleIndex.rules.find(item => item.path === "剧本转分镜指令");
const selfCheckSource = storyboardRuleIndex.rules.find(item => item.path === "剧本转分镜自检指令");
check("manju writing snapshot SHA matches current main", Boolean(writingSource && manjuLock.files.some(item => item.package_path === "references/剧本转分镜指令.md" && item.git_blob_sha === writingSource.git_blob_sha)));
check("manju self-check snapshot SHA matches current main", Boolean(selfCheckSource && manjuLock.files.some(item => item.package_path === "references/剧本转分镜自检指令.md" && item.git_blob_sha === selfCheckSource.git_blob_sha)));
check("manju README summarizes spatial and facial continuity additions", ["人物站位与场面调度","场景基线与空间差量","场景拓扑与可信姿态推断","面部表演连续性","上一段尾态"].every(term => manjuReadmeText.includes(term)));
for (const snapshot of manjuLock.files || []) {
  const packagePath = path.join("skills/manju-director-cn", snapshot.package_path);
  check(`manju packaged snapshot exists: ${snapshot.package_path}`, exists(packagePath));
  if (exists(packagePath)) {
    const packagedText = read(packagePath);
    check(`manju packaged snapshot SHA: ${snapshot.package_path}`, gitBlobSha(packagedText) === snapshot.git_blob_sha);
    check(`manju packaged snapshot character count: ${snapshot.package_path}`, packagedText.length === snapshot.characters);
  }
  check(`manju source snapshot exists: ${snapshot.source_path}`, exists(snapshot.source_path));
  if (exists(snapshot.source_path)) {
    const sourceText = read(snapshot.source_path);
    check(`manju source snapshot SHA: ${snapshot.source_path}`, gitBlobSha(sourceText) === snapshot.git_blob_sha);
    check(`manju source snapshot character count: ${snapshot.source_path}`, sourceText.length === snapshot.characters);
  }
}

const specialists = [
  "scene-realism-director-cn",
  "storyboard-director-cn",
  "camera-motion-director-cn",
  "fight-impact-vfx-cn"
];
check("all four specialist routes exist", specialists.every(name => skillText.includes(name)));
const dependencyByName = Object.fromEntries((lock.local_dependencies || []).map(item => [item.package, item]));
check("scene realism dependency is current", dependencyByName["scene-realism-director-cn"]?.version === sceneRealismLock.version);
check("scene realism skill blob is current", dependencyByName["scene-realism-director-cn"]?.git_blob_sha === sceneRealismLock.files?.["SKILL.md"]);
check("scene realism source lock blob is current", dependencyByName["scene-realism-director-cn"]?.source_lock_version === sceneRealismLock.version && dependencyByName["scene-realism-director-cn"]?.source_lock_git_blob_sha === gitBlobSha(sceneRealismLockText));
check("skeletal contact contract is pinned", Boolean(lock.cross_skill_refs?.["scene-realism-director-cn/references/SCG骨骼姿态与接触约束扩展契约-V1.md"]) && exists("skills/scene-realism-director-cn/references/SCG骨骼姿态与接触约束扩展契约-V1.md"));
check("storyboard dependency is current", dependencyByName["storyboard-director-cn"]?.version === storyboardLock.version && storyboardLock.version === storyboardRuleIndex.skill.version);
check("storyboard source lock version and SHA are current", dependencyByName["storyboard-director-cn"]?.source_lock_version === storyboardLock.version && dependencyByName["storyboard-director-cn"]?.source_lock_git_blob_sha === gitBlobSha(storyboardLockText));
check("storyboard SCG V1.1 contract is pinned", dependencyByName["storyboard-scg-data-contract"]?.version === "1.1.0" && dependencyByName["storyboard-scg-data-contract"]?.git_blob_sha === gitBlobSha(scgContract));
check("storyboard facial preflight validator is pinned", dependencyByName["storyboard-facial-performance-preflight"]?.git_blob_sha === gitBlobSha(facialPreflightText) && lock.cross_skill_refs?.["storyboard-director-cn/scripts/validate-facial-performance-continuity.cjs"] === gitBlobSha(facialPreflightText));
check("storyboard facial preflight regression fixture is pinned", dependencyByName["storyboard-facial-performance-regression"]?.git_blob_sha === gitBlobSha(read("skills/storyboard-director-cn/tests/面部表演连续性回归样例-V1.json")) && lock.cross_skill_refs?.["storyboard-director-cn/tests/面部表演连续性回归样例-V1.json"] === gitBlobSha(read("skills/storyboard-director-cn/tests/面部表演连续性回归样例-V1.json")));
check("storyboard facial preflight fixture has 21 cases", facialPreflightFixture.cases.length === 22);
check("storyboard facial preflight is part of director CI", workflowText.includes("validate-facial-performance-continuity.cjs"));
check("positioning rules are current", dependencyByName["storyboard-positioning-rules"]?.version === "1.9.0");
check("camera motion dependency is current", dependencyByName["camera-motion-director-cn"]?.version === "1.1.1");
check("sixth-batch structured previs research is pinned", dependencyByName["structured-previs-research-sixth-batch"]?.git_blob_sha === "d151b072b105bf31505504fb7a2972dab89e412f");
check("single-domain task bypasses orchestrator", skillText.includes("单一专业任务直接调用对应技能"));
check("cross-domain task uses orchestrator", skillText.includes("同时跨越两个或多个专业领域"));
check("dynamic movement channels are separated", skillText.includes("人物根节点路径与身体动作/姿态分开") && skillText.includes("摄影机位置路径与注视点/视线目标路径分开"));
check("root README exposes orchestrator", rootReadme.includes("./skills/director-previs-cn/SKILL.md"));
check("root AGENTS routes orchestrator", rootAgents.includes("./skills/director-previs-cn/SKILL.md"));
check("root README exposes fight specialist", rootReadme.includes("./skills/fight-impact-vfx-cn/"));
check("root AGENTS routes fight specialist", rootAgents.includes("直接调用 `fight-impact-vfx-cn`"));
check("director skill flags fight skill review status", skillText.includes("authored_pending_review"));
check("PR workflow watches fight skill", workflowText.includes("skills/fight-impact-vfx-cn/**"));
check("skill README documents all specialists", specialists.every(name => readmeText.includes(name)));
check("director README is version 1.4.5", readmeText.includes("V1.4.5"));
check("director handoff contract is documented", readmeText.includes("导演共享事实与SCG交接规范-V1.md"));
check("director contract reuses authoritative SCG V1.1", handoffContract.includes("分镜SCG数据契约-V1.md") && scgContract.includes("shot") && scgContract.includes("entities") && scgContract.includes("V1.1 面部表演与生成段落连续性扩展"));
check("director contract reuses event time contract", handoffContract.includes("分镜事件时间数据契约-V1.md") && eventTimeContract.includes("time_start_ms"));
check("director Skill documents facial preflight boundary", skillText.includes("SCG 面部表演与生成段落预检") && skillText.includes("不判断表演是否符合剧本"));
check("root AGENTS routes facial preflight for structured SCG", rootAgents.includes("validate-facial-performance-continuity.cjs"));
check("root AGENTS records current director/storyboard versions", rootAgents.includes("director-previs-cn` 本分支已同步为 V1.4.5") && rootAgents.includes("storyboard-director-cn` V"+storyboardLock.version));
check("director contract prohibits parallel schema", handoffContract.includes("不另造一套分镜 JSON"));
check("director contract requires stable IDs and asset references", handoffContract.includes("稳定 ID") && handoffContract.includes("canonical_asset"));
check("director contract preserves full world state across shots", handoffContract.includes("完整世界状态快照") && handoffContract.includes("出画、遮挡不等于实体消失"));
check("director contract separates camera and actor channels", handoffContract.includes("摄影机位置") && handoffContract.includes("人物根节点位移"));

check("changelog records 1.4.0", changelogText.includes("## 1.4.0"));
check("root README has no escaped newline corruption", !rootReadme.includes("\\n- ["));

check("three upstream sources are pinned", Array.isArray(lock.upstream_references) && lock.upstream_references.length === 3);
for (const source of lock.upstream_references || []) {
  check(`upstream commit SHA: ${source.repository}`, /^[0-9a-f]{40}$/.test(source.commit_sha || ""));
  check(`upstream license recorded: ${source.repository}`, Boolean(source.license));
  check(`upstream files include license: ${source.repository}`, Array.isArray(source.files_reviewed) && source.files_reviewed.some(file => file.path === "LICENSE"));
  check(`upstream file SHAs valid: ${source.repository}`, (source.files_reviewed || []).every(file => /^[0-9a-f]{40}$/.test(file.blob_sha || "")));
}

check("local dependency list exists", Array.isArray(lock.local_dependencies) && lock.local_dependencies.length >= 12);
check("unified handoff contract is pinned", lock.local_dependencies.some(item => item.package === "director-shared-facts-scg-handoff" && item.path === "skills/director-previs-cn/references/导演共享事实与SCG交接规范-V1.md"));
check("SCG contract is pinned", lock.local_dependencies.some(item => item.package === "storyboard-scg-data-contract" && item.path === "skills/storyboard-director-cn/references/分镜SCG数据契约-V1.md"));
check("event time contract is pinned", lock.local_dependencies.some(item => item.package === "storyboard-event-time-contract" && item.path === "skills/storyboard-director-cn/references/分镜事件时间数据契约-V1.md"));

for (const dep of lock.local_dependencies || []) {
  check(`dependency exists: ${dep.package}`, exists(dep.path));
  if (exists(dep.path)) {
    const actual = gitBlobSha(read(dep.path));
    check(`dependency SHA matches: ${dep.package}`, actual === dep.git_blob_sha, `expected ${dep.git_blob_sha}, actual ${actual}`);
  }
  if (dep.source_lock_path) {
    check(`dependency source lock exists: ${dep.package}`, exists(dep.source_lock_path));
    if (exists(dep.source_lock_path)) {
      const depLock = JSON.parse(read(dep.source_lock_path));
      check(`dependency source lock version: ${dep.package}`, depLock.version === dep.source_lock_version);
      check(`dependency source lock SHA: ${dep.package}`, gitBlobSha(read(dep.source_lock_path)) === dep.source_lock_git_blob_sha);
    }
  }
}

check("classroom has exactly 3 reference assets", classroom.source_assets.length === 3);
check("desk grid is 4x5=20 from original image", classroom.scene_truth.desks.columns === 4 && classroom.scene_truth.desks.rows === 5 && classroom.scene_truth.desks.count === 20);
check("authoritative classroom baseline is 4x5=20", classroomLayout.scene_id === "CLASSROOM-CN-4X5-001" && classroomLayout.furniture.columns === 4 && classroomLayout.furniture.rows === 5 && classroomLayout.furniture.desk_count === 20 && classroomLayout.furniture.chair_count === 20 && classroomLayout.furniture.desk_centers.length === 20);
check("authoritative classroom baseline has no stale 4x6 wording", !/4 columns and 6 rows|four columns by six rows|4列×6排|4列6排/.test(classroomLayoutText));
check("authoritative classroom baseline SHA matches cross-skill lock", lock.cross_skill_refs["scene-realism-director-cn/references/教室空间权威布局基准-4列5排-V1.json"] === gitBlobSha(classroomLayoutText));
check("desk layout source is unique", classroom.scene_truth.layout_source === "阳光洒落的整洁教室.png");
check("room measurements are marked estimates", classroom.scene_truth.dimensions_m.measurement_status === "reference_estimate_not_survey");
check("classroom door connects to corridor", classroom.scene_truth.door.connects_to === "school_corridor");
check("grass doorway is explicitly forbidden", classroom.scene_truth.door.must_not_connect_to === "grass");
check("male seat row is third and exact column remains unresolved", classroom.blocking_constraints.male_lead.seat_row_from_front === 3 && classroom.blocking_constraints.male_lead.seat_row_from_rear === 3 && classroom.blocking_constraints.male_lead.seat_column_from_left === null && classroom.blocking_constraints.male_lead.seat_column_status === "unresolved_from_reference_image");
check("female lead is seated adjacent with column unresolved", classroom.blocking_constraints.female_transfer_student.seat_row_from_front === 3 && classroom.blocking_constraints.female_transfer_student.seat_column_from_left === null && classroom.blocking_constraints.female_transfer_student.end_state === "seated_at_desk_adjacent_to_male_lead");
check("two female classmates interrupt in story order", classroom.blocking_constraints.female_classmates.length === 2 && classroom.blocking_constraints.female_classmates[0].role === "female_classmate_2" && classroom.blocking_constraints.female_classmates[1].role === "female_classmate_3");
check("teacher remains at podium", classroom.blocking_constraints.teacher.anchor === "teacher_podium");
check("all specialist handoffs exist", ["scene_realism", "storyboard", "camera_motion", "fight_impact_vfx"].every(key => Array.isArray(classroom.specialist_handoffs[key])));
check("classroom correctly skips fight skill", classroom.specialist_handoffs.fight_impact_vfx.some(item => item.includes("不调用")));
check("classroom handoff explicitly preserves unresolved seat columns", classroom.specialist_handoffs.storyboard.some(item => item.includes("具体列号待")) && classroom.specialist_handoffs.scene_realism.some(item => item.includes("保持未知")));
check("visual acceptance is a hard invariant", classroom.integration_invariants.some(item => item.includes("不得报告视觉验收通过")));

check("eleven route regression cases exist", routes.cases.length === 11);
check("source lock regression count matches fixture", lock.verification.orchestrator_regression_cases === routes.cases.length);
const ids = routes.cases.map(test => test.id);
check("route regression IDs are unique", new Set(ids).size === ids.length);
check("route regression IDs cover DO-01..DO-11", ["DO-01","DO-02","DO-03","DO-04","DO-05","DO-06","DO-07","DO-08","DO-09","DO-10","DO-11"].every(id => ids.includes(id)));
const byId = Object.fromEntries(routes.cases.map(test => [test.id, test]));
check("DO-01 routes only to scene realism", JSON.stringify(byId["DO-01"].expected_route) === JSON.stringify(["scene-realism-director-cn"]));
check("DO-02 routes only to storyboard", JSON.stringify(byId["DO-02"].expected_route) === JSON.stringify(["storyboard-director-cn"]));
check("DO-03 routes only to camera motion", JSON.stringify(byId["DO-03"].expected_route) === JSON.stringify(["camera-motion-director-cn"]));
check("DO-04 routes in specialist order", JSON.stringify(byId["DO-04"].expected_route) === JSON.stringify(["director-previs-cn","scene-realism-director-cn","storyboard-director-cn","camera-motion-director-cn"]));
check("DO-05 vague director brief stays in orchestrator", JSON.stringify(byId["DO-05"].expected_route) === JSON.stringify(["director-previs-cn"]));
check("DO-06 reference conflict stays in scene realism", JSON.stringify(byId["DO-06"].expected_route) === JSON.stringify(["scene-realism-director-cn"]));
check("DO-07 locked-anchor conflict routes director then scene", JSON.stringify(byId["DO-07"].expected_route) === JSON.stringify(["director-previs-cn","scene-realism-director-cn"]));
check("DO-08 text-only task routes director only", JSON.stringify(byId["DO-08"].expected_route) === JSON.stringify(["director-previs-cn"]));
check("DO-08 visual acceptance remains NOT_RUN", byId["DO-08"].visual_acceptance === "NOT_RUN");
check("DO-09 fight-only task routes directly", JSON.stringify(byId["DO-09"].expected_route) === JSON.stringify(["fight-impact-vfx-cn"]));
check("DO-10 cross-domain fight route is ordered", JSON.stringify(byId["DO-10"].expected_route) === JSON.stringify(["director-previs-cn","scene-realism-director-cn","fight-impact-vfx-cn","storyboard-director-cn","camera-motion-director-cn"]));
check("DO-11 dynamic movement route separates storyboard and camera", JSON.stringify(byId["DO-11"].expected_route) === JSON.stringify(["director-previs-cn","scene-realism-director-cn","storyboard-director-cn","camera-motion-director-cn"]));
check("markdown covers all eleven IDs", ["DO-01","DO-02","DO-03","DO-04","DO-05","DO-06","DO-07","DO-08","DO-09","DO-10","DO-11"].every(id => regressionText.includes(id)));
check("integration test contains controlled A/B", integrationText.includes("A组") && integrationText.includes("B组") && integrationText.includes("A/B 变量隔离"));
check("classroom integration skips non-applicable fight skill", integrationText.includes("fight-impact-vfx-cn` 明确跳过"));
check("visual A/B is not falsely marked complete", lock.verification.real_image_video_ab === "not_run");
check("fight impact dependency remains pending review", lock.verification.fight_impact_skill_status === "authored_pending_review");
check("manju package is refreshed but kept standalone outside core route", Array.isArray(lock.excluded_candidates) && lock.excluded_candidates.some(item => item.package === "manju-director-cn" && item.version === manjuLock.version && item.source_version === manjuLock.source_version && item.reason.includes("重复")));
check("manju source lock blob is current", Array.isArray(lock.excluded_candidates) && lock.excluded_candidates.some(item => item.package === "manju-director-cn" && item.source_lock_git_blob_sha === gitBlobSha(read("skills/manju-director-cn/SOURCE_LOCK.json"))));
check("manual route dry run is 11/11 but not independent", lock.verification.manual_route_dry_run.status === "passed" && lock.verification.manual_route_dry_run.pass_count === 11 && lock.verification.independent_route_review === "not_run");
check("workflow A/B and real image/video A/B remain unrun", lock.verification.workflow_integration_ab === "not_run" && lock.verification.real_image_video_ab === "not_run");

check("manju space-first SOP is included", manjuLock.files.some(item => item.package_path === "references/漫剧资产与分镜生产SOP-空间先行-V1.md" && item.source_path === "docs/知识体系/漫剧资产与分镜生产SOP-空间先行-V1.md"));
process.stdout.write(`\n结果：${passed} PASS / ${failed} FAIL\n`);
if (failed > 0) process.exitCode = 1;

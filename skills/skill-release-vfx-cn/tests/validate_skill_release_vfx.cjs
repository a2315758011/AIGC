const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "../../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const blobSha = (p) => {
  const bytes = fs.readFileSync(path.join(root, p));
  return crypto.createHash("sha1").update(Buffer.concat([
    Buffer.from(`blob ${bytes.length}\0`), bytes
  ])).digest("hex");
};
let checks = 0;
const failures = [];
function expect(ok, label) {
  checks++;
  if (!ok) failures.push(label);
}

const lockPath = "skills/skill-release-vfx-cn/SOURCE_LOCK.json";
const lock = json(lockPath);
const skill = read("skills/skill-release-vfx-cn/SKILL.md");
const authority = read("docs/技能释放与法术VFX提示词规范-V1.md");
const snapshot = read("skills/skill-release-vfx-cn/references/技能释放与法术VFX提示词规范-V1.md");
const tests = read("skills/skill-release-vfx-cn/tests/技能释放VFX回归样例-V1.md");
const research = read("docs/Deepresearch/2026-12-20_技能释放与法术VFX提示词专项研究.md");
const agents = read("AGENTS.md");
const index = read("skills/README.md");
const registry = json("docs/知识体系/知识资产评级登记表-V1.json");

expect(skill.startsWith("---\nname: skill-release-vfx-cn\n"), "SKILL.md frontmatter/name");
expect(skill.includes("ARCANE BLAST") && skill.includes("SHOCKWAVE PULSE"), "Skill exposes both primary effect families");
expect(authority === snapshot, "offline reference exactly matches authoritative specification");
expect(lock.source_authority.git_blob_sha === blobSha(lock.source_authority.path), "authority Git blob SHA");
expect(lock.source_authority.path === "docs/技能释放与法术VFX提示词规范-V1.md", "authority path");
for (const file of lock.files) {
  expect(fs.existsSync(path.join(root, file.path)), "SOURCE_LOCK file exists: " + file.path);
  if (fs.existsSync(path.join(root, file.path))) {
    expect(blobSha(file.path) === file.git_blob_sha, "SOURCE_LOCK SHA: " + file.path);
  }
}
expect(agents.includes("skills/skill-release-vfx-cn/SKILL.md"), "AGENTS.md routing");
expect(index.includes("skill-release-vfx-cn"), "skills/README.md index");
expect(registry.items.some((item) => item.id === "AIGC-VFX-SPELL-001" && item.rating === "中"), "knowledge registry entry");
for (const token of ["来源", "运动路径", "空间层次", "光照", "环境反馈", "衰减"]) {
  expect(authority.includes(token), "authority required field: " + token);
}
for (const token of ["火系", "雷系", "图生视频", "冲击波", "尾态"]) {
  expect(authority.includes(token), "authority prompt coverage: " + token);
}
for (const token of ["seedance-vfx", "Runway", "纳逗", "抖音", "阿里云"]) {
  expect(research.includes(token), "research source: " + token);
}
for (const token of ["ARCANE BLAST", "SHOCKWAVE PULSE", "主体稳定", "NOT_RUN"]) {
  expect(tests.includes(token), "regression fixture: " + token);
}
console.log(JSON.stringify({ checks, failures: failures.length, failed_checks: failures }, null, 2));
if (failures.length) process.exit(1);

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "../../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const blobSha = (p) => {
  const bytes = fs.readFileSync(path.join(root, p));
  return crypto.createHash("sha1").update(Buffer.concat([
    Buffer.from("blob " + bytes.length + "\0"), bytes
  ])).digest("hex");
};

let checks = 0;
const failures = [];
function expect(ok, label) {
  checks++;
  if (!ok) failures.push(label);
}

const lockPath = "skills/fight-impact-vfx-cn/SOURCE_LOCK.json";
const lock = json(lockPath);
const skillPath = "skills/fight-impact-vfx-cn/SKILL.md";
const skill = read(skillPath);
const authority = read("docs/打斗与兵器交锋提示词规范-V1.md");
const snapshot = read("skills/fight-impact-vfx-cn/references/打斗与兵器交锋提示词规范-V1.md");
const cases = read("skills/fight-impact-vfx-cn/tests/打击感回归样例.md");
const research = read("docs/Deepresearch/2026-12-20_兵器交锋提示词专项研究.md");
const agents = read("AGENTS.md");
const index = read("skills/README.md");
const registry = json("docs/知识体系/知识资产评级登记表-V1.json");

expect(skill.startsWith("---\nname: fight-impact-vfx-cn\n"), "SKILL frontmatter/name");
expect(skill.includes('version: "1.1.0"'), "Skill version 1.1.0");
expect(skill.includes("打斗与兵器交锋提示词规范-V1.md"), "Skill loads weapon authority snapshot");
expect(authority === snapshot, "offline snapshot exactly matches authoritative specification");
expect(lock.version === "1.1.0", "SOURCE_LOCK version");
expect(lock.status === "authored_pending_review", "SOURCE_LOCK remains pending review");
expect(lock.source_authority.path === "docs/打斗与兵器交锋提示词规范-V1.md", "authority path");
expect(lock.source_authority.git_blob_sha === blobSha(lock.source_authority.path), "authority Git blob SHA");

for (const file of lock.files) {
  expect(fs.existsSync(path.join(root, file.path)), "SOURCE_LOCK file exists: " + file.path);
  if (fs.existsSync(path.join(root, file.path))) {
    expect(blobSha(file.path) === file.git_blob_sha, "SOURCE_LOCK SHA: " + file.path);
  }
}
for (let i = 1; i <= 12; i++) {
  const id = "W" + String(i).padStart(2, "0");
  expect(authority.includes("| " + id + " |"), "weapon class in authority: " + id);
  expect(cases.includes(id), "weapon regression case: " + id);
}
for (let i = 1; i <= 6; i++) {
  const id = "S0" + i;
  expect(authority.includes("S01–S06"), "authority declares skill interoperability coverage");
  expect(cases.includes(id), "skill interoperability case: " + id);
}
for (const token of [
  "接触", "受力", "新位置", "武器轨迹", "摄影机运动", "9:16", "16:9",
  "中英双语", "English skeleton", "skill-release-vfx-cn", "camera-motion-director-cn"
]) {
  expect(authority.includes(token), "authority contract: " + token);
}
for (const token of ["Fight Prompt Director", "Fight Scene Director", "HappyWan", "Flick", "FredTalk", "Helyz Space", "Blukokoro"]) {
  expect(research.includes(token), "research source: " + token);
}
expect(agents.includes("docs/打斗与兵器交锋提示词规范-V1.md"), "AGENTS weapon routing");
expect(agents.includes("共享同一事件 ID"), "AGENTS combined weapon/skill responsibility");
expect(index.includes("fight-impact-vfx-cn") && index.includes("1.1.0"), "skills index");
expect(registry.items.some((item) => item.id === "AIGC-WEAPON-001"), "knowledge registry entry");
for (const token of ["W01–W12", "S01–S06", "T01–T12", "FV01–FV14"]) {
  expect(cases.includes(token) || authority.includes(token), "regression coverage: " + token);
}

console.log(JSON.stringify({ checks, failures: failures.length, failed_checks: failures }, null, 2));
if (failures.length) process.exit(1);

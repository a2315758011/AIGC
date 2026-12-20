import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path.cwd()
SKILL = ROOT / "skills/storyboard-contact-sheet-cn/SKILL.md"
README = ROOT / "skills/storyboard-contact-sheet-cn/README.md"
SOURCE_LOCK = ROOT / "skills/storyboard-contact-sheet-cn/SOURCE_LOCK.json"
ARTIFACT_MANIFEST = ROOT / "skills/storyboard-contact-sheet-cn/ARTIFACT_MANIFEST.json"


class SkillContractTests(unittest.TestCase):
    def test_skill_files_exist(self):
        self.assertTrue(SKILL.is_file())
        self.assertTrue(README.is_file())
        self.assertTrue(SOURCE_LOCK.is_file())
        self.assertTrue(ARTIFACT_MANIFEST.is_file())

    def test_skill_contains_workflow_and_quality_gates(self):
        text = SKILL.read_text(encoding="utf-8")
        for term in ["触发条件", "逐格生成", "逐格质检", "最终交付合同", "BLOCKED", "NOT_RUN"]:
            self.assertIn(term, text)

    def test_all_layouts_are_documented(self):
        text = SKILL.read_text(encoding="utf-8")
        for layout in ["2×2", "3×3", "3×4", "4×3", "5×5"]:
            self.assertIn(layout, text)

    def test_upstream_sources_exist(self):
        text = SKILL.read_text(encoding="utf-8")
        for path in [
            "skills/storyboard-director-cn/SKILL.md",
            "skills/live-action-safety-storyboard-cn/SKILL.md",
            "skills/comic-production-director-cn/SKILL.md",
            "tools/storyboard-contact-sheet/",
        ]:
            self.assertIn(path, text)
            self.assertTrue((ROOT / path).exists())

    def test_source_lock_is_valid(self):
        lock = json.loads(SOURCE_LOCK.read_text(encoding="utf-8"))
        self.assertEqual(lock["skill"], "storyboard-contact-sheet-cn")
        self.assertEqual(lock["version"], json.loads(ARTIFACT_MANIFEST.read_text(encoding="utf-8"))["version"])
        self.assertGreaterEqual(len(lock["upstream_sources"]), 5)

    def test_performance_scope_and_review(self):
        text = SKILL.read_text(encoding="utf-8")
        for term in ["skills/actor-performance-cn/SKILL.md", "纯排版跳过表演", "无人空景", "单帧", "触发点", "复查前后格", "退回分镜自检"]:
            self.assertIn(term, text)

    def test_upstream_hashes(self):
        lock = json.loads(SOURCE_LOCK.read_text(encoding="utf-8"))
        paths = {entry["path"] for entry in lock["upstream_sources"]}
        self.assertIn("skills/actor-performance-cn/SKILL.md", paths)
        for entry in lock["upstream_sources"]:
            with self.subTest(path=entry["path"]):
                # Hash the Git blob, including its length and separator.
                data = (ROOT / entry["path"]).read_bytes()
                blob = b"blob %d\0" % len(data) + data
                self.assertEqual(hashlib.sha1(blob).hexdigest(), entry["git_blob_sha"])

    def test_artifact_manifest_sha256(self):
        manifest = json.loads(ARTIFACT_MANIFEST.read_text(encoding="utf-8"))
        for item in manifest["required_files"]:
            file_path = ROOT / "skills/storyboard-contact-sheet-cn" / item["path"]
            self.assertEqual(file_path.stat().st_size, item["bytes"])
            self.assertEqual(hashlib.sha256(file_path.read_bytes()).hexdigest(), item["sha256"])


if __name__ == "__main__":
    unittest.main()

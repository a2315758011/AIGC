#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Batch audit approved episode delta against every approved scene contract.

Usage:
  python tools/manju-project-kit/剧本状态审计.py state.json approved_episode_delta.json approved_scene_contracts.json [audit_report.json]
  python tools/manju-project-kit/剧本状态审计.py --self-test
"""
from __future__ import annotations
import importlib.util
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
AUDITOR_PATH = ROOT / "docs" / "剧本研发" / "内容文学-大众共鸣叙事底层模型" / "48_narrative_auditor_reference.py"


def load_auditor():
    spec = importlib.util.spec_from_file_location("narrative_auditor_reference", AUDITOR_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Cannot load Narrative Auditor: {AUDITOR_PATH}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def unique(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[str] = set()
    out = []
    for item in items:
        marker = json.dumps(item, ensure_ascii=False, sort_keys=True)
        if marker not in seen:
            seen.add(marker)
            out.append(item)
    return out


def audit_all(state: dict[str, Any], delta: dict[str, Any], scenes: list[dict[str, Any]]) -> dict[str, Any]:
    auditor = load_auditor()
    base = auditor.audit(state, delta)
    scene_reports = []
    blockers = list(base.get("BLOCKERS", []))
    warnings = list(base.get("WARNINGS", []))

    for scene in scenes:
        result = auditor.audit(state, delta, scene)
        scene_reports.append({
            "scene_id": scene.get("scene_id"),
            "VERDICT": result.get("VERDICT"),
            "BLOCKERS": result.get("BLOCKERS", []),
            "WARNINGS": result.get("WARNINGS", []),
        })
        blockers.extend(result.get("BLOCKERS", []))
        warnings.extend(result.get("WARNINGS", []))

    blockers = unique(blockers)
    warnings = unique(warnings)
    verdict = "BLOCK" if blockers else ("REPAIR" if warnings else "PASS")
    return {
        "VERDICT": verdict,
        "BLOCKERS": blockers,
        "WARNINGS": warnings,
        "SCENE_COUNT": len(scenes),
        "SCENE_REPORTS": scene_reports,
        "NEXT_ACTION": "return_to_planner" if blockers else ("local_repair" if warnings else "commit"),
        "CANON_COMMIT_ALLOWED": verdict == "PASS",
    }


def self_test() -> None:
    state = {"canon_version": 1, "timeline": [], "characters": [], "open_commitments": []}
    delta = {
        "from_canon_version": 1,
        "to_canon_version": 2,
        "changes": [{
            "change_id": "C1", "domain": "boundary", "target": "hero:boundary",
            "operation": "update", "transition_class": "retain",
            "evidence": ["E01S01#L1"], "review_required": False,
            "before": {"status": "developing"}, "after": {"status": "stable"},
        }],
        "rewards": [{
            "scene_id": "E01S01", "channel": "C3_agency", "review_required": False,
            "magnitude": "L1", "description": "守住边界", "persists": True,
        }],
        "commitments": {"opened": [], "paid": [], "abandoned": []},
    }
    scenes = [
        {"scene_id": "E01S01", "state_changes": ["C1"], "reward_channels": ["C3_agency"],
         "commitments_opened": [], "commitments_paid": [], "hook": {"present": False}},
        {"scene_id": "E01S02", "state_changes": ["C2"], "reward_channels": ["C4_meaning"],
         "commitments_opened": [], "commitments_paid": [], "hook": {"present": False}},
    ]
    passed = audit_all(state, delta, scenes)
    assert passed["VERDICT"] == "PASS", passed
    assert passed["SCENE_COUNT"] == 2, passed

    blocked_scenes = [dict(scenes[0], review_required=True), scenes[1]]
    blocked = audit_all(state, delta, blocked_scenes)
    assert blocked["VERDICT"] == "BLOCK", blocked
    assert any(x.get("rule_id") == "R000" for x in blocked["BLOCKERS"]), blocked
    print(json.dumps({"multi_scene_pass": passed, "unreviewed_scene_block": blocked},
                     ensure_ascii=False, indent=2))


def main() -> int:
    args = sys.argv[1:]
    if args == ["--self-test"]:
        self_test()
        return 0
    if len(args) not in (3, 4):
        print(__doc__.strip())
        return 64

    state = json.loads(Path(args[0]).read_text(encoding="utf-8"))
    delta = json.loads(Path(args[1]).read_text(encoding="utf-8"))
    scenes_value = json.loads(Path(args[2]).read_text(encoding="utf-8"))
    if isinstance(scenes_value, dict):
        scenes = [scenes_value]
    elif isinstance(scenes_value, list) and all(isinstance(x, dict) for x in scenes_value):
        scenes = scenes_value
    else:
        raise ValueError("approved_scene_contracts.json must be an object or an array of objects.")

    report = audit_all(state, delta, scenes)
    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    print(rendered)
    if len(args) == 4:
        Path(args[3]).write_text(rendered + "\n", encoding="utf-8")

    return {"PASS": 0, "BLOCK": 1, "REPAIR": 2}[report["VERDICT"]]


if __name__ == "__main__":
    raise SystemExit(main())

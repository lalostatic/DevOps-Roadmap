# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Strict CLI workflow runner for the 3D DevOps Campus interactive course."""
from __future__ import annotations

import argparse
import importlib.util
import json
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Any


REQUIRED_THREE_ASSETS = (
    "course/static/vendor/three/three.module.js",
    "course/static/vendor/three/three.core.js",
    "course/static/game/graphics-3d.mjs",
    "course/static/game/campus-3d.mjs",
    "course/static/game/mission-scene-3d.mjs",
)

FORBIDDEN_NON_GIT_ANALOGY_TERMS = ("relojería", "taller relojero")


def _load_schema_module(repo: Path):
    schema_path = repo / "course" / "schema.py"
    if not schema_path.is_file():
        raise FileNotFoundError(f"Missing schema validator at {schema_path}")
    spec = importlib.util.spec_from_file_location("devops_course_schema", schema_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load schema module from {schema_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run_cmd(cmd: list[str], cwd: Path) -> dict[str, Any]:
    started = time.monotonic()
    proc = subprocess.run(
        cmd,
        cwd=str(cwd),
        capture_output=True,
        text=True,
        check=False,
    )
    elapsed_ms = round((time.monotonic() - started) * 1000, 1)
    return {
        "command": cmd,
        "returncode": proc.returncode,
        "elapsedMs": elapsed_ms,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
    }


def _check_single_webgl_lifecycle(file_path: Path) -> list[str]:
    issues: list[str] = []
    if not file_path.is_file():
        return [f"Missing sandbox component: {file_path}"]
    text = file_path.read_text(encoding="utf-8")
    render_idx = text.find("function render(")
    if text.find("mountMissionScene3D(") == -1:
        issues.append(f"{file_path.name}: does not mount a 3D mission scene via mountMissionScene3D().")
    elif render_idx != -1:
        destroy_idx = text.find("destroy() {", render_idx)
        mount_in_render = text.find("mountMissionScene3D(", render_idx, destroy_idx if destroy_idx != -1 else len(text))
        if mount_in_render != -1:
            issues.append(
                f"{file_path.name}: mountMissionScene3D() appears inside render(); move it outside render() to keep 1 WebGL context."
            )
    return issues


def run_validate(repo: Path, strict: bool = True) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []
    chapters_dir = repo / "course" / "chapters"

    try:
        schema_mod = _load_schema_module(repo)
    except Exception as exc:
        return {
            "stage": "validate",
            "strict": strict,
            "ok": False,
            "errors": [str(exc)],
            "warnings": [],
        }

    chapter_files = sorted(chapters_dir.glob("*.json")) if chapters_dir.is_dir() else []
    if not chapter_files:
        errors.append(f"No declarative chapter JSON files found in {chapters_dir}")

    chapter_summaries: list[dict[str, Any]] = []
    for path in chapter_files:
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
            schema_mod.validate_chapter_data(raw, source=path.name)
            chapter_id = str(raw.get("id", path.stem))
            lessons = raw.get("lessons", [])
            # Guard against accidental Git copy leak into non-Git analogies
            if not path.name.startswith("01-"):
                for lesson in lessons:
                    stage = lesson.get("stage", {})
                    if stage.get("kind") == "visual-analogy":
                        blob = json.dumps(stage, ensure_ascii=False).lower()
                        for bad in FORBIDDEN_NON_GIT_ANALOGY_TERMS:
                            if bad in blob:
                                errors.append(
                                    f"{path.name}: non-Git visual-analogy references forbidden term {bad!r}."
                                )
            chapter_summaries.append(
                {
                    "file": path.name,
                    "id": chapter_id,
                    "lessonCount": len(lessons),
                    "stageKinds": [l.get("stage", {}).get("kind") for l in lessons],
                }
            )
        except Exception as exc:
            errors.append(f"{path.name}: {exc}")

    for rel in REQUIRED_THREE_ASSETS:
        full = repo / rel
        if not full.is_file():
            errors.append(f"Missing required offline 3D asset: {rel}")

    for comp_rel in (
        "course/static/components/terminal-sandbox.mjs",
        "course/static/components/universal-lab.mjs",
    ):
        errors.extend(_check_single_webgl_lifecycle(repo / comp_rel))

    analogy_file = repo / "course/static/components/visual-analogy.mjs"
    if analogy_file.is_file():
        analogy_text = analogy_file.read_text(encoding="utf-8")
        if "isGitWorkshop" not in analogy_text:
            warnings.append("visual-analogy.mjs missing explicit isGitWorkshop branching check.")

    ok = len(errors) == 0 and (not strict or len(warnings) == 0)
    return {
        "stage": "validate",
        "strict": strict,
        "ok": ok,
        "chapterCount": len(chapter_files),
        "totalLessons": sum(c["lessonCount"] for c in chapter_summaries),
        "chapters": chapter_summaries,
        "errors": errors,
        "warnings": warnings,
    }


def run_build(repo: Path, strict: bool = True) -> dict[str, Any]:
    val_report = run_validate(repo, strict=strict)
    if strict and not val_report["ok"]:
        return {
            "stage": "build",
            "ok": False,
            "preflightValidate": val_report,
            "errors": ["Strict mode aborted build because validation failed."],
        }

    cmd_res = _run_cmd([sys.executable, "course/build.py"], cwd=repo)
    docs_dir = repo / "docs"
    errors: list[str] = []
    if cmd_res["returncode"] != 0:
        errors.append(f"course/build.py failed with exit code {cmd_res['returncode']}: {cmd_res['stderr']}")

    expected_html = ["index.html"] + [f"semana-{i:02d}.html" for i in range(1, 14)]
    missing_outputs = [name for name in expected_html if not (docs_dir / name).is_file()]
    if missing_outputs:
        errors.append(f"Missing generated docs HTML files: {', '.join(missing_outputs)}")

    index_path = docs_dir / "index.html"
    if index_path.is_file():
        index_html = index_path.read_text(encoding="utf-8")
        if "assets/app.css?v=8" not in index_html:
            errors.append("PWA/Theme invariant broken: 'assets/app.css?v=8' missing from docs/index.html.")
        if 'id="campus-3d-root"' not in index_html:
            errors.append("3D Campus mount point '#campus-3d-root' missing from docs/index.html.")

    if not (docs_dir / "assets/vendor/three/three.module.js").is_file():
        errors.append("Offline Three.js vendor bundle missing in docs/assets/vendor/three/.")

    ok = len(errors) == 0 and (val_report["ok"] or not strict)
    return {
        "stage": "build",
        "ok": ok,
        "preflightValidate": val_report,
        "buildCommand": cmd_res,
        "docsCount": len(list(docs_dir.rglob("*"))) if docs_dir.is_dir() else 0,
        "errors": errors,
    }


def run_verify(repo: Path, strict: bool = True, skip_node: bool = False) -> dict[str, Any]:
    val_report = run_validate(repo, strict=strict)
    errors: list[str] = list(val_report["errors"])

    py_res = _run_cmd([sys.executable, "-m", "unittest", "discover", "-s", "tests", "-v"], cwd=repo)
    if py_res["returncode"] != 0:
        errors.append(f"Python unittest suite failed ({py_res['returncode']}).")

    node_res: dict[str, Any] | None = None
    if not skip_node:
        node_files = sorted(str(p.relative_to(repo)) for p in (repo / "tests").glob("*.test.mjs"))
        node_res = _run_cmd(["node", "--test", *node_files], cwd=repo)
        if node_res["returncode"] != 0:
            errors.append(f"Node test suite failed ({node_res['returncode']}).")

    browser_checklist = [
        {
            "target": "/index.html",
            "viewports": ["1280x800 (light & dark)", "390x844 (mobile)"],
            "assertions": [
                "Campus 3D WebGL canvas renders circuit floor, central nexus tower, drone, energy conduits, and 3D labels",
                "All 13 station dock buttons visible on desktop without clipping",
                "Mobile HUD cards stack cleanly below 350px 3D viewport",
                "0 console errors",
            ],
        },
        {
            "target": "/semana-06.html",
            "viewports": ["1280x800"],
            "assertions": [
                "Micro-lesson 1 analogy has no Git copy leak",
                "mission-3d renders at 285px with single persistent WebGL canvas after running 'docker build -t api:v1 .'",
            ],
        },
        {
            "target": "/semana-07.html & /semana-13.html",
            "viewports": ["1280x800", "390x844"],
            "assertions": [
                "Stage switcher tabs stay single-line on desktop and mobile",
                "Right stage panel has comfortable bottom spacing and 0 console errors",
            ],
        },
    ]

    ok = len(errors) == 0 and py_res["returncode"] == 0 and (node_res is None or node_res["returncode"] == 0)
    return {
        "stage": "verify",
        "strict": strict,
        "ok": ok,
        "validate": val_report,
        "pythonTests": py_res,
        "nodeTests": node_res,
        "browserChecklist": browser_checklist,
        "pwaCacheReminder": "Always serve docs/ on a fresh localhost port or unregister service workers before Chromium screenshot QA.",
        "errors": errors,
    }


def run_publish(
    repo: Path,
    strict: bool = True,
    commit_message: str | None = None,
    push: bool = False,
    watch: bool = False,
) -> dict[str, Any]:
    build_report = run_build(repo, strict=strict)
    verify_report = run_verify(repo, strict=strict)
    errors: list[str] = []
    if not build_report["ok"]:
        errors.extend(build_report.get("errors", []))
    if not verify_report["ok"]:
        errors.extend(verify_report.get("errors", []))

    git_status = _run_cmd(["git", "status", "--short"], cwd=repo)
    gh_auth = _run_cmd(["gh", "auth", "status"], cwd=repo)
    if gh_auth["returncode"] != 0:
        errors.append("gh CLI is not authenticated; reconnect GitHub plugin before pushing.")

    commit_res: dict[str, Any] | None = None
    push_res: dict[str, Any] | None = None
    runs_res: dict[str, Any] | None = None
    pages_res: dict[str, Any] | None = None

    if errors:
        return {
            "stage": "publish",
            "strict": strict,
            "ok": False,
            "abortedBeforePush": True,
            "build": build_report,
            "verify": verify_report,
            "gitStatus": git_status,
            "ghAuth": gh_auth,
            "errors": errors,
        }

    if push:
        if git_status["stdout"]:
            msg = commit_message or "Update interactive 3D DevOps Campus"
            _run_cmd(["git", "add", "-A"], cwd=repo)
            commit_res = _run_cmd(["git", "commit", "-m", msg], cwd=repo)
            if commit_res["returncode"] != 0:
                errors.append(f"git commit failed: {commit_res['stderr'] or commit_res['stdout']}")
        if not errors:
            push_res = _run_cmd(["git", "push", "origin", "main"], cwd=repo)
            if push_res["returncode"] != 0:
                errors.append(f"git push failed: {push_res['stderr'] or push_res['stdout']}")

    if not errors and watch:
        time.sleep(3)
        runs_res = _run_cmd(
            ["gh", "run", "list", "--limit", "3", "--json", "databaseId,name,status,conclusion,url"],
            cwd=repo,
        )
        if runs_res["returncode"] == 0 and runs_res["stdout"]:
            try:
                runs = json.loads(runs_res["stdout"])
                if runs:
                    latest_id = str(runs[0]["databaseId"])
                    watch_res = _run_cmd(["gh", "run", "watch", latest_id, "--exit-status"], cwd=repo)
                    runs_res["watchedRun"] = watch_res
                    if watch_res["returncode"] != 0:
                        errors.append(f"GitHub Actions run {latest_id} failed.")
            except json.JSONDecodeError:
                errors.append("Failed to parse gh run list JSON output.")

    origin_res = _run_cmd(["git", "remote", "get-url", "origin"], cwd=repo)
    m = re.search(r"github\.com[:/]([^/]+)/([^/.]+?)(?:\.git)?$", origin_res["stdout"])
    if m:
        owner, repo_name = m.group(1), m.group(2)
        pages_res = _run_cmd(["gh", "api", f"repos/{owner}/{repo_name}/pages", "--jq", ".html_url"], cwd=repo)

    return {
        "stage": "publish",
        "strict": strict,
        "ok": len(errors) == 0,
        "gitStatus": git_status,
        "ghAuth": gh_auth,
        "commit": commit_res,
        "push": push_res,
        "workflowRuns": runs_res,
        "pagesUrl": pages_res["stdout"] if pages_res and pages_res["returncode"] == 0 else None,
        "errors": errors,
    }


def _write_output(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Workflow CLI for validating, building, verifying, and publishing the 3D DevOps Campus course."
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    for name in ("validate", "build", "verify", "publish"):
        sp = subparsers.add_parser(name)
        sp.add_argument("--repo", type=Path, default=Path("."), help="Repository root containing course/ and docs/")
        sp.add_argument("--output", type=Path, required=True, help="Output JSON report path")
        sp.add_argument(
            "--no-strict",
            action="store_true",
            help="Disable strict mode (warnings will not fail validate/build; publish remains guarded)",
        )
        if name == "verify":
            sp.add_argument("--skip-node", action="store_true", help="Skip Node test suite")
        if name == "publish":
            sp.add_argument("--commit-message", type=str, default=None, help="Commit message if working tree has changes")
            sp.add_argument("--push", action="store_true", help="Commit pending changes and push origin main")
            sp.add_argument("--watch", action="store_true", help="Watch triggered GitHub Pages workflow run")

    args = parser.parse_args(argv)
    repo = args.repo.resolve()
    strict = not args.no_strict

    if args.command == "validate":
        report = run_validate(repo, strict=strict)
    elif args.command == "build":
        report = run_build(repo, strict=strict)
    elif args.command == "verify":
        report = run_verify(repo, strict=strict, skip_node=args.skip_node)
    elif args.command == "publish":
        report = run_publish(
            repo,
            strict=strict,
            commit_message=args.commit_message,
            push=args.push,
            watch=args.watch,
        )
    else:
        raise ValueError(f"Unsupported command: {args.command}")

    _write_output(args.output.resolve(), report)
    print(json.dumps({"command": args.command, "ok": report["ok"], "output": str(args.output)}, ensure_ascii=False))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

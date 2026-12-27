import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, dispatch } from "../course/static/labs/engine/git-engine.mjs";
import { autocompleteGitCommand } from "../course/static/components/terminal-sandbox.mjs";
import { validateTroubleshootFix } from "../course/static/components/troubleshoot-lab.mjs";
import { validateBlockBuilder } from "../course/static/components/checkpoint-widget.mjs";
import { isLessonUnlocked } from "../course/static/components/chapter-workspace.mjs";
import { computeGameStats, STATIONS } from "../course/static/game/game-state.mjs";
import { autocompleteLabCommand } from "../course/static/components/universal-lab.mjs";
import { isLiveMilestoneDone } from "../course/static/components/live-project.mjs";

test("git-engine supports git switch and git switch -c", () => {
  const initial = createInitialState({
    commits: [{ id: "c1", message: "init", parents: [], timestamp: 0, files: {} }],
    branches: { main: "c1" },
    head: { type: "branch", ref: "main" },
  });
  const created = dispatch(initial, "git switch -c feat/ci").state;
  assert.deepEqual(created.head, { type: "branch", ref: "feat/ci" });
  assert.equal(created.branches["feat/ci"], "c1");
  const back = dispatch(created, "git switch main").state;
  assert.deepEqual(back.head, { type: "branch", ref: "main" });
});

test("terminal autocomplete completes git subcommands, filenames, and branches", () => {
  const state = createInitialState({
    commits: [{ id: "c1", message: "init", parents: [], timestamp: 0, files: {} }],
    branches: { main: "c1", "feat/health": "c1" },
    head: { type: "branch", ref: "main" },
    workingTree: { "README.md": "v2" },
  });
  assert.equal(autocompleteGitCommand("git sw", state).completed, "git switch ");
  assert.equal(autocompleteGitCommand("git add R", state).completed, "git add README.md ");
  assert.equal(autocompleteGitCommand("git switch f", state).completed, "git switch feat/health ");
});

test("troubleshoot validator distinguishes Standard and Hacker edge-case rules", () => {
  const standardFiles = {
    ".gitignore": ".env\n*.pem\n__pycache__/\n",
    ".github/pr-check.yml": "pr_policy:\n  target_branch: main\n  require_review: true\n  allow_secrets: false\n",
  };
  assert.equal(validateTroubleshootFix(standardFiles, "standard").passed, true);
  assert.equal(validateTroubleshootFix(standardFiles, "hacker").passed, false);

  const hackerFiles = {
    ".gitignore": ".env\n*.pem\n*.key\n__pycache__/\nnode_modules/\n",
    ".github/pr-check.yml": standardFiles[".github/pr-check.yml"],
  };
  assert.equal(validateTroubleshootFix(hackerFiles, "hacker").passed, true);
});

test("block-builder checkpoint and route unlocking behave per Standard vs Hacker rules", () => {
  assert.equal(validateBlockBuilder(["b1", "b2", "b3"], ["b1", "b2", "b3"]), true);
  assert.equal(validateBlockBuilder(["b1", "d1", "b2"], ["b1", "b2", "b3"]), false);

  const lessons = [{ id: "l1" }, { id: "l2" }, { id: "l3" }];
  assert.equal(isLessonUnlocked(lessons, 0, {}, "standard"), true);
  assert.equal(isLessonUnlocked(lessons, 1, {}, "standard"), false);
  assert.equal(isLessonUnlocked(lessons, 1, { l1: true }, "standard"), true);
  assert.equal(isLessonUnlocked(lessons, 2, {}, "hacker"), true);
});

test("game-state computes 13 stations, XP, level progression, and live system health", () => {
  assert.equal(STATIONS.length, 13);
  const empty = computeGameStats({});
  assert.equal(empty.totalXp, 0);
  assert.equal(empty.level, 1);
  assert.equal(empty.recommendedId, "01");

  const active = computeGameStats({
    comfort: "hacker",
    chapters: {
      "01": { checkpoints: { l1: true, l2: true }, troubleshootSolved: true },
      "06": { checkpoints: { a: true, b: true, c: true, d: true } },
    },
    labMissions: {
      "01-git": ["basics", "branches", "fast-forward", "three-way"],
      "06-contenedores": ["secure-image", "run-service", "network-and-logs"],
    },
    labs: { git: { solved: true }, containers: { solved: true } },
  });
  assert.equal(active.mode, "hacker");
  assert.equal(active.solvedStations, 2);
  assert.equal(active.recommendedId, "02");
  assert.ok(active.totalXp > 1500);
  assert.ok(active.level >= 3);
  assert.ok(active.systemHealth > 10);
});

test("universal lab autocomplete and live project milestone detection work across chapters", async () => {
  const auto = autocompleteLabCommand("kub", ["kubectl get pods", "docker ps"]);
  assert.equal(auto.completed, "kubectl get pods");

  assert.equal(
    isLiveMilestoneDone("lab:06-contenedores", {
      labMissions: { "06-contenedores": ["m1", "m2", "m3"] },
    }, { labId: "containers" }),
    true,
  );
  assert.equal(
    isLiveMilestoneDone("lab:06-contenedores", {
      labMissions: { "06-contenedores": ["m1"] },
    }, { labId: "containers" }),
    false,
  );

  assert.equal(STATIONS.every((s) => typeof s.plainTip === "string" && s.plainTip.length > 20), true);
  const { playTone, isSoundEnabled } = await import("../course/static/components/feedback-fx.mjs");
  assert.doesNotThrow(() => playTone("success"));
  assert.equal(typeof isSoundEnabled(), "boolean");
});

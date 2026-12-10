import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, dispatch, tokenize } from "../course/static/labs/engine/git-engine.mjs";
import { missions, validateMission } from "../course/static/labs/missions/git-missions.mjs";

test("tokenizer preserves single- and double-quoted arguments", () => {
  assert.deepEqual(tokenize(`git commit -m "feat: inicio del repo"`), ["git", "commit", "-m", "feat: inicio del repo"]);
  assert.deepEqual(tokenize("git checkout 'feature branch'"), ["git", "checkout", "feature branch"]);
  assert.throws(() => tokenize('git commit -m "incompleto'), /Falta cerrar/);
});

test("commit is immutable and records staged content on the current branch", () => {
  const initial = missions[0].setupState();
  const staged = dispatch(initial, "git add README.md");
  assert.equal(Object.keys(initial.stagingArea).length, 0);
  assert.equal(Object.keys(staged.state.stagingArea).length, 1);
  const result = dispatch(staged.state, 'git commit -m "docs: primer cambio"');
  const id = result.state.branches.main;
  assert.equal(result.state.commits[id].message, "docs: primer cambio");
  assert.deepEqual(result.state.commits[id].parents, ["c1"]);
  assert.equal(result.state.commits[id].files["README.md"], "DevOps Roadmap\nPrimer cambio");
  assert.deepEqual(result.state.stagingArea, {});
  assert.equal(validateMission("basics", result.state).completed, true);
});

test("branch creation, checkout, and deletion update refs and HEAD", () => {
  const base = createInitialState({
    commits: [{ id: "c1", message: "base", parents: [], timestamp: 0, files: {} }],
    branches: { main: "c1" },
    head: { type: "branch", ref: "main" },
  });
  const created = dispatch(base, "git branch feature").state;
  assert.equal(created.branches.feature, "c1");
  const checkedOut = dispatch(created, "git checkout feature").state;
  assert.deepEqual(checkedOut.head, { type: "branch", ref: "feature" });
  const deleted = dispatch(checkedOut, "git checkout main");
  const afterDelete = dispatch(deleted.state, "git branch -d feature").state;
  assert.equal(Object.hasOwn(afterDelete.branches, "feature"), false);
  assert.equal(base.head.ref, "main");
});

test("checkout -b and detached checkout point HEAD at the selected ref", () => {
  const state = createInitialState({
    commits: [
      { id: "c1", message: "base", parents: [], timestamp: 0, files: {} },
      { id: "c2", message: "next", parents: ["c1"], timestamp: 1, files: {} },
    ],
    branches: { main: "c1" },
    head: { type: "branch", ref: "main" },
  });
  const feature = dispatch(state, "git checkout -b feature").state;
  assert.deepEqual(feature.head, { type: "branch", ref: "feature" });
  const detached = dispatch(feature, "git checkout c2").state;
  assert.deepEqual(detached.head, { type: "detached", commitId: "c2" });
});

test("merge uses fast-forward when possible and preserves a linear graph", () => {
  const state = missions[2].setupState();
  const result = dispatch(state, "git merge feature");
  assert.equal(result.state.branches.main, "c2");
  assert.equal(result.state.commits.c2.parents.length, 1);
  assert.match(result.output, /Avance rápido/);
  assert.equal(validateMission("fast-forward", result.state).completed, true);
});

test("branch mission permits carrying non-conflicting working-tree changes onto a new branch", () => {
  let state = missions[1].setupState();
  state = dispatch(state, "git checkout -b feature").state;
  state = dispatch(state, "git add app.conf").state;
  state = dispatch(state, 'git commit -m "feat: cambia puerto"').state;
  assert.equal(validateMission("branches", state).completed, true);
});

test("three-way merge creates two parents and combines non-conflicting file changes", () => {
  const state = missions[3].setupState();
  const result = dispatch(state, "git merge hotfix");
  const merge = result.state.commits[result.state.branches.main];
  assert.deepEqual(merge.parents, ["c2", "c3"]);
  assert.equal(merge.files["app.conf"], "port=8080");
  assert.equal(merge.files["security.conf"], "tls=on");
  assert.equal(result.state.branches.hotfix, "c3");
  assert.equal(validateMission("three-way", result.state).completed, true);
});

test("all four mission definitions provide valid objectives and progressive hints", () => {
  assert.equal(missions.length, 4);
  for (const mission of missions) {
    const result = validateMission(mission.id, mission.setupState());
    assert.equal(result.completed, false);
    assert.equal(result.objectives.length, 3);
    assert.ok(mission.hints.every((hint) => typeof hint === "string" && hint.length > 0));
    assert.ok(result.objectives.some(({ passed }) => !passed));
  }
});

test("status and log are read-only and command errors are explicit", () => {
  const state = missions[0].setupState();
  assert.equal(dispatch(state, "git status").state, state);
  assert.equal(dispatch(state, "git log").state, state);
  assert.throws(() => dispatch(state, "git commit -m sin-preparar"), /git add/);
  assert.throws(() => dispatch(state, "git merge inexistente"), /rama existente/);
});

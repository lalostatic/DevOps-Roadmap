import test from "node:test";
import assert from "node:assert/strict";
import { ProgressStore, STORAGE_KEY } from "../course/static/labs/lab-core/progress-store.mjs";
import { MissionPanelModel } from "../course/static/labs/lab-core/components/mission-panel.mjs";

function memoryStorage(initial) {
  let value = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_key, next) => { value = next; },
    raw: () => value,
  };
}

const mission = {
  id: "m1",
  chapterId: "01-git",
  title: "Primer commit",
  description: "Guarda el cambio.",
  objective: "Hay un commit en main.",
  hints: ["Concepto", "Acción", "Solución"],
  setupState: () => ({ commits: 0 }),
  validate: (state) => ({
    completed: state.commits > 0,
    objectives: [{ id: "commit", label: "Existe un commit.", passed: state.commits > 0 }],
  }),
};

test("progress store preserves existing roadmap fields and syncs resolved after all missions", () => {
  const storage = memoryStorage(JSON.stringify({
    version: 3,
    comfort: "hacker",
    weeks: { "01": { lecture: true } },
    labs: { git: { attempts: 2, solved: false } },
  }));
  const store = new ProgressStore({ storage });
  store.registerChapter("01-git", 2);
  assert.equal(store.markMissionCompleted("01-git", "m1"), true);
  assert.equal(store.getChapterProgress("01-git").ratio, 0.5);
  assert.equal(store.getData().labs.git.solved, false);
  store.markMissionCompleted("01-git", "m2");
  const saved = JSON.parse(storage.raw());
  assert.equal(saved.weeks["01"].lecture, true);
  assert.equal(saved.comfort, "hacker");
  assert.equal(saved.labs.git.attempts, 2);
  assert.equal(saved.labs.git.solved, true);
  assert.equal(store.getRoadmapProgress({ "01-git": 2 }).percentage, 100);
});

test("progress store resets a chapter without deleting prior course data", () => {
  const storage = memoryStorage(JSON.stringify({
    weeks: { "01": { quizDone: true } },
    labs: { git: { solved: true } },
    labMissions: { "01-git": ["m1"] },
  }));
  const store = new ProgressStore({ storage });
  store.registerChapter("01-git", 1);
  assert.equal(store.resetChapter("01-git"), true);
  const saved = store.getData();
  assert.deepEqual(saved.labMissions["01-git"], undefined);
  assert.equal(saved.labs.git.solved, false);
  assert.equal(saved.weeks["01"].quizDone, true);
});

test("legacy solved flags count as completed to preserve existing roadmap progress", () => {
  const store = new ProgressStore({
    storage: memoryStorage(JSON.stringify({ labs: { git: { solved: true } } })),
    eventTarget: null,
  });
  assert.deepEqual(store.getChapterProgress("01-git"), { completed: 4, total: 4, ratio: 1 });
});

test("corrupt and unavailable localStorage fail safely", () => {
  const reportError = console.error;
  console.error = () => {};
  try {
    const corrupt = memoryStorage("{not-json");
    const store = new ProgressStore({ storage: corrupt, eventTarget: null });
    assert.deepEqual(store.getCompletedMissions("01-git"), []);
    store.registerChapter("01-git", 1);
    assert.equal(store.markMissionCompleted("01-git", "m1"), true);
    assert.equal(JSON.parse(corrupt.raw()).labMissions["01-git"][0], "m1");
    const blocked = new ProgressStore({
      storage: { getItem: () => null, setItem: () => { throw new Error("blocked"); } },
      eventTarget: null,
    });
    assert.equal(blocked.markMissionCompleted("01-git", "m1"), false);
    assert.equal(STORAGE_KEY, "devops-roadmap-2026");
  } finally {
    console.error = reportError;
  }
});

test("mission panel model updates objective state and limits clues by comfort mode", () => {
  const completed = [];
  const standard = new MissionPanelModel({
    mission,
    mode: "standard",
    progress: { markMissionCompleted: (...args) => completed.push(args) },
  });
  assert.equal(standard.getView({ commits: 0 }).objectives[0].passed, false);
  assert.equal(standard.revealHint(), "Concepto");
  assert.equal(standard.getView({ commits: 0 }).hint, "Concepto");
  assert.equal(standard.getView({ commits: 1 }).completed, true);
  assert.equal(standard.getView({ commits: 1 }).showNext, true);
  assert.deepEqual(completed, [["01-git", "m1"]]);

  const hacker = new MissionPanelModel({ mission, mode: "hacker" });
  const view = hacker.getView({ commits: 0 });
  assert.deepEqual(view.objectives, []);
  assert.equal(view.hintsVisible, false);
  assert.equal(hacker.revealHint(), null);
  const finalMission = new MissionPanelModel({ mission, hasNext: false });
  assert.equal(finalMission.getView({ commits: 1 }).showNext, false);
});

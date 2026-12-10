import test from "node:test";
import assert from "node:assert/strict";
import { definitions } from "../course/static/labs/chapters/chapters-10-13.mjs";

function run(definition, state, command) {
  const result = definition.execute(state, command);
  assert.equal(result.ok, true, result.output);
  return result.nextState;
}

test("exports three well-formed missions for chapters 10 through 13", () => {
  assert.deepEqual(Object.keys(definitions), ["observability", "cloud", "workflow", "devsecops"]);
  const chapterIds = ["10-observabilidad", "11-cloud", "12-ingenieria", "13-devsecops"];
  for (const [index, definition] of Object.values(definitions).entries()) {
    assert.equal(definition.chapterId, chapterIds[index]);
    assert.equal(definition.missions.length, 3);
    for (const item of definition.missions) {
      assert.equal(item.chapterId, definition.chapterId);
      assert.equal(typeof item.objective, "string");
      assert.equal(item.hints.length, 3);
      assert.ok(item.hints.every((hint) => typeof hint === "string" && hint.length > 0));
      const result = item.validate(item.setupState());
      assert.equal(result.completed, false);
      assert.equal(result.objectives.length, 3);
      assert.ok(result.objectives.every(({ id, label, passed }) => typeof id === "string" && typeof label === "string" && typeof passed === "boolean"));
    }
  }
});

test("observability commands correlate signals, update alerts and preserve input state", () => {
  const lab = definitions.observability;
  const initial = lab.missions[0].setupState();
  const next = run(lab, initial, { command: "logs filter pool" });
  assert.equal(initial.logMatches.length, 0);
  assert.equal(next.logMatches.length, 1);
  const correlated = run(lab, next, "trace inspect checkout");
  assert.equal(lab.missions[0].validate(correlated).completed, true);

  let state = lab.missions[1].setupState();
  state = run(lab, state, "alert set api-latency 300");
  state = run(lab, state, "metrics set checkout latency 180");
  assert.equal(lab.missions[1].validate(state).completed, true);
  assert.equal(lab.execute(initial, 'logs filter "unclosed').ok, false);
});

test("cloud commands enforce topology, least privilege and cost/SLA state", () => {
  const lab = definitions.cloud;
  let topology = lab.missions[0].setupState();
  topology = run(lab, topology, "topology connect web api");
  topology = run(lab, topology, "topology connect api database");
  assert.equal(lab.missions[0].validate(topology).completed, true);

  const iam = run(lab, lab.missions[1].setupState(), "iam revoke ci admin");
  assert.equal(lab.missions[1].validate(iam).completed, true);

  let cost = lab.missions[2].setupState();
  cost = run(lab, cost, "sla set availability 99.95");
  cost = run(lab, cost, "cost optimize storage 50");
  assert.equal(cost.cost.monthly, 800);
  assert.equal(lab.missions[2].validate(cost).completed, true);
});

test("workflow requires review gates and validates postmortem/DORA state", () => {
  const lab = definitions.workflow;
  let board = lab.missions[0].setupState();
  board = run(lab, board, "backlog prioritize API-42 1");
  board = run(lab, board, "kanban move API-42 in-progress");
  assert.equal(lab.missions[0].validate(board).completed, true);

  let pr = lab.missions[1].setupState();
  assert.equal(lab.execute(pr, "pr merge PR-17").ok, false);
  pr = run(lab, pr, "pr checks PR-17 pass");
  pr = run(lab, pr, "review approve PR-17");
  pr = run(lab, pr, "pr merge PR-17");
  assert.equal(lab.missions[1].validate(pr).completed, true);

  let postmortem = lab.missions[2].setupState();
  postmortem = run(lab, postmortem, 'postmortem action add "Add a saturation alert"');
  postmortem = run(lab, postmortem, "postmortem close");
  postmortem = run(lab, postmortem, "dora set deployments 12");
  postmortem = run(lab, postmortem, "dora set lead-time 4");
  postmortem = run(lab, postmortem, "dora set failure-rate 5");
  postmortem = run(lab, postmortem, "dora set recovery 30");
  assert.equal(lab.missions[2].validate(postmortem).completed, true);
});

test("DevSecOps scanners and policy checks require clean, state-validated results", () => {
  const lab = definitions.devsecops;
  let secrets = lab.missions[0].setupState();
  secrets = run(lab, secrets, "secret scan");
  secrets = run(lab, secrets, "secret remove API_KEY");
  secrets = run(lab, secrets, "secret scan");
  assert.equal(lab.missions[0].validate(secrets).completed, true);

  let scans = lab.missions[1].setupState();
  scans = run(lab, scans, "sast fix SQL_INJECTION");
  scans = run(lab, scans, "dast fix XSS");
  scans = run(lab, scans, "sast scan");
  scans = run(lab, scans, "dast scan");
  assert.equal(lab.missions[1].validate(scans).completed, true);

  let policy = lab.missions[2].setupState();
  policy = run(lab, policy, "policy set license approved");
  policy = run(lab, policy, "policy set artifact signed");
  policy = run(lab, policy, "policy set iam least-privilege");
  policy = run(lab, policy, "policy check");
  assert.equal(lab.missions[2].validate(policy).completed, true);
});

test("invalid or unsafe input fails without mutating state", () => {
  const lab = definitions.cloud;
  const state = lab.missions[0].setupState();
  const before = structuredClone(state);
  const malformed = lab.execute(state, 'topology connect web "api');
  assert.equal(malformed.ok, false);
  assert.deepEqual(state, before);
  assert.deepEqual(malformed.nextState, before);
  assert.equal(lab.execute(state, "topology connect web api; iam grant ci admin").ok, false);
  assert.deepEqual(state, before);
  assert.equal(lab.execute(state, { command: 4 }).ok, false);
});

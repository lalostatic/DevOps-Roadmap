import test from "node:test";
import assert from "node:assert/strict";
import { definitions, parseInput } from "../course/static/labs/chapters/chapters-02-05.mjs";

test("command parser handles quoted arguments and rejects shell syntax", () => {
  assert.deepEqual(parseInput(`log ERROR "request req-7f2 failed"`), ["log", "ERROR", "request req-7f2 failed"]);
  assert.deepEqual(parseInput("write /srv/app/ready.flag 'ready'"), ["write", "/srv/app/ready.flag", "ready"]);
  assert.throws(() => parseInput('log ERROR "unterminated'), /cerrar/);
  assert.throws(() => parseInput("log ERROR ok; whoami"), /shell/);
  assert.throws(() => parseInput(""), /comando válido/);
});

test("all four definitions expose three well-formed state-validated missions", () => {
  assert.deepEqual(Object.keys(definitions), ["code", "linux", "network", "server"]);
  for (const [labId, definition] of Object.entries(definitions)) {
    assert.equal(definition.id, labId);
    assert.equal(definition.missions.length, 3);
    for (const mission of definition.missions) {
      assert.equal(mission.chapterId, definition.chapterId);
      assert.equal(typeof mission.objective, "string");
      assert.equal(mission.hints.length, 3);
      assert.ok(mission.hints.every((hint) => typeof hint === "string"));
      const state = mission.setupState();
      const result = mission.validate(state);
      assert.equal(result.completed, false, `${mission.id} should start incomplete`);
      assert.ok(result.objectives.length > 0);
      assert.ok(result.objectives.every(({ id, label, passed }) => typeof id === "string" && typeof label === "string" && typeof passed === "boolean"));
      assert.ok(result.objectives.some(({ passed }) => !passed));
    }
  }
});

test("code simulator records logs, retries safely, and validates environment", () => {
  const definition = definitions.code;
  const logState = definition.missions[0].setupState();
  const log = definition.execute(logState, 'log ERROR "request req-7f2 failed"');
  assert.equal(log.ok, true);
  assert.equal(logState.logs.length, 0);
  assert.equal(definition.missions[0].validate(log.nextState).completed, true);

  let retryState = definition.missions[1].setupState();
  for (let count = 0; count < 3; count += 1) retryState = definition.execute(retryState, "retry deploy").nextState;
  assert.equal(retryState.jobs.deploy.status, "succeeded");
  assert.deepEqual(retryState.jobs.deploy.delays, [1, 2]);
  assert.equal(definition.missions[1].validate(retryState).completed, true);

  let envState = definition.missions[2].setupState();
  envState = definition.execute(envState, "env set PORT=8443").nextState;
  envState = definition.execute(envState, "env set API_URL=https://api.example.test").nextState;
  envState = definition.execute(envState, "env validate").nextState;
  assert.equal(definition.missions[2].validate(envState).completed, true);
});

test("Linux simulator updates the virtual filesystem and process table without mutating input", () => {
  const definition = definitions.linux;
  const logMission = definition.missions[0];
  const readLog = definition.execute(logMission.setupState(), "cat /var/log/app.log");
  assert.equal(logMission.validate(readLog.nextState).completed, true);

  const mission = definition.missions[1];
  const initial = mission.setupState();
  const written = definition.execute(initial, "write /srv/app/ready.flag ready");
  assert.equal(initial.fs.files["/srv/app/ready.flag"], undefined);
  assert.equal(mission.validate(written.nextState).completed, true);

  let processState = definition.missions[2].setupState();
  processState = definition.execute(processState, "ps").nextState;
  processState = definition.execute(processState, "kill 2042").nextState;
  assert.equal(definition.missions[2].validate(processState).completed, true);
  assert.equal(definition.execute(initial, "cd /missing").ok, false);
});

test("network simulator captures DNS, headers, and OSI diagnostic evidence", () => {
  const definition = definitions.network;
  const dns = definition.execute(definition.missions[0].setupState(), "dig api.example.test");
  assert.match(dns.output, /10\.20\.0\.15/u);
  assert.equal(definition.missions[0].validate(dns.nextState).completed, true);

  const headers = definition.execute(definition.missions[1].setupState(), "curl -I https://shop.example.test/");
  assert.match(headers.output, /strict-transport-security/u);
  assert.equal(definition.missions[1].validate(headers.nextState).completed, true);

  const diagnostic = definition.execute(definition.missions[2].setupState(), "osi diagnose app.internal");
  assert.match(diagnostic.output, /L4 Transporte TCP\/443: blocked/u);
  assert.equal(definition.missions[2].validate(diagnostic.nextState).completed, true);
});

test("server simulator requires validated Nginx reloads and applies UFW rules", () => {
  const definition = definitions.server;
  let nginxState = definition.missions[0].setupState();
  const premature = definition.execute(nginxState, "nginx reload");
  assert.equal(premature.ok, false);
  assert.equal(nginxState.reloaded, false);
  for (const command of ["nginx set server_name app.example.test", "nginx test", "nginx reload"]) {
    nginxState = definition.execute(nginxState, command).nextState;
  }
  assert.equal(definition.missions[0].validate(nginxState).completed, true);

  let proxyState = definition.missions[1].setupState();
  for (const command of ["nginx set proxy_pass http://127.0.0.1:3000", "nginx test", "nginx reload"]) {
    proxyState = definition.execute(proxyState, command).nextState;
  }
  assert.equal(definition.missions[1].validate(proxyState).completed, true);

  let firewallState = definition.missions[2].setupState();
  for (const command of ["ufw allow 80/tcp", "ufw deny 3000/tcp", "ufw enable"]) {
    firewallState = definition.execute(firewallState, command).nextState;
  }
  assert.equal(definition.missions[2].validate(firewallState).completed, true);
});

test("invalid inputs do not mutate simulator state", () => {
  const state = definitions.code.missions[0].setupState();
  const result = definitions.code.execute(state, "log ERROR ok && retry deploy");
  assert.equal(result.ok, false);
  assert.equal(result.nextState, state);
  assert.deepEqual(state.logs, []);
});

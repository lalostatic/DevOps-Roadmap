import test from "node:test";
import assert from "node:assert/strict";
import { definitions, tokenize, parseYamlResource, parseHcl, pipelineInfo } from "../course/static/labs/chapters/chapters-06-09.mjs";

function execute(definition, state, command) {
  const result = definition.execute(state, command);
  assert.equal(typeof result.output, "string");
  assert.equal(typeof result.ok, "boolean");
  assert.ok(result.nextState);
  return result;
}

function update(definition, state, type, content, path) {
  return execute(definition, state, { type, content, ...(path ? { path } : {}) });
}

function assertMissionContract() {
  for (const [id, definition] of Object.entries(definitions)) {
    assert.equal(definition.id, id);
    assert.equal(definition.missions.length, 3);
    for (const mission of definition.missions) {
      assert.equal(mission.chapterId, definition.chapterId);
      assert.ok(mission.id && mission.title && mission.description && mission.objective);
      assert.equal(mission.hints.length, 3);
      assert.ok(mission.hints.every((hint) => typeof hint === "string"));
      const state = mission.setupState();
      const result = mission.validate(state);
      assert.equal(result.completed, false);
      assert.equal(result.objectives.length, 3);
      assert.ok(result.objectives.every((item) => typeof item.passed === "boolean"));
    }
  }
}

test("definitions provide three state-validated missions for each target chapter", () => {
  assert.deepEqual(Object.keys(definitions), ["containers", "orchestration", "iac", "cicd"]);
  assertMissionContract();
});

test("tokenizer handles quoted arguments and rejects unclosed quotes", () => {
  assert.deepEqual(tokenize(`docker run --name "api service" roadmap/api:1.0`),
    ["docker", "run", "--name", "api service", "roadmap/api:1.0"]);
  assert.throws(() => tokenize('docker run --name "api'), /comilla/);
});

test("Dockerfile build and container execution are immutable and network-aware", () => {
  const definition = definitions.containers;
  const mission = definition.missions[2];
  const initial = mission.setupState();
  const dockerfile = `FROM node:20-alpine
WORKDIR /app
COPY --chown=node:node . .
USER node
EXPOSE 8080
CMD ["node", "server.js"]`;
  let state = update(definition, initial, "dockerfile", dockerfile).nextState;
  const built = execute(definition, state, "docker build -t roadmap/api:1.0 .");
  assert.equal(Object.keys(state.images).length, 0);
  state = built.nextState;
  state = execute(definition, state, "docker network create backend").nextState;
  state = execute(definition, state, "docker run --name api --network backend -p 8080:8080 roadmap/api:1.0").nextState;
  state = execute(definition, state, "docker run --name db --network backend roadmap/api:1.0").nextState;
  state = execute(definition, state, "docker logs api").nextState;
  assert.equal(mission.validate(state).completed, true);
  assert.equal(initial.dockerfile, mission.setupState().dockerfile);
  assert.equal(initial.containers.api, undefined);
  assert.equal(execute(definition, state, "docker run --name evil --network missing roadmap/api:1.0").ok, false);
});

test("Kubernetes YAML apply creates Ready pods and rejects malformed manifests", () => {
  const definition = definitions.orchestration;
  const mission = definition.missions[0];
  const initial = mission.setupState();
  const content = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: roadmap/api:1.0
          resources:
            requests:
              memory: "128Mi"
            limits:
              memory: "256Mi"
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
`;
  let state = update(definition, initial, "manifest", content).nextState;
  const applied = execute(definition, state, "kubectl apply -f deployment.yaml");
  assert.equal(initial.deployments.api, undefined);
  state = applied.nextState;
  assert.equal(mission.validate(state).completed, true);
  assert.match(execute(definition, state, "kubectl rollout status deployment/api").output, /successfully rolled out/);
  assert.throws(() => parseYamlResource("kind: Deployment"), /YAML inválido/);
});

test("Terraform parses HCL, applies reviewed plans in dependency order, and targets destroy", () => {
  assert.equal(Object.keys(parseHcl(`resource "bucket" "logs" {\n  region = "west"\n}`)).length, 1);
  assert.equal(Object.keys(parseHcl(`provider "aws" {\n  region = "us-west-2"\n}\nresource "bucket" "logs" {\n  region = "west"\n}`)).length, 1);
  assert.throws(() => parseHcl(`resource "bucket" "logs" {\n  region = unknown\n}`), /valor no admitido/);
  const definition = definitions.iac;
  const dependent = definition.missions[1];
  let state = dependent.setupState();
  state = execute(definition, state, "terraform validate").nextState;
  state = execute(definition, state, "terraform plan").nextState;
  state = execute(definition, state, "terraform apply").nextState;
  assert.equal(dependent.validate(state).completed, true);
  assert.deepEqual(state.history.map((item) => item.id), ["network.vpc", "subnet.app", "service.api"]);
  const destroy = definition.missions[2];
  state = destroy.setupState();
  state = execute(definition, state, "terraform plan -destroy -target=instance.sandbox").nextState;
  state = execute(definition, state, "terraform apply").nextState;
  assert.equal(destroy.validate(state).completed, true);
});

test("pipeline events enforce dependencies, cache state, deploy conditions, and secrets", () => {
  const definition = definitions.cicd;
  const stages = definition.missions[0];
  const config = `name: release
on:
  push:
    branches: [main]
stages: [lint, build, test, deploy]
jobs:
  lint:
    steps:
      - run: npm run lint
  build:
    needs: [lint]
    steps:
      - uses: actions/cache@v4
        with:
          key: node-v1
      - run: npm run build
  test:
    needs: [build]
    steps:
      - run: npm test
  deploy:
    needs: [test]
    if: github.ref == 'refs/heads/main'
    env:
      DEPLOY_TOKEN: \${{ secrets.DEPLOY_TOKEN }}
    steps:
      - run: deploy --token \${{ secrets.DEPLOY_TOKEN }}
`;
  assert.deepEqual(pipelineInfo(config).stages, ["lint", "build", "test", "deploy"]);
  let state = update(definition, stages.setupState(), "workflow", config).nextState;
  state = execute(definition, state, "pipeline run push feature").nextState;
  state = execute(definition, state, "pipeline run push main").nextState;
  assert.equal(stages.validate(state).completed, true);
  assert.ok(Object.values(state.cache).some((hits) => hits > 0));
  assert.equal(state.runs[1].jobs.deploy, "success");
  assert.equal(execute(definition, state, "pipeline run push main; malicious").ok, false);
  assert.equal(execute(definition, state, 'pipeline run "incomplete').ok, false);
  assert.throws(() => pipelineInfo("name: broken"), /falta jobs/);
});

test("all mission workflows complete only after simulator state transitions", () => {
  for (const definition of Object.values(definitions)) {
    for (const mission of definition.missions) {
      const validation = mission.validate(mission.setupState());
      assert.equal(validation.completed, false, `${definition.id}/${mission.id}`);
    }
  }
});

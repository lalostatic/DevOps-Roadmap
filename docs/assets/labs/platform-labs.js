const CODESPACES_URL = "https://github.com/codespaces/new?repo=lalostatic/DevOps-Roadmap&ref=main";

const SCENARIOS = {
  network: {
    id: "network",
    type: "flow",
    title: "Incidente de red",
    description: "Inspecciona la ruta cliente → DNS → firewall → TLS → app y repara el primer salto roto.",
    hints: ["El nombre resuelve a una IP antigua.", "Abre el puerto 443 y revisa el certificado.", "Corrige todos los saltos hasta que la app responda 200 OK."],
    outcome: "Tráfico restaurado: Cliente → DNS → Firewall → TLS → App · HTTP 200 OK.",
    fields: [
      { key: "dns", label: "DNS · api.roadmap.local", initial: "old", target: "current", options: [["old", "203.0.113.8 · obsoleto"], ["current", "203.0.113.24 · actual"]] },
      { key: "firewall", label: "Firewall · puerto HTTPS", initial: "blocked", target: "open", options: [["blocked", "443 bloqueado"], ["open", "443 permitido"]] },
      { key: "tls", label: "Certificado TLS", initial: "expired", target: "valid", options: [["expired", "Caducado"], ["valid", "Válido para api.roadmap.local"]] },
      { key: "app", label: "Backend", initial: "healthy", target: "healthy", options: [["healthy", "api · healthy"]] },
    ],
    path: ["Cliente", "DNS", "Firewall", "TLS", "App"],
  },
  server: {
    id: "server",
    type: "flow",
    title: "Incidente de servidor",
    description: "Inspecciona el reverse proxy, TLS y el backend; corrige la ruta que devuelve 502.",
    hints: ["El proxy está vivo, pero apunta al puerto equivocado.", "El certificado vencido y el header Host también impiden el tráfico.", "El destino correcto es app:8080 con TLS válido y Host preservado."],
    outcome: "Reverse proxy estable · respuesta HTTP 200 · backend saludable.",
    fields: [
      { key: "proxy", node: 3, label: "Reverse proxy · upstream", initial: "wrong", target: "app8080", options: [["wrong", "app:3000 · connection refused"], ["app8080", "app:8080"]] },
      { key: "tls", node: 3, label: "TLS · certificado", initial: "expired", target: "valid", options: [["expired", "Caducado"], ["valid", "Válido"]] },
      { key: "host", node: 3, label: "Header Host", initial: "missing", target: "preserved", options: [["missing", "No se reenvía"], ["preserved", "Host preservado"]] },
      { key: "app", node: 4, label: "Servicio app", initial: "stopped", target: "healthy", options: [["stopped", "Detenido"], ["healthy", "Escuchando en :8080"]] },
    ],
    path: ["Cliente", "DNS", "Firewall", "Reverse proxy", "App"],
  },
  containers: {
    id: "containers",
    type: "docker",
    title: "Dockerfile saludable",
    description: "Edita el Dockerfile; el linter verifica base, capas y privilegios antes de construir.",
    hints: ["Evita la etiqueta latest; fija una base Alpine versionada.", "Copia con ownership del usuario de runtime y no ejecutes como root.", "Consolida RUN y termina con USER node."],
    starter: `FROM node:latest
WORKDIR /app
COPY . .
RUN npm install
USER root
CMD ["node", "server.js"]`,
    checks: [
      ["base", "Imagen base versionada y ligera"],
      ["copy", "Archivos pertenecen al usuario node"],
      ["user", "El proceso no corre como root"],
      ["layers", "Una sola capa RUN"],
    ],
    valid: (text) => {
      const images = [...text.matchAll(/^\s*FROM\s+(?:--platform=\S+\s+)?(\S+)/gim)].map((match) => match[1]);
      const users = [...text.matchAll(/^\s*USER\s+(\S+)\s*$/gim)].map((match) => match[1]);
      return [
        /^node:\d+(?:\.\d+)*-alpine[\w.-]*$/i.test(images.at(-1) || ""),
        /^COPY\s+--chown=node:node\s+/im.test(text),
        users.at(-1) === "node",
        (text.match(/^\s*RUN\b/gim) || []).length === 1,
      ];
    },
    solved: "Imagen reproducible construida con una capa de instalación y usuario sin privilegios.",
  },
  orchestration: {
    id: "orchestration",
    type: "kube",
    title: "Estabiliza Kubernetes",
    description: "Corrige el manifiesto para que el scheduler y las probes mantengan los pods saludables.",
    hints: ["El contenedor está sufriendo OOMKilled: sube request y limit de memoria.", "El servicio no recibe tráfico hasta tener readinessProbe.", "Usa 128Mi de request, 256Mi de limit y una probe HTTP en /health."],
    starter: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: api
          image: roadmap/api:latest
          resources:
            requests:
              memory: "32Mi"
            limits:
              memory: "64Mi"
          livenessProbe:
            httpGet:
              path: /health
              port: 8080`,
    checks: [
      ["replicas", "Dos réplicas declaradas"],
      ["request", "Memory request de 128Mi"],
      ["limit", "Memory limit de 256Mi"],
      ["readiness", "Readiness probe HTTP en /health"],
    ],
    valid: (text) => [
      /^\s*replicas:\s*2\s*$/m.test(text),
      /requests:\s*\n\s+memory:\s*["']?128Mi["']?/m.test(text),
      /limits:\s*\n\s+memory:\s*["']?256Mi["']?/m.test(text),
      /readinessProbe:\s*\n\s+httpGet:\s*\n\s+path:\s*\/health/m.test(text),
    ],
    solved: "Deployment estable: probes listas, límites explícitos y pods en Running.",
  },
  iac: {
    id: "iac",
    type: "iac",
    title: "Plan de infraestructura",
    description: "El estado real tiene drift. Revisa plan antes de aplicar el estado deseado.",
    hints: ["Compara el número de réplicas y la región actual con el HCL.", "El plan debe mostrar cada diferencia antes de aplicar.", "No apliques hasta verificar que el plan elimina el drift esperado."],
    url: CODESPACES_URL,
    filename: "main.tf",
    desiredText: `resource "web_pool" "primary" {
  replicas = 2
  region   = "us-west-2"
}`,
    current: { replicas: "1", region: "us-east-1" },
    target: { replicas: "2", region: "us-west-2" },
    keys: [
      { key: "replicas", label: "web_pool.replicas", pattern: /replicas\s*=\s*(\d+)/ },
      { key: "region", label: "web_pool.region", pattern: /region\s*=\s*"([^"]+)"/ },
    ],
    solved: "Apply completado: el estado real coincide con la configuración deseada.",
  },
  cicd: {
    id: "cicd",
    type: "pipeline",
    title: "Pipeline CI/CD",
    description: "Repara los jobs que fallan y lanza una simulación de Push to main.",
    hints: ["Revisa que estén presentes lint, build, test y deploy en ese orden.", "El deploy no debe contener un token literal.", "Usa el secreto `${{ secrets.DEPLOY_TOKEN }}` como variable del job."],
    starter: `name: release
on:
  push:
    branches: [main]
jobs:
  deploy:
    steps:
      - run: npm run lint
      - run: npm run build
      - run: deploy --token ""`,
    stages: ["Lint", "Build", "Test", "Deploy"],
    solved: "Pipeline verde: lint, build, test y deploy completados sin exponer secretos.",
  },
  cloud: {
    id: "cloud",
    type: "iac",
    title: "Incidente Cloud",
    description: "Detecta drift de acceso público e IAM antes de aplicar el plan seguro.",
    hints: ["Una regla de ingress permite tráfico desde 0.0.0.0/0.", "El rol admin excede los permisos necesarios.", "Cierra el acceso público y usa el rol least-privilege."],
    url: CODESPACES_URL,
    filename: "cloud.tf",
    desiredText: `resource "cloud_service" "api" {
  instances       = 2
  public_ingress  = false
  iam_role        = "api-runtime"
  storage_encrypted = true
}`,
    current: { instances: "1", public_ingress: "true", iam_role: "admin", storage_encrypted: "false" },
    target: { instances: "2", public_ingress: "false", iam_role: "api-runtime", storage_encrypted: "true" },
    keys: [
      { key: "instances", label: "cloud_service.instances", pattern: /instances\s*=\s*(\d+)/ },
      { key: "public_ingress", label: "cloud_service.public_ingress", pattern: /public_ingress\s*=\s*(true|false)/ },
      { key: "iam_role", label: "cloud_service.iam_role", pattern: /iam_role\s*=\s*"([^"]+)"/ },
      { key: "storage_encrypted", label: "cloud_service.storage_encrypted", pattern: /storage_encrypted\s*=\s*(true|false)/ },
    ],
    solved: "Cloud plan aplicado: ingress privado, IAM de runtime y cifrado habilitado.",
  },
  workflow: {
    id: "workflow",
    type: "board",
    title: "Flujo de PR y WIP",
    description: "Reduce WIP y cierra el PR solo cuando cumple Definition of Done.",
    hints: ["WIP cuenta los elementos en progreso y revisión; ahora hay tres.", "El PR de api-worker necesita tests, revisión y pipeline verde.", "Completa los tres criterios y cierra ese PR para devolver WIP al límite."],
    solved: "Cuello de botella resuelto: WIP dentro del límite y PR cerrado con DoD completa.",
  },
  devsecops: {
    id: "devsecops",
    type: "security",
    title: "Auditoría DevSecOps",
    description: "Auditoría SAST/DAST simulada de un repositorio ficticio; parchea todos los hallazgos.",
    hints: ["Rota el token y elimínalo del historial; borrar una línea no revoca un secreto.", "Actualiza la dependencia vulnerable a una versión parcheada.", "El contenedor debe usar un usuario no privilegiado."],
    findings: [
      { key: "secret", file: "config/settings.js", issue: "Token de API expuesto en el historial", fix: "Rotar token y moverlo al almacén de secretos" },
      { key: "dependency", file: "package-lock.json", issue: "Dependencia web-parser < 4.2.1 vulnerable", fix: "Actualizar a web-parser 4.2.1 o superior" },
      { key: "permissions", file: "Dockerfile", issue: "Proceso ejecutado como root", fix: "Añadir usuario sin privilegios y usar USER app" },
    ],
    solved: "Escáner limpio: secretos rotados, dependencia parcheada y runtime sin privilegios.",
  },
};

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function flowDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      const rows = config.fields.map((field) => `
        <label class="scenario-field">${field.label}
          <select data-flow-field="${field.key}">${field.options.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select>
        </label>`).join("");
      const route = config.path.map((part, index) => `<span class="flow-node" data-flow-node="${index}">${part}</span>${index < config.path.length - 1 ? '<span class="flow-arrow" aria-hidden="true">→</span>' : ""}`).join("");
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> corrige la configuración hasta restaurar HTTP 200 OK.</p>
        <div class="flow-path" aria-label="Flujo de paquetes">${route}</div>
        <form class="scenario-form" data-flow-form>${rows}<button type="submit" class="btn">Verificar flujo</button></form>
        <p class="tiny" data-flow-log role="status" aria-live="polite"></p>`;
      this.fieldsRoot = stage.querySelector("[data-flow-form]");
      this.flowLog = stage.querySelector("[data-flow-log]");
      this.fieldsRoot.addEventListener("change", () => this.paintFlow());
      this.fieldsRoot.addEventListener("submit", (event) => {
        event.preventDefault();
        engine.countAction();
        const firstBroken = this.paintFlow();
        if (firstBroken) {
          engine.fail(`${config.id}:${firstBroken.key}`, `${firstBroken.label}: revisa la configuración marcada y vuelve a probar.`, `UPSTREAM FAILURE · ${firstBroken.key.toUpperCase()}`);
          this.flowLog.textContent = engine.mode === "hacker" ? `502 · hop=${firstBroken.key}` : `Tráfico detenido en ${firstBroken.label}.`;
          return;
        }
        this.flowLog.textContent = config.outcome;
        engine.complete(config.outcome, 1);
      });
    },
    reset() {
      config.fields.forEach((field) => {
        this.fieldsRoot.querySelector(`[data-flow-field="${field.key}"]`).value = field.initial;
      });
      this.flowLog.textContent = "Simulación lista · servicio no disponible";
      this.paintFlow();
    },
    paintFlow() {
      let firstBroken = null;
      const byNode = new Map();
      config.fields.forEach((field, index) => {
        const value = this.fieldsRoot.querySelector(`[data-flow-field="${field.key}"]`).value;
        const broken = value !== field.target;
        if (!firstBroken && broken) firstBroken = field;
        const nodeIndex = field.node ?? Math.min(index + 1, config.path.length - 1);
        byNode.set(nodeIndex, Boolean(byNode.get(nodeIndex) || broken));
      });
      config.path.forEach((_, index) => {
        const marker = this.fieldsRoot.parentElement.querySelector(`[data-flow-node="${index}"]`);
        const broken = Boolean(byNode.get(index));
        marker?.classList.toggle("is-broken", broken);
        marker?.classList.toggle("is-restored", !broken);
      });
      this.flowLog.textContent = firstBroken
        ? `El primer salto roto está en ${firstBroken.label}.`
        : "Ruta completa disponible · HTTP 200 OK";
      return firstBroken;
    },
  };
}

function configDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      const podView = config.id === "orchestration" ? `
        <div class="pod-list" data-pod-list aria-live="polite"></div>` : "";
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> corrige las instrucciones y pasa todas las comprobaciones del linter local.</p>
        <label class="code-editor-label" for="${config.id}-manifest">${config.id === "containers" ? "Dockerfile" : "deployment.yaml"}</label>
        <textarea class="code-editor" id="${config.id}-manifest" data-config-editor spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
        <div class="scenario-checks" data-config-checks aria-live="polite"></div>
        ${podView}
        <button type="button" class="btn" data-config-apply>${config.id === "containers" ? "Build image" : "kubectl apply"}</button>`;
      this.editor = stage.querySelector("[data-config-editor]");
      this.checksRoot = stage.querySelector("[data-config-checks]");
      this.podRoot = stage.querySelector("[data-pod-list]");
      this.editor.value = config.starter;
      this.editor.addEventListener("input", () => this.paintChecks());
      stage.querySelector("[data-config-apply]").addEventListener("click", () => {
        engine.countAction();
        const valid = config.valid(this.editor.value);
        this.paintChecks();
        const failed = config.checks.find((_, index) => !valid[index]);
        if (failed) {
          if (this.podRoot) this.paintPods(false);
          engine.fail(`${config.id}:${failed[0]}`, `${failed[1]} aún no pasa el linter.`, `DEPLOY BLOCKED · ${failed[0].toUpperCase()}`);
          return;
        }
        if (this.podRoot) this.paintPods(true);
        engine.complete(config.solved, 1);
      });
      this.paintChecks();
      if (this.podRoot) this.paintPods(false);
    },
    reset() {
      this.editor.value = config.starter;
      this.paintChecks();
      if (this.podRoot) this.paintPods(false);
    },
    paintChecks() {
      const valid = config.valid(this.editor.value);
      this.checksRoot.replaceChildren();
      config.checks.forEach((check, index) => {
        const row = node("p", valid[index] ? "scenario-check is-valid" : "scenario-check is-invalid", `${valid[index] ? "✓" : "○"} ${check[1]}`);
        this.checksRoot.append(row);
      });
    },
    paintPods(healthy) {
      this.podRoot.replaceChildren();
      const pods = healthy
        ? [["api-7d9f", "Running"], ["api-8b2a", "Running"]]
        : [["api-7d9f", "CrashLoopBackOff"], ["api-8b2a", "Pending"]];
      pods.forEach(([name, status]) => {
        const row = node("p", `pod-state ${healthy ? "is-running" : "is-unhealthy"}`, `${name} · ${status}`);
        this.podRoot.append(row);
      });
    },
  };
}

function iacDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      const initialState = Object.entries(config.current).map(([key, value]) => `<p><code>${key}</code><span data-iac-current="${key}">${value}</span></p>`).join("");
      const desiredState = config.keys.map(({ key, pattern }) => `<p><code>${key}</code><span data-iac-desired="${key}">${config.desiredText.match(pattern)?.[1] || "—"}</span></p>`).join("");
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> detecta el drift en el plan y aplica solo después de revisarlo.</p>
        <label class="code-editor-label" for="${config.id}-iac">${config.filename}</label>
        <textarea class="code-editor" id="${config.id}-iac" data-iac-editor spellcheck="false"></textarea>
        <div class="iac-columns"><article><h4>Estado actual</h4><div data-iac-current-list>${initialState}</div></article><article><h4>Estado deseado</h4><div data-iac-desired-list>${desiredState}</div></article></div>
        <div class="scenario-actions"><button type="button" class="btn btn-ghost" data-iac-plan>Plan</button><button type="button" class="btn" data-iac-apply disabled>Apply</button><a class="btn btn-ghost" href="${config.url}" target="_blank" rel="noopener">Abrir laboratorio real en Codespaces ↗</a></div>
        <div class="iac-plan" data-iac-diff aria-live="polite"></div>`;
      this.editor = stage.querySelector("[data-iac-editor]");
      this.diffRoot = stage.querySelector("[data-iac-diff]");
      this.applyButton = stage.querySelector("[data-iac-apply]");
      this.actual = { ...config.current };
      this.planned = null;
      this.editor.value = config.desiredText;
      this.editor.addEventListener("input", () => {
        this.planned = null;
        this.applyButton.disabled = true;
        this.diffRoot.textContent = "Configuración modificada · vuelve a ejecutar Plan.";
        this.paintDesired();
      });
      stage.querySelector("[data-iac-plan]").addEventListener("click", () => {
        engine.countAction();
        this.makePlan(engine);
      });
      this.applyButton.addEventListener("click", () => {
        engine.countAction();
        if (!this.planned) {
          engine.fail(`${config.id}:apply-without-plan`, "Ejecuta y revisa Plan antes de Apply.", "APPLY BLOCKED · PLAN REQUIRED");
          return;
        }
        this.actual = { ...this.planned };
        this.paintCurrent();
        this.diffRoot.textContent = "Apply completado · no hay drift.";
        this.applyButton.disabled = true;
        engine.complete(config.solved, 2);
      });
      stage.querySelector("[data-iac-plan]").addEventListener("click", () => this.paintDesired());
    },
    reset() {
      this.actual = { ...config.current };
      this.planned = null;
      this.editor.value = config.desiredText;
      this.applyButton.disabled = true;
      this.diffRoot.textContent = "";
      this.paintCurrent();
      this.paintDesired();
    },
    readDesired() {
      return Object.fromEntries(config.keys.map(({ key, pattern }) => [key, this.editor.value.match(pattern)?.[1] || ""]));
    },
    paintCurrent() {
      Object.entries(this.actual).forEach(([key, value]) => {
        const target = this.diffRoot.closest(".lab-stage").querySelector(`[data-iac-current="${key}"]`);
        if (target) target.textContent = value;
      });
    },
    paintDesired() {
      const desired = this.readDesired();
      Object.entries(desired).forEach(([key, value]) => {
        const target = this.diffRoot.closest(".lab-stage").querySelector(`[data-iac-desired="${key}"]`);
        if (target) target.textContent = value || "—";
      });
    },
    makePlan(engine) {
      const desired = this.readDesired();
      const missing = config.keys.find(({ key }) => !desired[key]);
      if (missing) {
        this.planned = null;
        this.applyButton.disabled = true;
        engine.fail(`${config.id}:plan-invalid`, `El atributo ${missing.key} no está definido en ${config.filename}.`, "PLAN ERROR · ATTRIBUTE MISSING");
        return;
      }
      const invalid = config.keys.find(({ key }) => desired[key] !== config.target[key]);
      if (invalid) {
        this.planned = null;
        this.applyButton.disabled = true;
        engine.fail(`${config.id}:plan-invalid`, `${invalid.key} no coincide con el estado deseado seguro.`, "PLAN REJECTED · TARGET MISMATCH");
        return;
      }
      const diffs = config.keys.filter(({ key }) => this.actual[key] !== desired[key]);
      if (!diffs.length) {
        this.planned = null;
        this.applyButton.disabled = true;
        this.diffRoot.textContent = "Sin drift detectado · cambia el estado deseado para continuar.";
        engine.fail(`${config.id}:no-drift`, "No hay drift entre el estado actual y el deseado.", "NO-OP · DRIFT NOT FOUND");
        return;
      }
      this.planned = desired;
      this.applyButton.disabled = false;
      this.diffRoot.replaceChildren();
      diffs.forEach(({ key, label }) => {
        const row = node("p", "iac-diff-row", `~ ${label}: ${this.actual[key]} → ${desired[key]}`);
        this.diffRoot.append(row);
      });
      engine.feedback.dataset.kind = "info";
      engine.feedback.textContent = `${diffs.length} cambio(s) propuesto(s). Revisa el diff antes de Apply.`;
    },
  };
}

function pipelineDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      const stages = config.stages.map((name, index) => `<span class="pipeline-stage" data-pipeline-stage="${index}"><b>${index + 1}</b>${name}</span>`).join("");
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> corrige el YAML para que todos los jobs pasen sin almacenar secretos en texto plano.</p>
        <label class="code-editor-label" for="pipeline-yaml">.github/workflows/release.yml</label>
        <textarea class="code-editor" id="pipeline-yaml" data-pipeline-editor spellcheck="false"></textarea>
        <div class="pipeline-stages" aria-label="Stages del pipeline">${stages}</div>
        <button type="button" class="btn" data-pipeline-push>Push to main</button>
        <p class="tiny" data-pipeline-log aria-live="polite"></p>`;
      this.editor = stage.querySelector("[data-pipeline-editor]");
      this.log = stage.querySelector("[data-pipeline-log]");
      this.button = stage.querySelector("[data-pipeline-push]");
      this.runId = 0;
      this.editor.value = config.starter;
      this.button.addEventListener("click", () => this.run(engine));
    },
    reset() {
      this.runId += 1;
      this.editor.value = config.starter;
      this.button.disabled = false;
      this.log.textContent = "Esperando push…";
      this.paintStages([]);
    },
    paintStages(statuses) {
      this.editor.closest(".lab-stage").querySelectorAll("[data-pipeline-stage]").forEach((el, index) => {
        el.dataset.state = statuses[index] || "idle";
      });
    },
    async run(engine) {
      if (this.button.disabled) return;
      const runId = ++this.runId;
      engine.countAction();
      this.button.disabled = true;
      const content = this.editor.value;
      const requiredCommands = ["npm run lint", "npm run build", "npm test", "npm run deploy"];
      const commands = [...content.matchAll(/^\s*-\s*run:\s*(.*?)\s*$/gim)]
        .map((match) => match[1].split(/\s+#/, 1)[0].trim().replace(/^["']|["']$/g, ""));
      const matchesCommand = (command, required) => new RegExp(`^${required.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`).test(command);
      const expectedOrder = requiredCommands.map((required) => commands.findIndex((command) => matchesCommand(command, required)));
      const checks = expectedOrder.map((position) => position >= 0);
      const ordered = expectedOrder.every((position, index) => position >= 0 && (index === 0 || position > expectedOrder[index - 1]));
      const hasSecret = /DEPLOY_TOKEN\s*:\s*["']?\$\{\{\s*secrets\.DEPLOY_TOKEN\s*\}\}["']?/.test(content);
      checks[3] = checks[3] && hasSecret && !/--token\b/i.test(content);
      const results = [];
      this.log.textContent = "Push recibido · ejecutando pipeline…";
      for (let index = 0; index < config.stages.length; index += 1) {
        this.paintStages([...results, "running"]);
        await new Promise((resolve) => window.setTimeout(resolve, 220));
        if (runId !== this.runId) return;
        const valid = checks[index] && (index !== 3 || ordered);
        results.push(valid ? "passed" : "failed");
        this.paintStages(results);
        if (!valid) {
          this.log.textContent = engine.mode === "hacker" ? `JOB FAILED · stage=${config.stages[index].toLowerCase()}` : `Falló ${config.stages[index]}. Corrige el YAML y vuelve a hacer push.`;
          this.button.disabled = false;
          engine.fail(`cicd:${config.stages[index].toLowerCase()}`, `El stage ${config.stages[index]} no está definido correctamente.`, `JOB FAILED · ${config.stages[index].toUpperCase()}`);
          return;
        }
      }
      this.log.textContent = "Todos los stages pasaron · despliegue simulado completado.";
      this.button.disabled = false;
      engine.complete(config.solved, 1);
    },
    destroy() {
      this.runId += 1;
    },
  };
}

function boardDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> deja WIP en 2 o menos y cierra api-worker cuando pase Definition of Done.</p>
        <p class="wip-counter" data-wip-counter></p>
        <div class="kanban-board">
          <article><h4>En progreso</h4><div data-board-progress></div></article>
          <article><h4>Revisión</h4><div data-board-review></div></article>
          <article><h4>Done</h4><div data-board-done></div></article>
        </div>`;
      this.progressRoot = stage.querySelector("[data-board-progress]");
      this.reviewRoot = stage.querySelector("[data-board-review]");
      this.doneRoot = stage.querySelector("[data-board-done]");
      this.counter = stage.querySelector("[data-wip-counter]");
      this.stage = stage;
      this.done = false;
      this.paintBoard(engine);
      this.paintWip();
    },
    paintBoard(engine) {
      const fields = ["tests", "review", "pipeline"];
      const checks = fields.map((key) => `<label><input type="checkbox" data-dod="${key}"/> ${key === "tests" ? "Tests pasan" : key === "review" ? "PR revisado" : "Pipeline verde"}</label>`).join("");
      this.progressRoot.replaceChildren();
      this.reviewRoot.replaceChildren();
      this.doneRoot.replaceChildren();
      this.progressRoot.innerHTML = `<article class="board-card"><strong>api-worker</strong><p>Corregir saturación de conexiones</p><div class="dod-list">${checks}</div><button class="btn btn-ghost" type="button" data-board-close>Cerrar PR</button></article><article class="board-card"><strong>metrics-panel</strong><p>Añadir panel de latencia p99</p></article>`;
      this.reviewRoot.innerHTML = '<article class="board-card"><strong>docs-runbook</strong><p>Actualizar procedimiento de rollback</p></article>';
      this.doneRoot.innerHTML = '<p class="tiny" data-board-empty>Aún no hay PRs cerrados.</p>';
      this.stage.querySelector("[data-board-close]").addEventListener("click", () => {
        engine.countAction();
        const complete = [...this.stage.querySelectorAll("[data-dod]")].every((input) => input.checked);
        if (!complete) {
          engine.fail("workflow:definition-of-done", "No cierres el PR: faltan criterios de Definition of Done.", "PR BLOCKED · DOD INCOMPLETE");
          return;
        }
        this.done = true;
        this.progressRoot.querySelector(".board-card").remove();
        this.doneRoot.querySelector("[data-board-empty]")?.remove();
        this.doneRoot.insertAdjacentHTML("beforeend", '<article class="board-card"><strong>api-worker</strong><p>Done · criterios completos</p></article>');
        this.paintWip();
        if (this.wip <= 2) engine.complete(config.solved, 1);
      });
      this.paintWip();
    },
    reset(engine) {
      this.done = false;
      this.paintBoard(engine);
      this.paintWip();
    },
    paintWip() {
      this.wip = (this.done ? 1 : 2) + 1;
      this.counter.textContent = `WIP: ${this.done ? 2 : 3} / límite 2`;
      this.counter.classList.toggle("is-over-limit", !this.done);
    },
  };
}

function securityDefinition(config) {
  return {
    ...config,
    render(stage, engine) {
      const findings = config.findings.map((item) => `
        <article class="security-finding">
          <div><p class="n">${item.file}</p><strong>${item.issue}</strong><p>${item.fix}</p></div>
          <label><input type="checkbox" data-security-fix="${item.key}"/> Marcar parche aplicado</label>
        </article>`).join("");
      stage.innerHTML = `
        <p class="lab-objective"><strong>Objetivo:</strong> aplica los tres parches y vuelve a ejecutar el escáner simulado.</p>
        <div class="security-findings">${findings}</div>
        <button type="button" class="btn" data-security-scan>Ejecutar SAST/DAST simulado</button>
        <div class="scenario-checks" data-security-results aria-live="polite"></div>`;
      this.results = stage.querySelector("[data-security-results]");
      stage.querySelector("[data-security-scan]").addEventListener("click", () => {
        engine.countAction();
        const missing = config.findings.filter(({ key }) => !stage.querySelector(`[data-security-fix="${key}"]`).checked);
        this.results.replaceChildren();
        config.findings.forEach((finding) => {
          const fixed = !missing.includes(finding);
          this.results.append(node("p", fixed ? "scenario-check is-valid" : "scenario-check is-invalid", `${fixed ? "✓" : "✗"} ${finding.file} · ${fixed ? "parche verificado" : "hallazgo activo"}`));
        });
        if (missing.length) {
          const { key } = missing[0];
          engine.fail(`devsecops:${key}`, `Sigue activo el hallazgo en ${missing[0].file}.`, `SCAN FAILED · ${key.toUpperCase()}`);
          return;
        }
        engine.complete(config.solved, 1);
      });
    },
    reset() {
      this.results.replaceChildren();
      this.results.textContent = "Escáner todavía no ejecutado.";
      this.results.closest(".lab-stage").querySelectorAll("[data-security-fix]").forEach((input) => { input.checked = false; });
    },
  };
}

const factories = {
  flow: flowDefinition,
  docker: configDefinition,
  kube: configDefinition,
  iac: iacDefinition,
  pipeline: pipelineDefinition,
  board: boardDefinition,
  security: securityDefinition,
};

export const definitions = Object.fromEntries(
  Object.entries(SCENARIOS).map(([id, config]) => [id, factories[config.type](config)]),
);

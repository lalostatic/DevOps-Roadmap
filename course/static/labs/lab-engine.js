const STORAGE_KEY = "devops-roadmap-2026";
const SLA_SECONDS = 5 * 60;

function readProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      ...saved,
      version: 3,
      labs: saved.labs || {},
      mistakes: saved.mistakes || {},
    };
  } catch (error) {
    console.error("No se pudo leer el progreso del laboratorio.", error);
    return { version: 3, labs: {}, mistakes: {} };
  }
}

export class LabEngine {
  constructor(root, definition) {
    this.root = root;
    this.definition = definition;
    this.hintIndex = 0;
    this.actions = 0;
    this.startedAt = 0;
    this.secondsLeft = SLA_SECONDS;
    this.timer = null;
    this.finished = false;
    this.expired = false;
    this.progress = readProgress();
    this.mode = this.progress.comfort === "hacker" ? "hacker" : "standard";
    this.labProgress = {
      solved: false,
      attempts: 0,
      failures: 0,
      hintsUsed: 0,
      bestActions: null,
      ...(this.progress.labs[definition.id] || {}),
    };
  }

  mount() {
    const hints = this.mode === "standard" ? `
      <div class="lab-hint-controls">
        <button class="btn btn-ghost" type="button" data-lab-hint>Mostrar pista</button>
        <span class="tiny" data-lab-hint-count>0 de 3 pistas</span>
      </div>
      <p class="lab-hint-text" data-lab-hint-text hidden></p>` : "";
    this.root.innerHTML = `
      <div class="lab-frame">
        <header class="lab-header">
          <div>
            <p class="n">Laboratorio · ${this.mode === "hacker" ? "Vía Hacker" : "Vía Estándar"}</p>
            <h3>${this.definition.title}</h3>
            <p>${this.definition.description}</p>
          </div>
          <div class="lab-header-actions">
            <span class="lab-sla" data-lab-sla${this.mode === "standard" ? " hidden" : ""} aria-live="polite"></span>
            <button type="button" class="btn btn-ghost" data-lab-inject>Inyectar fallo / Reiniciar reto</button>
          </div>
        </header>
        <p class="lab-mode-note">${this.mode === "hacker"
          ? "Sin pistas · SLA de 5:00 · resuelve con el menor número de acciones."
          : "Pistas progresivas · validación paso a paso · los errores incluyen contexto."}</p>
        <div class="lab-stage" data-lab-stage></div>
        <div class="lab-feedback" data-lab-feedback role="status" aria-live="polite"></div>
        ${hints}
      </div>`;
    this.stage = this.root.querySelector("[data-lab-stage]");
    this.feedback = this.root.querySelector("[data-lab-feedback]");
    this.definition.render(this.stage, this);
    this.root.querySelector("[data-lab-inject]").addEventListener("click", () => this.startIncident());
    this.root.querySelector("[data-lab-hint]")?.addEventListener("click", () => this.showHint());
    window.addEventListener("pagehide", () => this.destroy(), { once: true });
    this.startIncident();
  }

  startIncident() {
    window.clearInterval(this.timer);
    this.finished = false;
    this.expired = false;
    this.actions = 0;
    this.hintIndex = 0;
    this.startedAt = Date.now();
    this.secondsLeft = SLA_SECONDS;
    this.labProgress.attempts += 1;
    const saved = this.persist();
    this.feedback.dataset.kind = "info";
    this.feedback.textContent = !saved
      ? "No se pudo guardar el progreso localmente; el reto sigue disponible en esta sesión."
      : this.mode === "hacker"
      ? "INCIDENT OPEN · SERVICIO NO DISPONIBLE"
      : "Incidente iniciado. Inspecciona el estado y corrige el problema.";
    const hintText = this.root.querySelector("[data-lab-hint-text]");
    if (hintText) {
      hintText.hidden = true;
      hintText.textContent = "";
    }
    this.updateHintCount();
    this.definition.reset(this);
    if (this.mode === "hacker") {
      this.updateTimer();
      this.timer = window.setInterval(() => {
        this.secondsLeft = Math.max(0, SLA_SECONDS - Math.floor((Date.now() - this.startedAt) / 1000));
        this.updateTimer();
        if (this.secondsLeft === 0) this.expire();
      }, 250);
    }
  }

  updateTimer() {
    const timer = this.root.querySelector("[data-lab-sla]");
    if (!timer) return;
    const minutes = Math.floor(this.secondsLeft / 60);
    const seconds = String(this.secondsLeft % 60).padStart(2, "0");
    timer.textContent = `SLA ${minutes}:${seconds}`;
    timer.classList.toggle("is-critical", this.secondsLeft <= 60);
  }

  updateHintCount() {
    const counter = this.root.querySelector("[data-lab-hint-count]");
    if (counter) counter.textContent = `${this.hintIndex} de 3 pistas`;
    const button = this.root.querySelector("[data-lab-hint]");
    if (button) button.disabled = this.hintIndex >= Math.min(3, this.definition.hints.length);
  }

  showHint() {
    if (this.mode !== "standard" || this.hintIndex >= Math.min(3, this.definition.hints.length)) return;
    const hint = this.definition.hints[this.hintIndex++];
    const hintText = this.root.querySelector("[data-lab-hint-text]");
    hintText.textContent = hint;
    hintText.hidden = false;
    this.labProgress.hintsUsed += 1;
    this.updateHintCount();
    this.persist();
  }

  countAction() {
    this.actions += 1;
  }

  fail(concept, standardMessage, hackerMessage) {
    this.labProgress.failures += 1;
    this.labProgress.mistakes = this.labProgress.mistakes || {};
    this.labProgress.mistakes[concept] = (this.labProgress.mistakes[concept] || 0) + 1;
    this.progress.mistakes[concept] = (this.progress.mistakes[concept] || 0) + 1;
    const saved = this.persist();
    this.feedback.dataset.kind = "error";
    const message = this.mode === "hacker" ? hackerMessage : standardMessage;
    this.feedback.textContent = saved ? message : `${message} El navegador no pudo guardar el error.`;
  }

  complete(message, optimizationLimit = Infinity) {
    if (this.finished) return;
    if (this.expired) return;
    if (this.mode === "hacker" && this.actions > optimizationLimit) {
      this.fail(
        `${this.definition.id}:optimization`,
        `El servicio respondió, pero usaste ${this.actions} acciones. Optimiza el procedimiento y reinicia el reto.`,
        "200 OK · SLA RESTORED · ACTION BUDGET EXCEEDED",
      );
      return;
    }
    this.finished = true;
    window.clearInterval(this.timer);
    this.labProgress.solved = true;
    this.labProgress.bestActions = typeof this.labProgress.bestActions !== "number"
      ? this.actions
      : Math.min(this.labProgress.bestActions, this.actions);
    const saved = this.persist();
    this.feedback.dataset.kind = saved ? "success" : "error";
    this.feedback.textContent = saved ? message : `${message} El navegador no pudo guardar este progreso.`;
    window.dispatchEvent(new Event("progress-change"));
  }

  expire() {
    if (this.finished) return;
    window.clearInterval(this.timer);
    this.expired = true;
    this.feedback.dataset.kind = "error";
    this.feedback.textContent = "SLA BREACHED · reinicia el reto para intentarlo de nuevo.";
  }

  persist() {
    this.progress.labs[this.definition.id] = this.labProgress;
    this.progress.version = 3;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      window.dispatchEvent(new Event("progress-change"));
      return true;
    } catch (error) {
      console.error("No se pudo guardar el progreso del laboratorio.", error);
      this.feedback.dataset.kind = "error";
      this.feedback.textContent = "El navegador no permitió guardar el progreso localmente.";
      return false;
    }
  }

  destroy() {
    window.clearInterval(this.timer);
    this.definition.destroy?.();
  }
}

const loaders = {
  git: () => import("./git-lab.js"),
  code: () => import("./code-lab.js"),
  linux: () => import("./linux-lab.js"),
  observability: () => import("./observability-lab.js"),
  network: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.network })),
  server: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.server })),
  containers: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.containers })),
  orchestration: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.orchestration })),
  iac: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.iac })),
  cicd: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.cicd })),
  cloud: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.cloud })),
  workflow: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.workflow })),
  devsecops: () => import("./platform-labs.js").then(({ definitions }) => ({ definition: definitions.devsecops })),
};

export async function openLab(root) {
  const load = loaders[root.dataset.lab];
  if (!load) throw new Error(`Unknown lab: ${root.dataset.lab}`);
  const { definition } = await load();
  const engine = new LabEngine(root, definition);
  engine.mount();
}

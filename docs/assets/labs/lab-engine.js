import { createLabShell } from "./lab-core/components/lab-shell.mjs";
import { createMissionPanel } from "./lab-core/components/mission-panel.mjs";
import { progressStore } from "./lab-core/progress-store.mjs";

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
    const chapterId = this.chapterId();
    const missionCount = this.definition.id === "git" ? 4 : 1;
    progressStore.registerChapter(chapterId, missionCount, this.definition.id);
    this.shell = createLabShell(this.root, {
      title: this.definition.title,
      description: this.definition.description,
      mode: this.mode,
      missionCount,
      onReset: () => this.startIncident(),
    });
    this.stage = this.shell.simulator;
    this.feedback = this.root.ownerDocument.createElement("div");
    this.feedback.className = "lab-feedback";
    this.feedback.dataset.labFeedback = "";
    this.feedback.setAttribute("role", "status");
    this.feedback.setAttribute("aria-live", "polite");
    this.shell.shell.append(this.feedback);
    if (this.definition.id !== "git") this.mountSharedMissionPanel(chapterId);
    else {
      this.shell.panel.hidden = true;
      this.shell.simulator.classList.add("lab-stage-full");
    }
    this.definition.render(this.stage, this);
    window.addEventListener("pagehide", () => this.destroy(), { once: true });
    this.startIncident();
  }

  chapterId() {
    const ids = {
      git: "01-git", code: "02-lenguaje", linux: "03-linux", network: "04-redes",
      server: "05-servidores", containers: "06-contenedores", orchestration: "07-kubernetes",
      iac: "08-iac", cicd: "09-cicd", observability: "10-observabilidad",
      cloud: "11-cloud", workflow: "12-ingenieria", devsecops: "13-devsecops",
    };
    return ids[this.definition.id];
  }

  mountSharedMissionPanel(chapterId) {
    const hints = [...(this.definition.hints || [])].slice(0, 3);
    while (hints.length < 3) hints.push("Inspecciona el estado y prueba una acción coherente con el objetivo.");
    const alreadyCompleted = progressStore.isMissionCompleted(chapterId, `${this.definition.id}-simulation`);
    this.missionState = { completed: Boolean(alreadyCompleted || this.labProgress.solved) };
    const mission = {
      id: `${this.definition.id}-simulation`,
      chapterId,
      title: this.definition.title,
      description: this.definition.description,
      objective: this.definition.solved || this.definition.description,
      hints,
      setupState: () => ({ completed: false }),
      validate: (state) => ({
        completed: Boolean(state.completed),
        objectives: [{ id: "resolved", label: "Completa la simulación del capítulo.", passed: Boolean(state.completed) }],
      }),
    };
    this.missionPanel = createMissionPanel(this.shell.panel, {
      mission,
      mode: this.mode,
      progress: progressStore,
      onReset: () => this.startIncident(),
      onNext: () => this.startIncident(),
      onHint: () => {
        this.labProgress.hintsUsed += 1;
        this.persist();
      },
    });
    this.missionPanel.update(this.missionState);
    this.refreshMissionProgress = () => {
      const current = progressStore.getChapterProgress(chapterId);
      this.shell.progress.textContent = `${current.completed}/${current.total} retos`;
    };
    this.refreshMissionProgress();
    this.unsubscribeProgress = progressStore.subscribe(this.refreshMissionProgress);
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
    if (this.missionPanel) {
      this.missionPanel.model.hintIndex = 0;
      const saved = progressStore.isMissionCompleted(this.chapterId(), `${this.definition.id}-simulation`);
      this.missionState.completed = Boolean(saved || this.labProgress.solved);
      this.missionPanel.update(this.missionState);
    }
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
    const timer = this.shell?.header.querySelector("[data-lab-sla]");
    if (!timer) return;
    const minutes = Math.floor(this.secondsLeft / 60);
    const seconds = String(this.secondsLeft % 60).padStart(2, "0");
    timer.textContent = `SLA ${minutes}:${seconds}`;
    timer.classList.toggle("is-critical", this.secondsLeft <= 60);
  }

  updateHintCount() {
    if (!this.missionPanel) return;
    this.missionPanel.model.hintIndex = this.hintIndex;
    this.missionPanel.update(this.missionState);
  }

  showHint() {
    if (this.mode !== "standard" || !this.missionPanel) return;
    const hint = this.missionPanel.model.revealHint();
    if (!hint) return;
    this.hintIndex = this.missionPanel.model.hintIndex;
    this.labProgress.hintsUsed += 1;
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
    if (this.missionPanel) {
      this.missionState.completed = true;
      this.missionPanel.update(this.missionState);
    }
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
    this.progress = progressStore.getData();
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
    this.unsubscribeProgress?.();
    this.missionPanel?.destroy();
    this.definition.destroy?.();
  }
}

const loaders = {
  git: () => import("./git-lab.js"),
  code: () => import("./chapters/chapters-02-05.mjs").then(({ definitions }) => ({ definition: definitions.code })),
  linux: () => import("./chapters/chapters-02-05.mjs").then(({ definitions }) => ({ definition: definitions.linux })),
  network: () => import("./chapters/chapters-02-05.mjs").then(({ definitions }) => ({ definition: definitions.network })),
  server: () => import("./chapters/chapters-02-05.mjs").then(({ definitions }) => ({ definition: definitions.server })),
  containers: () => import("./chapters/chapters-06-09.mjs").then(({ definitions }) => ({ definition: definitions.containers })),
  orchestration: () => import("./chapters/chapters-06-09.mjs").then(({ definitions }) => ({ definition: definitions.orchestration })),
  iac: () => import("./chapters/chapters-06-09.mjs").then(({ definitions }) => ({ definition: definitions.iac })),
  cicd: () => import("./chapters/chapters-06-09.mjs").then(({ definitions }) => ({ definition: definitions.cicd })),
  observability: () => import("./chapters/chapters-10-13.mjs").then(({ definitions }) => ({ definition: definitions.observability })),
  cloud: () => import("./chapters/chapters-10-13.mjs").then(({ definitions }) => ({ definition: definitions.cloud })),
  workflow: () => import("./chapters/chapters-10-13.mjs").then(({ definitions }) => ({ definition: definitions.workflow })),
  devsecops: () => import("./chapters/chapters-10-13.mjs").then(({ definitions }) => ({ definition: definitions.devsecops })),
};

export async function openLab(root) {
  const load = loaders[root.dataset.lab];
  if (!load) throw new Error(`Unknown lab: ${root.dataset.lab}`);
  const { definition } = await load();
  if (!definition) throw new Error(`No hay una definición para el laboratorio ${root.dataset.lab}.`);
  if (definition.missions) {
    const saved = readProgress();
    const { MissionLab } = await import("./lab-core/mission-lab.mjs");
    const missionLab = new MissionLab(root, definition, saved.comfort === "hacker" ? "hacker" : "standard");
    missionLab.mount();
    return missionLab;
  }
  const engine = new LabEngine(root, definition);
  engine.mount();
}

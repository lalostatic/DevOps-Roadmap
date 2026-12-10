import { dispatch } from "./engine/git-engine.mjs";
import { missions, promptRef } from "./missions/git-missions.mjs";
import { progressStore } from "./lab-core/progress-store.mjs";
import { TerminalBase } from "./lab-core/components/terminal-base.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";

function savedMissionProgress(engine) {
  const saved = engine.labProgress.missions;
  return saved && typeof saved === "object" ? { ...saved } : {};
}

export const definition = {
  id: "git",
  title: "Simulador interactivo de Git",
  description: "Practica comandos Git en un repositorio simulado y completa cuatro misiones progresivas.",
  hints: [],
  render(stage, engine) {
    const hacker = engine.mode === "hacker";
    progressStore.registerChapter("01-git", missions.length, "git");
    const saved = {
      ...savedMissionProgress(engine),
      ...Object.fromEntries(progressStore.getCompletedMissions("01-git").map((id) => [id, true])),
    };
    if (engine.labProgress.solved && Object.keys(saved).length === 0) {
      missions.forEach((mission) => {
        saved[mission.id] = true;
        progressStore.markMissionCompleted("01-git", mission.id);
      });
    }
    const firstIncomplete = missions.find((mission) => !saved[mission.id]);
    this.selectedMission = firstIncomplete?.id || missions.at(-1).id;
    this.state = this.getMission().setupState();
    this.stage = stage;
    this.engine = engine;
    this.progress = saved;
    stage.innerHTML = `
      <div class="git-simulator">
        <nav class="git-mission-nav" aria-label="Misiones del simulador">
          ${missions.map((mission, index) => `<button type="button" class="git-mission-tab" data-mission="${mission.id}" aria-current="false">${index + 1}. ${mission.title.replace(/^Reto \\d+ · /, "")}<span data-mission-mark="${mission.id}" aria-hidden="true"></span></button>`).join("")}
        </nav>
        <div class="git-simulator-grid">
          <section class="git-mission-panel" aria-live="polite">
            <p class="n">Misión <span data-mission-number></span></p>
            <h3 data-mission-title></h3>
            <p data-mission-description></p>
            <p class="lab-objective"><strong>Objetivo final:</strong> <span data-mission-objective></span></p>
            <ul class="git-objectives" data-mission-objectives${hacker ? " hidden" : ""}></ul>
            <div class="git-hint-controls"${hacker ? " hidden" : ""}>
              <button type="button" class="btn btn-ghost" data-git-hint>Mostrar pista</button>
              <span class="tiny" data-git-hint-count>0 de 3 pistas</span>
            </div>
            <p class="git-hint-text" data-git-hint-text hidden></p>
            <div class="git-mission-success" data-mission-success role="status" hidden>
              <strong>¡Reto completado!</strong>
              <button type="button" class="btn" data-next-mission>Siguiente reto</button>
            </div>
          </section>
          <section class="git-repository-panel" aria-label="Estado del repositorio">
            <h3>Repositorio en vivo</h3>
            <div class="git-branch-list" data-git-branches></div>
            <div class="git-graph-scroll"><svg class="git-graph" data-git-graph role="img" aria-label="Grafo de commits"></svg></div>
          </section>
        </div>
        <section class="lab-terminal git-terminal" data-git-terminal aria-label="Terminal interactiva de Git">
          <div class="lab-terminal-top">
            <span>Terminal · simulador local</span>
            <div class="git-terminal-controls">
              <button type="button" class="btn btn-ghost" data-git-clear>Limpiar</button>
              <button type="button" class="btn btn-ghost" data-git-reset>Reiniciar reto</button>
            </div>
          </div>
          <ol class="lab-terminal-output git-terminal-output" data-git-output aria-label="Salida del terminal" aria-live="polite"></ol>
          <form class="lab-terminal-form" data-git-form>
            <label data-git-prompt for="git-command">repo (main) $</label>
            <input id="git-command" data-git-command autocomplete="off" spellcheck="false" placeholder="git status" aria-label="Comando Git"/>
            <button type="submit" class="btn">Ejecutar</button>
          </form>
          <p class="git-terminal-help">Comandos disponibles: status, log, add, commit, branch, checkout, merge y clear. Usa ↑/↓ para recuperar el historial.</p>
        </section>
      </div>`;
    this.graph = stage.querySelector("[data-git-graph]");
    this.branches = stage.querySelector("[data-git-branches]");
    this.output = stage.querySelector("[data-git-output]");
    this.prompt = stage.querySelector("[data-git-prompt]");
    this.input = stage.querySelector("[data-git-command]");
    this.hintIndex = 0;

    this.terminal = new TerminalBase(stage.querySelector("[data-git-terminal]"), {
      form: stage.querySelector("[data-git-form]"),
      input: this.input,
      output: this.output,
      promptElement: this.prompt,
      echoCommand: false,
      onCommand: (command) => this.execute(command, engine),
    });
    stage.querySelector("[data-git-clear]").addEventListener("click", () => this.clearOutput());
    stage.querySelector("[data-git-reset]").addEventListener("click", () => this.reset(engine));
    stage.querySelector("[data-git-hint]")?.addEventListener("click", () => this.showHint());
    stage.querySelectorAll("[data-mission]").forEach((button) => {
      button.addEventListener("click", () => this.selectMission(button.dataset.mission, engine));
    });
    stage.querySelector("[data-next-mission]").addEventListener("click", () => {
      const currentIndex = missions.findIndex((mission) => mission.id === this.selectedMission);
      const next = missions[currentIndex + 1];
      if (next) this.selectMission(next.id, engine);
    });
    this.updateMissionTabs();
    this.renderMission();
  },
  destroy() {},
  reset(engine) {
    const mission = this.getMission();
    this.state = mission.setupState();
    this.hintIndex = 0;
    this.clearOutput();
    this.print(`Repositorio listo · ${mission.title}`, "info");
    const hintText = this.stage.querySelector("[data-git-hint-text]");
    if (hintText) {
      hintText.hidden = true;
      hintText.textContent = "";
    }
    this.stage.querySelector("[data-mission-success]").hidden = true;
    const hintButton = this.stage.querySelector("[data-git-hint]");
    if (hintButton) hintButton.disabled = false;
    this.updateHintCount();
    this.renderMission();
    engine.feedback.textContent = `Reto listo. HEAD está en ${promptRef(this.state)}.`;
    engine.feedback.dataset.kind = "info";
  },
  getMission() {
    return missions.find((mission) => mission.id === this.selectedMission);
  },
  selectMission(id, engine) {
    if (!missions.some((mission) => mission.id === id)) return;
    this.selectedMission = id;
    this.reset(engine);
  },
  renderMission() {
    const mission = this.getMission();
    const index = missions.indexOf(mission);
    this.stage.querySelector("[data-mission-number]").textContent = `${index + 1} de ${missions.length}`;
    this.stage.querySelector("[data-mission-title]").textContent = mission.title;
    this.stage.querySelector("[data-mission-description]").textContent = mission.description;
    this.stage.querySelector("[data-mission-objective]").textContent = mission.objective;
    const list = this.stage.querySelector("[data-mission-objectives]");
    list.replaceChildren();
    const validation = mission.validate(this.state);
    validation.objectives.forEach((objective) => {
      const item = document.createElement("li");
      item.dataset.passed = String(objective.passed);
      item.textContent = objective.label;
      list.append(item);
    });
    this.updateHintCount();
    this.updateMissionTabs();
    this.renderRepository();
  },
  execute(command, engine) {
    if (command === "clear") {
      this.clearOutput();
      return;
    }
    this.print(command, "command");
    try {
      const result = dispatch(this.state, command);
      this.state = result.state;
      this.print(result.output, result.kind);
      this.renderMission();
      const validation = this.getMission().validate(this.state);
      if (validation.completed) this.completeMission(engine);
      else {
        engine.feedback.textContent = result.output;
        engine.feedback.dataset.kind = result.kind;
      }
    } catch (error) {
      this.print(error.message, "error");
      engine.feedback.textContent = error.message;
      engine.feedback.dataset.kind = "error";
      engine.fail("git:command", error.message, "fatal: invalid Git command");
    }
  },
  completeMission(engine) {
    if (this.progress[this.selectedMission]) return;
    this.progress[this.selectedMission] = true;
    engine.labProgress.missions = { ...this.progress };
    const missionSaved = progressStore.markMissionCompleted("01-git", this.selectedMission);
    const saved = engine.persist() && missionSaved;
    const banner = this.stage.querySelector("[data-mission-success]");
    banner.hidden = false;
    const next = this.stage.querySelector("[data-next-mission]");
    const currentIndex = missions.findIndex((mission) => mission.id === this.selectedMission);
    next.hidden = currentIndex === missions.length - 1;
    this.updateMissionTabs();
    if (missions.every((mission) => this.progress[mission.id])) {
      engine.complete("¡Completaste las cuatro misiones de Git!", Infinity);
    } else {
      engine.feedback.dataset.kind = saved ? "success" : "error";
      engine.feedback.textContent = saved
        ? "Misión completada. Puedes continuar con el siguiente reto."
        : "Misión completada en esta sesión; no se pudo guardar el progreso.";
    }
  },
  updateMissionTabs() {
    if (!this.stage) return;
    this.stage.querySelectorAll("[data-mission]").forEach((button) => {
      const current = button.dataset.mission === this.selectedMission;
      button.setAttribute("aria-current", current ? "step" : "false");
      button.classList.toggle("is-complete", Boolean(this.progress[button.dataset.mission]));
      const mark = button.querySelector(`[data-mission-mark="${button.dataset.mission}"]`);
      mark.textContent = this.progress[button.dataset.mission] ? "✓" : "";
    });
  },
  showHint() {
    const mission = this.getMission();
    if (this.engine.mode !== "standard" || this.hintIndex >= mission.hints.length) return;
    this.stage.querySelector("[data-git-hint-text]").textContent = mission.hints[this.hintIndex++];
    this.stage.querySelector("[data-git-hint-text]").hidden = false;
    this.updateHintCount();
    this.engine.labProgress.hintsUsed += 1;
    this.engine.persist();
  },
  updateHintCount() {
    const count = this.stage?.querySelector("[data-git-hint-count]");
    if (count) count.textContent = `${this.hintIndex} de 3 pistas`;
    const button = this.stage?.querySelector("[data-git-hint]");
    if (button) button.disabled = this.hintIndex >= this.getMission().hints.length;
  },
  clearOutput() {
    this.output.replaceChildren();
    this.output.scrollTop = 0;
  },
  print(text, kind) {
    const item = document.createElement("li");
    item.dataset.kind = kind;
    item.textContent = text;
    this.output.append(item);
    this.output.scrollTop = this.output.scrollHeight;
  },
  renderRepository() {
    const state = this.state;
    const refs = Object.entries(state.branches);
    this.terminal.setPrompt(`repo (${promptRef(state)}) $`);
    this.branches.replaceChildren();
    refs.forEach(([name, id]) => {
      const item = document.createElement("span");
      item.className = "git-ref-chip";
      item.dataset.current = String(state.head.type === "branch" && state.head.ref === name);
      item.textContent = `${state.head.type === "branch" && state.head.ref === name ? "HEAD → " : ""}${name} · ${id}`;
      this.branches.append(item);
    });
    if (state.head.type === "detached") {
      const item = document.createElement("span");
      item.className = "git-ref-chip";
      item.dataset.current = "true";
      item.textContent = `HEAD separado · ${state.head.commitId}`;
      this.branches.append(item);
    }
    this.drawGraph();
  },
  drawGraph() {
    const state = this.state;
    const commits = Object.values(state.commits);
    const refs = Object.entries(state.branches);
    const branchNames = Object.keys(state.branches).sort((a, b) => a === "main" ? -1 : b === "main" ? 1 : a.localeCompare(b));
    const laneFor = (id) => {
      const branch = branchNames.find((name) => {
        let current = state.branches[name];
        const seen = new Set();
        while (current && !seen.has(current)) {
          if (current === id) return true;
          seen.add(current);
          current = state.commits[current]?.parents[0];
        }
        return false;
      });
      return Math.max(0, branchNames.indexOf(branch));
    };
    const width = Math.max(360, 110 + commits.length * 100);
    const height = Math.max(125, 45 + Math.max(1, branchNames.length) * 55);
    const points = new Map(commits.map((item, index) => [item.id, {
      x: 38 + index * 100,
      y: 30 + laneFor(item.id) * 55,
    }]));
    this.graph.setAttribute("viewBox", `0 0 ${width} ${height}`);
    this.graph.setAttribute("width", width);
    this.graph.setAttribute("height", height);
    this.graph.replaceChildren();

    commits.forEach((item) => item.parents.forEach((parentId) => {
      const from = points.get(parentId);
      const to = points.get(item.id);
      if (!from || !to) return;
      const edge = document.createElementNS(SVG_NS, "path");
      edge.setAttribute("d", `M ${from.x} ${from.y} C ${from.x + 40} ${from.y}, ${to.x - 40} ${to.y}, ${to.x} ${to.y}`);
      edge.setAttribute("class", "git-edge");
      this.graph.append(edge);
    }));
    commits.forEach((item) => {
      const point = points.get(item.id);
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "git-node");
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      circle.setAttribute("r", "8");
      group.append(circle);
      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("x", point.x);
      label.setAttribute("y", point.y - 14);
      label.textContent = item.id;
      group.append(label);
      const message = document.createElementNS(SVG_NS, "text");
      message.setAttribute("x", point.x);
      message.setAttribute("y", point.y + 21);
      message.textContent = item.message.slice(0, 15);
      group.append(message);
      this.graph.append(group);
    });
    refs.forEach(([name, id], index) => {
      const point = points.get(id);
      if (!point) return;
      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("x", point.x + 12);
      label.setAttribute("y", point.y - 1 - index * 11);
      label.setAttribute("class", `git-branch${state.head.type === "branch" && state.head.ref === name ? " is-current" : ""}`);
      label.textContent = name;
      this.graph.append(label);
    });
  },
};

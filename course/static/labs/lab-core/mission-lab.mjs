import { createLabShell } from "./components/lab-shell.mjs";
import { createMissionPanel } from "./components/mission-panel.mjs";
import { TerminalBase } from "./components/terminal-base.mjs";
import { progressStore } from "./progress-store.mjs";
import { isMission, validateExecutionResult, validateMissionResult } from "./types.mjs";

export class MissionLab {
  constructor(root, definition, mode = "standard") {
    this.root = root;
    this.definition = definition;
    this.mode = mode === "hacker" ? "hacker" : "standard";
    this.missions = definition.missions;
    this.completed = new Set();
    this.history = [];
  }

  mount() {
    const { chapterId, id, title, description, missions } = this.definition;
    if (!Array.isArray(missions) || missions.length === 0 || !chapterId) {
      throw new TypeError("El simulador requiere capítulo y al menos una misión.");
    }
    missions.forEach((mission) => {
      if (!isMission(mission) || mission.chapterId !== chapterId) {
        throw new TypeError(`Misión incompatible con el simulador ${id}: ${mission.id}`);
      }
    });
    progressStore.registerChapter(chapterId, missions.length, id);
    this.completed = new Set(progressStore.getCompletedMissions(chapterId));
    this.currentMission = missions.find((mission) => !this.completed.has(mission.id)) || missions.at(-1);
    this.state = this.currentMission.setupState();
    this.shell = createLabShell(this.root, {
      title,
      description,
      mode: this.mode,
      missionCount: missions.length,
      onReset: () => this.resetMission(),
    });
    this.navigation = this.root.ownerDocument.createElement("nav");
    this.navigation.className = "lab-mission-nav";
    this.navigation.setAttribute("aria-label", "Retos del capítulo");
    this.shell.shell.insertBefore(this.navigation, this.shell.shell.querySelector(".lab-shell-grid"));
    this.simulator = this.root.ownerDocument.createElement("div");
    this.simulator.className = "lab-simulator-state";
    this.simulator.setAttribute("aria-live", "polite");
    this.terminalRoot = this.root.ownerDocument.createElement("div");
    this.terminalRoot.className = "lab-terminal git-terminal";
    this.terminalRoot.setAttribute("aria-label", "Terminal del simulador");
    this.shell.simulator.replaceChildren(this.simulator, this.terminalRoot);
    this.feedback = this.root.ownerDocument.createElement("div");
    this.feedback.className = "lab-feedback";
    this.feedback.setAttribute("role", "status");
    this.feedback.setAttribute("aria-live", "polite");
    this.shell.shell.append(this.feedback);
    this.terminal = new TerminalBase(this.terminalRoot, {
      prompt: `${id} $`,
      onCommand: (command) => this.execute(command),
    });
    this.createPanel();
    this.render();
    window.addEventListener("pagehide", () => this.destroy(), { once: true });
    return this;
  }

  createPanel() {
    const activeMission = this.currentMission;
    const mission = {
      ...activeMission,
      validate: (state) => {
        const result = activeMission.validate(state);
        if (!this.completed.has(activeMission.id)) return result;
        return {
          ...result,
          completed: true,
          objectives: result.objectives.map((objective) => ({ ...objective, passed: true })),
        };
      },
    };
    this.panel = createMissionPanel(this.shell.panel, {
      mission,
      mode: this.mode,
      hasNext: this.missions.indexOf(activeMission) < this.missions.length - 1,
      progress: progressStore,
      onReset: () => this.resetMission(),
      onNext: () => this.nextMission(),
    });
  }

  render() {
    this.navigation.replaceChildren();
    this.missions.forEach((mission, index) => {
      const button = this.root.ownerDocument.createElement("button");
      button.type = "button";
      button.className = "git-mission-tab";
      button.setAttribute("aria-current", mission.id === this.currentMission.id ? "step" : "false");
      button.classList.toggle("is-complete", this.completed.has(mission.id));
      button.textContent = `${index + 1}. ${mission.title}${this.completed.has(mission.id) ? " ✓" : ""}`;
      button.addEventListener("click", () => this.selectMission(mission.id));
      this.navigation.append(button);
    });
    const current = progressStore.getChapterProgress(this.definition.chapterId, this.missions.length);
    this.shell.progress.textContent = `${current.completed}/${current.total} retos`;
    this.terminal.setPrompt(this.definition.getPromptLabel?.(this.state) || `${this.definition.id} $`);
    this.simulator.replaceChildren();
    const heading = this.root.ownerDocument.createElement("h4");
    heading.textContent = "Estado simulado";
    const stateView = this.root.ownerDocument.createElement("pre");
    stateView.textContent = JSON.stringify(this.state, null, 2);
    this.simulator.append(heading, stateView);
    this.panel?.update(this.state);
  }

  execute(input) {
    try {
      const result = validateExecutionResult(this.definition.execute(this.state, input));
      this.state = result.nextState;
      this.terminal.print(result.output, result.ok ? "success" : "error");
      this.feedback.dataset.kind = result.ok ? "info" : "error";
      this.feedback.textContent = result.output;
      const validation = validateMissionResult(this.currentMission.validate(this.state));
      if (validation.completed) {
        this.completed.add(this.currentMission.id);
        this.render();
      } else {
        this.render();
      }
    } catch (error) {
      this.terminal.print(error.message, "error");
      this.feedback.dataset.kind = "error";
      this.feedback.textContent = error.message;
    }
  }

  selectMission(id) {
    const mission = this.missions.find((item) => item.id === id);
    if (!mission) return;
    this.currentMission = mission;
    this.state = mission.setupState();
    this.panel.destroy();
    this.createPanel();
    this.terminal.clear();
    this.feedback.textContent = "";
    this.render();
  }

  resetMission() {
    this.state = this.currentMission.setupState();
    this.panel.model.reset();
    this.terminal.clear();
    this.feedback.textContent = "Reto reiniciado.";
    this.render();
  }

  nextMission() {
    const index = this.missions.indexOf(this.currentMission);
    const next = this.missions[index + 1];
    if (next) this.selectMission(next.id);
  }

  destroy() {
    this.panel?.destroy();
  }
}

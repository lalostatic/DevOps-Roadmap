import { validateMissionResult } from "../types.mjs";

export class MissionPanelModel {
  constructor({
    mission,
    mode = "standard",
    hasNext = true,
    onNext = () => {},
    onReset = () => {},
    onHint = () => {},
    progress = null,
  }) {
    this.mission = mission;
    this.mode = mode === "hacker" ? "hacker" : "standard";
    this.hasNext = hasNext;
    this.onNext = onNext;
    this.onReset = onReset;
    this.onHint = onHint;
    this.progress = progress;
    this.hintIndex = 0;
    this.completedOnce = false;
  }

  evaluate(state) {
    const result = validateMissionResult(this.mission.validate(state));
    if (result.completed && !this.completedOnce) {
      this.completedOnce = true;
      this.progress?.markMissionCompleted(this.mission.chapterId, this.mission.id);
    }
    if (!result.completed) this.completedOnce = false;
    return result;
  }

  getView(state) {
    const result = this.evaluate(state);
    return {
      ...result,
      title: this.mission.title,
      description: this.mission.description,
      objective: this.mission.objective || this.mission.description,
      objectives: this.mode === "standard" ? result.objectives : [],
      hintsVisible: this.mode === "standard",
      hintsUsed: this.mode === "standard" ? this.hintIndex : 0,
      hint: this.mode === "standard" ? this.mission.hints[this.hintIndex - 1] || null : null,
      canRevealHint: this.mode === "standard" && this.hintIndex < 3,
      showNext: result.completed && this.hasNext,
    };
  }

  revealHint() {
    if (this.mode !== "standard" || this.hintIndex >= 3) return null;
    const hint = this.mission.hints[this.hintIndex++];
    this.onHint(hint);
    return hint;
  }

  reset() {
    this.hintIndex = 0;
    this.completedOnce = false;
    this.onReset();
  }

  next() {
    this.onNext();
  }
}

export function createMissionPanel(container, options) {
  const model = new MissionPanelModel(options);
  const documentRef = container.ownerDocument;
  const title = documentRef.createElement("h3");
  const description = documentRef.createElement("p");
  const objective = documentRef.createElement("p");
  const checklist = documentRef.createElement("ul");
  const hint = documentRef.createElement("p");
  const success = documentRef.createElement("p");
  const hintCount = documentRef.createElement("span");
  const hintButton = documentRef.createElement("button");
  const nextButton = documentRef.createElement("button");
  const resetButton = documentRef.createElement("button");
  title.dataset.missionTitle = "";
  checklist.dataset.missionObjectives = "";
  hint.hidden = true;
  success.className = "lab-mission-success";
  success.setAttribute("role", "status");
  success.setAttribute("aria-live", "polite");
  success.textContent = "¡Reto completado!";
  success.hidden = true;
  hintButton.type = nextButton.type = resetButton.type = "button";
  hintButton.textContent = "Mostrar pista";
  nextButton.textContent = "Siguiente reto";
  resetButton.textContent = "Reiniciar reto";
  nextButton.hidden = true;
  hintButton.hidden = model.mode === "hacker";
  container.replaceChildren(title, description, objective, checklist, hint, hintButton, hintCount, success, nextButton, resetButton);

  let state;
  const render = () => {
    const view = model.getView(state);
    title.textContent = view.title;
    description.textContent = view.description;
    objective.textContent = view.objective;
    checklist.replaceChildren();
    view.objectives.forEach((item) => {
      const row = documentRef.createElement("li");
      row.dataset.passed = String(item.passed);
      row.textContent = item.label;
      checklist.append(row);
    });
    checklist.hidden = !view.hintsVisible;
    hint.hidden = !view.hint;
    hint.textContent = view.hint || "";
    hintCount.textContent = view.hintsVisible ? `${view.hintsUsed} de 3 pistas` : "";
    hintCount.hidden = !view.hintsVisible;
    nextButton.hidden = !view.showNext;
    success.hidden = !view.completed;
    hintButton.disabled = !view.canRevealHint;
  };
  hintButton.addEventListener("click", () => {
    model.revealHint();
    render();
  });
  nextButton.addEventListener("click", () => model.next());
  resetButton.addEventListener("click", () => model.reset());

  return {
    update(nextState) {
      state = nextState;
      render();
    },
    model,
    destroy() {
      container.replaceChildren();
    },
  };
}

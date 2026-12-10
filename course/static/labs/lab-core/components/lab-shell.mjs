export function createLabShell(root, { title, description = "", mode, onReset, missionCount = 1 }) {
  const documentRef = root.ownerDocument;
  root.replaceChildren();
  const shell = documentRef.createElement("div");
  shell.className = "lab-frame lab-shell";
  const header = documentRef.createElement("header");
  header.className = "lab-header";
  const heading = documentRef.createElement("div");
  const kicker = documentRef.createElement("p");
  kicker.className = "n";
  kicker.textContent = `Laboratorio · ${mode === "hacker" ? "Vía Hacker" : "Vía Estándar"}`;
  const titleElement = documentRef.createElement("h3");
  titleElement.textContent = title;
  heading.append(kicker, titleElement);
  if (description) {
    const summary = documentRef.createElement("p");
    summary.textContent = description;
    heading.append(summary);
  }
  const actions = documentRef.createElement("div");
  actions.className = "lab-header-actions";
  const timer = documentRef.createElement("span");
  timer.className = "lab-sla";
  timer.dataset.labSla = "";
  timer.hidden = mode !== "hacker";
  const progress = documentRef.createElement("span");
  progress.className = "lab-mission-progress";
  progress.textContent = `${missionCount} reto${missionCount === 1 ? "" : "s"}`;
  const reset = documentRef.createElement("button");
  reset.type = "button";
  reset.className = "btn btn-ghost";
  reset.textContent = "Reiniciar reto";
  reset.addEventListener("click", onReset);
  actions.append(timer, progress, reset);
  header.append(heading, actions);
  const note = documentRef.createElement("p");
  note.className = "lab-mode-note";
  note.textContent = mode === "hacker"
    ? "Sin pistas · SLA simulado de 5:00."
    : "Pistas progresivas · los errores incluyen contexto.";

  const grid = documentRef.createElement("div");
  grid.className = "lab-shell-grid";
  const simulator = documentRef.createElement("section");
  simulator.className = "lab-stage";
  simulator.dataset.labSimulator = "";
  const panel = documentRef.createElement("aside");
  panel.className = "lab-mission-aside";
  panel.dataset.labMissionPanel = "";
  grid.append(simulator, panel);
  shell.append(header, note, grid);
  root.append(shell);
  return { shell, header, simulator, panel, progress };
}

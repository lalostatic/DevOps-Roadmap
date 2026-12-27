import { appendFormattedText } from "./inline-format.mjs";

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

export function isLiveMilestoneDone(source, state, projectData = {}) {
  const [kind, key] = String(source || "").split(":");
  if (kind === "terminal") {
    const done = state.labMissions?.["01-git"] || [];
    return done.includes(key) || Boolean(state.labs?.git?.solved);
  }
  if (kind === "troubleshoot") {
    return Boolean(state.chapters?.["01"]?.troubleshootSolved);
  }
  if (kind === "lab") {
    const missionsDone = state.labMissions?.[key] || [];
    const labId = projectData.labId;
    return Boolean(state.labs?.[labId]?.solved || missionsDone.length >= 3);
  }
  return false;
}

export function mountLiveProject(container, projectData, {
  getProgress = () => ({}),
  onRepoNameChange = () => {},
} = {}) {
  const doc = container.ownerDocument;

  function render() {
    container.replaceChildren();
    const state = getProgress();
    const repoName = state.project?.repoName || projectData.defaultRepoName || "status-board-devops";
    const milestones = projectData.milestones || [];
    const completedCount = milestones.filter((m) => isLiveMilestoneDone(m.source, state, projectData)).length;

    const wrap = el(doc, "div", { className: "live-project-panel" });
    const head = el(doc, "div", { className: "stage-head" });
    const headMeta = el(doc, "div");
    const subP = el(doc, "p", { className: "stage-subtitle" });
    appendFormattedText(subP, projectData.summary);
    headMeta.append(
      el(doc, "p", { className: "stage-kicker" }, `Proyecto Integrador Vivo · ${completedCount}/${milestones.length} hitos`),
      el(doc, "h3", {}, projectData.chapterTitle),
      subP,
    );
    head.append(headMeta);

    const repoForm = el(doc, "div", { className: "live-repo-box" });
    const label = el(doc, "label", { for: "live-repo-name" }, "Nombre de tu repositorio:");
    const input = el(doc, "input", {
      id: "live-repo-name",
      type: "text",
      value: repoName,
      maxlength: "48",
    });
    input.addEventListener("input", () => {
      onRepoNameChange(input.value.trim() || projectData.defaultRepoName);
    });
    repoForm.append(label, input);

    const list = el(doc, "ul", { className: "live-milestones" });
    milestones.forEach((m) => {
      const done = isLiveMilestoneDone(m.source, state, projectData);
      const li = el(doc, "li", { className: `live-milestone${done ? " is-done" : ""}` });
      li.append(
        el(doc, "span", { className: "live-milestone-mark" }, done ? "✓" : "○"),
        el(doc, "div", {}, ""),
      );
      li.lastChild.append(
        el(doc, "strong", {}, m.label),
        el(doc, "small", {}, m.artifact),
      );
      list.append(li);
    });

    const isCh01 = !projectData.chapterId || projectData.chapterId === "01-git";
    const treeLines = isCh01
      ? [
          `${repoName}/`,
          `├── .gitignore       ${isLiveMilestoneDone("troubleshoot:ch01-secret-leak", state, projectData) ? "✓ blindado" : "○ pendiente"}`,
          `├── pr-check.yml     ${isLiveMilestoneDone("troubleshoot:ch01-secret-leak", state, projectData) ? "✓ main protegido" : "○ pendiente"}`,
          `├── README.md        ${isLiveMilestoneDone("terminal:basics", state, projectData) ? "✓ en main" : "○ pendiente"}`,
          `└── app.conf         ${isLiveMilestoneDone("terminal:branches", state, projectData) ? "✓ rama feature" : "○ pendiente"}`,
        ]
      : [
          `${repoName}/`,
          `├── git-base/        ✓ historial versionado`,
          `├── ${projectData.chapterId}/`,
          `│   └── ${milestones[0]?.artifact || "artefacto"}  ${completedCount >= milestones.length ? "✓ integrado" : "○ en progreso"}`,
          `└── campus-3d-xp     ${completedCount >= milestones.length ? "✓ estación online" : "○ misión activa"}`,
        ];

    const preview = el(doc, "pre", { className: "codeblock live-artifact-preview" });
    preview.append(
      el(doc, "span", { className: "code-lang" }, "tree"),
      el(doc, "code", {}, treeLines.join("\n")),
    );

    const timeline = el(doc, "div", { className: "evolution-rail" });
    timeline.append(el(doc, "p", { className: "evolution-title" }, "Mapa evolutivo del proyecto (Cap. 01 → 13)"));
    const rail = el(doc, "div", { className: "evolution-steps" });
    (projectData.roadmapEvolution || []).forEach((step) => {
      const card = el(doc, "article", { className: `evolution-step is-${step.state}` });
      card.append(
        el(doc, "span", { className: "evolution-cap" }, `Cap. ${step.chapter}`),
        el(doc, "strong", {}, step.title),
        el(doc, "small", {}, step.output),
      );
      rail.append(card);
    });
    timeline.append(rail);

    wrap.append(head, repoForm, list, preview, timeline);
    container.append(wrap);
  }

  render();
  return {
    refresh: render,
    setMode() {
      render();
    },
    destroy() {},
  };
}

import { dispatch } from "../labs/engine/git-engine.mjs";
import { missions, promptRef } from "../labs/missions/git-missions.mjs";
import { progressStore } from "../labs/lab-core/progress-store.mjs";
import { mountMissionScene3D } from "../game/mission-scene-3d.mjs";
import { burstCelebration, playTone } from "./feedback-fx.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";
const GIT_SUBCOMMANDS = ["status", "log", "add", "commit", "branch", "switch", "checkout", "merge"];
const SLA_SECONDS = 5 * 60;
const HACKER_BUDGETS = {
  basics: 3,
  branches: 4,
  "fast-forward": 2,
  "three-way": 2,
};

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

export function autocompleteGitCommand(rawInput, state) {
  const value = String(rawInput || "");
  const trimmedStart = value.trimStart();
  if (!trimmedStart) return { completed: "git ", matches: ["git "] };
  if ("git".startsWith(trimmedStart) && trimmedStart !== "git") {
    return { completed: "git ", matches: ["git "] };
  }

  const parts = trimmedStart.split(/\s+/);
  const endsWithSpace = /\s$/.test(value);
  if (parts[0] !== "git") return { completed: value, matches: [] };

  if (parts.length === 1 && endsWithSpace) {
    return { completed: value, matches: GIT_SUBCOMMANDS };
  }
  if (parts.length === 2 && !endsWithSpace) {
    const prefix = parts[1];
    const matches = GIT_SUBCOMMANDS.filter((cmd) => cmd.startsWith(prefix));
    if (matches.length === 1) {
      return { completed: `git ${matches[0]} `, matches };
    }
    return { completed: value, matches };
  }

  const sub = parts[1];
  const currentArg = endsWithSpace ? "" : parts[parts.length - 1];
  let candidates = [];
  if (sub === "add") {
    candidates = [...Object.keys(state?.workingTree || {}), "."];
  } else if (["checkout", "switch", "merge", "branch"].includes(sub)) {
    candidates = [...Object.keys(state?.branches || {}), ...Object.keys(state?.commits || {})];
    if (sub === "switch" && currentArg.startsWith("-")) candidates.push("-c");
    if (sub === "checkout" && currentArg.startsWith("-")) candidates.push("-b");
  } else if (sub === "commit" && currentArg.startsWith("-")) {
    candidates = ["-m"];
  }

  const matches = [...new Set(candidates)].filter((item) => item.startsWith(currentArg));
  if (matches.length === 1) {
    const base = endsWithSpace ? value : value.slice(0, value.length - currentArg.length);
    return { completed: `${base}${matches[0]} `, matches };
  }
  return { completed: value, matches };
}

function quickChipsForMission(missionId) {
  if (missionId === "basics") {
    return ["git status", "git add README.md", 'git commit -m "docs: actualiza README"'];
  }
  if (missionId === "branches") {
    return ["git switch -c feature", "git add app.conf", 'git commit -m "feat: actualiza puerto"'];
  }
  if (missionId === "fast-forward") {
    return ["git log", "git merge feature"];
  }
  return ["git log", "git merge hotfix"];
}

export function mountTerminalSandbox(container, stageData, {
  mode = "standard",
  onProgressChange = () => {},
} = {}) {
  const doc = container.ownerDocument;
  progressStore.registerChapter("01-git", missions.length, "git");

  let selectedMissionId = (() => {
    const done = new Set(progressStore.getCompletedMissions("01-git"));
    return missions.find((m) => !done.has(m.id))?.id || missions[0].id;
  })();

  let gitState = getMission().setupState();
  let selectedCommitId = Object.keys(gitState.commits)[0] || "c1";
  let hintIndex = 0;
  let guidedIdx = 0;
  let actions = 0;
  let secondsLeft = SLA_SECONDS;
  let timer = null;
  let expired = false;
  const cmdHistory = [];
  let historyIdx = 0;
  const terminalLog = [{ text: `Repositorio listo · ${getMission().title}`, kind: "info" }];
  const stage3dBox = el(doc, "div", { className: "mission-3d-host" });
  const scene3d = mountMissionScene3D(stage3dBox, {
    kind: "git",
    initialState: gitState,
  });

  function getMission() {
    return missions.find((m) => m.id === selectedMissionId) || missions[0];
  }

  function completedMap() {
    const completed = progressStore.getCompletedMissions("01-git");
    return Object.fromEntries(completed.map((id) => [id, true]));
  }

  function stopTimer() {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function startTimerIfHacker() {
    stopTimer();
    if (mode !== "hacker") return;
    secondsLeft = SLA_SECONDS;
    expired = false;
    timer = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      const badge = container.querySelector("[data-sandbox-sla]");
      if (badge) {
        const min = Math.floor(secondsLeft / 60);
        const sec = String(secondsLeft % 60).padStart(2, "0");
        badge.textContent = `SLA ${min}:${sec}`;
        badge.classList.toggle("is-critical", secondsLeft <= 60);
      }
      if (secondsLeft === 0) {
        expired = true;
        stopTimer();
        terminalLog.push({ text: "SLA expirado · reinicia el reto para intentarlo de nuevo.", kind: "error" });
        render();
      }
    }, 1000);
  }

  function resetMission(id = selectedMissionId) {
    selectedMissionId = id;
    gitState = getMission().setupState();
    selectedCommitId = Object.keys(gitState.commits).at(-1) || "c1";
    hintIndex = 0;
    actions = 0;
    expired = false;
    terminalLog.length = 0;
    terminalLog.push({ text: `Repositorio listo · ${getMission().title}`, kind: "info" });
    startTimerIfHacker();
    render();
  }

  function runCommand(rawCmd) {
    const command = rawCmd.trim();
    if (!command) return;
    cmdHistory.push(command);
    historyIdx = cmdHistory.length;

    if (command === "clear") {
      terminalLog.length = 0;
      render();
      return;
    }
    if (expired) {
      terminalLog.push({ text: "SLA agotado. Pulsa «Reiniciar» para abrir un nuevo intento.", kind: "error" });
      render();
      return;
    }

    terminalLog.push({ text: command, kind: "command" });
    actions += 1;
    let justSolved = false;
    try {
      const result = dispatch(gitState, command);
      gitState = result.state;
      const latestId = Object.keys(gitState.commits).at(-1);
      if (latestId) selectedCommitId = latestId;
      terminalLog.push({ text: result.output, kind: result.kind });

      const validation = getMission().validate(gitState);
      if (validation.completed) {
        const budget = HACKER_BUDGETS[selectedMissionId] ?? Infinity;
        if (mode === "hacker" && actions > budget) {
          terminalLog.push({
            text: `Objetivo alcanzado en ${actions} comandos (presupuesto Hacker: ${budget}). Reinicia para optimizar.`,
            kind: "warning",
          });
          playTone("step");
        } else {
          stopTimer();
          progressStore.markMissionCompleted("01-git", selectedMissionId);
          terminalLog.push({ text: "¡Reto completado y guardado en tu progreso!", kind: "success" });
          justSolved = true;
          playTone("success");
          onProgressChange();
        }
      } else {
        playTone("step");
      }
    } catch (error) {
      terminalLog.push({ text: error.message, kind: "error" });
      playTone("error");
    }
    render();
    if (justSolved) {
      const box = container.querySelector(".sandbox-mission-card");
      if (box) burstCelebration(box, "#10b981");
    }
  }

  function renderGraphSvg(svg) {
    const commits = Object.values(gitState.commits);
    const refs = Object.entries(gitState.branches);
    const branchNames = Object.keys(gitState.branches).sort((a, b) => (a === "main" ? -1 : b === "main" ? 1 : a.localeCompare(b)));
    const laneFor = (id) => {
      const branch = branchNames.find((name) => {
        let current = gitState.branches[name];
        const seen = new Set();
        while (current && !seen.has(current)) {
          if (current === id) return true;
          seen.add(current);
          current = gitState.commits[current]?.parents[0];
        }
        return false;
      });
      return Math.max(0, branchNames.indexOf(branch));
    };

    const width = Math.max(400, 160 + commits.length * 112);
    const height = Math.max(120, 48 + Math.max(1, branchNames.length) * 52);
    const points = new Map(commits.map((item, idx) => [
      item.id,
      { x: 78 + idx * 112, y: 34 + laneFor(item.id) * 52 },
    ]));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    svg.replaceChildren();

    commits.forEach((item) => item.parents.forEach((parentId) => {
      const from = points.get(parentId);
      const to = points.get(item.id);
      if (!from || !to) return;
      const edge = doc.createElementNS(SVG_NS, "path");
      edge.setAttribute("d", `M ${from.x} ${from.y} C ${from.x + 38} ${from.y}, ${to.x - 38} ${to.y}, ${to.x} ${to.y}`);
      edge.setAttribute("class", "git-edge");
      svg.append(edge);
    }));

    commits.forEach((item) => {
      const point = points.get(item.id);
      const group = doc.createElementNS(SVG_NS, "g");
      group.setAttribute("class", `git-node${selectedCommitId === item.id ? " is-inspected" : ""}`);
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-label", `Inspeccionar commit ${item.id}: ${item.message}`);
      const pick = () => {
        selectedCommitId = item.id;
        render();
      };
      group.addEventListener("click", pick);
      group.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          pick();
        }
      });

      const circle = doc.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", String(point.x));
      circle.setAttribute("cy", String(point.y));
      circle.setAttribute("r", selectedCommitId === item.id ? "10" : "8");
      group.append(circle);

      const idText = doc.createElementNS(SVG_NS, "text");
      idText.setAttribute("x", String(point.x));
      idText.setAttribute("y", String(point.y - 14));
      idText.textContent = item.id;
      group.append(idText);

      const msgText = doc.createElementNS(SVG_NS, "text");
      msgText.setAttribute("x", String(point.x));
      msgText.setAttribute("y", String(point.y + 22));
      msgText.textContent = item.message.slice(0, 14);
      group.append(msgText);

      svg.append(group);
    });

    refs.forEach(([name, id], index) => {
      const point = points.get(id);
      if (!point) return;
      const label = doc.createElementNS(SVG_NS, "text");
      label.setAttribute("x", String(point.x + 14));
      label.setAttribute("y", String(point.y - 2 - index * 11));
      label.setAttribute("class", `git-branch${gitState.head.type === "branch" && gitState.head.ref === name ? " is-current" : ""}`);
      label.textContent = name;
      svg.append(label);
    });
  }

  function render() {
    const prevValue = container.querySelector("[data-sandbox-input]")?.value || "";
    const wasFocused = container.querySelector("[data-sandbox-input]") === doc.activeElement;
    container.replaceChildren();

    const mission = getMission();
    const done = completedMap();
    const validation = mission.validate(gitState);

    const wrap = el(doc, "div", { className: "sandbox-lab", id: "laboratorio" });

    const top = el(doc, "div", { className: "stage-head" });
    const headText = el(doc, "div");
    headText.append(
      el(doc, "p", { className: "stage-kicker" }, mode === "hacker" ? "Sandbox Git · Modo Hacker" : "Sandbox Git · En vivo"),
      el(doc, "h3", {}, stageData.title),
      el(doc, "p", { className: "stage-subtitle" }, stageData.subtitle),
    );
    const metaTools = el(doc, "div", { className: "sandbox-meta-tools" });
    if (mode === "hacker") {
      const min = Math.floor(secondsLeft / 60);
      const sec = String(secondsLeft % 60).padStart(2, "0");
      metaTools.append(
        el(doc, "span", { className: `lab-sla${secondsLeft <= 60 ? " is-critical" : ""}`, "data-sandbox-sla": "" }, `SLA ${min}:${sec}`),
        el(doc, "span", { className: "sandbox-budget" }, `Comandos: ${actions}/${HACKER_BUDGETS[mission.id] ?? "∞"}`),
      );
    }
    const resetBtn = el(doc, "button", { type: "button", className: "btn btn-ghost stage-pill-btn" }, "Reiniciar reto");
    resetBtn.addEventListener("click", () => resetMission(selectedMissionId));
    metaTools.append(resetBtn);
    top.append(headText, metaTools);

    const nav = el(doc, "nav", { className: "git-mission-nav", "aria-label": "Misiones Git" });
    missions.forEach((m, idx) => {
      const isActive = m.id === selectedMissionId;
      const isDone = Boolean(done[m.id]);
      const btn = el(doc, "button", {
        type: "button",
        className: `git-mission-tab${isDone ? " is-complete" : ""}`,
        "aria-current": isActive ? "step" : "false",
      });
      btn.append(doc.createTextNode(`${idx + 1}. ${m.title.replace(/^Reto \d+ · /, "")} `));
      if (isDone) btn.append(el(doc, "span", {}, "✓"));
      btn.addEventListener("click", () => resetMission(m.id));
      nav.append(btn);
    });

    const missionBox = el(doc, "div", { className: "sandbox-mission-card" });
    missionBox.append(
      el(doc, "strong", {}, mission.title),
      el(doc, "p", { className: "sandbox-mission-desc" }, mission.objective),
    );
    if (mode === "standard") {
      const ul = el(doc, "ul", { className: "git-objectives" });
      validation.objectives.forEach((obj) => {
        const li = el(doc, "li", { "data-passed": String(obj.passed) }, obj.label);
        ul.append(li);
      });
      missionBox.append(ul);

      const hintBar = el(doc, "div", { className: "git-hint-controls" });
      const hintBtn = el(doc, "button", {
        type: "button",
        className: "btn btn-ghost",
        disabled: hintIndex >= mission.hints.length ? "" : null,
      }, "Mostrar pista");
      const hintCount = el(doc, "span", { className: "tiny" }, `${hintIndex} de ${mission.hints.length} pistas`);
      hintBtn.addEventListener("click", () => {
        if (hintIndex < mission.hints.length) hintIndex += 1;
        render();
      });
      hintBar.append(hintBtn, hintCount);
      missionBox.append(hintBar);
      if (hintIndex > 0) {
        missionBox.append(el(doc, "p", { className: "git-hint-text" }, mission.hints[hintIndex - 1]));
      }
      if (stageData.guidedSteps?.length && !validation.completed) {
        const step = stageData.guidedSteps[guidedIdx % stageData.guidedSteps.length];
        const guidedCard = el(doc, "div", { className: "bit-guided-bar" });
        const guidedMeta = el(doc, "div", { className: "bit-guided-copy" });
        guidedMeta.append(
          el(doc, "span", { className: "bit-guided-kicker" }, "Paso guiado con Bit"),
          el(doc, "strong", {}, step.label),
          el(doc, "small", {}, step.why),
        );
        const tryBtn = el(doc, "button", { type: "button", className: "btn btn-ghost stage-pill-btn bit-guided-btn" }, `▶ Probar: ${step.cmd}`);
        tryBtn.addEventListener("click", () => {
          guidedIdx += 1;
          runCommand(step.cmd);
        });
        guidedCard.append(guidedMeta, tryBtn);
        missionBox.append(guidedCard);
      }
    }

    if (validation.completed && done[mission.id]) {
      const nextIdx = missions.findIndex((m) => m.id === mission.id) + 1;
      const banner = el(doc, "div", { className: "git-mission-success", role: "status" });
      banner.append(el(doc, "strong", {}, "¡Reto superado!"));
      if (nextIdx < missions.length) {
        const nextBtn = el(doc, "button", { type: "button", className: "btn" }, "Siguiente reto →");
        nextBtn.addEventListener("click", () => resetMission(missions[nextIdx].id));
        banner.append(nextBtn);
      }
      missionBox.append(banner);
    }

    const graphPanel = el(doc, "section", { className: "git-repository-panel" });
    const branchRow = el(doc, "div", { className: "git-branch-list" });
    Object.entries(gitState.branches).forEach(([name, cid]) => {
      const isCur = gitState.head.type === "branch" && gitState.head.ref === name;
      branchRow.append(el(doc, "span", { className: "git-ref-chip", "data-current": String(isCur) }, `${isCur ? "HEAD → " : ""}${name} · ${cid}`));
    });
    const svgScroll = el(doc, "div", { className: "git-graph-scroll" });
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "git-graph");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Grafo de commits en vivo");
    renderGraphSvg(svg);
    svgScroll.append(svg);

    const inspected = gitState.commits[selectedCommitId] || Object.values(gitState.commits)[0];
    const snapshotBox = el(doc, "div", { className: "snapshot-inspector" });
    if (inspected) {
      snapshotBox.append(
        el(doc, "p", { className: "snapshot-head" }, `Snapshot ${inspected.id} · "${inspected.message}" · padres: ${inspected.parents.length ? inspected.parents.join(", ") : "ninguno (raíz)"}`),
      );
      const filesRow = el(doc, "div", { className: "snapshot-files" });
      Object.entries(inspected.files || {}).forEach(([fname, fval]) => {
        const fchip = el(doc, "span", { className: "snapshot-file" });
        fchip.append(el(doc, "code", {}, fname), doc.createTextNode(`: ${String(fval).replace(/\n/g, " ↵ ")}`));
        filesRow.append(fchip);
      });
      snapshotBox.append(filesRow);
    }

    const dirtyNames = Object.keys(gitState.workingTree);
    const stagedNames = Object.keys(gitState.stagingArea);
    if (dirtyNames.length || stagedNames.length) {
      const areaLine = el(doc, "p", { className: "snapshot-areas" });
      if (stagedNames.length) areaLine.append(el(doc, "span", { className: "area-tag is-staged" }, `Staging: ${stagedNames.join(", ")}`));
      if (dirtyNames.length) areaLine.append(el(doc, "span", { className: "area-tag is-dirty" }, `Working Tree: ${dirtyNames.join(", ")}`));
      snapshotBox.append(areaLine);
    }
    graphPanel.append(branchRow, svgScroll, snapshotBox);

    const term = el(doc, "section", { className: "lab-terminal git-terminal" });
    const termTop = el(doc, "div", { className: "lab-terminal-top" });
    termTop.append(el(doc, "span", {}, "Terminal · git-engine (Tab = autocompletar)"));
    const clearBtn = el(doc, "button", { type: "button", className: "btn btn-ghost" }, "Limpiar");
    clearBtn.addEventListener("click", () => {
      terminalLog.length = 0;
      render();
    });
    termTop.append(clearBtn);

    const out = el(doc, "ol", { className: "lab-terminal-output git-terminal-output", "aria-live": "polite" });
    terminalLog.forEach((entry) => {
      out.append(el(doc, "li", { "data-kind": entry.kind }, entry.text));
    });

    const form = el(doc, "form", { className: "lab-terminal-form" });
    const promptEl = el(doc, "label", { for: "sandbox-git-cmd" }, `repo (${promptRef(gitState)}) $`);
    const input = el(doc, "input", {
      id: "sandbox-git-cmd",
      "data-sandbox-input": "",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: "git status · Tab completar",
    });
    input.value = prevValue;
    const submitBtn = el(doc, "button", { type: "submit", className: "btn" }, "Ejecutar");
    form.append(promptEl, input, submitBtn);

    const suggestLine = el(doc, "p", { className: "git-terminal-help" }, "Comandos: status, log, add, commit, branch, switch, checkout, merge, clear");

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const val = input.value;
      input.value = "";
      runCommand(val);
    });

    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Tab") {
        ev.preventDefault();
        const result = autocompleteGitCommand(input.value, gitState);
        input.value = result.completed;
        if (result.matches.length > 1) {
          suggestLine.textContent = `Sugerencias: ${result.matches.join("  ")}`;
        }
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        historyIdx = Math.max(0, historyIdx - 1);
        input.value = cmdHistory[historyIdx] || "";
      } else if (ev.key === "ArrowDown") {
        ev.preventDefault();
        historyIdx = Math.min(cmdHistory.length, historyIdx + 1);
        input.value = cmdHistory[historyIdx] || "";
      }
    });

    term.append(termTop, out, form);
    if (mode === "standard") {
      const chipsRow = el(doc, "div", { className: "git-command-suggestions" });
      quickChipsForMission(mission.id).forEach((cmd) => {
        const chip = el(doc, "button", { type: "button", className: "git-command-chip" }, cmd);
        chip.addEventListener("click", () => {
          input.value = cmd;
          input.focus();
        });
        chipsRow.append(chip);
      });
      term.append(chipsRow);
    }
    term.append(suggestLine);

    scene3d.updateState(gitState);
    wrap.append(top, stage3dBox, nav, missionBox, graphPanel, term);
    container.append(wrap);
    out.scrollTop = out.scrollHeight;
    if (wasFocused) container.querySelector("[data-sandbox-input]")?.focus();
  }

  startTimerIfHacker();
  render();

  return {
    setMode(nextMode) {
      mode = nextMode;
      startTimerIfHacker();
      render();
    },
    destroy() {
      stopTimer();
      scene3d.destroy();
    },
  };
}

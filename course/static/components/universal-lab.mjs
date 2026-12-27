import { definitions as defs0205 } from "../labs/chapters/chapters-02-05.mjs";
import { definitions as defs0609 } from "../labs/chapters/chapters-06-09.mjs";
import { definitions as defs1013 } from "../labs/chapters/chapters-10-13.mjs";
import { progressStore } from "../labs/lab-core/progress-store.mjs";
import { mountMissionScene3D } from "../game/mission-scene-3d.mjs";
import { burstCelebration, playTone } from "./feedback-fx.mjs";

const ALL_LABS = Object.freeze({
  ...defs0205,
  ...defs0609,
  ...defs1013,
});

const SLA_SECONDS = 5 * 60;

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

export function autocompleteLabCommand(rawInput, quickCommands = []) {
  const value = String(rawInput || "");
  const trimmed = value.trimStart();
  if (!trimmed) return { completed: quickCommands[0] || "", matches: quickCommands };
  const matches = quickCommands.filter((cmd) => cmd.startsWith(trimmed));
  if (matches.length === 1) return { completed: matches[0], matches };
  const wordMatches = [...new Set(quickCommands.flatMap((c) => c.split(/\s+/)))].filter((w) => w.startsWith(trimmed.split(/\s+/).at(-1)));
  return { completed: value, matches: matches.length ? matches : wordMatches };
}

export function mountUniversalLab(container, stageData, {
  mode = "standard",
  onProgressChange = () => {},
} = {}) {
  const doc = container.ownerDocument;
  const def = ALL_LABS[stageData.labId];
  if (!def) {
    container.textContent = `Simulador no encontrado: ${stageData.labId}`;
    return { setMode() {}, destroy() {} };
  }

  progressStore.registerChapter(def.chapterId, def.missions.length, def.id);
  let selectedMissionId = (() => {
    const done = new Set(progressStore.getCompletedMissions(def.chapterId));
    return def.missions.find((m) => !done.has(m.id))?.id || def.missions[0].id;
  })();

  let simState = getMission().setupState();
  let hintIndex = 0;
  let guidedIdx = 0;
  let secondsLeft = SLA_SECONDS;
  let timer = null;
  let expired = false;
  const cmdHistory = [];
  let historyIdx = 0;
  const logs = [{ text: `Escena 3D lista · ${getMission().title}`, kind: "info" }];
  const stage3dBox = el(doc, "div", { className: "mission-3d-host" });
  const scene3d = mountMissionScene3D(stage3dBox, {
    kind: stageData.sceneKind || stageData.labId,
    initialState: simState,
  });
  let editorOpen = false;
  let editorDraft = stageData.editorPreset?.template || "";

  function getMission() {
    return def.missions.find((m) => m.id === selectedMissionId) || def.missions[0];
  }

  function completedMap() {
    return Object.fromEntries(progressStore.getCompletedMissions(def.chapterId).map((id) => [id, true]));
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
      const badge = container.querySelector("[data-uni-sla]");
      if (badge) {
        const min = Math.floor(secondsLeft / 60);
        const sec = String(secondsLeft % 60).padStart(2, "0");
        badge.textContent = `SLA ${min}:${sec}`;
        badge.classList.toggle("is-critical", secondsLeft <= 60);
      }
      if (secondsLeft === 0) {
        expired = true;
        stopTimer();
        logs.push({ text: "SLA BREACHED · reinicia la misión para intentarlo otra vez.", kind: "error" });
        render();
      }
    }, 1000);
  }

  function resetMission(id = selectedMissionId) {
    selectedMissionId = id;
    simState = getMission().setupState();
    hintIndex = 0;
    expired = false;
    logs.length = 0;
    logs.push({ text: `Escena 3D lista · ${getMission().title}`, kind: "info" });
    if (stageData.editorPreset?.type === "dockerfile" && simState.dockerfile) {
      editorDraft = simState.dockerfile;
    } else if (stageData.editorPreset?.type === "manifest" && simState.files?.[stageData.editorPreset.path]) {
      editorDraft = simState.files[stageData.editorPreset.path];
    } else if (simState.config) {
      editorDraft = simState.config;
    } else {
      editorDraft = stageData.editorPreset?.template || "";
    }
    startTimerIfHacker();
    scene3d?.updateState(simState);
    render();
  }

  function handleResult(res) {
    simState = res.nextState;
    logs.push({ text: res.output, kind: res.ok ? "success" : "error" });
    scene3d?.updateState(simState);
    const val = getMission().validate(simState);
    let justSolved = false;
    if (val.completed) {
      stopTimer();
      progressStore.markMissionCompleted(def.chapterId, selectedMissionId);
      logs.push({ text: "¡Misión 3D completada! +140 XP ganados.", kind: "success" });
      justSolved = true;
      playTone("success");
      onProgressChange();
    } else {
      playTone(res.ok ? "step" : "error");
    }
    render();
    if (justSolved) {
      const box = container.querySelector(".sandbox-mission-card");
      if (box) burstCelebration(box, "#10b981");
    }
  }

  function runCommand(rawCmd) {
    const command = rawCmd.trim();
    if (!command) return;
    cmdHistory.push(command);
    historyIdx = cmdHistory.length;
    if (command === "clear") {
      logs.length = 0;
      render();
      return;
    }
    if (expired) {
      logs.push({ text: "SLA agotado. Pulsa «Reiniciar» para volver a empezar.", kind: "error" });
      render();
      return;
    }
    logs.push({ text: command, kind: "command" });
    handleResult(def.execute(simState, command));
  }

  function applyEditor() {
    if (!stageData.editorPreset) return;
    const preset = stageData.editorPreset;
    const payload = preset.path
      ? { type: preset.type, path: preset.path, content: editorDraft }
      : { type: preset.type, content: editorDraft };
    logs.push({ text: `Aplicando ${preset.label} al simulador...`, kind: "info" });
    handleResult(def.execute(simState, payload));
  }

  function render() {
    const prevValue = container.querySelector("[data-uni-input]")?.value || "";
    const wasFocused = container.querySelector("[data-uni-input]") === doc.activeElement;
    container.replaceChildren();

    const mission = getMission();
    const done = completedMap();
    const val = mission.validate(simState);

    const wrap = el(doc, "div", { className: "sandbox-lab", id: "laboratorio" });

    const top = el(doc, "div", { className: "stage-head" });
    const headText = el(doc, "div");
    headText.append(
      el(doc, "p", { className: "stage-kicker" }, mode === "hacker" ? "Simulador 3D · Modo Hacker" : "Simulador 3D · En vivo"),
      el(doc, "h3", {}, stageData.title),
      el(doc, "p", { className: "stage-subtitle" }, stageData.subtitle),
    );
    const tools = el(doc, "div", { className: "sandbox-meta-tools" });
    if (mode === "hacker") {
      const min = Math.floor(secondsLeft / 60);
      const sec = String(secondsLeft % 60).padStart(2, "0");
      tools.append(
        el(doc, "span", { className: `lab-sla${secondsLeft <= 60 ? " is-critical" : ""}`, "data-uni-sla": "" }, `SLA ${min}:${sec}`),
      );
    }
    const resetBtn = el(doc, "button", { type: "button", className: "btn btn-ghost stage-pill-btn" }, "Reiniciar misión");
    resetBtn.addEventListener("click", () => resetMission(selectedMissionId));
    tools.append(resetBtn);
    top.append(headText, tools);

    // 3D Live Stage
    scene3d.updateState(simState);

    const nav = el(doc, "nav", { className: "git-mission-nav", "aria-label": "Misiones del capítulo" });
    def.missions.forEach((m, idx) => {
      const isActive = m.id === selectedMissionId;
      const isDone = Boolean(done[m.id]);
      const btn = el(doc, "button", {
        type: "button",
        className: `git-mission-tab${isDone ? " is-complete" : ""}`,
        "aria-current": isActive ? "step" : "false",
      });
      btn.append(doc.createTextNode(`${idx + 1}. ${m.title} `));
      if (isDone) btn.append(el(doc, "span", {}, "✓"));
      btn.addEventListener("click", () => resetMission(m.id));
      nav.append(btn);
    });

    const missionBox = el(doc, "div", { className: "sandbox-mission-card" });
    missionBox.append(
      el(doc, "strong", {}, mission.title),
      el(doc, "p", { className: "sandbox-mission-desc" }, mission.objective || mission.description),
    );
    if (mode === "standard") {
      const ul = el(doc, "ul", { className: "git-objectives" });
      val.objectives.forEach((obj) => {
        ul.append(el(doc, "li", { "data-passed": String(obj.passed) }, obj.label));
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
      if (hintIndex > 0) missionBox.append(el(doc, "p", { className: "git-hint-text" }, mission.hints[hintIndex - 1]));
      if (stageData.guidedSteps?.length && !val.completed) {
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

    if (val.completed && done[mission.id]) {
      const nextIdx = def.missions.findIndex((m) => m.id === mission.id) + 1;
      const banner = el(doc, "div", { className: "git-mission-success", role: "status" });
      banner.append(el(doc, "strong", {}, "¡Reto superado!"));
      if (nextIdx < def.missions.length) {
        const nextBtn = el(doc, "button", { type: "button", className: "btn" }, "Siguiente misión →");
        nextBtn.addEventListener("click", () => resetMission(def.missions[nextIdx].id));
        banner.append(nextBtn);
      }
      missionBox.append(banner);
    }

    // Optional Manifest / Dockerfile / HCL / YAML Editor
    let editorSection = null;
    if (stageData.editorPreset) {
      editorSection = el(doc, "div", { className: "uni-editor-wrap" });
      const toggleEditor = el(doc, "button", {
        type: "button",
        className: "btn btn-ghost stage-pill-btn",
        "aria-expanded": editorOpen ? "true" : "false",
      }, `${editorOpen ? "Ocultar" : "Editar"} ${stageData.editorPreset.label}`);
      toggleEditor.addEventListener("click", () => {
        editorOpen = !editorOpen;
        render();
      });
      editorSection.append(toggleEditor);
      if (editorOpen) {
        const area = el(doc, "textarea", { className: "code-editor troubleshoot-textarea", rows: "7", spellcheck: "false" });
        area.value = editorDraft;
        area.addEventListener("input", () => { editorDraft = area.value; });
        const applyBtn = el(doc, "button", { type: "button", className: "btn" }, `Guardar ${stageData.editorPreset.label}`);
        applyBtn.addEventListener("click", applyEditor);
        const tplBtn = el(doc, "button", { type: "button", className: "btn btn-ghost" }, "Cargar plantilla segura");
        tplBtn.addEventListener("click", () => {
          editorDraft = stageData.editorPreset.template;
          render();
        });
        const actions = el(doc, "div", { className: "troubleshoot-actions" });
        actions.append(applyBtn, tplBtn);
        editorSection.append(area, actions);
      }
    }

    const term = el(doc, "section", { className: "lab-terminal git-terminal" });
    const termTop = el(doc, "div", { className: "lab-terminal-top" });
    termTop.append(el(doc, "span", {}, `Terminal ${def.id} · Tab = autocompletar`));
    const clearBtn = el(doc, "button", { type: "button", className: "btn btn-ghost" }, "Limpiar");
    clearBtn.addEventListener("click", () => {
      logs.length = 0;
      render();
    });
    termTop.append(clearBtn);

    const out = el(doc, "ol", { className: "lab-terminal-output git-terminal-output", "aria-live": "polite" });
    logs.forEach((entry) => out.append(el(doc, "li", { "data-kind": entry.kind }, entry.text)));

    const form = el(doc, "form", { className: "lab-terminal-form" });
    const promptEl = el(doc, "label", { for: "uni-lab-cmd" }, `${def.id} $`);
    const input = el(doc, "input", {
      id: "uni-lab-cmd",
      "data-uni-input": "",
      autocomplete: "off",
      spellcheck: "false",
      placeholder: `${stageData.quickCommands?.[0] || "help"} · Tab`,
    });
    input.value = prevValue;
    const submitBtn = el(doc, "button", { type: "submit", className: "btn" }, "Ejecutar");
    form.append(promptEl, input, submitBtn);

    const helpLine = el(doc, "p", { className: "git-terminal-help" }, "Usa Tab para autocompletar comandos frecuentes o ↑/↓ para historial.");

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const valCmd = input.value;
      input.value = "";
      runCommand(valCmd);
    });
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Tab") {
        ev.preventDefault();
        const res = autocompleteLabCommand(input.value, stageData.quickCommands || []);
        input.value = res.completed;
        if (res.matches.length > 1) helpLine.textContent = `Sugerencias: ${res.matches.slice(0, 4).join(" | ")}`;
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
    if (mode === "standard" && stageData.quickCommands?.length) {
      const chipsRow = el(doc, "div", { className: "git-command-suggestions" });
      stageData.quickCommands.forEach((cmd) => {
        const chip = el(doc, "button", { type: "button", className: "git-command-chip" }, cmd);
        chip.addEventListener("click", () => {
          input.value = cmd;
          input.focus();
        });
        chipsRow.append(chip);
      });
      term.append(chipsRow);
    }
    term.append(helpLine);

    wrap.append(top, stage3dBox, nav, missionBox);
    if (editorSection) wrap.append(editorSection);
    wrap.append(term);
    container.append(wrap);
    out.scrollTop = out.scrollHeight;
    if (wasFocused) container.querySelector("[data-uni-input]")?.focus();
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
      scene3d?.destroy();
    },
  };
}

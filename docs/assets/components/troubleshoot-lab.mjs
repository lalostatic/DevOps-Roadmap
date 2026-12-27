import { appendFormattedText } from "./inline-format.mjs";
import { burstCelebration, playTone } from "./feedback-fx.mjs";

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

export function validateTroubleshootFix(files, mode = "standard") {
  const gitignore = String(files[".gitignore"] || "");
  const prCheck = String(files[".github/pr-check.yml"] || "");
  const ignoreLines = gitignore
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  const hasEnv = ignoreLines.some((l) => l === ".env" || l === ".env*" || l === ".env.*");
  const hasPem = ignoreLines.some((l) => l === "*.pem" || l.endsWith(".pem"));
  const hasPycache = ignoreLines.some((l) => l === "__pycache__/" || l === "__pycache__");
  const hasKey = ignoreLines.some((l) => l === "*.key");
  const hasNodeModules = ignoreLines.some((l) => l === "node_modules/" || l === "node_modules");

  const secretScanOk = hasEnv && hasPem;
  const ignoreRulesOk = mode === "hacker"
    ? (hasPycache && hasKey && hasNodeModules)
    : hasPycache;

  const targetMain = /^\s*target_branch:\s*['"]?main['"]?\s*$/m.test(prCheck);
  const requireReview = /^\s*require_review:\s*true\s*$/m.test(prCheck);
  const blockSecrets = /^\s*allow_secrets:\s*false\s*$/m.test(prCheck);
  const policyOk = targetMain && requireReview && blockSecrets;

  const stages = [
    {
      id: "secret-scan",
      label: "1. Secret Scan",
      passed: secretScanOk,
      reason: secretScanOk
        ? "Reglas .env y *.pem detectadas."
        : "Falta excluir .env y *.pem en .gitignore.",
    },
    {
      id: "ignore-rules",
      label: "2. Ignore Rules",
      passed: ignoreRulesOk,
      reason: ignoreRulesOk
        ? "Artefactos locales ignorados correctamente."
        : mode === "hacker"
          ? "Modo Hacker exige ignorar __pycache__/, *.key y node_modules/."
          : "Añade __pycache__/ a .gitignore.",
    },
    {
      id: "pr-policy",
      label: "3. PR Policy",
      passed: policyOk,
      reason: policyOk
        ? "Política de PR protegida hacia main con revisión obligatoria."
        : "Verifica target_branch: main, require_review: true y allow_secrets: false.",
    },
    {
      id: "build-ready",
      label: "4. Pipeline Verde",
      passed: secretScanOk && ignoreRulesOk && policyOk,
      reason: secretScanOk && ignoreRulesOk && policyOk
        ? "Todos los guardias pasaron. Listo para merge."
        : "Bloqueado hasta corregir las etapas previas.",
    },
  ];

  return {
    passed: stages.every((s) => s.passed),
    stages,
  };
}

export function mountTroubleshootLab(container, stageData, {
  mode = "standard",
  solved = false,
  onSolve = () => {},
  onFail = () => {},
} = {}) {
  const doc = container.ownerDocument;
  let logFilter = "ALL";
  let activeFile = stageData.files[0]?.name || ".gitignore";
  let hintIndex = 0;
  let isSolved = Boolean(solved);
  let secondsLeft = SLA_SECONDS;
  let timer = null;
  let expired = false;
  let lastResult = isSolved
    ? validateTroubleshootFix({
        ".gitignore": ".env\n*.pem\n*.key\n__pycache__/\nnode_modules/\n",
        ".github/pr-check.yml": "pr_policy:\n  target_branch: main\n  require_review: true\n  allow_secrets: false\n",
      }, mode)
    : null;

  const fileContents = Object.fromEntries(
    stageData.files.map((f) => [
      f.name,
      isSolved && f.name === ".gitignore"
        ? ".env\n*.pem\n*.key\n__pycache__/\nnode_modules/\n"
        : isSolved && f.name === ".github/pr-check.yml"
          ? "pr_policy:\n  target_branch: main\n  require_review: true\n  allow_secrets: false\n"
          : f.initial,
    ]),
  );

  function stopTimer() {
    if (timer) {
      window.clearInterval(timer);
      timer = null;
    }
  }

  function startTimerIfHacker() {
    stopTimer();
    if (mode !== "hacker" || isSolved) return;
    secondsLeft = SLA_SECONDS;
    expired = false;
    timer = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      const badge = container.querySelector("[data-troubleshoot-sla]");
      if (badge) {
        const min = Math.floor(secondsLeft / 60);
        const sec = String(secondsLeft % 60).padStart(2, "0");
        badge.textContent = `SLA ${min}:${sec}`;
        badge.classList.toggle("is-critical", secondsLeft <= 60);
      }
      if (secondsLeft === 0) {
        expired = true;
        stopTimer();
        render();
      }
    }, 1000);
  }

  function render() {
    container.replaceChildren();
    const wrap = el(doc, "div", { className: "troubleshoot-lab" });

    const head = el(doc, "div", { className: "stage-head" });
    const titles = el(doc, "div");
    const titleEl = el(doc, "h3");
    appendFormattedText(titleEl, stageData.title);
    const subEl = el(doc, "p", { className: "stage-subtitle" });
    appendFormattedText(subEl, stageData.subtitle);
    titles.append(
      el(doc, "p", { className: "stage-kicker" }, isSolved ? "Incidente resuelto · Pipeline en verde" : "Laboratorio Rompe y Arregla · Pipeline en rojo"),
      titleEl,
      subEl,
    );
    const statusBox = el(doc, "div", { className: "sandbox-meta-tools" });
    if (mode === "hacker") {
      const min = Math.floor(secondsLeft / 60);
      const sec = String(secondsLeft % 60).padStart(2, "0");
      statusBox.append(
        el(doc, "span", { className: `lab-sla${secondsLeft <= 60 ? " is-critical" : ""}`, "data-troubleshoot-sla": "" }, `SLA ${min}:${sec}`),
      );
    }
    const statusBadge = el(doc, "span", {
      className: `troubleshoot-status-pill ${isSolved ? "is-green" : "is-red"}`,
    }, expired ? "SLA BREACHED" : isSolved ? "PASS · Verde" : "FAIL · Exit 1");
    statusBox.append(statusBadge);
    head.append(titles, statusBox);

    const logPanel = el(doc, "section", { className: "troubleshoot-logs" });
    const logHead = el(doc, "div", { className: "troubleshoot-log-head" });
    logHead.append(el(doc, "strong", {}, "Logs del Runner CI"));
    const filterGroup = el(doc, "div", { className: "log-filter-pills", role: "group", "aria-label": "Filtrar logs" });
    ["ALL", "ERROR", "WARN", "INFO"].forEach((lvl) => {
      const btn = el(doc, "button", {
        type: "button",
        className: `log-pill${logFilter === lvl ? " is-on" : ""}`,
        "aria-pressed": logFilter === lvl ? "true" : "false",
      }, lvl === "ALL" ? "Todos" : lvl);
      btn.addEventListener("click", () => {
        logFilter = lvl;
        render();
      });
      filterGroup.append(btn);
    });
    logHead.append(filterGroup);

    const logList = el(doc, "div", { className: "troubleshoot-log-lines" });
    stageData.logs
      .filter((entry) => logFilter === "ALL" || entry.level === logFilter)
      .forEach((entry) => {
        const line = el(doc, "p", { className: "troubleshoot-log-line", "data-level": entry.level });
        line.append(
          el(doc, "span", { className: "log-ts" }, entry.ts),
          el(doc, "span", { className: "log-lvl" }, `[${entry.level}]`),
          doc.createTextNode(` ${entry.msg}`),
        );
        logList.append(line);
      });
    logPanel.append(logHead, logList);

    const editorPanel = el(doc, "section", { className: "troubleshoot-editor" });
    const fileTabs = el(doc, "div", { className: "editor-file-tabs", role: "tablist" });
    stageData.files.forEach((file) => {
      const tab = el(doc, "button", {
        type: "button",
        role: "tab",
        className: `editor-file-tab${activeFile === file.name ? " is-on" : ""}`,
        "aria-selected": activeFile === file.name ? "true" : "false",
      }, file.name);
      tab.addEventListener("click", () => {
        activeFile = file.name;
        render();
      });
      fileTabs.append(tab);
    });

    const currentDef = stageData.files.find((f) => f.name === activeFile) || stageData.files[0];
    const textarea = el(doc, "textarea", {
      className: "code-editor troubleshoot-textarea",
      "aria-label": `Editor para ${activeFile}`,
      spellcheck: "false",
      rows: "7",
    });
    textarea.value = fileContents[activeFile];
    textarea.addEventListener("input", () => {
      fileContents[activeFile] = textarea.value;
    });

    const editorActions = el(doc, "div", { className: "troubleshoot-actions" });
    const runBtn = el(doc, "button", { type: "button", className: "btn", disabled: expired ? "" : null }, "Ejecutar Pipeline CI");
    runBtn.addEventListener("click", () => {
      if (expired) return;
      lastResult = validateTroubleshootFix(fileContents, mode);
      if (lastResult.passed) {
        isSolved = true;
        playTone("success");
        onSolve();
      } else {
        playTone("error");
        onFail("cicd:lint");
      }
      render();
      if (lastResult.passed) {
        const solvedWrap = container.querySelector(".troubleshoot-lab");
        if (solvedWrap) burstCelebration(solvedWrap, "#10b981");
      }
    });

    const resetBtn = el(doc, "button", { type: "button", className: "btn btn-ghost" }, "Restaurar incidente");
    resetBtn.addEventListener("click", () => {
      stageData.files.forEach((f) => {
        fileContents[f.name] = f.initial;
      });
      isSolved = false;
      lastResult = null;
      startTimerIfHacker();
      render();
    });
    editorActions.append(runBtn, resetBtn);

    if (mode === "standard") {
      const hintBtn = el(doc, "button", {
        type: "button",
        className: "btn btn-ghost",
        disabled: hintIndex >= stageData.hints.length ? "" : null,
      }, `Pista (${hintIndex}/${stageData.hints.length})`);
      hintBtn.addEventListener("click", () => {
        if (hintIndex < stageData.hints.length) hintIndex += 1;
        render();
      });
      editorActions.append(hintBtn);
    }

    editorPanel.append(fileTabs, textarea, editorActions);
    if (mode === "standard" && hintIndex > 0) {
      const hintP = el(doc, "p", { className: "git-hint-text" });
      appendFormattedText(hintP, stageData.hints[hintIndex - 1]);
      editorPanel.append(hintP);
    }

    if (lastResult) {
      const pipeline = el(doc, "div", { className: "pipeline-results", "aria-live": "polite" });
      lastResult.stages.forEach((st) => {
        const card = el(doc, "div", { className: `pipeline-result-row ${st.passed ? "is-passed" : "is-failed"}` });
        card.append(
          el(doc, "strong", {}, `${st.passed ? "✓" : "×"} ${st.label}`),
          el(doc, "span", {}, mode === "hacker" && !st.passed ? "EXIT 1 · Política incumplida" : st.reason),
        );
        pipeline.append(card);
      });
      editorPanel.append(pipeline);
    }

    wrap.append(head, logPanel, editorPanel);
    container.append(wrap);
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
    },
  };
}

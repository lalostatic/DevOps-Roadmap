import { mountVisualAnalogy } from "./visual-analogy.mjs";
import { mountArchDiagram } from "./arch-diagram.mjs";
import { mountTerminalSandbox } from "./terminal-sandbox.mjs";
import { mountTroubleshootLab } from "./troubleshoot-lab.mjs";
import { mountLiveProject, isLiveMilestoneDone } from "./live-project.mjs";
import { mountCheckpoint } from "./checkpoint-widget.mjs";
import { mountUniversalLab } from "./universal-lab.mjs";
import { appendFormattedText } from "./inline-format.mjs";
import { computeChapterPercent, computeGameStats, STATIONS } from "../game/game-state.mjs";

const STORE_KEY = "devops-roadmap-2026";

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      version: 3,
      comfort: null,
      weeks: {},
      cards: {},
      feynman: {},
      drills: {},
      labs: {},
      labMissions: {},
      mistakes: {},
      review: {},
      project: {},
      chapters: {},
      certificate: null,
      ...parsed,
    };
  } catch {
    return {
      version: 3,
      comfort: null,
      weeks: {},
      cards: {},
      feynman: {},
      drills: {},
      labs: {},
      labMissions: {},
      mistakes: {},
      review: {},
      project: {},
      chapters: {},
      certificate: null,
    };
  }
}

function writeStore(next) {
  try {
    next.version = 3;
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("progress-change"));
  } catch (err) {
    console.error("No se pudo guardar el progreso del capítulo.", err);
  }
}

export function isLessonUnlocked(lessons, index, checkpointsMap, mode) {
  if (mode === "hacker" || index === 0) return true;
  const prevLesson = lessons[index - 1];
  return Boolean(prevLesson && checkpointsMap[prevLesson.id]);
}

function renderRichText(doc, text, glossary, mode, onGlossarySelect) {
  const frag = doc.createDocumentFragment();
  const tokens = String(text || "").split(/(\[\[[^\]]+\]\]|`[^`]+`|\*\*[^*]+\*\*)/g);
  tokens.forEach((part) => {
    if (!part) return;
    if (part.startsWith("[[") && part.endsWith("]]")) {
      const term = part.slice(2, -2);
      if (mode === "standard" && glossary[term]) {
        const btn = el(doc, "button", {
          type: "button",
          className: "glossary-term",
          "data-glossary-term": term,
        }, term);
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onGlossarySelect(term, btn);
        });
        frag.append(btn);
      } else {
        frag.append(el(doc, "strong", {}, term));
      }
    } else if (part.startsWith("`") && part.endsWith("`")) {
      frag.append(el(doc, "code", {}, part.slice(1, -1)));
    } else if (part.startsWith("**") && part.endsWith("**")) {
      frag.append(el(doc, "strong", {}, part.slice(2, -2)));
    } else {
      frag.append(doc.createTextNode(part));
    }
  });
  return frag;
}

export function initChapterWorkspace(root) {
  const rawScript = root.ownerDocument.getElementById("chapter-data");
  if (!rawScript) return;
  const chapter = JSON.parse(rawScript.textContent);
  const doc = root.ownerDocument;
  const stationMeta = STATIONS.find((s) => s.id === chapter.id) || STATIONS[0];

  let activeLessonIdx = 0;
  let rightPaneMode = "stage";
  let mobilePane = "guide";
  let activeGlossaryTerm = null;
  let mountedStage = null;
  let mountedProjectOverlay = null;
  let mountedCheckpoint = null;

  function ensureChapterState(store) {
    store.chapters = store.chapters || {};
    if (!store.chapters[chapter.id]) {
      store.chapters[chapter.id] = {
        checkpoints: {},
        troubleshootSolved: false,
        activeLessonId: chapter.lessons[0]?.id,
      };
    }
    return store.chapters[chapter.id];
  }

  function syncWeekSummary(store) {
    const ch = ensureChapterState(store);
    const passedCount = chapter.lessons.filter((l) => ch.checkpoints[l.id]).length;
    const totalLessons = chapter.lessons.length;
    const labDoneCount = (store.labMissions?.[stationMeta.chapterKey] || []).length;
    store.weeks = store.weeks || {};
    const prevWeek = store.weeks[chapter.id] || {};
    store.weeks[chapter.id] = {
      ...prevWeek,
      lecture: passedCount >= 2,
      shorts: passedCount >= Math.max(3, totalLessons - 1),
      quizDone: passedCount === totalLessons,
      pset: [
        Boolean(ch.checkpoints[chapter.lessons[0]?.id]),
        Boolean(ch.checkpoints[chapter.lessons[1]?.id]),
        Boolean(ch.troubleshootSolved || labDoneCount >= 1),
        labDoneCount >= stationMeta.totalMissions || Boolean(store.labs?.[stationMeta.labId]?.solved),
      ],
    };
  }

  function getMode() {
    return readStore().comfort === "hacker" ? "hacker" : "standard";
  }

  function computePercent(store) {
    return computeChapterPercent(stationMeta, store);
  }

  function setMode(nextMode) {
    const store = readStore();
    store.comfort = nextMode;
    writeStore(store);
    if (nextMode === "hacker") activeGlossaryTerm = null;
    renderAll();
  }

  function selectLesson(index) {
    const store = readStore();
    const ch = ensureChapterState(store);
    const mode = getMode();
    if (!isLessonUnlocked(chapter.lessons, index, ch.checkpoints, mode)) return;
    activeLessonIdx = index;
    activeGlossaryTerm = null;
    rightPaneMode = "stage";
    ch.activeLessonId = chapter.lessons[index].id;
    writeStore(store);
    renderAll();
  }

  function renderHeader() {
    const store = readStore();
    const mode = getMode();
    const pct = computePercent(store);
    const game = computeGameStats(store);

    const pctEl = root.querySelector("[data-ws-pct]");
    const barEl = root.querySelector("[data-ws-bar]");
    const routeBadge = root.querySelector("[data-ws-route-badge]");
    const xpBadge = root.querySelector("[data-ws-xp]");
    if (pctEl) pctEl.textContent = `${pct}% completado`;
    if (barEl) barEl.style.width = `${pct}%`;
    if (xpBadge) xpBadge.textContent = `Nv.${game.level} · ${game.totalXp} XP`;
    if (routeBadge) {
      routeBadge.textContent = mode === "hacker"
        ? "Ruta Hacker · sin pistas · navegación libre"
        : "Ruta Estándar · guías y glosario";
    }

    root.querySelectorAll("[data-route-opt]").forEach((btn) => {
      const val = btn.getAttribute("data-route-opt");
      const active = val === mode;
      btn.classList.toggle("is-on", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderStepper() {
    const stepper = root.querySelector("[data-ws-stepper]");
    if (!stepper) return;
    stepper.style.setProperty("--ws-steps", String(chapter.lessons.length));
    stepper.replaceChildren();
    const store = readStore();
    const ch = ensureChapterState(store);
    const mode = getMode();

    chapter.lessons.forEach((lesson, idx) => {
      const unlocked = isLessonUnlocked(chapter.lessons, idx, ch.checkpoints, mode);
      const passed = Boolean(ch.checkpoints[lesson.id]);
      const current = idx === activeLessonIdx;

      const btn = el(doc, "button", {
        type: "button",
        className: `ws-step-btn${current ? " is-current" : ""}${passed ? " is-done" : ""}${!unlocked ? " is-locked" : ""}`,
        disabled: unlocked ? null : "",
        "aria-current": current ? "step" : "false",
      });

      const num = el(doc, "span", { className: "ws-step-num" }, passed ? "✓" : unlocked ? `0${idx + 1}` : "🔒");
      const meta = el(doc, "span", { className: "ws-step-meta" });
      meta.append(
        el(doc, "strong", {}, lesson.title),
        el(doc, "small", {}, `${lesson.duration}${!unlocked ? " · Bloqueado" : ""}`),
      );
      btn.append(num, meta);
      btn.addEventListener("click", () => selectLesson(idx));
      stepper.append(btn);
    });
  }

  function renderLessonPane() {
    const container = root.querySelector("[data-ws-lesson-pane]");
    if (!container) return;
    container.replaceChildren();

    const store = readStore();
    const ch = ensureChapterState(store);
    const mode = getMode();
    const lesson = chapter.lessons[activeLessonIdx] || chapter.lessons[0];
    const unlocked = isLessonUnlocked(chapter.lessons, activeLessonIdx, ch.checkpoints, mode);
    const passed = Boolean(ch.checkpoints[lesson.id]);

    const head = el(doc, "div", { className: "ws-lesson-head" });
    const summaryEl = el(doc, "p", { className: "ws-lesson-summary" });
    appendFormattedText(summaryEl, lesson.summary);
    head.append(
      el(doc, "span", { className: "ws-duration-tag" }, `Micro-lección ${activeLessonIdx + 1}/${chapter.lessons.length} · ${lesson.duration}`),
      el(doc, "h2", {}, lesson.title),
      summaryEl,
    );

    const body = el(doc, "div", { className: "ws-lesson-blocks" });
    const routeContent = lesson[mode] || lesson.standard;

    const handleGlossarySelect = (term) => {
      activeGlossaryTerm = activeGlossaryTerm === term ? null : term;
      renderGlossaryPopover();
    };

    routeContent.blocks.forEach((block) => {
      if (block.type === "p") {
        const p = el(doc, "p");
        p.append(renderRichText(doc, block.text, chapter.glossary, mode, handleGlossarySelect));
        body.append(p);
      } else if (block.type === "callout") {
        const box = el(doc, "div", { className: "callout" });
        box.append(el(doc, "strong", {}, block.title));
        const span = el(doc, "span");
        span.append(renderRichText(doc, block.text, chapter.glossary, mode, handleGlossarySelect));
        box.append(span);
        body.append(box);
      } else if (block.type === "ul") {
        const ul = el(doc, "ul");
        block.items.forEach((item) => {
          const li = el(doc, "li");
          li.append(renderRichText(doc, item, chapter.glossary, mode, handleGlossarySelect));
          ul.append(li);
        });
        body.append(ul);
      }
    });

    const glossaryHost = el(doc, "div", { className: "glossary-popover-host", "data-ws-glossary-host": "" });

    const mobileStageCta = el(doc, "button", {
      type: "button",
      className: "btn btn-ghost ws-mobile-jump",
    }, "Abrir laboratorio 3D de esta lección →");
    mobileStageCta.addEventListener("click", () => {
      mobilePane = "lab";
      applyPaneVisibility();
    });

    const cpHost = el(doc, "div", { className: "ws-checkpoint-host" });
    mountedCheckpoint?.destroy?.();
    mountedCheckpoint = mountCheckpoint(cpHost, lesson.checkpoint, {
      mode,
      solved: passed,
      onPass() {
        const nextStore = readStore();
        const nextCh = ensureChapterState(nextStore);
        nextCh.checkpoints[lesson.id] = true;
        syncWeekSummary(nextStore);
        writeStore(nextStore);
        renderHeader();
        renderStepper();
        renderLessonNav();
        mountedProjectOverlay?.refresh?.();
      },
      onFail() {
        const nextStore = readStore();
        nextStore.mistakes = nextStore.mistakes || {};
        const key = `${stationMeta.labId}:command`;
        nextStore.mistakes[key] = (nextStore.mistakes[key] || 0) + 1;
        writeStore(nextStore);
      },
    });

    const navBar = el(doc, "div", { className: "ws-lesson-nav", "data-ws-lesson-nav": "" });

    container.append(head, body, glossaryHost, mobileStageCta, cpHost, navBar);
    renderGlossaryPopover();
    renderLessonNav();

    container.classList.toggle("is-locked", !unlocked && mode === "standard");
  }

  function renderGlossaryPopover() {
    const host = root.querySelector("[data-ws-glossary-host]");
    if (!host) return;
    host.replaceChildren();
    if (!activeGlossaryTerm || getMode() !== "standard") return;
    const def = chapter.glossary[activeGlossaryTerm];
    if (!def) return;

    const pop = el(doc, "aside", { className: "glossary-popover", role: "status" });
    const top = el(doc, "div", { className: "glossary-popover-head" });
    top.append(el(doc, "strong", {}, `Glosario · ${activeGlossaryTerm}`));
    const close = el(doc, "button", { type: "button", className: "glossary-close", "aria-label": "Cerrar glosario" }, "×");
    close.addEventListener("click", () => {
      activeGlossaryTerm = null;
      renderGlossaryPopover();
    });
    top.append(close);
    const defP = el(doc, "p");
    appendFormattedText(defP, def);
    pop.append(top, defP);
    host.append(pop);
  }

  function renderLessonNav() {
    const navBar = root.querySelector("[data-ws-lesson-nav]");
    if (!navBar) return;
    navBar.replaceChildren();

    const store = readStore();
    const ch = ensureChapterState(store);
    const mode = getMode();

    const prevBtn = el(doc, "button", {
      type: "button",
      className: "btn btn-ghost",
      disabled: activeLessonIdx === 0 ? "" : null,
    }, "← Anterior");
    prevBtn.addEventListener("click", () => selectLesson(activeLessonIdx - 1));

    const hasNext = activeLessonIdx < chapter.lessons.length - 1;
    if (hasNext) {
      const nextUnlocked = isLessonUnlocked(chapter.lessons, activeLessonIdx + 1, ch.checkpoints, mode);
      const nextBtn = el(doc, "button", {
        type: "button",
        className: "btn",
        disabled: nextUnlocked ? null : "",
      }, nextUnlocked ? "Siguiente micro-lección →" : "Completa el checkpoint para avanzar");
      nextBtn.addEventListener("click", () => selectLesson(activeLessonIdx + 1));
      navBar.append(prevBtn, nextBtn);
    } else {
      const nextHref = chapter.num < 13
        ? `semana-${String(chapter.num + 1).padStart(2, "0")}.html`
        : "proyecto.html";
      const nextLabel = chapter.num < 13 ? `Ir al Capítulo ${chapter.num + 1} →` : "Ver Proyecto Final →";
      navBar.append(prevBtn, el(doc, "a", { className: "btn", href: nextHref }, nextLabel));
    }
  }

  function renderStagePane() {
    const stageCol = root.querySelector(".ws-stage-col");
    if (stageCol) stageCol.scrollTop = 0;
    const stageHost = root.querySelector("[data-ws-stage-host]");
    const projectTabBtn = root.querySelector("[data-ws-right-tab='project']");
    const stageTabBtn = root.querySelector("[data-ws-right-tab='stage']");
    if (!stageHost) return;

    const lesson = chapter.lessons[activeLessonIdx] || chapter.lessons[0];
    const mode = getMode();
    const store = readStore();
    const ch = ensureChapterState(store);

    if (stageTabBtn) {
      stageTabBtn.classList.toggle("is-on", rightPaneMode === "stage");
      stageTabBtn.setAttribute("aria-selected", rightPaneMode === "stage" ? "true" : "false");
    }
    if (projectTabBtn) {
      projectTabBtn.classList.toggle("is-on", rightPaneMode === "project");
      projectTabBtn.setAttribute("aria-selected", rightPaneMode === "project" ? "true" : "false");
      const milestones = chapter.liveProject.milestones || [];
      const done = milestones.filter((m) => isLiveMilestoneDone(m.source, store, chapter.liveProject)).length;
      projectTabBtn.textContent = `Proyecto Vivo (${done}/${milestones.length})`;
    }

    mountedStage?.destroy?.();
    mountedStage = null;
    mountedProjectOverlay?.destroy?.();
    mountedProjectOverlay = null;
    stageHost.replaceChildren();

    const kindToShow = rightPaneMode === "project" ? "live-project" : lesson.stage.kind;

    const onLabProgress = () => {
      const nextStore = readStore();
      syncWeekSummary(nextStore);
      writeStore(nextStore);
      renderHeader();
      renderStepper();
    };

    if (kindToShow === "visual-analogy") {
      mountedStage = mountVisualAnalogy(stageHost, lesson.stage, { mode });
    } else if (kindToShow === "arch-diagram") {
      mountedStage = mountArchDiagram(stageHost, lesson.stage, { mode });
    } else if (kindToShow === "terminal-sandbox") {
      mountedStage = mountTerminalSandbox(stageHost, lesson.stage, { mode, onProgressChange: onLabProgress });
    } else if (kindToShow === "mission-3d") {
      mountedStage = mountUniversalLab(stageHost, lesson.stage, { mode, onProgressChange: onLabProgress });
    } else if (kindToShow === "troubleshoot-lab") {
      mountedStage = mountTroubleshootLab(stageHost, lesson.stage, {
        mode,
        solved: Boolean(ch.troubleshootSolved),
        onSolve() {
          const nextStore = readStore();
          const nextCh = ensureChapterState(nextStore);
          nextCh.troubleshootSolved = true;
          syncWeekSummary(nextStore);
          writeStore(nextStore);
          renderHeader();
        },
        onFail(concept) {
          const nextStore = readStore();
          nextStore.mistakes = nextStore.mistakes || {};
          nextStore.mistakes[concept] = (nextStore.mistakes[concept] || 0) + 1;
          writeStore(nextStore);
        },
      });
    } else if (kindToShow === "live-project") {
      mountedProjectOverlay = mountLiveProject(stageHost, chapter.liveProject, {
        getProgress: readStore,
        onRepoNameChange(name) {
          const nextStore = readStore();
          nextStore.project = nextStore.project || {};
          nextStore.project.repoName = name;
          writeStore(nextStore);
        },
      });
    }
  }

  function applyPaneVisibility() {
    const leftCol = root.querySelector("[data-ws-col='guide']");
    const rightCol = root.querySelector("[data-ws-col='stage']");
    root.querySelectorAll("[data-ws-mobile-tab]").forEach((btn) => {
      const tab = btn.getAttribute("data-ws-mobile-tab");
      const active = tab === mobilePane;
      btn.classList.toggle("is-on", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    if (leftCol && rightCol) {
      leftCol.dataset.mobileActive = mobilePane === "guide" ? "true" : "false";
      rightCol.dataset.mobileActive = mobilePane !== "guide" ? "true" : "false";
    }
  }

  function renderAll() {
    renderHeader();
    renderStepper();
    renderLessonPane();
    renderStagePane();
    applyPaneVisibility();
  }

  root.querySelectorAll("[data-route-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.getAttribute("data-route-opt");
      if (val === "standard" || val === "hacker") setMode(val);
    });
  });

  root.querySelectorAll("[data-ws-right-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rightPaneMode = btn.getAttribute("data-ws-right-tab") === "project" ? "project" : "stage";
      renderStagePane();
    });
  });

  root.querySelectorAll("[data-ws-mobile-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.getAttribute("data-ws-mobile-tab");
      mobilePane = tab;
      if (tab === "project") {
        rightPaneMode = "project";
        renderStagePane();
      } else if (tab === "lab") {
        rightPaneMode = "stage";
        renderStagePane();
      }
      applyPaneVisibility();
    });
  });

  const initialStore = readStore();
  const initialCh = ensureChapterState(initialStore);
  const mode = getMode();
  if (location.hash === "#laboratorio") {
    const labIdx = chapter.lessons.findIndex((l) => ["terminal-sandbox", "mission-3d"].includes(l.stage.kind));
    if (labIdx >= 0 && (mode === "hacker" || isLessonUnlocked(chapter.lessons, labIdx, initialCh.checkpoints, mode))) {
      activeLessonIdx = labIdx;
      mobilePane = "lab";
    }
  } else if (initialCh.activeLessonId) {
    const savedIdx = chapter.lessons.findIndex((l) => l.id === initialCh.activeLessonId);
    if (savedIdx >= 0 && isLessonUnlocked(chapter.lessons, savedIdx, initialCh.checkpoints, mode)) {
      activeLessonIdx = savedIdx;
    }
  }

  renderAll();
}

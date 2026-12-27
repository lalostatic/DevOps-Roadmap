import { appendFormattedText } from "./inline-format.mjs";
import { playTone } from "./feedback-fx.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

const THEME_ACCENTS = {
  git: "#e63946",
  code: "#2b8cbe",
  linux: "#d97706",
  network: "#0ea5e9",
  server: "#10b981",
  containers: "#06b6d4",
  orchestration: "#2563eb",
  iac: "#14b8a6",
  cicd: "#f59e0b",
  observability: "#ec4899",
  cloud: "#38bdf8",
  workflow: "#84cc16",
  devsecops: "#f43f5e",
};

function makeSvgNode(doc, tag, attrs = {}) {
  const node = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function buildBitAvatar(doc, accent) {
  const svg = makeSvgNode(doc, "svg", {
    viewBox: "0 0 40 40",
    class: "bit-mini-svg",
    "aria-hidden": "true",
  });
  svg.append(
    makeSvgNode(doc, "circle", { cx: 20, cy: 20, r: 17, fill: "none", stroke: accent, "stroke-width": 1.6, class: "bit-halo-ring" }),
    makeSvgNode(doc, "polygon", { points: "20,6 31,14 27,29 13,29 9,14", fill: "#1e293b", stroke: accent, "stroke-width": 1.8 }),
    makeSvgNode(doc, "rect", { x: 13, y: 15, width: 14, height: 6, rx: 3, fill: "#38bdf8" }),
    makeSvgNode(doc, "circle", { cx: 17, cy: 18, r: 1.4, fill: "#0b1120" }),
    makeSvgNode(doc, "circle", { cx: 23, cy: 18, r: 1.4, fill: "#0b1120" }),
  );
  return svg;
}

function renderAnimatedAnalogyStage(doc, theme, steps, activeIdx, visitedSet) {
  const wrap = el(doc, "div", { className: "analogy-svg-stage" });
  const accent = THEME_ACCENTS[theme] || "#10b981";
  const count = Math.max(1, steps.length);
  const svg = makeSvgNode(doc, "svg", {
    viewBox: "0 0 640 132",
    class: "analogy-svg",
    role: "img",
    "aria-label": "Representación visual animada del flujo paso a paso",
  });

  const positions = steps.map((_, idx) => ({
    x: count === 1 ? 320 : 88 + (idx * (640 - 176)) / (count - 1),
    y: 62,
  }));

  // Track rails
  if (positions.length > 1) {
    const startX = positions[0].x;
    const endX = positions[positions.length - 1].x;
    svg.append(
      makeSvgNode(doc, "line", {
        x1: startX, y1: 62, x2: endX, y2: 62,
        class: "analogy-rail-base",
      }),
    );
    const activeX = positions[Math.min(activeIdx, positions.length - 1)].x;
    svg.append(
      makeSvgNode(doc, "line", {
        x1: startX, y1: 62, x2: activeX, y2: 62,
        stroke: accent,
        class: "analogy-rail-active",
      }),
    );
    const flowLine = makeSvgNode(doc, "line", {
      x1: startX, y1: 62, x2: endX, y2: 62,
      stroke: accent,
      class: "analogy-rail-pulse",
    });
    svg.append(flowLine);
  }

  // Interactive step nodes
  steps.forEach((item, idx) => {
    const { x, y } = positions[idx];
    const isActive = idx === activeIdx;
    const isDone = visitedSet.has(item.id);
    const g = makeSvgNode(doc, "g", {
      class: `analogy-svg-node${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`,
    });

    if (isActive) {
      g.append(
        makeSvgNode(doc, "circle", {
          cx: x, cy: y, r: 29,
          fill: "none", stroke: accent, "stroke-width": 2,
          class: "analogy-node-ripple",
        }),
      );
    }

    g.append(
      makeSvgNode(doc, "circle", {
        cx: x, cy: y, r: isActive ? 22 : 18,
        fill: isActive ? accent : isDone ? "color-mix(in oklab, var(--ok) 22%, var(--bg-elevated))" : "var(--bg-elevated)",
        stroke: isActive ? "#ffffff" : isDone ? "var(--ok)" : "var(--border-strong)",
        "stroke-width": isActive ? 2.5 : 1.8,
      }),
    );

    const numTxt = makeSvgNode(doc, "text", {
      x, y: y + 4,
      class: `analogy-svg-num${isActive ? " is-active" : ""}`,
    });
    numTxt.textContent = String(idx + 1);
    g.append(numTxt);

    const lbl = makeSvgNode(doc, "text", {
      x, y: 106,
      class: "analogy-svg-lbl",
    });
    const cleanLbl = item.label.replace(/^\d+\.\s*/, "");
    lbl.textContent = cleanLbl.length > 22 ? `${cleanLbl.slice(0, 20)}…` : cleanLbl;
    g.append(lbl);

    svg.append(g);
  });

  // Animated traveling Bit shuttle centered on active position
  const curPos = positions[Math.min(activeIdx, positions.length - 1)] || { x: 88, y: 62 };
  const shuttle = makeSvgNode(doc, "g", {
    class: "analogy-shuttle",
    style: `transform: translate(${curPos.x}px, 18px)`,
  });
  shuttle.append(
    makeSvgNode(doc, "polygon", {
      points: "0,-9 9,0 0,9 -9,0",
      fill: accent,
      stroke: "#ffffff",
      "stroke-width": 1.6,
    }),
  );
  svg.append(shuttle);

  wrap.append(svg);
  return wrap;
}

export function mountVisualAnalogy(container, stageData, { mode = "standard", onInteract = () => {} } = {}) {
  const doc = container.ownerDocument;
  let activeStepIndex = 0;
  let revealTerms = mode === "hacker";
  const visited = new Set([stageData.steps[0]?.id]);
  const isGitWorkshop = stageData.visualTheme === "git" || stageData.title?.includes("Relojería") || stageData.title?.includes("Mesa, la Bandeja");
  const accent = THEME_ACCENTS[stageData.visualTheme] || "#a20d27";

  function renderGitZones(step) {
    const board = el(doc, "div", { className: "analogy-zones" });
    const zones = [
      { id: "mesa", title: "1. Mesa de trabajo", term: "Working Tree", files: [] },
      { id: "bandeja", title: "2. Bandeja de envío", term: "Staging Area", files: [] },
      { id: "boveda", title: "3. Bóveda sellada", term: "Historial / Commit", files: [] },
    ];

    if (step.zone === "mesa") {
      zones[0].files.push({ name: "app.conf", state: "editado" }, { name: "notas.tmp", state: "borrador" });
    } else if (step.zone === "bandeja") {
      zones[0].files.push({ name: "notas.tmp", state: "se queda fuera" });
      zones[1].files.push({ name: "app.conf", state: "listo para foto" });
    } else if (step.zone === "boveda") {
      zones[0].files.push({ name: "notas.tmp", state: "sin guardar" });
      zones[2].files.push({ name: "Foto #c2 · app.conf", state: mode === "hacker" ? "sha:8f31a9 · tree" : "sellada" });
    } else {
      zones[0].files.push({ name: "notas.tmp", state: "sin guardar" });
      zones[2].files.push({ name: "main · Foto #c2", state: "estable" });
      zones[2].files.push({ name: "feat/puerto · Foto #c3", state: "línea paralela" });
    }

    zones.forEach((z) => {
      const active = z.id === step.zone || (step.zone === "rama" && z.id === "boveda");
      const card = el(doc, "article", { className: `analogy-zone${active ? " is-highlighted" : ""}` });
      const header = el(doc, "header", { className: "analogy-zone-head" });
      header.append(el(doc, "strong", {}, z.title));
      if (revealTerms) header.append(el(doc, "span", { className: "analogy-term-badge" }, z.term));
      const list = el(doc, "ul", { className: "analogy-file-list" });
      if (!z.files.length) {
        list.append(el(doc, "li", { className: "is-empty" }, "Vacío en este paso"));
      } else {
        z.files.forEach((f) => {
          const li = el(doc, "li", { className: "analogy-file-chip" });
          li.append(el(doc, "code", {}, f.name), el(doc, "span", {}, f.state));
          list.append(li);
        });
      }
      card.append(header, list);
      board.append(card);
    });
    return board;
  }

  function renderDomainStages(activeIdx) {
    const board = el(doc, "div", { className: "analogy-zones analogy-zones-4" });
    stageData.steps.forEach((item, idx) => {
      const isCurrent = idx === activeIdx;
      const isDone = visited.has(item.id);
      const card = el(doc, "article", {
        className: `analogy-zone${isCurrent ? " is-highlighted" : ""}${isDone && !isCurrent ? " is-explored" : ""}`,
      });
      const header = el(doc, "header", { className: "analogy-zone-head" });
      header.append(el(doc, "strong", {}, item.label));
      if (revealTerms) {
        const termBadge = el(doc, "span", { className: "analogy-term-badge" });
        appendFormattedText(termBadge, item.gitTerm);
        header.append(termBadge);
      }
      const list = el(doc, "ul", { className: "analogy-file-list" });
      const chip = el(doc, "li", { className: "analogy-file-chip" });
      chip.append(
        el(doc, "span", {}, item.actionLabel),
        el(doc, "strong", {}, isCurrent ? "● Activo ahora" : isDone ? "✓ Visto" : "Siguiente"),
      );
      list.append(chip);
      card.append(header, list);
      board.append(card);
    });
    return board;
  }

  function render() {
    container.replaceChildren();
    const wrap = el(doc, "div", { className: "analogy-lab fx-stage-enter" });

    const top = el(doc, "div", { className: "stage-head" });
    const heading = el(doc, "div");
    heading.append(
      el(doc, "p", { className: "stage-kicker" }, "Analogía visual interactiva"),
      el(doc, "h3", {}, stageData.title),
      el(doc, "p", { className: "stage-subtitle" }, stageData.subtitle),
    );
    const termLabelHide = isGitWorkshop ? "Ocultar jerga Git" : "Ocultar términos técnicos";
    const termLabelShow = isGitWorkshop ? "Revelar términos Git" : "Revelar términos técnicos";
    const termToggle = el(doc, "button", {
      type: "button",
      className: `btn btn-ghost stage-pill-btn${revealTerms ? " is-on" : ""}`,
      "aria-pressed": revealTerms ? "true" : "false",
    }, revealTerms ? termLabelHide : termLabelShow);
    termToggle.addEventListener("click", () => {
      revealTerms = !revealTerms;
      playTone("step");
      render();
    });
    top.append(heading, termToggle);

    const step = stageData.steps[activeStepIndex] || stageData.steps[0];
    const animStage = renderAnimatedAnalogyStage(doc, stageData.visualTheme, stageData.steps, activeStepIndex, visited);

    const controls = el(doc, "div", { className: "analogy-controls", role: "tablist", "aria-label": "Pasos de la analogía" });
    stageData.steps.forEach((item, idx) => {
      const btn = el(doc, "button", {
        type: "button",
        role: "tab",
        className: `analogy-step-btn${idx === activeStepIndex ? " is-active" : ""}${visited.has(item.id) ? " is-visited" : ""}`,
        "aria-selected": idx === activeStepIndex ? "true" : "false",
      }, item.actionLabel);
      btn.addEventListener("click", () => {
        activeStepIndex = idx;
        visited.add(item.id);
        playTone("step");
        onInteract(item.id, visited.size);
        render();
      });
      controls.append(btn);
    });

    const board = isGitWorkshop ? renderGitZones(step) : renderDomainStages(activeStepIndex);

    const explain = el(doc, "div", { className: "analogy-explain analogy-bit-bubble", "aria-live": "polite" });
    const bitRow = el(doc, "div", { className: "analogy-bit-row" });
    bitRow.append(buildBitAvatar(doc, accent));
    const bitBody = el(doc, "div");
    const analogyP = el(doc, "p");
    appendFormattedText(analogyP, step.analogyText);
    bitBody.append(
      el(doc, "p", { className: "analogy-explain-label" }, `Bit te lo explica · ${step.label}`),
      analogyP,
    );
    bitRow.append(bitBody);
    explain.append(bitRow);
    if (revealTerms) {
      const bridgeP = el(doc, "p", { className: "analogy-git-bridge" });
      appendFormattedText(bridgeP, `Nombre técnico real: ${step.gitTerm}`);
      explain.append(bridgeP);
    }
    if (isGitWorkshop && mode === "hacker" && step.zone === "boveda") {
      explain.append(
        el(doc, "pre", { className: "analogy-dag-dump" }, "commit c2 (parent: c1)\n  tree 4b825d -> blob app.conf\n  [notas.tmp no existe en el árbol]"),
      );
    }

    const footerNote = el(doc, "p", { className: "stage-meta" }, `Pasos explorados: ${visited.size} de ${stageData.steps.length}`);
    wrap.append(top, animStage, controls, board, explain, footerNote);
    container.append(wrap);
  }

  render();
  return {
    setMode(nextMode) {
      mode = nextMode;
      if (mode === "hacker") revealTerms = true;
      render();
    },
    destroy() {},
  };
}

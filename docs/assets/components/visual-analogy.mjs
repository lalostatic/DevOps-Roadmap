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

export function mountVisualAnalogy(container, stageData, { mode = "standard", onInteract = () => {} } = {}) {
  const doc = container.ownerDocument;
  let activeStepIndex = 0;
  let revealTerms = mode === "hacker";
  const visited = new Set([stageData.steps[0]?.id]);
  const isGitWorkshop = stageData.title?.includes("Relojería");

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
        className: `analogy-zone${isCurrent ? " is-highlighted" : ""}`,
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
        el(doc, "strong", {}, isCurrent ? "Activo ahora" : isDone ? "Explorado ✓" : "Pendiente"),
      );
      list.append(chip);
      card.append(header, list);
      board.append(card);
    });
    return board;
  }

  function render() {
    container.replaceChildren();
    const wrap = el(doc, "div", { className: "analogy-lab" });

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
      render();
    });
    top.append(heading, termToggle);

    const step = stageData.steps[activeStepIndex] || stageData.steps[0];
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
        onInteract(item.id, visited.size);
        render();
      });
      controls.append(btn);
    });

    const board = isGitWorkshop ? renderGitZones(step) : renderDomainStages(activeStepIndex);

    const explain = el(doc, "div", { className: "analogy-explain", "aria-live": "polite" });
    const analogyP = el(doc, "p");
    appendFormattedText(analogyP, step.analogyText);
    explain.append(
      el(doc, "p", { className: "analogy-explain-label" }, step.label),
      analogyP,
    );
    if (revealTerms) {
      const bridgeP = el(doc, "p", { className: "analogy-git-bridge" });
      appendFormattedText(bridgeP, `Equivalencia técnica: ${step.gitTerm}`);
      explain.append(bridgeP);
    }
    if (isGitWorkshop && mode === "hacker" && step.zone === "boveda") {
      explain.append(
        el(doc, "pre", { className: "analogy-dag-dump" }, "commit c2 (parent: c1)\n  tree 4b825d -> blob app.conf\n  [notas.tmp no existe en el árbol]"),
      );
    }

    const footerNote = el(doc, "p", { className: "stage-meta" }, `Pasos explorados: ${visited.size} de ${stageData.steps.length}`);
    wrap.append(top, controls, board, explain, footerNote);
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

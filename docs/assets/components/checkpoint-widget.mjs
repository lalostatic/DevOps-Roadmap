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

export function validateBlockBuilder(placedIds, expectedOrder) {
  if (!Array.isArray(placedIds) || !Array.isArray(expectedOrder)) return false;
  if (placedIds.length !== expectedOrder.length) return false;
  return expectedOrder.every((id, index) => placedIds[index] === id);
}

export function mountCheckpoint(container, checkpoint, {
  mode = "standard",
  solved = false,
  onPass = () => {},
  onFail = () => {},
} = {}) {
  const doc = container.ownerDocument;
  let isSolved = Boolean(solved);
  let selectedChoice = isSolved && checkpoint.kind === "single-choice" ? checkpoint.answer : null;
  let placedIds = isSolved && checkpoint.kind === "block-builder"
    ? [...checkpoint.expectedOrder]
    : [];
  let feedbackText = isSolved ? checkpoint.explain : "";
  let feedbackKind = isSolved ? "success" : "";

  function allBlocksForMode() {
    const base = [...(checkpoint.blocks || [])];
    const items = mode === "hacker"
      ? [...base, ...(checkpoint.distractors || [])]
      : base;
    // Deterministic interleaving so blocks are not already in solved order
    if (items.length <= 2) return [...items].reverse();
    return [items[2], items[0], ...items.slice(3), items[1]].filter(Boolean);
  }

  function renderSingleChoice(wrap) {
    const list = el(doc, "div", { className: "checkpoint-choices" });
    checkpoint.options.forEach((optText, index) => {
      const isAnswer = index === checkpoint.answer;
      const isChosen = selectedChoice === index;
      let stateClass = "";
      if (isSolved && isAnswer) stateClass = " is-ok";
      else if (isChosen && !isAnswer) stateClass = " is-bad";

      const btn = el(doc, "button", {
        type: "button",
        className: `checkpoint-choice${stateClass}`,
        disabled: isSolved ? "" : null,
      });
      appendFormattedText(btn, optText);
      btn.addEventListener("click", () => {
        if (isSolved) return;
        selectedChoice = index;
        if (isAnswer) {
          isSolved = true;
          feedbackKind = "success";
          feedbackText = checkpoint.explain;
          onPass();
        } else {
          feedbackKind = "error";
          feedbackText = mode === "hacker"
            ? "Incorrecto. Revisa el grafo de commits e inténtalo otra vez."
            : "Aún no. Piensa en qué resuelve ese paso antes de tocar la rama principal.";
          onFail();
        }
        render();
      });
      list.append(btn);
    });
    wrap.append(list);
  }

  function renderBlockBuilder(wrap) {
    const blockMap = new Map(
      [...(checkpoint.blocks || []), ...(checkpoint.distractors || [])].map((b) => [b.id, b]),
    );
    const poolBlocks = allBlocksForMode().filter((b) => !placedIds.includes(b.id));

    const dropzone = el(doc, "div", {
      className: `builder-dropzone${isSolved ? " is-solved" : ""}`,
      "aria-label": "Secuencia construida",
    });
    dropzone.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone.addEventListener("drop", (ev) => {
      ev.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (isSolved) return;
      const blockId = ev.dataTransfer?.getData("text/plain");
      if (blockId && blockMap.has(blockId) && !placedIds.includes(blockId)) {
        placedIds = [...placedIds, blockId];
        feedbackText = "";
        render();
      }
    });

    if (!placedIds.length) {
      dropzone.append(el(doc, "p", { className: "builder-placeholder" }, "Arrastra aquí los bloques en orden o haz clic sobre ellos para agregarlos."));
    } else {
      placedIds.forEach((id, idx) => {
        const block = blockMap.get(id);
        if (!block) return;
        const row = el(doc, "div", { className: "builder-placed-item" });
        const order = el(doc, "span", { className: "builder-index" }, `${idx + 1}.`);
        const code = el(doc, "code", {}, block.code);
        const actions = el(doc, "div", { className: "builder-item-actions" });

        if (!isSolved) {
          const up = el(doc, "button", { type: "button", className: "builder-mini-btn", "aria-label": `Subir bloque ${idx + 1}`, disabled: idx === 0 ? "" : null }, "↑");
          up.addEventListener("click", () => {
            if (idx === 0) return;
            const copy = [...placedIds];
            [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
            placedIds = copy;
            render();
          });
          const down = el(doc, "button", { type: "button", className: "builder-mini-btn", "aria-label": `Bajar bloque ${idx + 1}`, disabled: idx === placedIds.length - 1 ? "" : null }, "↓");
          down.addEventListener("click", () => {
            if (idx === placedIds.length - 1) return;
            const copy = [...placedIds];
            [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
            placedIds = copy;
            render();
          });
          const remove = el(doc, "button", { type: "button", className: "builder-mini-btn", "aria-label": `Quitar ${block.code}` }, "×");
          remove.addEventListener("click", () => {
            placedIds = placedIds.filter((item) => item !== id);
            feedbackText = "";
            render();
          });
          actions.append(up, down, remove);
        }
        row.append(order, code, actions);
        dropzone.append(row);
      });
    }

    const pool = el(doc, "div", { className: "builder-pool", "aria-label": "Bloques disponibles" });
    poolBlocks.forEach((block) => {
      const chip = el(doc, "button", {
        type: "button",
        className: "builder-chip",
        draggable: isSolved ? "false" : "true",
        disabled: isSolved ? "" : null,
      });
      chip.append(el(doc, "code", {}, block.code));
      chip.addEventListener("dragstart", (ev) => {
        ev.dataTransfer?.setData("text/plain", block.id);
      });
      chip.addEventListener("click", () => {
        if (isSolved || placedIds.includes(block.id)) return;
        placedIds = [...placedIds, block.id];
        feedbackText = "";
        render();
      });
      pool.append(chip);
    });

    const controls = el(doc, "div", { className: "builder-controls" });
    const verifyBtn = el(doc, "button", {
      type: "button",
      className: "btn",
      disabled: isSolved || !placedIds.length ? "" : null,
    }, isSolved ? "Secuencia validada ✓" : "Comprobar secuencia");
    verifyBtn.addEventListener("click", () => {
      if (isSolved) return;
      if (validateBlockBuilder(placedIds, checkpoint.expectedOrder)) {
        isSolved = true;
        feedbackKind = "success";
        feedbackText = checkpoint.explain;
        onPass();
      } else {
        feedbackKind = "error";
        const hasDistractor = (checkpoint.distractors || []).some((d) => placedIds.includes(d.id));
        feedbackText = hasDistractor
          ? "Detectado comando peligroso (`--force` a `main`). Quítalo y ordena el flujo seguro."
          : "El orden todavía no coincide con el flujo limpio: recuerda aislar la rama antes de preparar y confirmar.";
        onFail();
      }
      render();
    });

    const resetBtn = el(doc, "button", {
      type: "button",
      className: "btn btn-ghost",
      hidden: isSolved || !placedIds.length ? "" : null,
    }, "Limpiar");
    resetBtn.addEventListener("click", () => {
      placedIds = [];
      feedbackText = "";
      feedbackKind = "";
      render();
    });

    controls.append(verifyBtn, resetBtn);
    wrap.append(dropzone, pool, controls);
  }

  function render() {
    container.replaceChildren();
    const wrap = el(doc, "section", {
      className: `checkpoint-box${isSolved ? " is-passed" : ""}`,
      "aria-live": "polite",
    });
    const badgeText = isSolved ? "Checkpoint superado ✓" : "Checkpoint rápido para desbloquear";
    const promptEl = el(doc, "h4", { className: "checkpoint-prompt" });
    appendFormattedText(promptEl, checkpoint.prompt);
    wrap.append(
      el(doc, "p", { className: "checkpoint-kicker" }, badgeText),
      promptEl,
    );

    if (checkpoint.kind === "single-choice") renderSingleChoice(wrap);
    else if (checkpoint.kind === "block-builder") renderBlockBuilder(wrap);

    if (feedbackText) {
      const fb = el(doc, "p", {
        className: `checkpoint-feedback${feedbackKind ? ` is-${feedbackKind}` : ""}`,
      });
      appendFormattedText(fb, feedbackText);
      wrap.append(fb);
    }
    container.append(wrap);
  }

  render();
  return {
    setMode(nextMode) {
      mode = nextMode;
      render();
    },
    isSolved() {
      return isSolved;
    },
    destroy() {},
  };
}

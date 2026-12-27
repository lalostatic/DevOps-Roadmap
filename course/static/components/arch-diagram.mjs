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

export function mountArchDiagram(container, stageData, { mode = "standard", onInspect = () => {} } = {}) {
  const doc = container.ownerDocument;
  let selectedId = stageData.nodes[0]?.id;
  let failingId = null;
  const inspectedNodes = new Set([selectedId]);

  function getSelectedNode() {
    return stageData.nodes.find((n) => n.id === selectedId) || stageData.nodes[0];
  }

  function render() {
    container.replaceChildren();
    const wrap = el(doc, "div", { className: "arch-lab fx-stage-enter" });
    const selected = getSelectedNode();
    const failingNode = stageData.nodes.find((n) => n.id === failingId) || null;
    const cascadeSet = new Set(failingNode?.cascade || []);

    const head = el(doc, "div", { className: "stage-head" });
    const titles = el(doc, "div");
    const h3 = el(doc, "h3");
    appendFormattedText(h3, stageData.title);
    const subP = el(doc, "p", { className: "stage-subtitle" });
    appendFormattedText(subP, stageData.subtitle);
    titles.append(
      el(doc, "p", { className: "stage-kicker" }, failingId ? "Diagrama interactivo · Fallo simulado activo" : "Diagrama de arquitectura en vivo"),
      h3,
      subP,
    );
    const resetChaos = el(doc, "button", {
      type: "button",
      className: "btn btn-ghost stage-pill-btn",
      hidden: failingId ? null : "",
    }, "Restaurar sistema");
    resetChaos.addEventListener("click", () => {
      failingId = null;
      playTone("success");
      render();
    });
    head.append(titles, resetChaos);

    const canvasWrap = el(doc, "div", { className: "arch-canvas-wrap" });
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 672 190");
    svg.setAttribute("class", "arch-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", stageData.title);

    const defs = doc.createElementNS(SVG_NS, "defs");
    const marker = doc.createElementNS(SVG_NS, "marker");
    marker.setAttribute("id", "arch-arrow");
    marker.setAttribute("viewBox", "0 0 10 10");
    marker.setAttribute("refX", "8");
    marker.setAttribute("refY", "5");
    marker.setAttribute("markerWidth", "6");
    marker.setAttribute("markerHeight", "6");
    marker.setAttribute("orient", "auto-start-reverse");
    const arrowPath = doc.createElementNS(SVG_NS, "path");
    arrowPath.setAttribute("d", "M 0 1 L 10 5 L 0 9 z");
    arrowPath.setAttribute("fill", "currentColor");
    marker.append(arrowPath);
    defs.append(marker);
    svg.append(defs);

    const nodeMap = new Map(stageData.nodes.map((n) => [n.id, n]));
    stageData.edges.forEach(([fromId, toId], edgeIdx) => {
      const from = nodeMap.get(fromId);
      const to = nodeMap.get(toId);
      if (!from || !to) return;
      const impacted = Boolean(failingId && (fromId === failingId || cascadeSet.has(fromId)) && cascadeSet.has(toId));
      const blocked = Boolean(failingId && fromId === failingId && !impacted);
      const x1 = from.x + 54;
      const y1 = from.y;
      const x2 = to.x - 56;
      const y2 = to.y;
      const midX = (x1 + x2) / 2;
      const d = `M ${x1} ${y1} Q ${midX} ${y1 === y2 ? y1 - 14 : (y1 + y2) / 2}, ${x2} ${y2}`;

      const edgePath = doc.createElementNS(SVG_NS, "path");
      edgePath.setAttribute("d", d);
      edgePath.setAttribute("fill", "none");
      edgePath.setAttribute("marker-end", "url(#arch-arrow)");
      edgePath.setAttribute("class", `arch-edge${impacted ? " is-impacted" : " is-live"}`);
      svg.append(edgePath);

      if (!blocked) {
        const packet = doc.createElementNS(SVG_NS, "circle");
        packet.setAttribute("r", impacted ? "4.2" : "3.6");
        packet.setAttribute("class", `arch-packet${impacted ? " is-impacted" : ""}`);
        const motion = doc.createElementNS(SVG_NS, "animateMotion");
        motion.setAttribute("dur", impacted ? "1.05s" : `${1.8 + (edgeIdx % 2) * 0.4}s`);
        motion.setAttribute("repeatCount", "indefinite");
        motion.setAttribute("path", d);
        packet.append(motion);
        svg.append(packet);
      }
    });

    stageData.nodes.forEach((node) => {
      const isSelected = node.id === selected.id;
      const isFailing = node.id === failingId;
      const isCascade = cascadeSet.has(node.id);
      const group = doc.createElementNS(SVG_NS, "g");
      group.setAttribute("class", [
        "arch-node",
        isSelected ? "is-selected" : "",
        isFailing ? "is-failing" : "",
        isCascade ? "is-cascade" : "",
      ].filter(Boolean).join(" "));
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-pressed", isSelected ? "true" : "false");
      group.setAttribute("aria-label", `${node.label}: ${node.sublabel}`);

      const activate = () => {
        selectedId = node.id;
        inspectedNodes.add(node.id);
        playTone("step");
        onInspect(node.id, Boolean(failingId), inspectedNodes.size);
        render();
      };
      group.addEventListener("click", activate);
      group.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          activate();
        }
      });

      const rect = doc.createElementNS(SVG_NS, "rect");
      rect.setAttribute("x", String(node.x - 53));
      rect.setAttribute("y", String(node.y - 34));
      rect.setAttribute("width", "106");
      rect.setAttribute("height", "68");
      rect.setAttribute("rx", "11");
      group.append(rect);

      // Top status LED dot
      const led = doc.createElementNS(SVG_NS, "circle");
      led.setAttribute("cx", String(node.x + 41));
      led.setAttribute("cy", String(node.y - 23));
      led.setAttribute("r", "4");
      led.setAttribute("class", `arch-node-led${isFailing ? " is-failing" : isCascade ? " is-cascade" : ""}`);
      group.append(led);

      const title = doc.createElementNS(SVG_NS, "text");
      title.setAttribute("x", String(node.x));
      title.setAttribute("y", String(node.y - 5));
      title.setAttribute("class", "arch-node-title");
      title.textContent = node.label;
      group.append(title);

      const sub = doc.createElementNS(SVG_NS, "text");
      sub.setAttribute("x", String(node.x));
      sub.setAttribute("y", String(node.y + 14));
      sub.setAttribute("class", "arch-node-sub");
      sub.textContent = isFailing ? "FALLO ACTIVO" : isCascade ? "IMPACTO" : node.sublabel;
      group.append(sub);

      svg.append(group);
    });

    canvasWrap.append(svg);

    const inspector = el(doc, "section", { className: "arch-inspector", "aria-live": "polite" });
    const insTop = el(doc, "div", { className: "arch-inspector-top" });
    const insMeta = el(doc, "div");
    insMeta.append(
      el(doc, "span", { className: "arch-cmd-chip" }, selected.command),
      el(doc, "h4", {}, selected.label),
    );
    const isCurrentFailing = failingId === selected.id;
    const faultBtn = el(doc, "button", {
      type: "button",
      className: `btn ${isCurrentFailing ? "" : "btn-ghost"} arch-fault-btn`,
      "aria-pressed": isCurrentFailing ? "true" : "false",
    }, isCurrentFailing ? "Reparar este nodo" : "Simular fallo aquí");
    faultBtn.addEventListener("click", () => {
      failingId = isCurrentFailing ? null : selected.id;
      playTone(failingId ? "error" : "success");
      onInspect(selected.id, Boolean(failingId), inspectedNodes.size);
      render();
    });
    insTop.append(insMeta, faultBtn);

    const insBody = el(doc, "div", { className: "arch-inspector-body" });
    const normalCol = el(doc, "article", { className: `arch-state-box${!isCurrentFailing ? " is-active" : ""}` });
    const normalText = el(doc, "p");
    appendFormattedText(normalText, selected.normal);
    normalCol.append(el(doc, "p", { className: "arch-state-kicker" }, "Qué hace normalmente"), normalText);

    const failCol = el(doc, "article", { className: `arch-state-box is-danger${isCurrentFailing ? " is-active" : ""}` });
    const failKicker = el(doc, "p", { className: "arch-state-kicker" });
    appendFormattedText(failKicker, `Si falla · ${selected.failureTitle}`);
    const failText = el(doc, "p");
    appendFormattedText(failText, selected.failure);
    failCol.append(failKicker, failText);
    if (selected.cascade?.length) {
      const names = selected.cascade.map((id) => nodeMap.get(id)?.label || id).join(" → ");
      failCol.append(el(doc, "p", { className: "arch-cascade-note" }, `Efecto dominó: ${names}`));
    }
    insBody.append(normalCol, failCol);

    if (mode === "hacker") {
      insBody.append(
        el(doc, "p", { className: "arch-hacker-note" }, "Defensa en profundidad: ningún nodo local garantiza seguridad si el remoto acepta push directos a main sin checks."),
      );
    }

    inspector.append(insTop, insBody);
    const footer = el(doc, "p", { className: "stage-meta" }, `Nodos inspeccionados: ${inspectedNodes.size} de ${stageData.nodes.length}`);
    wrap.append(head, canvasWrap, inspector, footer);
    container.append(wrap);
  }

  render();
  return {
    setMode(nextMode) {
      mode = nextMode;
      render();
    },
    destroy() {},
  };
}

const SOUND_KEY = "devops-roadmap-2026-sound";
let sharedCtx = null;

export function isSoundEnabled() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function playTone(kind = "step") {
  if (typeof window === "undefined" || !isSoundEnabled()) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!sharedCtx) sharedCtx = new AC();
    if (sharedCtx.state === "suspended") sharedCtx.resume().catch(() => {});
    const t = sharedCtx.currentTime;
    const tone = (freq, type, start, dur, peak) => {
      const osc = sharedCtx.createOscillator();
      const gain = sharedCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(sharedCtx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === "success") {
      tone(523.25, "triangle", t, 0.12, 0.06);
      tone(659.25, "triangle", t + 0.08, 0.14, 0.06);
      tone(783.99, "sine", t + 0.16, 0.2, 0.05);
    } else if (kind === "error") {
      tone(220, "triangle", t, 0.14, 0.055);
      tone(174.61, "sine", t + 0.07, 0.18, 0.045);
    } else {
      tone(880, "sine", t, 0.05, 0.032);
    }
  } catch {
    // Ignore blocked audio context before first gesture
  }
}

export function burstCelebration(hostEl, accent = "#10b981") {
  if (!hostEl || !hostEl.ownerDocument) return;
  const doc = hostEl.ownerDocument;
  const existing = hostEl.querySelector(".fx-celebration-layer");
  if (existing) existing.remove();

  const layer = doc.createElement("div");
  layer.className = "fx-celebration-layer";
  layer.setAttribute("aria-hidden", "true");

  const palette = [accent, "#38bdf8", "#f59e0b", "#10b981", "#fb7185"];
  const count = 14;
  for (let i = 0; i < count; i += 1) {
    const spark = doc.createElement("span");
    spark.className = "fx-spark";
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.2;
    const dist = 34 + (i % 3) * 18;
    spark.style.setProperty("--fx-dx", `${Math.round(Math.cos(angle) * dist)}px`);
    spark.style.setProperty("--fx-dy", `${Math.round(Math.sin(angle) * dist)}px`);
    spark.style.setProperty("--fx-color", palette[i % palette.length]);
    spark.style.setProperty("--fx-delay", `${(i % 4) * 25}ms`);
    layer.append(spark);
  }

  hostEl.style.position = hostEl.style.position || "relative";
  hostEl.append(layer);
  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      if (layer.parentNode) layer.remove();
    }, 950);
  }
}

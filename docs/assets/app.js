const STORE_KEY = "devops-roadmap-2026";
const SOUND_KEY = STORE_KEY + "-sound";
const LAB_WEEK_IDS = new Set(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13"]);
const LAB_ID_BY_WEEK = {
  "01": "git",
  "02": "code",
  "03": "linux",
  "04": "network",
  "05": "server",
  "06": "containers",
  "07": "orchestration",
  "08": "iac",
  "09": "cicd",
  "10": "observability",
  "11": "cloud",
  "12": "workflow",
  "13": "devsecops",
};
const LAB_CHAPTER_ID_BY_WEEK = {
  "01": "01-git",
  "02": "02-lenguaje",
  "03": "03-linux",
  "04": "04-redes",
  "05": "05-servidores",
  "06": "06-contenedores",
  "07": "07-kubernetes",
  "08": "08-iac",
  "09": "09-cicd",
  "10": "10-observabilidad",
  "11": "11-cloud",
  "12": "12-ingenieria",
  "13": "13-devsecops",
};
const LAB_MISSION_COUNT_BY_WEEK = {
  "01": 4,
  "02": 3,
  "03": 3,
  "04": 3,
  "05": 3,
  "06": 3,
  "07": 3,
  "08": 3,
  "09": 3,
  "10": 3,
  "11": 3,
  "12": 3,
  "13": 3,
};
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30];
const LAB_SKILLS = {
  "01": "Historial Git y ramas",
  "02": "Automatización JavaScript y pruebas",
  "03": "Linux, VFS y scripting",
  "04": "DNS, firewall y TLS",
  "05": "Reverse proxy y operación de servidores",
  "06": "Dockerfile seguro y eficiente",
  "07": "Probes y recursos de Kubernetes",
  "08": "Plan y gestión de drift IaC",
  "09": "Pipeline CI/CD y secretos",
  "10": "Diagnóstico con métricas y logs",
  "11": "IAM, red y cifrado Cloud",
  "12": "WIP, revisión y Definition of Done",
  "13": "Auditoría DevSecOps",
};

const REVIEW_CONCEPTS = {
  "git:command": ["Grafo Git", "¿Qué debe tener el commit final para conservar ambas historias?", "Un commit de merge con dos padres; usa `git merge --no-ff` si Git haría fast-forward.", "semana-01.html#laboratorio"],
  "git:optimization": ["Optimizar Git", "¿Cómo integras una rama con cuatro acciones o menos?", "Crea la rama, confirma el cambio, vuelve a main y fusiona con --no-ff.", "semana-01.html#laboratorio"],
  "code:worker": ["Web Worker", "¿Por qué las pruebas del script corren en un worker?", "El cálculo queda fuera del hilo de UI y se puede detener si excede el tiempo límite.", "semana-02.html#laboratorio"],
  "code:runtime": ["Automatización JS", "¿Qué estructura devuelve findDown?", "Una lista con los nombres de servidores cuyo status es down.", "semana-02.html#laboratorio"],
  "code:timeout": ["Límite de ejecución", "¿Qué hacer ante un script que excede el tiempo?", "Detener el worker y acotar el trabajo para que no bloquee la interfaz.", "semana-02.html#laboratorio"],
  "code:assertion": ["Pruebas unitarias", "¿Qué compara una aserción de automatización?", "El resultado de la función con el valor esperado para entradas conocidas.", "semana-02.html#laboratorio"],
  "code:syntax": ["Sintaxis JS", "¿Cómo diagnosticar un error de parseo?", "Revisa llaves, paréntesis y la forma de la función antes de ejecutar el test.", "semana-02.html#laboratorio"],
  "linux:command": ["Shell Linux", "¿Cómo guardas solo errores de un log en otro archivo?", "`cat archivo.log | grep ERROR > /tmp/errores.txt`.", "semana-03.html#laboratorio"],
  "network:dns": ["DNS", "¿Qué revisar primero si el nombre resuelve a una IP antigua?", "El registro DNS y el TTL; confirma que el destino coincide con el servicio actual.", "semana-04.html#laboratorio"],
  "network:firewall": ["Firewall", "¿Qué regla mínima permite HTTPS?", "Permitir el puerto 443 al destino requerido, no abrir todos los puertos.", "semana-04.html#laboratorio"],
  "network:tls": ["TLS", "¿Qué condiciones debe cumplir el certificado?", "Debe estar vigente y su SAN/CN debe coincidir con el hostname solicitado.", "semana-04.html#laboratorio"],
  "server:proxy": ["Reverse proxy", "¿Qué origina un 502 con upstream connection refused?", "El proxy llega al host pero el backend está detenido o escucha en otro puerto.", "semana-05.html#laboratorio"],
  "server:host": ["Headers HTTP", "¿Por qué preservar el header Host?", "El backend puede usarlo para enrutar o validar el hostname original.", "semana-05.html#laboratorio"],
  "server:app": ["Salud del servidor", "¿Qué confirma que el flujo volvió a la app?", "El backend escucha en su puerto y el proxy recibe una respuesta HTTP 200.", "semana-05.html#laboratorio"],
  "containers:base": ["Dockerfile", "¿Por qué fijar una imagen base ligera?", "Evita cambios impredecibles de latest y reduce superficie/tamaño de la imagen.", "semana-06.html#laboratorio"],
  "containers:copy": ["Ownership del contenedor", "¿Cómo evitas copiar archivos como root?", "Usa `COPY --chown=usuario:grupo` en el Dockerfile.", "semana-06.html#laboratorio"],
  "containers:user": ["Usuario no-root", "¿Qué instrucción evita ejecutar la app como root?", "Define `USER` con una cuenta sin privilegios antes del CMD.", "semana-06.html#laboratorio"],
  "containers:layers": ["Capas Docker", "¿Cómo reduces capas innecesarias?", "Combina operaciones relacionadas en un RUN y conserva instrucciones claras.", "semana-06.html#laboratorio"],
  "orchestration:replicas": ["Kubernetes", "¿Dónde declaras el número deseado de pods?", "En `spec.replicas` del Deployment.", "semana-07.html#laboratorio"],
  "orchestration:request": ["Recursos Kubernetes", "¿Qué representa memory request?", "La memoria que el scheduler reserva como base para ubicar el contenedor.", "semana-07.html#laboratorio"],
  "orchestration:limit": ["OOMKilled", "¿Qué indica un memory limit demasiado bajo?", "El kernel puede terminar el contenedor por OOM; ajusta límites según consumo medido.", "semana-07.html#laboratorio"],
  "orchestration:readiness": ["Readiness probe", "¿Qué controla readinessProbe?", "Si el pod recibe tráfico; no equivale a liveness ni reinicia por sí sola.", "semana-07.html#laboratorio"],
  "iac:plan-invalid": ["Terraform plan", "¿Qué haces antes de aplicar infraestructura?", "Valida la configuración y revisa el diff completo del plan.", "semana-08.html#laboratorio"],
  "iac:no-drift": ["IaC drift", "¿Qué significa un plan sin drift?", "El estado real ya coincide con lo deseado; un apply no debería mutar recursos.", "semana-08.html#laboratorio"],
  "iac:apply-without-plan": ["IaC apply", "¿Por qué revisar el plan antes de apply?", "Plan muestra los cambios; apply muta recursos y debe seguir a una revisión.", "semana-08.html#laboratorio"],
  "cicd:lint": ["Pipeline · lint", "¿Qué valida lint antes de construir?", "Formato y reglas estáticas para fallar pronto con feedback claro.", "semana-09.html#laboratorio"],
  "cicd:build": ["Pipeline · build", "¿Qué debe producir build?", "Un artefacto reproducible que después se prueba y despliega.", "semana-09.html#laboratorio"],
  "cicd:test": ["Pipeline · test", "¿Por qué test precede a deploy?", "Evita publicar un cambio que no cumple las pruebas automáticas.", "semana-09.html#laboratorio"],
  "cicd:deploy": ["Secretos en CI", "¿Cómo pasa un token a un job de CI?", "Como secreto del entorno/CI; nunca hardcodeado en el YAML.", "semana-09.html#laboratorio"],
  "observability:diagnosis": ["Observabilidad", "¿Qué aporta correlacionar métricas y logs?", "Las métricas detectan el síntoma; los logs ayudan a localizar la causa.", "semana-10.html#laboratorio"],
  "observability:service": ["Latencia p99", "¿Cómo identificar el servicio causante del p99 alto?", "Cruza el dashboard por servicio y confirma con trazas o logs.", "semana-10.html#laboratorio"],
  "observability:evidence": ["Diagnóstico con evidencia", "¿Por qué inspeccionar antes de mitigar?", "Una señal concreta evita cambios a ciegas y ayuda a elegir una mitigación causal.", "semana-10.html#laboratorio"],
  "observability:mitigation": ["Pool de conexiones", "¿Qué indica `db_pool exhausted`?", "La app agota conexiones disponibles; valida límites y amplía el pool con criterio.", "semana-10.html#laboratorio"],
  "cloud:plan-invalid": ["Cloud drift", "¿Qué revisar antes de aplicar un plan cloud?", "IAM, exposición de red, cifrado y el alcance exacto del diff.", "semana-11.html#laboratorio"],
  "cloud:no-drift": ["Cloud drift", "¿Qué implica un plan sin cambios?", "El estado real ya coincide con la configuración declarada.", "semana-11.html#laboratorio"],
  "cloud:apply-without-plan": ["Cloud apply", "¿Qué debes revisar antes de mutar recursos?", "El plan, permisos IAM y el acceso de red resultante.", "semana-11.html#laboratorio"],
  "workflow:definition-of-done": ["Definition of Done", "¿Qué criterios cierran un PR?", "Pruebas verdes, revisión completada y pipeline aprobado.", "semana-12.html#laboratorio"],
  "devsecops:secret": ["Secretos", "¿Basta con borrar un token del último commit?", "No: rótalo/revócalo y sácalo del repositorio e historial según el incidente.", "semana-13.html#laboratorio"],
  "devsecops:dependency": ["Dependencias", "¿Cómo remediar una dependencia vulnerable?", "Actualiza a una versión parcheada y vuelve a correr el escáner y pruebas.", "semana-13.html#laboratorio"],
  "devsecops:permissions": ["Mínimo privilegio", "¿Por qué ejecutar contenedores sin root?", "Limita el impacto si la aplicación o una dependencia se compromete.", "semana-13.html#laboratorio"],
};

const defaultState = () => ({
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
});

function loadState() {
  try {
    const stored = localStorage.getItem(STORE_KEY);
    if (stored) return { ...defaultState(), ...JSON.parse(stored), version: 3 };
    const legacy = sessionStorage.getItem(STORE_KEY);
    if (legacy) {
      const migrated = { ...defaultState(), ...JSON.parse(legacy), version: 3 };
      localStorage.setItem(STORE_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return defaultState();
  } catch (error) {
    console.error("No se pudo leer o migrar el progreso guardado.", error);
    return defaultState();
  }
}

function saveState(state) {
  state.version = 3;
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event("progress-change"));
}

const THEME_KEY = "devops-roadmap-theme";

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.setAttribute("aria-pressed", isDark ? "true" : "false");
    button.setAttribute("aria-label", isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
  });
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.content = isDark ? "#0b0f14" : "#f6f7f9";
}

function bindThemeToggle() {
  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;

  button.addEventListener("click", () => {
    const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      console.error("No se pudo guardar la preferencia de tema.", error);
    }
  });

  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  systemTheme.addEventListener("change", (event) => {
    try {
      if (!localStorage.getItem(THEME_KEY)) applyTheme(event.matches ? "dark" : "light");
    } catch (error) {
      console.error("No se pudo leer la preferencia de tema guardada.", error);
      applyTheme(event.matches ? "dark" : "light");
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== THEME_KEY) return;
    if (event.newValue === "light" || event.newValue === "dark") {
      applyTheme(event.newValue);
    } else if (event.newValue === null) {
      applyTheme(systemTheme.matches ? "dark" : "light");
    }
  });
}

const Sfx = {
  enabled: localStorage.getItem(SOUND_KEY) !== "off",
  ctx: null,
  noise: null,
  lastTap: 0,
  ensure() {
    if (!this.enabled) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) this.ctx = new AC();
    if (this.ctx.state === "suspended") this.ctx.resume();
    if (!this.noise && this.ctx) {
      const n = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {
        last = last * 0.92 + (Math.random() * 2 - 1) * 0.08;
        d[i] = last + (Math.random() * 2 - 1) * 0.18;
      }
      this.noise = buf;
    }
    return this.ctx;
  },
  master(ctx, t, dur, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(ctx.destination);
    return g;
  },
  rustle(ctx, opts) {
    const t = ctx.currentTime;
    const dur = opts.dur || 0.28;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(opts.from || 1900, t);
    bp.frequency.exponentialRampToValueAtTime(opts.to || 720, t + dur);
    bp.Q.value = opts.q || 0.75;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 380;
    const g = this.master(ctx, t, dur, opts.peak || 0.16);
    src.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    src.start(t);
    src.stop(t + dur + 0.02);
  },
  tone(ctx, freq, type, start, dur, peak) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(start);
    o.stop(start + dur + 0.02);
  },
  play(name, extra) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (name === "page") {
      this.rustle(ctx, extra < 0
        ? { from: 1100, to: 1600, dur: 0.16, peak: 0.12, q: 0.65 }
        : { from: 2100, to: 680, dur: 0.18, peak: 0.13, q: 0.7 });
      this.tone(ctx, extra < 0 ? 210 : 240, "triangle", t, 0.04, 0.025);
    } else if (name === "flip") {
      this.rustle(ctx, { from: 2800, to: 900, dur: 0.12, peak: 0.11, q: 1.1 });
    } else if (name === "select") {
      const now = performance.now();
      if (now - this.lastTap < 70) return;
      this.lastTap = now;
      this.tone(ctx, 1480, "sine", t, 0.04, 0.05);
      this.tone(ctx, 320, "triangle", t, 0.06, 0.028);
    } else if (name === "ok") {
      this.tone(ctx, 523.25, "triangle", t, 0.12, 0.07);
      this.tone(ctx, 659.25, "triangle", t + 0.09, 0.18, 0.06);
    } else if (name === "bad") {
      this.tone(ctx, 196, "triangle", t, 0.16, 0.07);
      this.tone(ctx, 185, "sine", t + 0.02, 0.18, 0.04);
    } else if (name === "open") {
      this.rustle(ctx, { from: 400, to: 1400, dur: 0.22, peak: 0.1, q: 0.5 });
    } else if (name === "close") {
      this.rustle(ctx, { from: 1400, to: 360, dur: 0.18, peak: 0.09, q: 0.5 });
    }
  },
  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    document.querySelectorAll("[data-sound-toggle]").forEach((b) => {
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("is-muted", !on);
    });
    if (on) this.play("select");
  },
};

function bindSound() {
  document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", Sfx.enabled ? "true" : "false");
    btn.classList.toggle("is-muted", !Sfx.enabled);
    btn.addEventListener("click", () => Sfx.setEnabled(!Sfx.enabled));
  });
  const unlock = () => Sfx.ensure();
  document.addEventListener("pointerdown", unlock, { once: true });
  document.addEventListener("keydown", unlock, { once: true });
}

function pageOrder() {
  return [
    "index.html",
    "temario.html",
    "metodo.html",
    ...Array.from({ length: 13 }, (_, i) => `semana-${String(i + 1).padStart(2, "0")}.html`),
    "repaso.html",
    "proyecto.html",
  ];
}

function navDirFor(href) {
  const cur = (location.pathname.split("/").pop() || "index.html").split("#")[0];
  const dest = (href || "").split("/").pop().split("#")[0];
  const order = pageOrder();
  const a = order.indexOf(cur);
  const b = order.indexOf(dest);
  if (a >= 0 && b >= 0 && b < a) return -1;
  return 1;
}

function goTo(href, dir) {
  if (goTo.busy) return;
  goTo.busy = true;
  const d = dir ?? navDirFor(href);
  Sfx.play("page", d);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    location.href = href;
    return;
  }
  document.documentElement.classList.remove("is-leaving", "is-leaving-back");
  document.documentElement.classList.add(d < 0 ? "is-leaving-back" : "is-leaving");
  window.setTimeout(() => {
    location.href = href;
  }, 90);
}

function bindPageTransitions() {
  document.documentElement.classList.add("is-entered");
  window.addEventListener("pageshow", () => {
    document.documentElement.classList.remove("is-leaving", "is-leaving-back");
  });
  document.addEventListener("click", (ev) => {
    if (ev.defaultPrevented) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
    const a = ev.target.closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:")) return;
    if (a.target === "_blank" || a.hasAttribute("download")) return;
    if (/^https?:/i.test(href) && !href.includes(location.host)) return;
    const dest = href.split("#")[0];
    const here = location.pathname.split("/").pop() || "index.html";
    if (dest && dest !== here) {
      ev.preventDefault();
      goTo(href);
    }
  });
}

function weekState(id) {
  const s = loadState();
  if (!s.weeks[id]) {
    s.weeks[id] = { lecture: false, shorts: false, pset: [], quiz: 0, quizDone: false };
    saveState(s);
  }
  return s;
}

function percentFor(id, meta, s = loadState()) {
  const ch = s.chapters?.[id];
  if (ch && LAB_WEEK_IDS.has(id)) {
    const cpDone = Object.values(ch.checkpoints || {}).filter(Boolean).length;
    const totalCp = id === "01" ? 5 : 4;
    const cpScore = Math.round((Math.min(totalCp, cpDone) / totalCp) * 45);
    const lab = s.labs?.[LAB_ID_BY_WEEK[id]];
    const completed = s.labMissions?.[LAB_CHAPTER_ID_BY_WEEK[id]];
    const totalMissions = LAB_MISSION_COUNT_BY_WEEK[id] || 3;
    const missionRatio = lab?.solved
      ? 1
      : Math.min(1, (Array.isArray(completed) ? completed.length : 0) / totalMissions);
    if (id === "01") {
      const troubleScore = ch.troubleshootSolved ? 20 : 0;
      return Math.min(100, cpScore + Math.round(missionRatio * 35) + troubleScore);
    }
    return Math.min(100, cpScore + Math.round(missionRatio * 55));
  }
  const w = s.weeks[id] || {};
  let score = 0;
  if (w.lecture) score += 25;
  if (w.shorts) score += 15;
  if (w.quizDone) score += 25;
  const tasks = meta?.tasks || 4;
  const done = (w.pset || []).filter(Boolean).length;
  score += Math.round((done / tasks) * 35);
  if (LAB_WEEK_IDS.has(id)) {
    const lab = s.labs?.[LAB_ID_BY_WEEK[id]];
    const completed = s.labMissions?.[LAB_CHAPTER_ID_BY_WEEK[id]];
    const missionRatio = lab?.solved
      ? 1
      : Math.min(1, (Array.isArray(completed) ? completed.length : 0) / LAB_MISSION_COUNT_BY_WEEK[id]);
    score = Math.round(score * 0.8) + Math.round(missionRatio * 20);
  }
  return Math.min(100, score);
}

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
}

function applyIndexFilter(root) {
  const input = root.querySelector("[data-index-q]");
  const q = (input?.value || "").trim().toLowerCase();
  const tabBtn = root.querySelector("[data-index-tab].is-on");
  const tab = tabBtn?.getAttribute("data-index-tab") || "todo";
  let n = 0;
  root.querySelectorAll("[data-index-item]").forEach((el) => {
    const hay = (el.getAttribute("data-hay") || el.textContent).toLowerCase();
    const kind = el.getAttribute("data-index-kind") || "";
    const matchQ = !q || hay.includes(q);
    const matchTab = tab === "todo" || !kind || kind === tab;
    const show = matchQ && matchTab;
    el.hidden = !show;
    if (show) n += 1;
  });
  root.querySelectorAll("[data-index-section]").forEach((sec) => {
    const kind = sec.getAttribute("data-index-section");
    const any = [...sec.querySelectorAll("[data-index-item]")].some((el) => !el.hidden);
    const matchTab = tab === "todo" || kind === tab;
    sec.hidden = !(any && matchTab);
  });
  const empty = root.querySelector("[data-index-empty]");
  if (empty) empty.hidden = n > 0;
  const count = root.querySelector("[data-index-count]");
  if (count) {
    count.textContent = q ? (n ? n + " coincidencias" : "") : "";
  }
}

function bindIndex() {
  const overlay = document.getElementById("indice");
  const openBtn = document.querySelector("[data-index-open]");
  const close = () => {
    if (!overlay) return;
    if (!overlay.hidden) Sfx.play("close");
    overlay.hidden = true;
    document.body.style.overflow = "";
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
  };
  const open = () => {
    if (!overlay) return;
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
    if (openBtn) openBtn.setAttribute("aria-expanded", "true");
    Sfx.play("open");
    const q = overlay.querySelector("[data-index-q]");
    q?.focus({ preventScroll: true });
    applyIndexFilter(overlay);
  };
  openBtn?.addEventListener("click", () => {
    if (!overlay) return;
    if (overlay.hidden) open();
    else close();
  });
  overlay?.querySelectorAll("[data-index-close]").forEach((b) => b.addEventListener("click", close));
  overlay?.addEventListener("click", (ev) => {
    if (ev.target === overlay) close();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && overlay && !overlay.hidden) {
      close();
      return;
    }
    if (isTypingTarget(ev.target)) return;
    if (ev.key === "/" || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k")) {
      ev.preventDefault();
      open();
    }
  });

  document.querySelectorAll(".index-overlay, main").forEach((root) => {
    root.querySelectorAll("[data-index-q]").forEach((input) => {
      input.addEventListener("input", () => applyIndexFilter(root));
    });
    root.querySelectorAll("[data-index-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        Sfx.play("select");
        root.querySelectorAll("[data-index-tab]").forEach((t) => {
          const on = t === btn;
          t.classList.toggle("is-on", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        applyIndexFilter(root);
      });
    });
    if (root.querySelector("[data-index-q], [data-index-tab]")) applyIndexFilter(root);
  });
}

function setNav() {
  const here = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav a").forEach((a) => {
    const href = a.getAttribute("href");
    if (href === here || (here === "" && href === "index.html")) a.classList.add("is-active");
  });
  bindIndex();
}

function paintHomeProgress() {
  const state = loadState();
  document.querySelectorAll("[data-week-progress]").forEach((el) => {
    const id = el.getAttribute("data-week-progress");
    const tasks = Number(el.getAttribute("data-tasks") || 4);
    const p = percentFor(id, { tasks }, state);
    const bar = el.querySelector("i");
    if (bar) bar.style.width = p + "%";
    const label = el.querySelector("[data-pct]");
    if (label) label.textContent = p + "%";
    const lab = state.labs?.[LAB_ID_BY_WEEK[id]];
    const labDone = Boolean(lab?.solved);
    const mapItem = el.closest(".spine-item");
    if (mapItem) {
      mapItem.classList.toggle("is-lab-complete", labDone);
      mapItem.dataset.labComplete = labDone ? "true" : "false";
    }
    const weekCard = el.closest(".week-card");
    if (weekCard) {
      weekCard.classList.toggle("is-lab-complete", labDone);
      weekCard.dataset.labComplete = labDone ? "true" : "false";
      const marker = weekCard.querySelector("[data-lab-status]");
      if (marker) marker.textContent = labDone ? "Reto resuelto" : "Reto pendiente";
    }
  });
  const total = document.querySelector("[data-total-progress]");
  if (total) {
    const cards = [...document.querySelectorAll("[data-week-progress]")];
    const seen = new Set();
    const vals = [];
    cards.forEach((el) => {
      const id = el.getAttribute("data-week-progress");
      if (!id || seen.has(id)) return;
      seen.add(id);
      vals.push(percentFor(id, { tasks: Number(el.getAttribute("data-tasks") || 4) }, state));
    });
    const avg = vals.length ? Math.round(vals.reduce((n, v) => n + v, 0) / vals.length) : 0;
    total.textContent = avg + "%";
  }
}

function bindComfort() {
  const s = loadState();
  document.querySelectorAll("[data-comfort]").forEach((btn) => {
    if (s.comfort && btn.getAttribute("data-comfort") === s.comfort) btn.classList.add("is-on");
    btn.addEventListener("click", () => {
      const next = loadState();
      next.comfort = btn.getAttribute("data-comfort");
      saveState(next);
      Sfx.play("select");
      document.querySelectorAll("[data-comfort]").forEach((b) => b.classList.toggle("is-on", b === btn));
    });
  });
}

function bindLabs() {
  document.querySelectorAll("[data-lab-open]").forEach((button) => {
    button.addEventListener("click", async () => {
      const root = button.closest("[data-lab]");
      if (!root || root.dataset.loaded === "true") return;
      button.disabled = true;
      const status = root.querySelector("[data-lab-load-status]");
      if (status) status.textContent = "Preparando el laboratorio…";
      try {
        const { openLab } = await import("./labs/lab-engine.js");
        await openLab(root);
        root.dataset.loaded = "true";
        if (status) status.textContent = "";
      } catch (error) {
        console.error(`No se pudo cargar el laboratorio ${root.dataset.lab}.`, error);
        button.disabled = false;
        if (status) status.textContent = "No se pudo cargar el laboratorio. Recarga la página para volver a intentarlo.";
      }
    });
  });
}

function bindWeek() {
  const root = document.querySelector("[data-week]");
  if (!root) return;
  const id = root.getAttribute("data-week");
  const s = weekState(id);
  const w = s.weeks[id];

  const lecture = document.querySelector("[data-mark=lecture]");
  const shorts = document.querySelector("[data-mark=shorts]");
  if (lecture) {
    lecture.checked = !!w.lecture;
    lecture.addEventListener("change", () => {
      const st = loadState();
      st.weeks[id] = st.weeks[id] || {};
      st.weeks[id].lecture = lecture.checked;
      saveState(st);
      paintWeekBar(id);
    });
  }
  if (shorts) {
    shorts.checked = !!w.shorts;
    shorts.addEventListener("change", () => {
      const st = loadState();
      st.weeks[id] = st.weeks[id] || {};
      st.weeks[id].shorts = shorts.checked;
      saveState(st);
      paintWeekBar(id);
    });
  }

  document.querySelectorAll("[data-task]").forEach((box) => {
    const i = Number(box.getAttribute("data-task"));
    box.checked = !!(w.pset || [])[i];
    box.addEventListener("change", () => {
      const st = loadState();
      st.weeks[id] = st.weeks[id] || { pset: [] };
      st.weeks[id].pset = st.weeks[id].pset || [];
      st.weeks[id].pset[i] = box.checked;
      saveState(st);
      paintWeekBar(id);
    });
  });

  document.querySelectorAll("[data-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      const name = tab.getAttribute("data-tab");
      document.querySelectorAll("[data-tab]").forEach((t) => t.classList.toggle("is-on", t === tab));
      document.querySelectorAll("[data-pane]").forEach((p) => {
        p.hidden = p.getAttribute("data-pane") !== name;
      });
    });
  });

  const comfort = loadState().comfort;
  if (comfort === "hacker") {
    const hacker = document.querySelector('[data-tab="hacker"]');
    if (hacker) hacker.click();
  }

  bindQuiz(id);
  bindFeynman(id);
  bindFlash(id);
  bindDrills(id);
  paintWeekBar(id);
}

function paintWeekBar(id) {
  const el = document.querySelector("[data-week-bar]");
  if (!el) return;
  const tasks = document.querySelectorAll("[data-task]").length || 4;
  const p = percentFor(id, { tasks });
  el.style.width = p + "%";
  const label = document.querySelector("[data-week-pct]");
  if (label) label.textContent = p + "% completado";
}

function bindQuiz(id) {
  document.querySelectorAll(".q-card").forEach((card, qi) => {
    const answer = Number(card.getAttribute("data-answer"));
    card.querySelectorAll(".choice").forEach((btn, i) => {
      btn.addEventListener("click", () => {
        if (card.dataset.locked) return;
        card.dataset.locked = "1";
        card.querySelectorAll(".choice").forEach((c, j) => {
          if (j === answer) c.classList.add("is-ok");
          if (j === i && i !== answer) c.classList.add("is-bad");
        });
        const explain = card.querySelector(".explain");
        if (explain) explain.hidden = false;
        const st = loadState();
        st.weeks[id] = st.weeks[id] || {};
        st.weeks[id].quiz = (st.weeks[id].quiz || 0) + (i === answer ? 1 : 0);
        const total = document.querySelectorAll(".q-card").length;
        if (qi === total - 1) st.weeks[id].quizDone = true;
        saveState(st);
        paintWeekBar(id);
        Sfx.play(i === answer ? "ok" : "bad");
      });
    });
  });
}

function bindFeynman(id) {
  const area = document.querySelector("[data-feynman]");
  if (!area) return;
  const st = loadState();
  area.value = st.feynman[id] || "";
  area.addEventListener("input", () => {
    const next = loadState();
    next.feynman[id] = area.value;
    saveState(next);
  });
  const hide = document.querySelector("[data-hide-lecture]");
  if (hide) {
    hide.addEventListener("click", () => {
      const lecture = document.querySelector("#conferencia .lecture");
      if (!lecture) return;
      lecture.hidden = !lecture.hidden;
      hide.textContent = lecture.hidden ? "Mostrar conferencia" : "Cerrar y enseñar";
    });
  }
}

function bindDrills(weekId) {
  document.querySelectorAll("[data-drill]").forEach((el, i) => {
    const key = `${weekId}:${el.getAttribute("data-drill") || i}`;
    const area = el.querySelector("[data-drill-note]");
    if (area) {
      const st = loadState();
      area.value = (st.drills || {})[key] || "";
      area.addEventListener("input", () => {
        const next = loadState();
        next.drills = next.drills || {};
        next.drills[key] = area.value;
        saveState(next);
      });
    }
  });
  document.querySelectorAll("[data-hint-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const box = btn.closest("[data-drill], .task, .help-block");
      const body = box?.querySelector(".hint-body");
      if (!body) return;
      const open = body.hasAttribute("hidden");
      if (open) body.removeAttribute("hidden");
      else body.setAttribute("hidden", "");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "Ocultar pista" : "Me atoré";
      Sfx.play(open ? "open" : "close");
    });
  });
}

function daysFromBox(box) {
  return [1, 3, 7, 14, 30][Math.max(0, Math.min(4, box - 1))] || 1;
}

function ensureCardRec(st, weekId, i) {
  st.cards[weekId] = st.cards[weekId] || {};
  if (!st.cards[weekId][i]) st.cards[weekId][i] = { box: 1, next: 0 };
  return st.cards[weekId][i];
}

function rateCard(weekId, i, ok) {
  const next = loadState();
  const rec = ensureCardRec(next, weekId, i);
  if (ok) {
    rec.box = Math.min(5, (rec.box || 1) + 1);
    rec.next = Date.now() + daysFromBox(rec.box) * 86400000;
  } else {
    rec.box = 1;
    rec.next = Date.now();
  }
  saveState(next);
  return rec;
}

function bindFlash(weekId) {
  const stage = document.querySelector("[data-flash]");
  if (!stage) return;
  const cards = JSON.parse(stage.getAttribute("data-cards") || "[]");
  if (!cards.length) return;
  const st = loadState();
  cards.forEach((_, i) => ensureCardRec(st, weekId, i));
  saveState(st);

  let i = 0;
  let last = -1;

  function dueList() {
    const now = Date.now();
    const map = loadState().cards[weekId] || {};
    return cards.map((_, idx) => idx).filter((idx) => (map[idx]?.next || 0) <= now);
  }

  function pick(list) {
    if (!list.length) return 0;
    const alt = list.find((idx) => idx !== last);
    return alt === undefined ? list[0] : alt;
  }

  function render() {
    const due = dueList();
    i = pick(due.length ? due : cards.map((_, idx) => idx));
    last = i;
    stage.classList.remove("is-flipped");
    const card = cards[i];
    stage.querySelector("[data-q]").textContent = card.q;
    stage.querySelector("[data-a]").textContent = card.a;
    const meta = loadState().cards[weekId][i];
    const box = stage.querySelector("[data-box]");
    if (box) box.textContent = "Caja " + meta.box + " · vuelve en " + daysFromBox(meta.box) + " d si aciertas";
  }

  stage.addEventListener("click", () => {
    stage.classList.toggle("is-flipped");
    Sfx.play("flip");
  });

  document.querySelectorAll("[data-rate]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const ok = btn.getAttribute("data-rate") === "ok";
      rateCard(weekId, i, ok);
      Sfx.play(ok ? "ok" : "bad");
      render();
    });
  });
  render();
}

function bindGlobalFlash() {
  const stage = document.querySelector("[data-global-flash]");
  if (!stage) return;
  const cards = JSON.parse(stage.getAttribute("data-cards") || "[]");
  if (!cards.length) return;
  const st = loadState();
  cards.forEach((c) => ensureCardRec(st, c.week, c.i));
  saveState(st);

  let mode = "due";
  let week = "all";
  let queue = [];
  let pos = 0;
  let lastKey = "";

  const empty = document.querySelector("[data-deck-empty]");
  const tools = document.querySelector("[data-deck-tools]");
  const progress = document.querySelector("[data-deck-progress]");

  function recOf(c) {
    return (loadState().cards[c.week] || {})[c.i] || { box: 1, next: 0 };
  }

  function paintStats() {
    const now = Date.now();
    const pool = week === "all" ? cards : cards.filter((c) => c.week === week);
    const due = pool.filter((c) => (recOf(c).next || 0) <= now);
    const known = pool.filter((c) => (recOf(c).box || 1) >= 3);
    const dueEl = document.querySelector("[data-due-count]");
    const totEl = document.querySelector("[data-total-count]");
    const knEl = document.querySelector("[data-known-count]");
    if (dueEl) dueEl.textContent = String(due.length);
    if (totEl) totEl.textContent = String(pool.length);
    if (knEl) knEl.textContent = String(known.length);
  }

  function rebuild() {
    const now = Date.now();
    queue = cards.filter((c) => {
      if (week !== "all" && c.week !== week) return false;
      if (mode === "due") return (recOf(c).next || 0) <= now;
      return true;
    });
    const idx = queue.findIndex((c) => c.week + ":" + c.i !== lastKey);
    pos = queue.length && idx >= 0 ? idx : 0;
    paintStats();
    render();
  }

  function render() {
    paintStats();
    if (!queue.length) {
      stage.hidden = true;
      if (tools) tools.hidden = true;
      if (empty) empty.hidden = false;
      if (progress) progress.textContent = "";
      return;
    }
    stage.hidden = false;
    if (tools) tools.hidden = false;
    if (empty) empty.hidden = true;
    const card = queue[pos % queue.length];
    lastKey = card.week + ":" + card.i;
    stage.classList.remove("is-flipped");
    const q = stage.querySelector("[data-q]");
    const a = stage.querySelector("[data-a]");
    if (q) q.textContent = card.q;
    if (a) a.textContent = card.a;
    stage.querySelectorAll("[data-src]").forEach((el) => { el.textContent = card.src || ""; });
    const meta = recOf(card);
    const box = stage.querySelector("[data-box]");
    if (box) box.textContent = "Caja " + (meta.box || 1);
    if (progress) {
      progress.textContent = (pos % queue.length) + 1 + " de " + queue.length +
        (mode === "due" ? " pendientes" : " en este filtro");
    }
  }

  stage.addEventListener("click", () => {
    if (stage.hidden) return;
    stage.classList.toggle("is-flipped");
    Sfx.play("flip");
  });

  tools?.querySelectorAll("[data-rate]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!queue.length) return;
      const card = queue[pos % queue.length];
      const ok = btn.getAttribute("data-rate") === "ok";
      rateCard(card.week, card.i, ok);
      Sfx.play(ok ? "ok" : "bad");
      lastKey = card.week + ":" + card.i;
      rebuild();
    });
  });

  document.querySelectorAll("[data-deck-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.getAttribute("data-deck-mode") || "due";
      document.querySelectorAll("[data-deck-mode]").forEach((b) => b.classList.toggle("is-on", b === btn));
      lastKey = "";
      rebuild();
    });
  });

  document.querySelectorAll("[data-deck-week]").forEach((btn) => {
    btn.addEventListener("click", () => {
      week = btn.getAttribute("data-deck-week") || "all";
      document.querySelectorAll("[data-deck-week]").forEach((b) => b.classList.toggle("is-on", b === btn));
      lastKey = "";
      rebuild();
    });
  });

  document.addEventListener("keydown", (ev) => {
    if (!stage || stage.hidden) return;
    if (ev.target && ["INPUT", "TEXTAREA", "SELECT"].includes(ev.target.tagName)) return;
    if (ev.key === " " || ev.key === "Enter") {
      ev.preventDefault();
      stage.click();
    } else if (ev.key === "1" || ev.key === "ArrowLeft") {
      tools?.querySelector('[data-rate="again"]')?.click();
    } else if (ev.key === "2" || ev.key === "ArrowRight") {
      tools?.querySelector('[data-rate="ok"]')?.click();
    }
  });

  rebuild();
}

function bindBook() {
  const root = document.querySelector("[data-week]");
  if (!root) return;
  const tocLinks = [...document.querySelectorAll(".toc a[href^='#']")];
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      tocLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-35% 0px -50% 0px" });
  root.querySelectorAll("section[id], .lecture [id]").forEach((sec) => observer.observe(sec));

  const bar = document.querySelector("[data-read-bar]");
  const onScroll = () => {
    if (!bar) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0) + "%";
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function bindSelectFx() {
  const sel = ".week-card, .chip, .choice, .atlas-card, .spine-body, .doc-toc a, .btn, .tab, .menu-btn, .folio-nav button, .comfort button, .nav a";
  document.addEventListener("pointerdown", (ev) => {
    const el = ev.target.closest(sel);
    if (!el) return;
    el.classList.add("is-pressed");
    if (el.matches("a[href]") && el.getAttribute("href") && !el.getAttribute("href").startsWith("#")) return;
    if (el.matches("[data-folio-next], [data-folio-prev], [data-folio-go], [data-sound-toggle], [data-index-open], [data-index-close], .choice, .flash, [data-flash], [data-global-flash], [data-rate]")) return;
    Sfx.play("select");
  });
  const clear = () => document.querySelectorAll(".is-pressed").forEach((el) => el.classList.remove("is-pressed"));
  document.addEventListener("pointerup", clear);
  document.addEventListener("pointercancel", clear);
  document.addEventListener("pointerleave", (ev) => {
    if (ev.target === document.documentElement) clear();
  });
}

function bindSmartReview() {
  const root = document.querySelector("[data-smart-review]");
  if (!root) return;
  const cardRoot = root.querySelector("[data-review-card]");
  const empty = root.querySelector("[data-review-empty]");
  const status = root.querySelector("[data-review-status]");
  const mix = root.querySelector("[data-review-mix]");
  const seen = new Set();
  const render = () => {
    const state = loadState();
    const now = Date.now();
    const mistakes = Object.entries(state.mistakes || {})
      .filter(([key, count]) => REVIEW_CONCEPTS[key] && Number(count) > 0)
      .map(([key, count]) => ({
        key,
        count,
        due: Number(state.review?.[key]?.next) || 0,
        box: Number(state.review?.[key]?.box) || 1,
      }))
      .sort((a, b) => a.due - b.due || b.count - a.count);
    if (!mistakes.length) {
      empty.hidden = false;
      cardRoot.replaceChildren();
      status.textContent = "";
      mix.hidden = true;
      return;
    }
    empty.hidden = true;
    const candidates = mistakes.filter((card) => !seen.has(card.key));
    if (!candidates.length) {
      cardRoot.replaceChildren();
      status.textContent = "Repasaste todas las tarjetas disponibles en esta sesión.";
      mix.hidden = false;
      return;
    }
    const dueNow = candidates.filter((card) => card.due <= now);
    const selected = (dueNow.length ? dueNow : candidates)[0];
    const [title, question, answer, href] = REVIEW_CONCEPTS[selected.key];
    cardRoot.replaceChildren();
    const article = document.createElement("article");
    article.className = "review-card";
    const heading = document.createElement("p");
    heading.className = "n";
    heading.textContent = `${title} · ${selected.count} tropiezo(s) registrado(s)`;
    const prompt = document.createElement("h3");
    prompt.textContent = question;
    const reveal = document.createElement("button");
    reveal.type = "button";
    reveal.className = "btn btn-ghost";
    reveal.textContent = "Mostrar respuesta";
    const response = document.createElement("p");
    response.className = "review-answer";
    response.textContent = answer;
    response.hidden = true;
    reveal.addEventListener("click", () => {
      response.hidden = !response.hidden;
      reveal.textContent = response.hidden ? "Mostrar respuesta" : "Ocultar respuesta";
    });
    const quick = document.createElement("a");
    quick.className = "chip";
    quick.href = href;
    quick.textContent = "Abrir mini-incidente";
    const actions = document.createElement("div");
    actions.className = "review-actions";
    [["again", "Otra vez"], ["ok", "La sé"]].forEach(([rating, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = rating === "again" ? "btn btn-ghost" : "btn";
      button.textContent = label;
      button.addEventListener("click", () => {
        const nextState = loadState();
        nextState.review = nextState.review || {};
        const box = rating === "again" ? 1 : Math.min(REVIEW_INTERVAL_DAYS.length, selected.box + 1);
        const delay = rating === "again"
          ? 10 * 60 * 1000
          : REVIEW_INTERVAL_DAYS[Math.min(box - 1, REVIEW_INTERVAL_DAYS.length - 1)] * 24 * 60 * 60 * 1000;
        nextState.review[selected.key] = { box, next: Date.now() + delay, lastRating: rating };
        seen.add(selected.key);
        saveState(nextState);
        render();
      });
      actions.append(button);
    });
    article.append(heading, prompt, reveal, response, quick, actions);
    cardRoot.append(article);
    status.textContent = dueNow.length
      ? `${dueNow.length} tarjeta(s) vencida(s) · caja ${selected.box}`
      : `Próximo repaso ${new Date(selected.due).toLocaleString()} · caja ${selected.box}`;
    mix.hidden = true;
  };
  mix.addEventListener("click", () => {
    seen.clear();
    render();
  });
  render();
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanProgressMap(value, label) {
  if (value === undefined) return {};
  if (!isRecord(value) || Object.keys(value).length > 5000) throw new Error(`${label} no tiene un formato válido.`);
  const entries = Object.entries(value);
  if (entries.some(([key]) => ["__proto__", "prototype", "constructor"].includes(key) || key.length > 128)) {
    throw new Error(`${label} contiene una clave no permitida.`);
  }
  return Object.fromEntries(entries);
}

function normalizeProgressImport(envelope) {
  if (!isRecord(envelope) || envelope.schema !== "devops-roadmap-progress" || ![2, 3].includes(envelope.version)) {
    throw new Error("El archivo no es una exportación compatible de DevOps Roadmap.");
  }
  const imported = envelope.progress;
  if (!isRecord(imported) || ![2, 3].includes(imported.version)) throw new Error("La versión del estado no es compatible.");
  if (![null, "standard", "hacker"].includes(imported.comfort ?? null)) throw new Error("La vía guardada no es válida.");
  const certificate = imported.certificate;
  if (certificate != null && (
    !isRecord(certificate) ||
    certificate.schema !== "devops-roadmap-certificate" ||
    certificate.version !== 1 ||
    typeof certificate.generatedAt !== "string" ||
    Number.isNaN(Date.parse(certificate.generatedAt)) ||
    typeof certificate.hash !== "string" ||
    !/^[a-f0-9]{64}$/.test(certificate.hash) ||
    !Array.isArray(certificate.projectCriteria) ||
    !certificate.projectCriteria.every((item) => typeof item === "string") ||
    !Array.isArray(certificate.skills) ||
    !certificate.skills.every((skill) => isRecord(skill) && typeof skill.chapter === "string" && typeof skill.name === "string")
  )) {
    throw new Error("El certificado incluido no tiene un formato válido.");
  }
  const state = {
    ...defaultState(),
    comfort: imported.comfort ?? null,
    weeks: cleanProgressMap(imported.weeks, "Semanas"),
    cards: cleanProgressMap(imported.cards, "Tarjetas"),
    feynman: cleanProgressMap(imported.feynman, "Notas Feynman"),
    drills: cleanProgressMap(imported.drills, "Ejercicios"),
    labs: cleanProgressMap(imported.labs, "Laboratorios"),
    labMissions: cleanProgressMap(imported.labMissions, "Misiones de laboratorio"),
    review: cleanProgressMap(imported.review, "Repaso"),
    mistakes: cleanProgressMap(imported.mistakes, "Errores"),
    project: isRecord(imported.project) ? imported.project : {},
    chapters: cleanProgressMap(imported.chapters, "Capítulos"),
    certificate: certificate || null,
  };
  if (Object.values(state.weeks).some((week) =>
    !isRecord(week) ||
    (week.pset !== undefined && (!Array.isArray(week.pset) || week.pset.some((item) => typeof item !== "boolean"))) ||
    ["lecture", "shorts", "quizDone"].some((key) => week[key] !== undefined && typeof week[key] !== "boolean") ||
    (week.quiz !== undefined && (!Number.isInteger(week.quiz) || week.quiz < 0))
  )) {
    throw new Error("El progreso de capítulos tiene un formato inválido.");
  }
  if ([state.feynman, state.drills].some((map) => Object.values(map).some((value) => typeof value !== "string"))) {
    throw new Error("Las notas guardadas tienen un formato inválido.");
  }
  if (Object.values(state.cards).some((week) =>
    !isRecord(week) ||
    Object.values(week).some((card) =>
      !isRecord(card) ||
      !Number.isInteger(card.box) || card.box < 1 || card.box > 5 ||
      !Number.isFinite(card.next) || card.next < 0
    )
  )) {
    throw new Error("Las tarjetas de memoria tienen un formato inválido.");
  }
  if (Object.values(state.labs).some((lab) =>
    !isRecord(lab) ||
    (lab.solved !== undefined && typeof lab.solved !== "boolean") ||
    ["attempts", "failures", "hintsUsed"].some((key) => lab[key] !== undefined && (!Number.isInteger(lab[key]) || lab[key] < 0)) ||
    (lab.bestActions !== undefined && lab.bestActions !== null && (!Number.isInteger(lab.bestActions) || lab.bestActions < 0)) ||
    (lab.mistakes !== undefined && (!isRecord(lab.mistakes) || Object.values(lab.mistakes).some((count) => !Number.isInteger(count) || count < 0)))
  )) {
    throw new Error("El progreso de laboratorios tiene un formato inválido.");
  }
  if (Object.values(state.review).some((card) =>
    !isRecord(card) ||
    !Number.isInteger(card.box) || card.box < 1 || card.box > REVIEW_INTERVAL_DAYS.length ||
    !Number.isFinite(card.next) || card.next < 0 ||
    !["again", "ok"].includes(card.lastRating)
  )) {
    throw new Error("Las tarjetas de repaso tienen un formato inválido.");
  }
  if (Object.values(state.mistakes).some((count) => !Number.isInteger(count) || count < 0)) {
    throw new Error("El historial de errores tiene valores inválidos.");
  }
  if (state.project.tasks && (!Array.isArray(state.project.tasks) || state.project.tasks.some((item) => typeof item !== "boolean"))) {
    throw new Error("La lista del proyecto final tiene un formato inválido.");
  }
  state.version = 3;
  return state;
}

function bindProgressPortability() {
  const exportButton = document.querySelector("[data-progress-export]");
  const importInput = document.querySelector("[data-progress-import]");
  const status = document.querySelector("[data-progress-io-status]");
  exportButton?.addEventListener("click", () => {
    const envelope = {
      schema: "devops-roadmap-progress",
      version: 3,
      exportedAt: new Date().toISOString(),
      progress: loadState(),
    };
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `devops-roadmap-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    if (status) status.textContent = "Progreso exportado a un archivo JSON local.";
  });
  importInput?.addEventListener("change", async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("El archivo supera el límite de 2 MB.");
      const imported = normalizeProgressImport(JSON.parse(await file.text()));
      if (!window.confirm("Importar reemplazará el progreso de este navegador. ¿Continuar?")) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(imported));
      window.dispatchEvent(new Event("progress-change"));
      if (status) status.textContent = "Progreso importado. Actualizando la página…";
      window.setTimeout(() => location.reload(), 150);
    } catch (error) {
      console.error("No se pudo importar el archivo de progreso.", error);
      if (status) status.textContent = `No se importó: ${error.message}`;
    } finally {
      importInput.value = "";
    }
  });
}

async function certificateHash(payload) {
  if (!window.crypto?.subtle) throw new Error("SHA-256 requiere un navegador seguro actualizado.");
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bindProjectCertificate() {
  const root = document.querySelector("[data-certificate-area]");
  if (!root) return;
  const checks = [...root.querySelectorAll("[data-project-task]")];
  const generate = root.querySelector("[data-certificate-generate]");
  const status = root.querySelector("[data-certificate-status]");
  const preview = root.querySelector("[data-certificate-preview]");
  const updateChecklist = () => {
    const state = loadState();
    const tasks = state.project?.tasks || [];
    checks.forEach((input, index) => { input.checked = Boolean(tasks[index]); });
    generate.disabled = !checks.length || !checks.every((input) => input.checked);
  };
  const renderCertificate = (certificate) => {
    preview.replaceChildren();
    preview.hidden = false;
    const title = document.createElement("h2");
    title.textContent = "DevOps Roadmap · Resumen de habilidades";
    const date = document.createElement("p");
    date.textContent = `Proyecto completado: ${new Date(certificate.generatedAt).toLocaleString()}`;
    const skillsTitle = document.createElement("h3");
    skillsTitle.textContent = "Retos interactivos resueltos";
    const list = document.createElement("ul");
    const skills = certificate.skills || [];
    if (skills.length) {
      skills.forEach((skill) => {
        const item = document.createElement("li");
        item.textContent = `${skill.chapter} · ${skill.name}`;
        list.append(item);
      });
    } else {
      const item = document.createElement("li");
      item.textContent = "No hay laboratorios interactivos marcados como resueltos.";
      list.append(item);
    }
    const hashLabel = document.createElement("p");
    hashLabel.className = "certificate-hash";
    hashLabel.textContent = `Huella SHA-256: ${certificate.hash}`;
    const disclaimer = document.createElement("p");
    disclaimer.className = "tiny";
    disclaimer.textContent = "Resumen autogenerado en este navegador; no está firmado por una institución ni acredita identidad.";
    const actions = document.createElement("div");
    actions.className = "certificate-actions";
    const verify = document.createElement("button");
    verify.type = "button";
    verify.className = "btn btn-ghost";
    verify.textContent = "Verificar integridad";
    verify.addEventListener("click", async () => {
      try {
        const { hash, ...payload } = loadState().certificate;
        const actual = await certificateHash(payload);
        status.textContent = actual === hash ? "Huella válida: el resumen coincide con su SHA-256." : "Huella no válida: el resumen fue modificado.";
      } catch (error) {
        status.textContent = error.message;
      }
    });
    const print = document.createElement("button");
    print.type = "button";
    print.className = "btn";
    print.textContent = "Imprimir resumen";
    print.addEventListener("click", () => {
      document.body.classList.add("is-printing-certificate");
      window.addEventListener("afterprint", () => document.body.classList.remove("is-printing-certificate"), { once: true });
      window.print();
    });
    actions.append(verify, print);
    preview.append(title, date, skillsTitle, list, hashLabel, disclaimer, actions);
  };
  checks.forEach((input) => {
    input.addEventListener("change", () => {
      const state = loadState();
      state.project = { tasks: checks.map((item) => item.checked) };
      state.certificate = null;
      saveState(state);
      preview.hidden = true;
      status.textContent = "";
      updateChecklist();
    });
  });
  generate.addEventListener("click", async () => {
    if (generate.disabled) return;
    status.textContent = "Calculando resumen y huella…";
    try {
      const state = loadState();
      const skills = Object.entries(LAB_SKILLS)
        .filter(([week]) => state.labs?.[LAB_ID_BY_WEEK[week]]?.solved)
        .map(([week, name]) => ({ chapter: week === "13" ? "Bonus" : `Capítulo ${week}`, name }));
      const payload = {
        schema: "devops-roadmap-certificate",
        version: 1,
        generatedAt: new Date().toISOString(),
        projectCriteria: checks.map((input) => input.closest("label").innerText.trim()),
        skills,
      };
      const certificate = { ...payload, hash: await certificateHash(payload) };
      state.certificate = certificate;
      saveState(state);
      renderCertificate(certificate);
      status.textContent = "Resumen creado. Puedes comprobar su huella antes de imprimirlo.";
    } catch (error) {
      console.error("No se pudo generar el resumen del proyecto.", error);
      status.textContent = `No se pudo generar: ${error.message}`;
    }
  });
  updateChecklist();
  const saved = loadState().certificate;
  if (saved?.schema === "devops-roadmap-certificate" && typeof saved.hash === "string") renderCertificate(saved);
}

function refreshVisibleProgress() {
  const page = location.pathname.split("/").pop() || "index.html";
  if (page === "index.html" || page === "temario.html") paintHomeProgress();
  const week = document.querySelector("[data-week]");
  if (week) paintWeekBar(week.getAttribute("data-week"));
}

setNav();
paintHomeProgress();
bindComfort();
bindWeek();
bindLabs();
bindSmartReview();
bindProgressPortability();
bindProjectCertificate();
bindBook();
bindGlobalFlash();
bindSelectFx();
bindSound();
bindThemeToggle();
bindPageTransitions();
bindPrefetch();
window.addEventListener("progress-change", refreshVisibleProgress);
window.addEventListener("storage", refreshVisibleProgress);

function bindPrefetch() {
  const seen = new Set();
  document.addEventListener("pointerenter", (ev) => {
    const a = ev.target.closest?.("a[href]");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    const dest = href.split("#")[0];
    if (!dest || dest.startsWith("http") || dest.startsWith("mailto:") || dest.startsWith("javascript:")) return;
    if (seen.has(dest)) return;
    seen.add(dest);
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = dest;
    document.head.appendChild(link);
  }, true);
}


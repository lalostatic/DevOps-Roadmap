const LOGS = [
  { time: "01:11:14.201", service: "checkout", level: "ERROR", message: "db_pool exhausted; acquire timeout after 2500ms" },
  { time: "01:11:15.039", service: "checkout", level: "WARN", message: "request retried after connection wait" },
  { time: "01:11:15.440", service: "catalog", level: "INFO", message: "cache hit ratio 94.2%" },
  { time: "01:11:16.012", service: "payments", level: "INFO", message: "gateway health check passed" },
];

export const definition = {
  id: "observability",
  title: "Incidente de observabilidad",
  description: "Cruza métricas y logs para encontrar la causa raíz antes de aplicar una mitigación.",
  hints: [
    "La latencia p99 está concentrada en un servicio; revisa también los logs.",
    "Filtra los logs por `pool` para ver errores relacionados con conexiones.",
    "La saturación está en checkout: aumenta el pool de conexiones de base de datos.",
  ],
  render(stage, engine) {
    stage.innerHTML = `
      <p class="lab-objective"><strong>Objetivo:</strong> identifica el servicio con latencia alta, encuentra evidencia en los logs y aplica la mitigación de pool adecuada.</p>
      <div class="observe-metrics" aria-label="Métricas simuladas en tiempo real">
        <article class="observe-metric"><span>CPU · checkout</span><strong data-metric-cpu>87%</strong><i><b data-metric-cpu-bar></b></i><small>umbral 75%</small></article>
        <article class="observe-metric"><span>Memoria · checkout</span><strong data-metric-memory>71%</strong><i><b data-metric-memory-bar></b></i><small>umbral 85%</small></article>
        <article class="observe-metric"><span>Latencia p99</span><strong data-metric-latency>2,480 ms</strong><i><b data-metric-latency-bar></b></i><small>SLO &lt; 300 ms</small></article>
      </div>
      <div class="observe-chart"><svg data-metric-chart viewBox="0 0 360 70" role="img" aria-label="Tendencia reciente de latencia p99"></svg><span class="tiny">Latencia p99 · últimos 60 s</span></div>
      <div class="observe-log-panel">
        <div class="lab-terminal-top"><span>Logs simulados · producción</span><label class="observe-filter">Filtrar <input type="search" data-observe-filter placeholder="servicio, nivel o texto"/></label></div>
        <div class="observe-logs" data-observe-logs aria-live="polite"></div>
      </div>
      <div class="observe-diagnosis">
        <label>Servicio afectado
          <select data-observe-service>
            <option value="">Selecciona un servicio</option><option value="checkout">checkout</option><option value="catalog">catalog</option><option value="payments">payments</option>
          </select>
        </label>
        <button class="btn btn-ghost" type="button" data-observe-diagnose>Validar diagnóstico</button>
        <label>Mitigación
          <select data-observe-mitigation>
            <option value="">Selecciona una acción</option><option value="scale">Escalar réplicas</option><option value="increase-pool">Aumentar pool de conexiones</option><option value="rollback">Revertir despliegue</option>
          </select>
        </label>
        <button class="btn" type="button" data-observe-apply>Aplicar mitigación</button>
      </div>`;
    this.logsRoot = stage.querySelector("[data-observe-logs]");
    this.filter = stage.querySelector("[data-observe-filter]");
    this.service = stage.querySelector("[data-observe-service]");
    this.mitigation = stage.querySelector("[data-observe-mitigation]");
    this.chart = stage.querySelector("[data-metric-chart]");
    this.filter.addEventListener("input", () => this.paintLogs(engine));
    stage.querySelector("[data-observe-diagnose]").addEventListener("click", () => {
      engine.countAction();
      this.inspect(engine);
    });
    stage.querySelector("[data-observe-apply]").addEventListener("click", () => {
      engine.countAction();
      this.apply(engine);
    });
  },
  reset(engine) {
    window.clearInterval(this.liveTimer);
    this.inspected = false;
    this.sample = 0;
    this.chartPoints = [];
    this.filter.value = "";
    this.service.value = "";
    this.mitigation.value = "";
    this.paintLogs(engine);
    this.paintMetrics();
    this.liveTimer = window.setInterval(() => {
      if (engine.finished) return;
      this.sample += 1;
      this.paintMetrics();
    }, 1400);
  },
  paintLogs(engine) {
    const query = this.filter.value.trim().toLowerCase();
    const rows = LOGS.filter((log) => `${log.time} ${log.service} ${log.level} ${log.message}`.toLowerCase().includes(query));
    this.logsRoot.replaceChildren();
    rows.forEach((log) => {
      const row = document.createElement("p");
      row.className = "observe-log";
      const text = engine.mode === "hacker"
        ? `${log.time} ${log.service} ${log.level} ${log.message.replace("db_pool exhausted", "pool_wait=2500ms")}`
        : `${log.time} ${log.service} ${log.level} ${log.message}`;
      row.textContent = text;
      row.dataset.level = log.level.toLowerCase();
      this.logsRoot.append(row);
    });
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "tiny";
      empty.textContent = "Sin coincidencias.";
      this.logsRoot.append(empty);
    }
  },
  paintMetrics() {
    const cpu = 87 + Math.round(Math.sin(this.sample * 0.8) * 3);
    const memory = 71 + Math.round(Math.sin(this.sample * 0.3) * 2);
    const latency = 2480 + Math.round(Math.sin(this.sample * 0.7) * 170);
    this.chartPoints = [...this.chartPoints, latency];
    this.drawChart();
    this.rootMetric("[data-metric-cpu]", `${cpu}%`);
    this.rootMetric("[data-metric-memory]", `${memory}%`);
    this.rootMetric("[data-metric-latency]", `${latency.toLocaleString("es-ES")} ms`);
    this.rootMetric("[data-metric-cpu-bar]", "", cpu);
    this.rootMetric("[data-metric-memory-bar]", "", memory);
    this.rootMetric("[data-metric-latency-bar]", "", Math.min(100, latency / 28));
  },
  drawChart() {
    this.chartPoints = this.chartPoints.slice(-18);
    this.chart.querySelectorAll("path, circle").forEach((el) => el.remove());
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const max = Math.max(...this.chartPoints);
    const min = Math.min(...this.chartPoints);
    const d = this.chartPoints.map((value, index) => {
      const x = 6 + index * (348 / Math.max(this.chartPoints.length - 1, 1));
      const y = 62 - ((value - min) / Math.max(max - min, 1)) * 48;
      return `${index ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(" ");
    path.setAttribute("d", d);
    path.setAttribute("class", "observe-line");
    this.chart.append(path);
    this.chart.querySelectorAll("[data-metric-dot]").forEach((el) => el.remove());
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    dot.setAttribute("cx", String(6 + (this.chartPoints.length - 1) * (348 / Math.max(this.chartPoints.length - 1, 1))));
    dot.setAttribute("cy", "14");
    dot.setAttribute("r", "3");
    dot.setAttribute("data-metric-dot", "");
    dot.setAttribute("class", "observe-dot");
    this.chart.append(dot);
  },
  rootMetric(selector, text, width) {
    const element = this.chart.closest(".lab-stage").querySelector(selector);
    if (text) element.textContent = text;
    if (width !== undefined) element.style.width = `${width}%`;
  },
  inspect(engine) {
    const query = this.filter.value.trim().toLowerCase();
    const evidence = query && LOGS.some((log) =>
      `${log.service} ${log.level} ${log.message}`.toLowerCase().includes(query) &&
      log.service === "checkout" &&
      (log.message.includes("db_pool exhausted") || log.message.includes("pool_wait")),
    );
    if (!evidence) {
      engine.fail("observability:diagnosis", "Filtra los logs hasta encontrar la causa de la espera de conexiones.", "TRACE GAP · no matching signal");
      return;
    }
    if (this.service.value !== "checkout") {
      engine.fail("observability:service", "Las métricas altas corresponden al servicio checkout.", "P99 OWNER != SELECTED TARGET");
      return;
    }
    this.inspected = true;
    engine.feedback.dataset.kind = "success";
    engine.feedback.textContent = "Diagnóstico confirmado: checkout espera conexiones de base de datos.";
  },
  apply(engine) {
    if (!this.inspected) {
      engine.fail("observability:evidence", "Primero filtra los logs y valida el diagnóstico.", "NO EVIDENCE · ACTION BLOCKED");
      return;
    }
    if (this.service.value !== "checkout" || this.mitigation.value !== "increase-pool") {
      engine.fail("observability:mitigation", "La causa es el pool saturado de checkout; aumenta el pool de conexiones.", "MITIGATION MISMATCH · 5XX PERSIST");
      return;
    }
    window.clearInterval(this.liveTimer);
    this.chartPoints = [310, 270, 230, 190, 160, 130, 105, 88];
    this.sample = 0;
    this.rootMetric("[data-metric-cpu]", "49%");
    this.rootMetric("[data-metric-memory]", "68%");
    this.rootMetric("[data-metric-latency]", "184 ms");
    this.rootMetric("[data-metric-cpu-bar]", "", 49);
    this.rootMetric("[data-metric-memory-bar]", "", 68);
    this.rootMetric("[data-metric-latency-bar]", "", 7);
    this.drawChart();
    engine.complete("Mitigación aplicada: el pool se amplió y la latencia p99 volvió bajo el SLO.", 2);
  },
  destroy() {
    window.clearInterval(this.liveTimer);
  },
};

const CHAPTERS = Object.freeze({
  observability: "10-observabilidad",
  cloud: "11-cloud",
  workflow: "12-ingenieria",
  devsecops: "13-devsecops",
});

function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
  }
  return value;
}

function tokenize(input) {
  if (typeof input !== "string" || input.length > 500) throw new Error("Introduce un comando de texto válido.");
  const tokens = [];
  let token = "";
  let quote = null;
  let escaped = false;
  let active = false;
  for (const char of input.trim()) {
    if (escaped) {
      token += char;
      escaped = false;
      continue;
    }
    if (char === "\\" && quote) {
      escaped = true;
      continue;
    }
    if (quote) {
      if (char === quote) quote = null;
      else token += char;
      active = true;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      active = true;
    } else if (/\s/.test(char)) {
      if (active) tokens.push(token);
      token = "";
      active = false;
    } else {
      token += char;
      active = true;
    }
  }
  if (escaped || quote) throw new Error("Falta cerrar una comilla o secuencia de escape.");
  if (active) tokens.push(token);
  if (!tokens.length) throw new Error("Introduce un comando.");
  return tokens;
}

function inputCommand(input) {
  if (typeof input === "string") return input;
  if (input && typeof input === "object" && !Array.isArray(input) && typeof input.command === "string") {
    return input.command;
  }
  throw new Error("La entrada debe ser un comando o un objeto { command }.");
}

function execute(state, input, handler) {
  let command;
  try {
    command = tokenize(inputCommand(input));
    if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("Estado de simulación no válido.");
    const nextState = clone(state);
    const output = handler(nextState, command);
    return { nextState, output, ok: true };
  } catch (error) {
    return {
      nextState: state && typeof state === "object" ? clone(state) : state,
      output: error instanceof Error ? error.message : "No se pudo ejecutar el comando.",
      ok: false,
    };
  }
}

function objectives(items) {
  const result = items.map(([id, label, passed]) => ({ id, label, passed: Boolean(passed) }));
  return { completed: result.every(({ passed }) => passed), objectives: result };
}

function mission(chapterId, id, title, description, objective, hints, setupState, checks) {
  return {
    id,
    chapterId,
    title,
    description,
    objective,
    hints,
    setupState: () => clone(setupState),
    validate: (state) => objectives(checks.map(([key, label, check]) => [key, label, check(state)])),
  };
}

function requireArgs(tokens, count, usage) {
  if (tokens.length !== count) throw new Error(`Uso: ${usage}`);
}

function numeric(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error("El valor debe ser numérico.");
  return parsed;
}

const observabilityMissions = [
  mission(
    CHAPTERS.observability, "observe-correlate", "Correlacionar señales",
    "Cruza métricas, logs y trazas para encontrar la causa del incidente.",
    "Filtra el error de conexiones y confirma que la traza lenta pertenece a checkout.",
    ["Empieza por las señales de latencia de checkout.", "Filtra los logs por pool y revisa la traza del mismo servicio.", "Usa `logs filter pool` y `trace inspect checkout`."],
    {
      metrics: { checkout: { latency: 2480, cpu: 87 } },
      logs: [{ service: "checkout", level: "ERROR", message: "db_pool exhausted" }, { service: "catalog", level: "INFO", message: "cache hit" }],
      logMatches: [], traces: [{ service: "checkout", duration: 2300, status: "error" }],
      inspectedTrace: null,
    },
    [
      ["metric", "La latencia de checkout supera el SLO.", (s) => s.metrics?.checkout?.latency > 300],
      ["logs", "Los logs filtrados contienen la causa del pool.", (s) => s.logMatches?.some((log) => /pool/i.test(log.message))],
      ["trace", "La traza inspeccionada confirma el servicio afectado.", (s) => s.inspectedTrace?.service === "checkout" && s.inspectedTrace?.duration > 300],
    ],
  ),
  mission(
    CHAPTERS.observability, "observe-alert", "Ajustar una alerta",
    "Ajusta el umbral de latencia y resuelve el incidente al recuperar el servicio.",
    "Establece un umbral de 300 ms, reduce la latencia y deja la alerta sin disparar.",
    ["El umbral inicial no representa el SLO.", "Ajusta la alerta y actualiza la métrica del servicio.", "Prueba `alert set api-latency 300` y `metrics set checkout latency 180`."],
    {
      metrics: { checkout: { latency: 2480, cpu: 87 } },
      alerts: { "api-latency": { threshold: 2000, triggered: true } },
    },
    [
      ["threshold", "El umbral de alerta está en 300 ms o menos.", (s) => s.alerts?.["api-latency"]?.threshold <= 300],
      ["latency", "La latencia recuperada está bajo el umbral.", (s) => s.metrics?.checkout?.latency <= s.alerts?.["api-latency"]?.threshold],
      ["alert", "La alerta ya no está disparada.", (s) => s.alerts?.["api-latency"]?.triggered === false],
    ],
  ),
  mission(
    CHAPTERS.observability, "observe-recovery", "Verificar la recuperación",
    "Actualiza las señales operativas tras una mitigación y cierra la alerta.",
    "Registra métricas, logs y trazas saludables y resuelve la alerta activa.",
    ["Una mitigación debe reflejarse en varias señales.", "Actualiza latencia, anota el log y marca la traza saludable.", "Cierra la alerta solo cuando la latencia está por debajo de 300 ms."],
    {
      metrics: { checkout: { latency: 2480, cpu: 87 } },
      logs: [{ service: "checkout", level: "ERROR", message: "db_pool exhausted", resolution: null }],
      traces: [{ service: "checkout", duration: 2300, status: "error" }],
      alerts: { "api-latency": { threshold: 300, triggered: true, resolved: false } },
    },
    [
      ["metric", "La latencia está bajo el SLO.", (s) => s.metrics?.checkout?.latency < 300],
      ["signals", "Log y traza registran la recuperación.", (s) => s.logs?.[0]?.resolution === "mitigated" && s.traces?.[0]?.status === "healthy"],
      ["alert", "La alerta quedó resuelta.", (s) => s.alerts?.["api-latency"]?.resolved === true],
    ],
  ),
];

function executeObservability(state, input) {
  return execute(state, input, (s, [area, action, ...args]) => {
    if (area === "logs" && action === "filter") {
      if (!args.length) throw new Error("Uso: logs filter <texto>");
      const query = args.join(" ").toLowerCase();
      s.logMatches = (s.logs || []).filter((log) => `${log.service} ${log.level} ${log.message}`.toLowerCase().includes(query));
      return `${s.logMatches.length} log(s) coinciden con «${args.join(" ")}».`;
    }
    if (area === "trace" && action === "inspect") {
      requireArgs([area, action, ...args], 3, "trace inspect <servicio>");
      s.inspectedTrace = clone((s.traces || []).find((trace) => trace.service === args[0]) || null);
      if (!s.inspectedTrace) throw new Error("No existe una traza para ese servicio.");
      return `Traza de ${args[0]} inspeccionada.`;
    }
    if (area === "metrics" && action === "set") {
      requireArgs([area, action, ...args], 5, "metrics set <servicio> <latency|cpu> <valor>");
      const [, service, metric, value] = [area, ...args];
      if (!s.metrics?.[service] || !["latency", "cpu"].includes(metric)) throw new Error("Servicio o métrica desconocidos.");
      s.metrics[service][metric] = numeric(value);
      Object.values(s.alerts || {}).forEach((alert) => { alert.triggered = s.metrics[service].latency > alert.threshold; });
      return `${service}.${metric} actualizado a ${value}.`;
    }
    if (area === "alert" && action === "set") {
      requireArgs([area, action, ...args], 4, "alert set <nombre> <umbral>");
      const [name, threshold] = args;
      if (!s.alerts?.[name]) throw new Error("Alerta desconocida.");
      s.alerts[name].threshold = numeric(threshold);
      s.alerts[name].triggered = s.metrics?.checkout?.latency > s.alerts[name].threshold;
      s.alerts[name].resolved = false;
      return `Umbral de ${name} actualizado.`;
    }
    if (area === "logs" && action === "annotate") {
      requireArgs([area, action, ...args], 4, "logs annotate <servicio> <mitigated>");
      const [service, resolution] = args;
      if (resolution !== "mitigated") throw new Error("La anotación debe ser mitigated.");
      const log = (s.logs || []).find((item) => item.service === service);
      if (!log) throw new Error("No hay logs para ese servicio.");
      log.resolution = resolution;
      return `Log de ${service} anotado como mitigado.`;
    }
    if (area === "trace" && action === "annotate") {
      requireArgs([area, action, ...args], 4, "trace annotate <servicio> <healthy>");
      const [service, status] = args;
      if (status !== "healthy") throw new Error("El estado debe ser healthy.");
      const trace = (s.traces || []).find((item) => item.service === service);
      if (!trace) throw new Error("No hay trazas para ese servicio.");
      trace.status = status;
      trace.duration = Math.min(trace.duration, 300);
      return `Traza de ${service} marcada saludable.`;
    }
    if (area === "alert" && action === "resolve") {
      requireArgs([area, action, ...args], 3, "alert resolve <nombre>");
      const alert = s.alerts?.[args[0]];
      if (!alert) throw new Error("Alerta desconocida.");
      if (s.metrics?.checkout?.latency > alert.threshold) throw new Error("No se puede resolver mientras la latencia supere el umbral.");
      alert.triggered = false;
      alert.resolved = true;
      return `Alerta ${args[0]} resuelta.`;
    }
    throw new Error("Comando no reconocido. Usa logs, trace, metrics o alert.");
  });
}

const cloudMissions = [
  mission(
    CHAPTERS.cloud, "cloud-topology", "Conectar la topología",
    "Construye una ruta de red privada entre la aplicación y la base de datos.",
    "Conecta web con api y api con database sin exponer los servicios.",
    ["Revisa los nodos ya presentes en la topología.", "Las conexiones deben seguir una ruta de aplicación a datos.", "Usa `topology connect web api` y `topology connect api database`."],
    { nodes: ["web", "api", "database"], links: [], publicNodes: ["web"] },
    [
      ["web-api", "Web está conectado con api.", (s) => s.links?.some((l) => l.includes("web") && l.includes("api"))],
      ["api-db", "Api está conectado con database.", (s) => s.links?.some((l) => l.includes("api") && l.includes("database"))],
      ["private", "Api y database siguen siendo privados.", (s) => !s.publicNodes?.includes("api") && !s.publicNodes?.includes("database")],
    ],
  ),
  mission(
    CHAPTERS.cloud, "cloud-iam", "Aplicar mínimo privilegio",
    "Corrige los permisos del pipeline para que solo pueda desplegar.",
    "Conserva deploy:write para ci y elimina el permiso admin.",
    ["El rol ci tiene acceso excesivo.", "Elimina admin sin quitar el permiso necesario para desplegar.", "Usa `iam revoke ci admin`."],
    { roles: { ci: ["admin", "deploy:write"], observer: ["metrics:read"] } },
    [
      ["no-admin", "El rol ci ya no tiene admin.", (s) => !s.roles?.ci?.includes("admin")],
      ["deploy", "El rol ci conserva deploy:write.", (s) => s.roles?.ci?.includes("deploy:write")],
      ["scope", "El rol ci no tiene permisos adicionales.", (s) => s.roles?.ci?.length === 1],
    ],
  ),
  mission(
    CHAPTERS.cloud, "cloud-sla-cost", "Equilibrar SLA y costo",
    "Establece un objetivo de disponibilidad y optimiza el gasto mensual.",
    "Configura disponibilidad de 99.95% y reduce el costo mensual por debajo de 850.",
    ["Primero define el compromiso de disponibilidad.", "La optimización debe reducir el costo sin borrar el SLA.", "Prueba `sla set availability 99.95` y `cost optimize storage 50`."],
    { sla: { availability: 99.5 }, cost: { monthly: 1000, storage: 400, optimized: false } },
    [
      ["sla", "La disponibilidad objetivo es al menos 99.95%.", (s) => s.sla?.availability >= 99.95],
      ["cost", "El costo mensual está por debajo de 850.", (s) => s.cost?.monthly < 850],
      ["optimized", "La optimización de costos quedó registrada.", (s) => s.cost?.optimized === true],
    ],
  ),
];

function executeCloud(state, input) {
  return execute(state, input, (s, [area, action, ...args]) => {
    if (area === "topology" && action === "connect") {
      requireArgs([area, action, ...args], 4, "topology connect <nodo-a> <nodo-b>");
      const [from, to] = args;
      if (!s.nodes?.includes(from) || !s.nodes?.includes(to) || from === to) throw new Error("Selecciona dos nodos existentes y distintos.");
      const link = [from, to].sort();
      if (!s.links.some((item) => item.join("|") === link.join("|"))) s.links.push(link);
      return `Conexión privada ${from} ↔ ${to} creada.`;
    }
    if (area === "iam" && ["grant", "revoke"].includes(action)) {
      requireArgs([area, action, ...args], 4, `iam ${action} <principal> <permiso>`);
      const [principal, permission] = args;
      if (!s.roles?.[principal]) throw new Error("Principal desconocido.");
      if (action === "grant" && !s.roles[principal].includes(permission)) s.roles[principal].push(permission);
      if (action === "revoke") s.roles[principal] = s.roles[principal].filter((item) => item !== permission);
      return `${permission} ${action === "grant" ? "concedido a" : "revocado de"} ${principal}.`;
    }
    if (area === "sla" && action === "set") {
      requireArgs([area, action, ...args], 4, "sla set availability <porcentaje>");
      const [metric, value] = args;
      if (metric !== "availability") throw new Error("La métrica SLA disponible es availability.");
      const availability = numeric(value);
      if (availability < 0 || availability > 100) throw new Error("La disponibilidad debe estar entre 0 y 100.");
      s.sla.availability = availability;
      return `SLA de disponibilidad fijado en ${availability}%.`;
    }
    if (area === "cost" && action === "optimize") {
      requireArgs([area, action, ...args], 4, "cost optimize storage <porcentaje>");
      const [resource, value] = args;
      const saving = numeric(value);
      if (resource !== "storage" || saving <= 0 || saving > 100) throw new Error("Indica un ahorro de storage entre 1 y 100%.");
      s.cost.monthly = Math.round(s.cost.monthly - s.cost.storage * saving / 100);
      s.cost.optimized = true;
      return `Almacenamiento optimizado; costo mensual estimado: ${s.cost.monthly}.`;
    }
    throw new Error("Comando no reconocido. Usa topology, iam, sla o cost.");
  });
}

const workflowMissions = [
  mission(
    CHAPTERS.workflow, "workflow-kanban", "Ordenar el flujo Kanban",
    "Prioriza el backlog y mueve el trabajo al estado correcto del tablero.",
    "Prioriza API-42 como número uno y muévela a in-progress.",
    ["Busca API-42 en backlog.", "La prioridad menor representa el trabajo más urgente.", "Usa `backlog prioritize API-42 1` y `kanban move API-42 in-progress`."],
    { backlog: [{ id: "API-42", priority: 3 }, { id: "OPS-8", priority: 2 }], kanban: { "API-42": "backlog", "OPS-8": "ready" } },
    [
      ["priority", "API-42 es la primera prioridad.", (s) => s.backlog?.find((i) => i.id === "API-42")?.priority === 1],
      ["board", "API-42 está en in-progress.", (s) => s.kanban?.["API-42"] === "in-progress"],
      ["known", "El trabajo sigue registrado en el backlog.", (s) => s.backlog?.some((i) => i.id === "API-42")],
    ],
  ),
  mission(
    CHAPTERS.workflow, "workflow-review", "Revisar y fusionar un PR",
    "Ejecuta los checks y registra la aprobación antes de fusionar el cambio.",
    "Deja PR-17 con checks aprobados, revisión aprobada y estado merged.",
    ["No fusiones un PR sin checks.", "Registra una aprobación explícita.", "Usa `pr checks PR-17 pass`, `review approve PR-17` y `pr merge PR-17`."],
    { prs: { "PR-17": { checks: "pending", review: "pending", status: "open" } } },
    [
      ["checks", "Los checks de PR-17 pasaron.", (s) => s.prs?.["PR-17"]?.checks === "pass"],
      ["review", "PR-17 tiene una revisión aprobada.", (s) => s.prs?.["PR-17"]?.review === "approved"],
      ["merged", "PR-17 se fusionó después de sus controles.", (s) => s.prs?.["PR-17"]?.status === "merged"],
    ],
  ),
  mission(
    CHAPTERS.workflow, "workflow-postmortem", "Cerrar el ciclo de mejora",
    "Registra una acción de postmortem y mejora las métricas DORA.",
    "Cierra el postmortem con una acción y registra métricas DORA saludables.",
    ["Una revisión útil deja una acción concreta.", "El postmortem debe cerrarse después de registrar el seguimiento.", "Fija deployment frequency, lead time, change failure rate y recovery time."],
    {
      postmortem: { status: "open", actions: [] },
      dora: { deployments: 2, leadTimeHours: 48, failureRate: 20, recoveryMinutes: 180 },
    },
    [
      ["action", "El postmortem incluye una acción de seguimiento.", (s) => s.postmortem?.actions?.length > 0],
      ["closed", "El postmortem está cerrado.", (s) => s.postmortem?.status === "closed"],
      ["dora", "Las cuatro métricas DORA se actualizaron a valores saludables.", (s) => s.dora?.deployments >= 10 && s.dora?.leadTimeHours <= 8 && s.dora?.failureRate <= 10 && s.dora?.recoveryMinutes <= 60],
    ],
  ),
];

function executeWorkflow(state, input) {
  return execute(state, input, (s, [area, action, ...args]) => {
    if (area === "backlog" && action === "prioritize") {
      requireArgs([area, action, ...args], 4, "backlog prioritize <id> <prioridad>");
      const [id, priorityText] = args;
      const item = s.backlog?.find((entry) => entry.id === id);
      const priority = numeric(priorityText);
      if (!item || !Number.isInteger(priority) || priority < 1) throw new Error("Indica un elemento existente y una prioridad entera positiva.");
      item.priority = priority;
      return `${id} priorizado en ${priority}.`;
    }
    if (area === "kanban" && action === "move") {
      requireArgs([area, action, ...args], 4, "kanban move <id> <backlog|ready|in-progress|review|done>");
      const [id, status] = args;
      if (!s.kanban || !Object.hasOwn(s.kanban, id)) throw new Error("Elemento Kanban desconocido.");
      if (!["backlog", "ready", "in-progress", "review", "done"].includes(status)) throw new Error("Estado Kanban desconocido.");
      s.kanban[id] = status;
      return `${id} movido a ${status}.`;
    }
    if (area === "pr" && action === "checks") {
      requireArgs([area, action, ...args], 4, "pr checks <id> <pass|fail>");
      const [id, result] = args;
      if (!s.prs?.[id] || !["pass", "fail"].includes(result)) throw new Error("PR o resultado de checks no válido.");
      s.prs[id].checks = result;
      return `Checks de ${id}: ${result}.`;
    }
    if (area === "review" && action === "approve") {
      requireArgs([area, action, ...args], 3, "review approve <id>");
      const pr = s.prs?.[args[0]];
      if (!pr || pr.status !== "open") throw new Error("El PR debe existir y estar abierto.");
      pr.review = "approved";
      return `${args[0]} aprobado.`;
    }
    if (area === "pr" && action === "merge") {
      requireArgs([area, action, ...args], 3, "pr merge <id>");
      const pr = s.prs?.[args[0]];
      if (!pr || pr.status !== "open") throw new Error("El PR debe existir y estar abierto.");
      if (pr.checks !== "pass" || pr.review !== "approved") throw new Error("Se requieren checks aprobados y revisión antes de fusionar.");
      pr.status = "merged";
      return `${args[0]} fusionado.`;
    }
    if (area === "postmortem" && action === "action") {
      requireArgs([area, action, ...args], 4, 'postmortem action add "<acción>"');
      if (args[0] !== "add" || !args[1].trim()) throw new Error('Uso: postmortem action add "<acción>"');
      if (s.postmortem.status !== "open") throw new Error("El postmortem ya está cerrado.");
      s.postmortem.actions.push(args[1].trim());
      return "Acción de seguimiento agregada.";
    }
    if (area === "postmortem" && action === "close") {
      requireArgs([area, action], 2, "postmortem close");
      if (!s.postmortem?.actions?.length) throw new Error("Agrega una acción antes de cerrar el postmortem.");
      s.postmortem.status = "closed";
      return "Postmortem cerrado.";
    }
    if (area === "dora" && action === "set") {
      requireArgs([area, action, ...args], 4, "dora set <deployments|lead-time|failure-rate|recovery> <valor>");
      const [metric, valueText] = args;
      const fields = { deployments: ["deployments", 0], "lead-time": ["leadTimeHours", 1], "failure-rate": ["failureRate", 1], recovery: ["recoveryMinutes", 1] };
      if (!fields[metric]) throw new Error("Métrica DORA desconocida.");
      const value = numeric(valueText);
      if (value < 0 || (fields[metric][1] && value > 100)) throw new Error("Valor de métrica fuera de rango.");
      s.dora[fields[metric][0]] = value;
      return `${metric} actualizado a ${value}.`;
    }
    throw new Error("Comando no reconocido. Usa backlog, kanban, pr, review, postmortem o dora.");
  });
}

const devsecopsMissions = [
  mission(
    CHAPTERS.devsecops, "security-secrets", "Eliminar un secreto expuesto",
    "Escanea los secretos del repositorio y elimina la credencial expuesta.",
    "El escaneo final debe quedar limpio y sin secretos activos.",
    ["El repositorio contiene una credencial activa.", "Ejecuta un escaneo para identificarla.", "Usa `secret scan` y `secret remove API_KEY`."],
    { secrets: [{ id: "API_KEY", active: true }], secretScan: { ran: false, findings: 1 } },
    [
      ["scan", "Se ejecutó un escaneo de secretos.", (s) => s.secretScan?.ran === true],
      ["removed", "API_KEY ya no está activa.", (s) => !s.secrets?.some((secret) => secret.id === "API_KEY" && secret.active)],
      ["clean", "El escaneo no encuentra secretos activos.", (s) => s.secretScan?.findings === 0],
    ],
  ),
  mission(
    CHAPTERS.devsecops, "security-scans", "Corregir SAST y DAST",
    "Resuelve los hallazgos de análisis estático y dinámico antes de publicar.",
    "SAST y DAST deben haberse ejecutado y no dejar vulnerabilidades abiertas.",
    ["Revisa los hallazgos de código y aplicación.", "Corrige SQL_INJECTION y XSS.", "Vuelve a ejecutar ambos escaneos después de las correcciones."],
    {
      vulnerabilities: [{ id: "SQL_INJECTION", type: "sast", open: true }, { id: "XSS", type: "dast", open: true }],
      scans: { sast: { ran: false, findings: 1 }, dast: { ran: false, findings: 1 } },
    },
    [
      ["sast", "SAST se ejecutó y no tiene hallazgos.", (s) => s.scans?.sast?.ran && s.scans?.sast?.findings === 0],
      ["dast", "DAST se ejecutó y no tiene hallazgos.", (s) => s.scans?.dast?.ran && s.scans?.dast?.findings === 0],
      ["fixed", "SQL_INJECTION y XSS están corregidas.", (s) => !s.vulnerabilities?.some((item) => item.open)],
    ],
  ),
  mission(
    CHAPTERS.devsecops, "security-policy", "Hacer cumplir la política",
    "Asegura que licencia, artefactos e IAM cumplan la política de publicación.",
    "Completa las tres comprobaciones y ejecuta una evaluación de política aprobada.",
    ["La evaluación inicial debe fallar.", "Aprueba la licencia, firma el artefacto y limita IAM.", "Ejecuta `policy check` de nuevo tras cambiar los controles."],
    { policy: { license: false, artifactSigned: false, leastPrivilege: false, checked: false, passed: false } },
    [
      ["license", "La licencia está aprobada.", (s) => s.policy?.license === true],
      ["controls", "El artefacto está firmado y el rol cumple mínimo privilegio.", (s) => s.policy?.artifactSigned === true && s.policy?.leastPrivilege === true],
      ["passed", "La política se evaluó y aprobó.", (s) => s.policy?.checked === true && s.policy?.passed === true],
    ],
  ),
];

function executeDevsecops(state, input) {
  return execute(state, input, (s, [area, action, ...args]) => {
    if (area === "secret" && action === "scan") {
      requireArgs([area, action], 2, "secret scan");
      s.secretScan = { ran: true, findings: s.secrets.filter((secret) => secret.active).length };
      return `Escaneo de secretos: ${s.secretScan.findings} hallazgo(s).`;
    }
    if (area === "secret" && action === "remove") {
      requireArgs([area, action, ...args], 3, "secret remove <id>");
      const secret = s.secrets.find((item) => item.id === args[0] && item.active);
      if (!secret) throw new Error("No existe un secreto activo con ese id.");
      secret.active = false;
      s.secretScan = { ran: false, findings: s.secrets.filter((item) => item.active).length };
      return `Secreto ${args[0]} eliminado del estado simulado.`;
    }
    if (["sast", "dast"].includes(area) && action === "fix") {
      requireArgs([area, action, ...args], 3, `${area} fix <hallazgo>`);
      const finding = s.vulnerabilities.find((item) => item.id === args[0] && item.type === area && item.open);
      if (!finding) throw new Error("Hallazgo no abierto para este análisis.");
      finding.open = false;
      s.scans[area] = { ran: false, findings: s.vulnerabilities.filter((item) => item.type === area && item.open).length };
      return `${args[0]} corregida; vuelve a ejecutar ${area}.`;
    }
    if (["sast", "dast"].includes(area) && action === "scan") {
      requireArgs([area, action], 2, `${area} scan`);
      s.scans[area] = { ran: true, findings: s.vulnerabilities.filter((item) => item.type === area && item.open).length };
      return `${area.toUpperCase()}: ${s.scans[area].findings} hallazgo(s).`;
    }
    if (area === "policy" && action === "set") {
      requireArgs([area, action, ...args], 4, "policy set <license|artifact|iam> <approved|signed|least-privilege>");
      const [control, value] = args;
      const allowed = { license: "approved", artifact: "signed", iam: "least-privilege" };
      if (allowed[control] !== value) throw new Error("Control o valor de política no válido.");
      const field = { license: "license", artifact: "artifactSigned", iam: "leastPrivilege" }[control];
      s.policy[field] = true;
      s.policy.checked = false;
      s.policy.passed = false;
      return `Control ${control} actualizado.`;
    }
    if (area === "policy" && action === "check") {
      requireArgs([area, action], 2, "policy check");
      s.policy.checked = true;
      s.policy.passed = s.policy.license && s.policy.artifactSigned && s.policy.leastPrivilege;
      return s.policy.passed ? "Política aprobada." : "Política bloqueada: quedan controles pendientes.";
    }
    throw new Error("Comando no reconocido. Usa secret, sast, dast o policy.");
  });
}

export const definitions = Object.freeze({
  observability: Object.freeze({
    id: "observability", chapterId: CHAPTERS.observability, title: "Observabilidad",
    description: "Analiza métricas, logs, trazas y alertas con misiones locales y reproducibles.",
    missions: observabilityMissions, execute: executeObservability,
  }),
  cloud: Object.freeze({
    id: "cloud", chapterId: CHAPTERS.cloud, title: "Cloud",
    description: "Practica topología, IAM, objetivos de servicio y optimización de costos.",
    missions: cloudMissions, execute: executeCloud,
  }),
  workflow: Object.freeze({
    id: "workflow", chapterId: CHAPTERS.workflow, title: "Ingeniería de software",
    description: "Gestiona el flujo de trabajo, las revisiones, los postmortems y las métricas DORA.",
    missions: workflowMissions, execute: executeWorkflow,
  }),
  devsecops: Object.freeze({
    id: "devsecops", chapterId: CHAPTERS.devsecops, title: "DevSecOps",
    description: "Practica controles de secretos, análisis de vulnerabilidades y políticas de publicación.",
    missions: devsecopsMissions, execute: executeDevsecops,
  }),
});

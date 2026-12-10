const CHAPTERS = Object.freeze({
  code: { chapterId: "02-lenguaje", title: "Código y ejecución" },
  linux: { chapterId: "03-linux", title: "Linux y procesos" },
  network: { chapterId: "04-redes", title: "Redes y diagnóstico" },
  server: { chapterId: "05-servidores", title: "Servidores web" },
});

const clone = (value) => JSON.parse(JSON.stringify(value));
const objective = (id, label, passed) => ({ id, label, passed: Boolean(passed) });

function mission(labId, chapterId, id, title, description, objectiveText, hints, setupState, checks) {
  return {
    id,
    chapterId,
    title,
    description,
    objective: objectiveText,
    hints,
    setupState,
    validate(state) {
      const objectives = checks.map(([key, label, check]) => objective(key, label, check(state)));
      return { completed: objectives.length > 0 && objectives.every((item) => item.passed), objectives };
    },
  };
}

function parseInput(input) {
  if (typeof input !== "string" || input.length > 1000 || /[\u0000-\u001f\u007f;|&$`<>]/u.test(input)) {
    throw new Error("Entrada inválida: usa un comando simple, sin operadores de shell.");
  }
  const tokens = [];
  let token = "";
  let quote = "";
  let active = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quote) {
      if (character === quote) quote = "";
      else if (character === "\\" && input[index + 1] === quote) {
        token += input[index + 1];
        index += 1;
      } else token += character;
    } else if (character === "'" || character === '"') {
      quote = character;
      active = true;
    } else if (/\s/u.test(character)) {
      if (active) tokens.push(token);
      token = "";
      active = false;
    } else {
      token += character;
      active = true;
    }
  }
  if (quote) throw new Error("Falta cerrar una comilla.");
  if (active) tokens.push(token);
  if (!tokens.length || tokens.length > 32) throw new Error("Escribe un comando válido de hasta 32 argumentos.");
  return tokens;
}

function executeWith(state, input, handler) {
  let tokens;
  try {
    tokens = parseInput(input);
  } catch (error) {
    return { nextState: state, output: error.message, ok: false };
  }
  const nextState = clone(state);
  try {
    const output = handler(nextState, tokens);
    return { nextState, output, ok: true };
  } catch (error) {
    return { nextState: state, output: error.message, ok: false };
  }
}

function codeExecute(state, tokens) {
  const [command, ...args] = tokens;
  if (command === "log") {
    if (args.length < 2 || !["DEBUG", "INFO", "WARN", "ERROR"].includes(args[0].toUpperCase())) {
      throw new Error("Uso: log DEBUG|INFO|WARN|ERROR mensaje");
    }
    const level = args.shift().toUpperCase();
    const message = args.join(" ");
    state.logs.push({ level, message, sequence: state.logs.length + 1 });
    return `Log ${level} registrado: ${message}`;
  }
  if (command === "retry") {
    const job = state.jobs[args[0]];
    if (!job || args.length !== 1) throw new Error("Uso: retry <job> (job inexistente)");
    if (job.status === "succeeded") return `${args[0]} ya terminó correctamente.`;
    if (job.attempts >= job.maxAttempts) throw new Error(`${args[0]} agotó sus reintentos; aumenta su límite primero.`);
    job.attempts += 1;
    if (job.attempts <= job.failuresRemaining) {
      job.status = "retrying";
      job.delays.push(2 ** (job.attempts - 1));
      return `Intento ${job.attempts}/${job.maxAttempts} fallido; reintento en ${job.delays.at(-1)} s.`;
    }
    job.status = "succeeded";
    return `Intento ${job.attempts}/${job.maxAttempts} correcto; ${args[0]} completado.`;
  }
  if (command === "env") {
    if (args[0] === "set" && args.length === 2) {
      const pair = args[1].match(/^([A-Z_][A-Z0-9_]*)=(.*)$/u);
      if (!pair) throw new Error("Uso: env set NOMBRE=valor");
      state.env[pair[1]] = pair[2];
      state.envValidation = null;
      return `${pair[1]} actualizada en el entorno simulado.`;
    }
    if (args.length === 1 && args[0] === "validate") {
      const port = Number(state.env.PORT);
      const apiUrlValid = (() => {
        try {
          return new URL(state.env.API_URL).protocol === "https:";
        } catch {
          return false;
        }
      })();
      state.envValidation = {
        PORT: Number.isInteger(port) && port > 0 && port <= 65535,
        API_URL: apiUrlValid,
      };
      return Object.values(state.envValidation).every(Boolean)
        ? "Entorno válido: PORT y API_URL cumplen el esquema."
        : `Entorno inválido: ${Object.entries(state.envValidation).filter(([, valid]) => !valid).map(([key]) => key).join(", ")}.`;
    }
    throw new Error("Uso: env set NOMBRE=valor | env validate");
  }
  throw new Error("Comandos disponibles: log, retry, env.");
}

const codeMissions = [
  mission("code", CHAPTERS.code.chapterId, "code-logs", "Registrar un error útil",
    "Añade un log de error que permita localizar la petición fallida.",
    "El registro ERROR contiene el identificador req-7f2.",
    ["Los niveles aceptados incluyen ERROR.", "Incluye el identificador de petición en el mensaje.", "Prueba: log ERROR request req-7f2 failed."],
    () => ({ logs: [], jobs: {}, env: {}, envValidation: null }),
    [["error-log", "Existe un log de nivel ERROR con req-7f2.", (state) => state.logs.some((entry) => entry.level === "ERROR" && entry.message.includes("req-7f2"))]]),
  mission("code", CHAPTERS.code.chapterId, "code-retry", "Reintentar una tarea transitoria",
    "Aplica reintentos acotados con espera creciente a un despliegue intermitente.",
    "El despliegue termina correctamente tras dos fallos transitorios.",
    ["Los reintentos están limitados por maxAttempts.", "Cada fallo programa una espera exponencial.", "Ejecuta retry deploy hasta que el estado sea succeeded."],
    () => ({ logs: [], jobs: { deploy: { attempts: 0, maxAttempts: 3, failuresRemaining: 2, status: "pending", delays: [] } }, env: {}, envValidation: null }),
    [["success", "El despliegue terminó correctamente.", (state) => state.jobs.deploy?.status === "succeeded"],
      ["bounded", "Se respetó el máximo de tres intentos.", (state) => state.jobs.deploy?.attempts === 3 && state.jobs.deploy?.attempts <= state.jobs.deploy?.maxAttempts],
      ["backoff", "Se aplicó espera exponencial de 1 y 2 segundos.", (state) => JSON.stringify(state.jobs.deploy?.delays) === "[1,2]"]]),
  mission("code", CHAPTERS.code.chapterId, "code-env", "Validar configuración de entorno",
    "Corrige y valida las variables necesarias antes de arrancar la aplicación.",
    "PORT es un puerto válido y API_URL usa HTTPS.",
    ["Usa env set NOMBRE=valor.", "PORT debe ser un entero entre 1 y 65535.", "API_URL debe comenzar con https://; termina con env validate."],
    () => ({ logs: [], jobs: {}, env: { PORT: "eighty", API_URL: "http://api.example.test" }, envValidation: null }),
    [["port", "PORT es válido.", (state) => state.envValidation?.PORT === true],
      ["url", "API_URL es una URL HTTPS.", (state) => state.envValidation?.API_URL === true]]),
];

function normalizePath(path, cwd) {
  const parts = (path.startsWith("/") ? path : `${cwd}/${path}`).split("/");
  const normalized = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") normalized.pop();
    else normalized.push(part);
  }
  return `/${normalized.join("/")}`;
}

function linuxExecute(state, tokens) {
  const [command, ...args] = tokens;
  const path = normalizePath(args[0] || state.cwd, state.cwd);
  if (command === "pwd" && args.length === 0) return state.cwd;
  if (command === "ls" && args.length <= 1) {
    if (!state.fs.dirs.includes(path)) throw new Error(`No existe el directorio: ${path}`);
    const prefix = path === "/" ? "/" : `${path}/`;
    const entries = new Set();
    for (const dir of state.fs.dirs) {
      if (dir.startsWith(prefix) && dir !== path) entries.add(dir.slice(prefix.length).split("/")[0] + "/");
    }
    for (const file of Object.keys(state.fs.files)) {
      if (file.startsWith(prefix)) entries.add(file.slice(prefix.length).split("/")[0]);
    }
    return [...entries].sort().join("  ") || "(directorio vacío)";
  }
  if (command === "cd" && args.length === 1) {
    if (!state.fs.dirs.includes(path)) throw new Error(`No existe el directorio: ${path}`);
    state.cwd = path;
    return `Directorio actual: ${state.cwd}`;
  }
  if (command === "cat" && args.length === 1) {
    if (!Object.hasOwn(state.fs.files, path)) throw new Error(`No existe el archivo: ${path}`);
    state.readFiles = [...new Set([...state.readFiles, path])];
    return state.fs.files[path];
  }
  if (command === "mkdir" && args.length === 1) {
    const parent = path.slice(0, path.lastIndexOf("/")) || "/";
    if (state.fs.dirs.includes(path)) throw new Error(`El directorio ya existe: ${path}`);
    if (!state.fs.dirs.includes(parent)) throw new Error(`No existe el directorio padre: ${parent}`);
    state.fs.dirs.push(path);
    return `Directorio creado: ${path}`;
  }
  if (command === "touch" && args.length === 1) {
    const parent = path.slice(0, path.lastIndexOf("/")) || "/";
    if (!state.fs.dirs.includes(parent)) throw new Error(`No existe el directorio padre: ${parent}`);
    state.fs.files[path] ??= "";
    return `Archivo preparado: ${path}`;
  }
  if (command === "write" && args.length === 2) {
    const target = normalizePath(args[0], state.cwd);
    const parent = target.slice(0, target.lastIndexOf("/")) || "/";
    if (!state.fs.dirs.includes(parent)) throw new Error(`No existe el directorio padre: ${parent}`);
    state.fs.files[target] = args[1];
    return `Escrito en ${target}.`;
  }
  if (command === "ps" && args.length === 0) {
    state.processesInspected = true;
    return ["PID  STATUS      COMMAND", ...state.processes.map((process) => `${process.pid}    ${process.status.padEnd(10)} ${process.command}`)].join("\n");
  }
  if (command === "kill" && args.length === 1 && /^\d+$/u.test(args[0])) {
    const process = state.processes.find((item) => item.pid === Number(args[0]));
    if (!process || process.status === "terminated") throw new Error("PID inexistente o ya terminado.");
    process.status = "terminated";
    return `Proceso ${process.pid} terminado.`;
  }
  throw new Error("Comandos disponibles: pwd, ls, cd, cat, mkdir, touch, write, ps, kill.");
}

const linuxMissions = [
  mission("linux", CHAPTERS.linux.chapterId, "linux-logs", "Leer los logs del servicio",
    "Localiza el registro de inicio fallido en el sistema de archivos virtual.",
    "Se ha leído /var/log/app.log, que contiene el error de inicio.",
    ["Usa rutas absolutas o cambia de directorio.", "cat muestra el contenido de un archivo.", "Prueba: cat /var/log/app.log."],
    () => ({ cwd: "/", fs: { dirs: ["/", "/var", "/var/log", "/srv", "/srv/app"], files: { "/var/log/app.log": "2026-12-10 ERROR: app failed to bind port 8080" } }, readFiles: [], processes: [], processesInspected: false }),
    [["read", "Se leyó el log correcto.", (state) => state.readFiles.includes("/var/log/app.log")],
      ["error", "El log registra un error de inicio.", (state) => state.fs.files["/var/log/app.log"].includes("ERROR")]]),
  mission("linux", CHAPTERS.linux.chapterId, "linux-vfs", "Crear una marca de mantenimiento",
    "Usa comandos de archivos para dejar una marca persistente en la aplicación.",
    "Existe /srv/app/ready.flag con el contenido ready.",
    ["Comprueba el árbol con ls.", "write crea el archivo si existe el directorio padre.", "Prueba: write /srv/app/ready.flag ready."],
    () => ({ cwd: "/srv", fs: { dirs: ["/", "/var", "/var/log", "/srv", "/srv/app"], files: {} }, readFiles: [], processes: [], processesInspected: false }),
    [["file", "La marca existe en el VFS.", (state) => Object.hasOwn(state.fs.files, "/srv/app/ready.flag")],
      ["content", "La marca contiene ready.", (state) => state.fs.files["/srv/app/ready.flag"] === "ready"]]),
  mission("linux", CHAPTERS.linux.chapterId, "linux-processes", "Detener un proceso bloqueado",
    "Inspecciona los procesos y termina el worker bloqueado con el PID correcto.",
    "El proceso 2042 está terminado después de inspeccionar la tabla de procesos.",
    ["ps muestra los procesos simulados.", "kill recibe un PID numérico.", "Termina el PID 2042."],
    () => ({ cwd: "/", fs: { dirs: ["/"], files: {} }, readFiles: [], processes: [{ pid: 2042, status: "running", command: "worker --queue=mail" }, { pid: 2050, status: "running", command: "sshd" }], processesInspected: false }),
    [["inspected", "Se inspeccionó la tabla de procesos.", (state) => state.processesInspected],
      ["stopped", "El worker 2042 terminó.", (state) => state.processes.find((item) => item.pid === 2042)?.status === "terminated"]]),
];

function networkExecute(state, tokens) {
  const [command, ...args] = tokens;
  if (command === "dig" && args.length === 1) {
    const host = args[0].toLowerCase().replace(/\.$/u, "");
    const address = state.dnsRecords[host];
    if (!address) throw new Error(`No hay registro DNS simulado para ${host}.`);
    state.observations.dns[host] = address;
    return `${host}. 60 IN A ${address}`;
  }
  if (command === "curl" && args.length === 2 && args[0] === "-I") {
    let url;
    try {
      url = new URL(args[1]);
    } catch {
      throw new Error("Uso: curl -I https://host/ruta");
    }
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Solo se admiten URLs HTTP(S).");
    const response = state.httpResponses[url.hostname.toLowerCase()];
    if (!response) throw new Error(`No hay respuesta HTTP simulada para ${url.hostname}.`);
    state.observations.headers[url.hostname.toLowerCase()] = clone(response.headers);
    return [`HTTP/1.1 ${response.status} ${response.reason}`, ...Object.entries(response.headers).map(([key, value]) => `${key}: ${value}`)].join("\n");
  }
  if (command === "osi" && args.length === 2 && args[0] === "diagnose") {
    const host = args[1].toLowerCase();
    const path = state.osiPaths[host];
    if (!path) throw new Error(`No existe una ruta de diagnóstico para ${host}.`);
    state.observations.diagnostics[host] = clone(path);
    return path.layers.map((item) => `L${item.layer} ${item.name}: ${item.status}`).join("\n");
  }
  throw new Error("Comandos disponibles: dig <host>, curl -I <url>, osi diagnose <host>.");
}

const networkMissions = [
  mission("network", CHAPTERS.network.chapterId, "network-dns", "Resolver el nombre de API",
    "Comprueba la resolución DNS del endpoint interno antes de investigar la aplicación.",
    "api.example.test resuelve a 10.20.0.15.",
    ["dig realiza una consulta DNS simulada.", "Usa el nombre completo del endpoint.", "Prueba: dig api.example.test."],
    () => ({ dnsRecords: { "api.example.test": "10.20.0.15" }, httpResponses: {}, osiPaths: {}, observations: { dns: {}, headers: {}, diagnostics: {} } }),
    [["resolved", "El host resuelve a la dirección esperada.", (state) => state.observations.dns["api.example.test"] === "10.20.0.15"]]),
  mission("network", CHAPTERS.network.chapterId, "network-headers", "Inspeccionar cabeceras HTTP",
    "Inspecciona las cabeceras de respuesta para comprobar el transporte seguro.",
    "La respuesta incluye Strict-Transport-Security y un identificador de petición.",
    ["curl -I solicita solo las cabeceras.", "Usa HTTPS para el host del servicio.", "Prueba: curl -I https://shop.example.test/."],
    () => ({ dnsRecords: {}, httpResponses: { "shop.example.test": { status: 200, reason: "OK", headers: { server: "nginx", "content-type": "text/html", "strict-transport-security": "max-age=31536000", "x-request-id": "req-7f2" } } }, osiPaths: {}, observations: { dns: {}, headers: {}, diagnostics: {} } }),
    [["hsts", "La respuesta anuncia HSTS.", (state) => Boolean(state.observations.headers["shop.example.test"]?.["strict-transport-security"])],
      ["request-id", "La respuesta incluye X-Request-ID.", (state) => Boolean(state.observations.headers["shop.example.test"]?.["x-request-id"])] ]),
  mission("network", CHAPTERS.network.chapterId, "network-osi", "Aislar un fallo de transporte",
    "Usa el diagnóstico por capas para localizar el bloqueo entre el cliente y la API.",
    "Las capas inferiores están disponibles y la capa de transporte identifica el bloqueo.",
    ["osi diagnose muestra el estado por capa.", "La capa 3 confirma conectividad IP.", "Prueba: osi diagnose app.internal."],
    () => ({ dnsRecords: {}, httpResponses: {}, osiPaths: { "app.internal": { layers: [{ layer: 1, name: "Física", status: "up" }, { layer: 2, name: "Enlace", status: "up" }, { layer: 3, name: "Red", status: "up" }, { layer: 4, name: "Transporte TCP/443", status: "blocked" }, { layer: 7, name: "Aplicación", status: "unreachable" }] } }, observations: { dns: {}, headers: {}, diagnostics: {} } }),
    [["network", "Las capas física, enlace y red están disponibles.", (state) => state.observations.diagnostics["app.internal"]?.layers.slice(0, 3).every((item) => item.status === "up")],
      ["transport", "Se localizó el bloqueo en TCP/443.", (state) => state.observations.diagnostics["app.internal"]?.layers.find((item) => item.layer === 4)?.status === "blocked"]]),
];

function validServerName(value) {
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/iu.test(value) && !value.includes("..");
}

function validProxy(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

function serverExecute(state, tokens) {
  const [command, ...args] = tokens;
  if (command === "nginx" && args[0] === "set" && args.length === 3) {
    const [, key, value] = args;
    if (!["server_name", "proxy_pass"].includes(key)) throw new Error("Claves editables: server_name, proxy_pass.");
    state.config[key] = value;
    state.tested = false;
    state.testPassed = false;
    return `${key} configurado. Ejecuta nginx test antes de recargar.`;
  }
  if (command === "nginx" && (args.length === 1 && args[0] === "test" || args.length === 1 && args[0] === "-t")) {
    state.testPassed = validServerName(state.config.server_name) && validProxy(state.config.proxy_pass);
    state.tested = true;
    return state.testPassed ? "syntax is ok; configuration test is successful" : "nginx: configuration test failed";
  }
  if (command === "nginx" && args.length === 1 && args[0] === "reload") {
    if (!state.tested || !state.testPassed) throw new Error("La configuración requiere un nginx test exitoso antes de reload.");
    state.active = clone(state.config);
    state.reloaded = true;
    return "Nginx recargado con la configuración validada.";
  }
  if (command === "ufw" && args[0] === "status" && args.length === 1) {
    return `Status: ${state.ufw.enabled ? "active" : "inactive"}\n${Object.entries(state.ufw.rules).map(([port, action]) => `${port} ${action}`).join("\n")}`;
  }
  if (command === "ufw" && ["allow", "deny"].includes(args[0]) && args.length === 2 && /^\d{1,5}\/(tcp|udp)$/u.test(args[1])) {
    const [port] = args[1].split("/");
    if (Number(port) < 1 || Number(port) > 65535) throw new Error("Puerto fuera de rango.");
    state.ufw.rules[args[1]] = args[0];
    return `Regla añadida: ${args[0]} ${args[1]}.`;
  }
  if (command === "ufw" && args.length === 1 && args[0] === "enable") {
    state.ufw.enabled = true;
    return "Firewall activado.";
  }
  throw new Error("Comandos disponibles: nginx set|test|reload, ufw allow|deny|status|enable.");
}

const serverMissions = [
  mission("server", CHAPTERS.server.chapterId, "server-vhost", "Configurar el nombre virtual",
    "Corrige el nombre del sitio y aplica solo una configuración validada.",
    "Nginx sirve app.example.test desde su configuración activa.",
    ["nginx set cambia una directiva.", "nginx test valida la sintaxis antes de reload.", "Configura server_name app.example.test."],
    () => ({ config: { server_name: "_", proxy_pass: "http://127.0.0.1:3000" }, active: { server_name: "_", proxy_pass: "http://127.0.0.1:3000" }, tested: false, testPassed: false, reloaded: false, ufw: { enabled: false, rules: {} } }),
    [["active-name", "El nombre correcto está activo.", (state) => state.active.server_name === "app.example.test"],
      ["validated", "La configuración se probó y recargó.", (state) => state.testPassed && state.reloaded]]),
  mission("server", CHAPTERS.server.chapterId, "server-proxy", "Corregir el proxy de aplicación",
    "Actualiza el upstream local y recarga Nginx sin aplicar una configuración inválida.",
    "El proxy activo reenvía a http://127.0.0.1:3000.",
    ["La directiva editable es proxy_pass.", "El upstream requiere protocolo HTTP(S).", "Usa nginx test y luego nginx reload."],
    () => ({ config: { server_name: "app.example.test", proxy_pass: "http://127.0.0.1:8080" }, active: { server_name: "app.example.test", proxy_pass: "http://127.0.0.1:8080" }, tested: false, testPassed: false, reloaded: false, ufw: { enabled: false, rules: {} } }),
    [["upstream", "El upstream activo usa el puerto 3000.", (state) => state.active.proxy_pass === "http://127.0.0.1:3000"],
      ["validated", "El upstream se validó antes de recargar.", (state) => state.testPassed && state.reloaded]]),
  mission("server", CHAPTERS.server.chapterId, "server-firewall", "Restringir el acceso con UFW",
    "Permite tráfico web y SSH, pero evita exponer directamente el puerto de la aplicación.",
    "UFW está activo, permite 22/tcp y 80/tcp, y deniega 3000/tcp.",
    ["ufw status inspecciona el estado actual.", "Las reglas usan puerto/protocolo, por ejemplo 80/tcp.", "Ajusta las reglas necesarias y ejecuta ufw enable."],
    () => ({ config: { server_name: "app.example.test", proxy_pass: "http://127.0.0.1:3000" }, active: { server_name: "app.example.test", proxy_pass: "http://127.0.0.1:3000" }, tested: true, testPassed: true, reloaded: true, ufw: { enabled: false, rules: { "22/tcp": "allow", "3000/tcp": "allow" } } }),
    [["enabled", "El firewall está activo.", (state) => state.ufw.enabled],
      ["web", "SSH y HTTP están permitidos.", (state) => state.ufw.rules["22/tcp"] === "allow" && state.ufw.rules["80/tcp"] === "allow"],
      ["private", "El puerto interno 3000 está denegado.", (state) => state.ufw.rules["3000/tcp"] === "deny"]]),
];

export const definitions = Object.freeze({
  code: { id: "code", ...CHAPTERS.code, description: "Simula logs, reintentos y validación de configuración en una aplicación.", missions: codeMissions, execute: (state, input) => executeWith(state, input, codeExecute) },
  linux: { id: "linux", ...CHAPTERS.linux, description: "Explora un sistema de archivos virtual y administra procesos simulados.", missions: linuxMissions, execute: (state, input) => executeWith(state, input, linuxExecute) },
  network: { id: "network", ...CHAPTERS.network, description: "Practica resolución DNS, lectura de cabeceras y diagnóstico por capas OSI.", missions: networkMissions, execute: (state, input) => executeWith(state, input, networkExecute) },
  server: { id: "server", ...CHAPTERS.server, description: "Configura Nginx de forma segura y administra reglas de firewall UFW.", missions: serverMissions, execute: (state, input) => executeWith(state, input, serverExecute) },
});

export { parseInput };

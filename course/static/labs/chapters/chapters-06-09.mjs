const CHAPTERS = Object.freeze({
  containers: "06-contenedores",
  orchestration: "07-kubernetes",
  iac: "08-iac",
  cicd: "09-cicd",
});

function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
  }
  return value;
}

function result(nextState, output, ok = true) {
  return { nextState, output: String(output), ok };
}

function tokenize(input) {
  if (typeof input !== "string") throw new TypeError("El comando debe ser texto.");
  const tokens = [];
  let token = "";
  let quote = null;
  let escaped = false;
  let active = false;
  for (const char of input.trim()) {
    if (escaped) {
      token += char;
      escaped = false;
      active = true;
    } else if (char === "\\" && quote) {
      escaped = true;
    } else if (quote) {
      if (char === quote) quote = null;
      else token += char;
      active = true;
    } else if (char === "'" || char === '"') {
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
  if (escaped || quote) throw new Error("Falta cerrar una comilla.");
  if (active) tokens.push(token);
  return tokens;
}

function commandInput(input) {
  if (typeof input === "string") return { args: tokenize(input), data: null };
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("La entrada debe ser un comando o una operación.");
  }
  if (typeof input.command === "string") return { args: tokenize(input.command), data: input };
  return { args: [], data: input };
}

function objectiveResult(objectives, passed) {
  const results = objectives.map((item, index) => ({
    id: item.id,
    label: item.label,
    passed: Boolean(passed[index]),
  }));
  return { completed: results.every((item) => item.passed), objectives: results };
}

function mission(definition, setupState, validate) {
  return {
    ...definition,
    chapterId: CHAPTERS[definition.labId],
    setupState,
    validate,
  };
}

function validation(objectives, predicates) {
  return (state) => objectiveResult(objectives, predicates.map((predicate) => predicate(state)));
}

function objective(id, label) {
  return { id, label };
}

function safeContent(content, label) {
  if (typeof content !== "string" || content.length > 100_000) {
    throw new Error(`${label} debe ser texto de hasta 100 KB.`);
  }
  return content;
}

function failed(state, message) {
  return result(state, message, false);
}

function dockerfileInfo(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
  const from = lines.filter((line) => /^FROM\s+/i.test(line)).at(-1)?.split(/\s+/).at(-1) || "";
  const user = lines.filter((line) => /^USER\s+/i.test(line)).at(-1)?.split(/\s+/)[1] || "";
  const copy = lines.some((line) => /^COPY\s+--chown=[\w.-]+:[\w.-]+\s+/i.test(line));
  const runs = lines.filter((line) => /^RUN\s+/i.test(line)).length;
  const command = lines.find((line) => /^CMD\s+/i.test(line)) || "";
  const exposed = lines.filter((line) => /^EXPOSE\s+\d+/i.test(line)).map((line) => Number(line.split(/\s+/)[1]));
  return {
    from,
    user,
    copy,
    runs,
    command,
    exposed,
    secure: /^[\w./-]+:\d+(?:\.\d+)*-alpine[\w.-]*$/i.test(from)
      && user.toLowerCase() !== "root"
      && Boolean(user)
      && copy
      && runs <= 2
      && Boolean(command),
    service: /node["']?\s*,?\s*["']?server\.js|npm\s+(?:start|run\s+start)/i.test(command),
  };
}

function dockerSetup(dockerfile) {
  return {
    dockerfile,
    images: {},
    containers: {},
    networks: {},
    logsRead: [],
    sequence: 0,
  };
}

function dockerExecute(state, input) {
  let parsed;
  try { parsed = commandInput(input); } catch (error) { return failed(state, error.message); }
  const { args, data } = parsed;
  if (data?.type === "dockerfile") {
    try {
      const next = clone(state);
      next.dockerfile = safeContent(data.content, "Dockerfile");
      return result(next, "Dockerfile actualizado. Vuelve a construir la imagen.");
    } catch (error) {
      return failed(state, error.message);
    }
  }
  if (!args.length || args[0] !== "docker") return failed(state, "Usa docker build, run, network, logs o dockerfile set.");
  const next = clone(state);
  const [subcommand, ...rest] = args.slice(1);
  if (subcommand === "dockerfile" && rest[0] === "set") {
    const text = rest.slice(1).join(" ");
    if (!text) return failed(state, "Indica el contenido del Dockerfile entre comillas.");
    next.dockerfile = text;
    return result(next, "Dockerfile actualizado. Vuelve a construir la imagen.");
  }
  if (subcommand === "build") {
    const tagIndex = rest.indexOf("-t");
    const tag = tagIndex >= 0 ? rest[tagIndex + 1] : null;
    if (!tag || !/^[\w./-]+:[\w.-]+$/.test(tag)) return failed(state, "Uso: docker build -t nombre:version .");
    if (!rest.includes(".")) return failed(state, "Indica el contexto de build con `.`.");
    const info = dockerfileInfo(state.dockerfile || "");
    if (!info.from || !info.command) return failed(state, "Dockerfile inválido: necesitas FROM y CMD.");
    next.images[tag] = { ...info, tag, digest: `sha256:sim-${++next.sequence}` };
    return result(next, `Imagen ${tag} construida con ${info.runs} capa(s) RUN.`);
  }
  if (subcommand === "run") {
    const nameIndex = rest.indexOf("--name");
    const name = nameIndex >= 0 ? rest[nameIndex + 1] : `container-${next.sequence + 1}`;
    const positional = [];
    for (let index = 0; index < rest.length; index += 1) {
      const part = rest[index];
      if (["--name", "--network", "-p", "-e", "--label"].includes(part)) index += 1;
      else if (!part.startsWith("-")) positional.push(part);
    }
    const image = positional.at(-1);
    if (!name || !/^[\w.-]+$/.test(name) || !image || !next.images[image]) {
      return failed(state, "Indica una imagen construida y un nombre de contenedor válido.");
    }
    if (next.containers[name]) return failed(state, `Ya existe el contenedor ${name}.`);
    const networkIndex = rest.indexOf("--network");
    const network = networkIndex >= 0 ? rest[networkIndex + 1] : null;
    if (network && !next.networks[network]) return failed(state, `La red ${network} no existe.`);
    const ports = rest.flatMap((part, index) => part === "-p" && rest[index + 1] ? [rest[index + 1]] : []);
    if (ports.some((port) => !/^\d{1,5}:\d{1,5}$/.test(port)
      || port.split(":").some((number) => Number(number) > 65535))) {
      return failed(state, "El mapeo de puerto debe tener el formato host:contenedor.");
    }
    const built = next.images[image];
    const running = Boolean(built.service);
    next.containers[name] = {
      name, image, running, network, ports,
      logs: running ? [`${name}: servicio escuchando${built.exposed[0] ? ` en :${built.exposed[0]}` : ""}`] : [`${name}: proceso finalizado`],
    };
    if (network) next.networks[network].containers.push(name);
    next.sequence += 1;
    return result(next, running ? `Contenedor ${name} iniciado desde ${image}.` : `Contenedor ${name} terminó al iniciar.`);
  }
  if (subcommand === "network" && rest[0] === "create") {
    const name = rest[1];
    if (!name || !/^[\w.-]+$/.test(name) || next.networks[name]) return failed(state, "Indica un nombre de red válido y nuevo.");
    next.networks[name] = { name, containers: [] };
    return result(next, `Red ${name} creada.`);
  }
  if (subcommand === "network" && rest[0] === "connect") {
    const [network, name] = rest.slice(1);
    if (!next.networks[network] || !next.containers[name]) return failed(state, "La red y el contenedor deben existir.");
    next.containers[name].network = network;
    if (!next.networks[network].containers.includes(name)) next.networks[network].containers.push(name);
    return result(next, `${name} conectado a ${network}.`);
  }
  if (subcommand === "logs") {
    const name = rest[0];
    const container = next.containers[name];
    if (!container) return failed(state, `No existe el contenedor ${name || ""}.`);
    next.logsRead = [...new Set([...(next.logsRead || []), name])];
    return result(next, container.logs.join("\n"));
  }
  if (subcommand === "ps") {
    return result(state, Object.values(state.containers || {}).map(({ name, image, running }) =>
      `${name}\t${image}\t${running ? "running" : "exited"}`).join("\n") || "No hay contenedores.");
  }
  return failed(state, "Comando Docker no reconocido.");
}

const dockerMissions = [
  mission({
    labId: "containers", id: "secure-image", title: "Imagen segura y reproducible",
    description: "Corrige el Dockerfile para fijar una base ligera, reducir capas y usar un usuario sin privilegios.",
    objective: "Construye una imagen con base versionada, COPY con ownership, una capa RUN y USER no-root.",
    hints: [
      "Usa una etiqueta Alpine versionada, no `latest`.",
      "Copia con `COPY --chown=node:node` y termina con `USER node`.",
      "Actualiza el archivo y ejecuta `docker build -t roadmap/api:1.0 .`.",
    ],
  }, () => dockerSetup("FROM node:latest\nWORKDIR /app\nCOPY . .\nRUN npm install\nUSER root\nCMD [\"node\", \"server.js\"]"), validation([
    objective("hardened", "La imagen usa base fijada, ownership no-root y usuario sin privilegios."),
    objective("non-root", "El proceso de la imagen usa un usuario no-root."),
    objective("built", "La imagen segura se construyó correctamente."),
  ], [
    (state) => Object.values(state.images).some((image) => /-alpine/i.test(image.from) && !/:latest$/i.test(image.from)
      && image.copy),
    (state) => Object.values(state.images).some((image) => image.user && image.user.toLowerCase() !== "root"),
    (state) => Object.values(state.images).some((image) => image.secure),
  ])),
  mission({
    labId: "containers", id: "run-service", title: "Construye y publica el servicio",
    description: "Construye una imagen de servicio y ejecútala con el puerto de aplicación publicado.",
    objective: "El contenedor del servicio debe estar activo y publicar el puerto 8080 en el host.",
    hints: [
      "Construye una imagen cuyo CMD arranque `node server.js`.",
      "Usa `docker run --name api -p 8080:8080 roadmap/api:1.0`.",
      "Comprueba el contenedor con `docker ps`.",
    ],
  }, () => dockerSetup("FROM node:20-alpine\nWORKDIR /app\nCOPY --chown=node:node . .\nRUN npm ci\nUSER node\nEXPOSE 8080\nCMD [\"node\", \"server.js\"]"), validation([
    objective("built", "Existe una imagen construida para la aplicación."),
    objective("running", "El contenedor está ejecutándose."),
    objective("published", "El puerto 8080 del contenedor se publica en el host."),
  ], [
    (state) => Object.keys(state.images).length > 0,
    (state) => Object.values(state.containers).some((container) => container.running),
    (state) => Object.values(state.containers).some((container) => container.running && container.ports.includes("8080:8080")),
  ])),
  mission({
    labId: "containers", id: "network-and-logs", title: "Red y diagnóstico de contenedores",
    description: "Conecta los servicios a una red aislada y consulta los logs de la API.",
    objective: "API y base de datos deben compartir una red Docker y los logs de la API deben haberse consultado.",
    hints: [
      "Crea una red con `docker network create backend`.",
      "Arranca ambos contenedores con `--network backend` o conéctalos después.",
      "Consulta `docker logs api` para confirmar que el servicio escucha.",
    ],
  }, () => dockerSetup("FROM node:20-alpine\nWORKDIR /app\nCOPY --chown=node:node . .\nUSER node\nEXPOSE 8080\nCMD [\"node\", \"server.js\"]"), validation([
    objective("network", "La red backend existe."),
    objective("shared-network", "API y base de datos comparten la red backend."),
    objective("logs", "Los logs de la API se consultaron."),
  ], [
    (state) => Boolean(state.networks.backend),
    (state) => Boolean(state.containers.api?.running && state.containers.db?.running
      && state.containers.api.network === "backend" && state.containers.db.network === "backend"),
    (state) => state.logsRead.includes("api"),
  ])),
];

function parseYamlResource(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 100_000) throw new Error("Manifiesto YAML vacío o demasiado largo.");
  if (/[{}]/.test(text.replace(/["'][^"']*["']/g, ""))) throw new Error("YAML inválido: llaves inesperadas.");
  const lines = text.split(/\r?\n/);
  const get = (pattern) => lines.map((line) => line.match(pattern)).find(Boolean)?.[1];
  const kind = get(/^\s*kind:\s*([A-Za-z]+)\s*$/)?.toLowerCase();
  const name = get(/^\s{2}name:\s*([A-Za-z0-9._-]+)\s*$/);
  if (!kind || !name || !get(/^\s*apiVersion:\s*(\S+)/)) throw new Error("YAML inválido: requiere apiVersion, kind y metadata.name.");
  const scalar = (pattern) => get(pattern);
  if (kind === "deployment") {
    const replicas = Number(scalar(/^\s{2}replicas:\s*(\d+)\s*$/) || 1);
    const image = scalar(/^\s{10}image:\s*([^\s#]+)\s*$/) || "";
    const containerName = scalar(/^\s{10}-?\s*name:\s*([A-Za-z0-9._-]+)\s*$/) || name;
    const request = scalar(/^\s{14}memory:\s*["']?(\d+Mi)["']?\s*$/);
    const limitLine = lines.findIndex((line) => /^\s{12}limits:\s*$/.test(line));
    const requestLine = lines.findIndex((line) => /^\s{12}requests:\s*$/.test(line));
    const memoryLines = lines.map((line, index) => ({ line, index })).filter(({ line }) => /^\s{14}memory:\s*/.test(line));
    const requestMemory = memoryLines.find(({ index }) => requestLine >= 0 && index > requestLine)?.line.match(/memory:\s*["']?([^"'\s]+)["']?/)?.[1] || request;
    const limitMemory = memoryLines.find(({ index }) => limitLine >= 0 && index > limitLine)?.line.match(/memory:\s*["']?([^"'\s]+)["']?/)?.[1] || "";
    const labels = lines.flatMap((line) => {
      const match = line.match(/^\s+app:\s*([A-Za-z0-9._-]+)\s*$/);
      return match ? [match[1]] : [];
    });
    const label = labels.at(-1) || name;
    const readiness = lines.some((line, index) => /^\s{10}readinessProbe:\s*$/.test(line)
      && /^\s{12}httpGet:\s*$/.test(lines[index + 1] || "")
      && /^\s{14}path:\s*\/[A-Za-z0-9_./-]+\s*$/.test(lines[index + 2] || ""));
    if (!Number.isInteger(replicas) || replicas < 1 || replicas > 100) throw new Error("Deployment replicas debe estar entre 1 y 100.");
    return { kind, name, replicas, image, containerName, requestMemory, limitMemory, label, readiness };
  }
  if (kind === "service") {
    const selector = scalar(/^\s+app:\s*([A-Za-z0-9._-]+)\s*$/);
    const numbers = lines.flatMap((line) => {
      const match = line.match(/^\s{4,8}(?:port|targetPort):\s*(\d+)\s*$/);
      return match ? [{ key: line.trim().split(":")[0], value: Number(match[1]) }] : [];
    });
    const port = numbers.find((item) => item.key === "port")?.value;
    const targetPort = numbers.find((item) => item.key === "targetPort")?.value;
    if (!selector || !port || !targetPort || port > 65535 || targetPort > 65535) throw new Error("Service requiere selector y puertos válidos.");
    return { kind, name, selector, port, targetPort };
  }
  throw new Error(`Tipo de recurso no admitido: ${kind}.`);
}

function podIsReady(deployment) {
  const memory = (value) => Number(value?.match(/^(\d+)Mi$/)?.[1] || 0);
  return Boolean(deployment.image && !/:latest$/i.test(deployment.image)
    && deployment.readiness && memory(deployment.requestMemory) > 0
    && memory(deployment.limitMemory) >= memory(deployment.requestMemory));
}

function kubeSetup(deployment, service = "") {
  return {
    files: { "deployment.yaml": deployment, ...(service ? { "service.yaml": service } : {}) },
    deployments: {},
    services: {},
    pods: {},
    events: [],
    applied: [],
  };
}

function kubeExecute(state, input) {
  let parsed;
  try { parsed = commandInput(input); } catch (error) { return failed(state, error.message); }
  const { args, data } = parsed;
  if (data?.type === "manifest") {
    const path = data.path || "deployment.yaml";
    try {
      const content = safeContent(data.content, "Manifiesto");
      if (!/^[\w./-]+\.ya?ml$/.test(path) || path.includes("..")) throw new Error("Nombre de manifiesto no permitido.");
      const next = clone(state);
      next.files[path] = content;
      return result(next, `${path} actualizado; aplica el manifiesto para cambiar el clúster.`);
    } catch (error) {
      return failed(state, error.message);
    }
  }
  if (!args.length || args[0] !== "kubectl") return failed(state, "Usa kubectl apply, get, describe, rollout o logs.");
  const [, subcommand, ...rest] = args;
  if (subcommand === "apply") {
    const index = rest.indexOf("-f");
    const path = index >= 0 ? rest[index + 1] : null;
    if (!path || !state.files[path]) return failed(state, "Indica un manifiesto existente con `-f archivo.yaml`.");
    try {
      const resource = parseYamlResource(state.files[path]);
      const next = clone(state);
      next.events.push({ type: "apply", kind: resource.kind, name: resource.name });
      next.applied.push({ kind: resource.kind, name: resource.name });
      if (resource.kind === "deployment") {
        next.deployments[resource.name] = resource;
        next.pods[resource.name] = Array.from({ length: resource.replicas }, (_, index) => ({
          name: `${resource.name}-${index + 1}`,
          status: resource.image ? "Running" : "ImagePullBackOff",
          ready: podIsReady(resource),
          image: resource.image,
        }));
      } else {
        next.services[resource.name] = resource;
      }
      return result(next, `${resource.kind} ${resource.name} aplicado.`);
    } catch (error) {
      return failed(state, error.message);
    }
  }
  if (subcommand === "get") {
    const kind = rest[0]?.toLowerCase();
    if (kind === "pods" || kind === "pod") return result(state, Object.values(state.pods).flat().map((pod) =>
      `${pod.name}\t${pod.status}\t${pod.ready ? "Ready" : "NotReady"}`).join("\n") || "No hay pods.");
    if (kind === "deployments" || kind === "deployment") return result(state, Object.values(state.deployments).map((item) =>
      `${item.name}\t${state.pods[item.name]?.filter((pod) => pod.ready).length || 0}/${item.replicas}`).join("\n") || "No hay deployments.");
    if (kind === "services" || kind === "service") return result(state, Object.values(state.services).map((item) =>
      `${item.name}\t${item.port}:${item.targetPort}`).join("\n") || "No hay services.");
    return failed(state, "Tipo no admitido: usa pods, deployments o services.");
  }
  if (subcommand === "rollout" && rest[0] === "status") {
    const target = rest[1] || "";
    const name = target.split("/")[1];
    const deployment = state.deployments[name];
    const ready = state.pods[name]?.filter((pod) => pod.ready).length || 0;
    return deployment && ready === deployment.replicas
      ? result(state, `deployment "${name}" successfully rolled out.`)
      : failed(state, `deployment "${name || ""}" no está disponible (${ready}/${deployment?.replicas || 0} Ready).`);
  }
  if (subcommand === "describe" || subcommand === "logs") {
    const name = rest.at(-1)?.split("/").at(-1);
    const deployment = state.deployments[name];
    if (!deployment) return failed(state, `No existe el recurso ${name || ""}.`);
    return result(state, subcommand === "logs" ? `${name}: aplicación iniciada` : JSON.stringify(deployment));
  }
  return failed(state, "Comando kubectl no reconocido.");
}

const deploymentManifest = (replicas, image, request = "128Mi", limit = "256Mi", readiness = true) => `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: ${replicas}
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api
    spec:
      containers:
        - name: api
          image: ${image}
          resources:
            requests:
              memory: "${request}"
            limits:
              memory: "${limit}"
${readiness ? `          readinessProbe:
            httpGet:
              path: /health
              port: 8080
` : ""}`;

const serviceManifest = (selector = "api", port = 80, targetPort = 8080) => `apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector:
    app: ${selector}
  ports:
    - port: ${port}
      targetPort: ${targetPort}
`;

const kubeMissions = [
  mission({
    labId: "orchestration", id: "healthy-deployment", title: "Deployment saludable",
    description: "Ajusta recursos y readiness para que todas las réplicas estén disponibles.",
    objective: "Aplica un Deployment con dos réplicas, memoria suficiente y readinessProbe HTTP.",
    hints: [
      "Los pods requieren memoria y una readinessProbe para estar Ready.",
      "Actualiza requests a 128Mi, limits a 256Mi y usa `/health`.",
      "Aplica con `kubectl apply -f deployment.yaml` y revisa `kubectl rollout status deployment/api`.",
    ],
  }, () => kubeSetup(deploymentManifest(2, "roadmap/api:latest", "32Mi", "64Mi", false)), validation([
    objective("replicas", "El Deployment mantiene dos réplicas."),
    objective("resources", "Request y limit de memoria son adecuados."),
    objective("ready", "Todas las réplicas están Ready tras aplicar el manifiesto."),
  ], [
    (state) => state.deployments.api?.replicas === 2,
    (state) => state.deployments.api?.requestMemory === "128Mi" && state.deployments.api?.limitMemory === "256Mi",
    (state) => (state.pods.api || []).length === 2 && state.pods.api.every((pod) => pod.ready),
  ])),
  mission({
    labId: "orchestration", id: "service-routing", title: "Service y selección de pods",
    description: "Publica la aplicación mediante un Service que seleccione correctamente sus pods.",
    objective: "El Service debe seleccionar la etiqueta del Deployment y reenviar tráfico al puerto 8080.",
    hints: [
      "El selector app del Service debe coincidir con `spec.template.metadata.labels`.",
      "Usa port 80 y targetPort 8080.",
      "Aplica ambos archivos con `kubectl apply -f ...`.",
    ],
  }, () => kubeSetup(deploymentManifest(2, "roadmap/api:1.0"), serviceManifest("worker", 80, 8080)), validation([
    objective("deployment", "Existe un Deployment aplicado con pods Ready."),
    objective("selector", "El Service selecciona la etiqueta app=api del Deployment."),
    objective("ports", "El Service mapea el puerto 80 hacia el puerto 8080."),
  ], [
    (state) => Boolean(state.deployments.api && state.pods.api?.every((pod) => pod.ready)),
    (state) => state.services.api?.selector === state.deployments.api?.label,
    (state) => state.services.api?.port === 80 && state.services.api?.targetPort === 8080,
  ])),
  mission({
    labId: "orchestration", id: "rollout-scale", title: "Escalado y rollout",
    description: "Despliega tres réplicas y comprueba que el rollout termina de forma saludable.",
    objective: "El estado aplicado debe tener tres réplicas Ready y un rollout exitoso.",
    hints: [
      "El número deseado de pods está en `spec.replicas`.",
      "Usa una imagen versionada y readinessProbe válida.",
      "Aplica el manifiesto y ejecuta `kubectl rollout status deployment/api`.",
    ],
  }, () => kubeSetup(deploymentManifest(1, "roadmap/api:latest", "32Mi", "64Mi", false)), validation([
    objective("replicas", "Se desean tres réplicas."),
    objective("ready", "Las tres réplicas están Ready."),
    objective("rollout", "El deployment tiene un rollout completo."),
  ], [
    (state) => state.deployments.api?.replicas === 3,
    (state) => (state.pods.api || []).length === 3 && state.pods.api.every((pod) => pod.ready),
    (state) => state.events.some((event) => event.type === "apply" && event.kind === "deployment" && event.name === "api")
      && (state.pods.api || []).length === state.deployments.api?.replicas
      && state.pods.api.every((pod) => pod.ready),
  ])),
];

function parseHcl(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 100_000) throw new Error("Configuración HCL vacía o demasiado larga.");
  const resources = {};
  const blocks = [...text.matchAll(/\bresource\s+"([^"]+)"\s+"([^"]+)"\s*\{/g)];
  if (!blocks.length) throw new Error("HCL inválido: no se encontró ningún bloque resource.");
  for (let index = 0; index < blocks.length; index += 1) {
    const match = blocks[index];
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    let quoted = false;
    for (; end < text.length && depth > 0; end += 1) {
      const char = text[end];
      if (char === '"' && text[end - 1] !== "\\") quoted = !quoted;
      if (!quoted && char === "{") depth += 1;
      if (!quoted && char === "}") depth -= 1;
    }
    if (depth !== 0) throw new Error("HCL inválido: bloque resource sin cerrar.");
    const body = text.slice(start, end - 1);
    const id = `${match[1]}.${match[2]}`;
    if (resources[id]) throw new Error(`Recurso duplicado: ${id}.`);
    const attributes = {};
    const dependsOn = [];
    for (const line of body.split(/\r?\n/)) {
      const attribute = line.match(/^\s*([A-Za-z_][\w-]*)\s*=\s*(.+?)\s*(?:#.*)?$/);
      if (!attribute) continue;
      const [, key, raw] = attribute;
      if (key === "depends_on") {
        dependsOn.push(...[...raw.matchAll(/(?:[\w-]+\.[\w-]+|"([\w-]+\.[\w-]+)")/g)].map((item) => item[1] || item[0]));
      } else if (/^"[^"]*"$/.test(raw)) attributes[key] = raw.slice(1, -1);
      else if (/^(?:true|false)$/.test(raw)) attributes[key] = raw === "true";
      else if (/^-?\d+(?:\.\d+)?$/.test(raw)) attributes[key] = Number(raw);
      else if (/^\[[\w\s,".-]*\]$/.test(raw)) attributes[key] = [...raw.matchAll(/"([^"]+)"|([\w.-]+)/g)].map((item) => item[1] || item[2]);
      else throw new Error(`HCL inválido: valor no admitido en ${key}.`);
    }
    resources[id] = { id, type: match[1], name: match[2], attributes, dependsOn };
  }
  const structural = text
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/#.*|\/\/.*/g, "");
  let braces = 0;
  let brackets = 0;
  for (const char of structural) {
    if (char === "{") braces += 1;
    if (char === "}") braces -= 1;
    if (char === "[") brackets += 1;
    if (char === "]") brackets -= 1;
    if (braces < 0 || brackets < 0) throw new Error("HCL inválido: delimitadores no balanceados.");
  }
  if (braces !== 0 || brackets !== 0) throw new Error("HCL inválido: delimitadores no balanceados.");
  for (const resource of Object.values(resources)) {
    for (const dependency of resource.dependsOn) {
      if (!resources[dependency]) throw new Error(`Dependencia desconocida: ${dependency}.`);
    }
  }
  return resources;
}

function dependencyOrder(resources) {
  const ordered = [];
  const visiting = new Set();
  const visited = new Set();
  const visit = (id) => {
    if (visiting.has(id)) throw new Error(`Dependencia circular en ${id}.`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dependency of resources[id]?.dependsOn || []) visit(dependency);
    visiting.delete(id);
    visited.add(id);
    ordered.push(id);
  };
  Object.keys(resources).forEach(visit);
  return ordered;
}

function iacSetup(config, remote) {
  return { config, remote: clone(remote), plan: null, planReviewed: false, history: [], drift: {} };
}

function planTerraform(state, options) {
  const desired = parseHcl(state.config);
  dependencyOrder(desired);
  const targetIndex = options.indexOf("-target");
  const targetArg = options.find((option) => option.startsWith("-target="));
  const target = targetArg ? targetArg.slice("-target=".length) : targetIndex >= 0 ? options[targetIndex + 1] : null;
  if (target && !desired[target] && !state.remote[target]) throw new Error(`Recurso objetivo desconocido: ${target}.`);
  const destroy = options.includes("-destroy");
  const actions = {};
  const ids = new Set([...Object.keys(state.remote), ...Object.keys(desired)]);
  for (const id of ids) {
    if (target && id !== target) continue;
    if (destroy) {
      if (state.remote[id]) actions[id] = { action: "destroy" };
    } else if (!state.remote[id]) actions[id] = { action: "create", desired: desired[id] };
    else if (!desired[id]) actions[id] = { action: "destroy" };
    else if (JSON.stringify(state.remote[id].attributes) !== JSON.stringify(desired[id].attributes)
      || JSON.stringify(state.remote[id].dependsOn) !== JSON.stringify(desired[id].dependsOn)) {
      actions[id] = { action: "update", desired: desired[id] };
    } else actions[id] = { action: "no-op", desired: desired[id] };
  }
  return { actions, order: dependencyOrder(desired), destroy, target };
}

function applyTerraform(state) {
  if (!state.plan || !state.planReviewed) throw new Error("Revisa un plan actual con `terraform plan` antes de apply.");
  const next = clone(state);
  const entries = Object.entries(next.plan.actions);
  if (next.plan.destroy) {
    for (const [id, action] of entries) {
      if (action.action === "destroy") {
        delete next.remote[id];
        next.history.push({ action: "destroy", id });
      }
    }
  } else {
    const ordered = [...new Set([...next.plan.order, ...entries.map(([id]) => id)])];
    for (const id of ordered) {
      const action = next.plan.actions[id];
      if (!action || action.action === "no-op" || action.action === "destroy") continue;
      const desired = action.desired;
      if (desired.dependsOn.some((dependency) => !next.remote[dependency]
        && !entries.some(([plannedId, planned]) => plannedId === dependency && planned.action === "create"))) {
        throw new Error(`No se puede aplicar ${id}: falta una dependencia.`);
      }
      next.remote[id] = clone(desired);
      next.history.push({ action: action.action, id });
    }
  }
  next.plan = null;
  next.planReviewed = false;
  next.drift = {};
  return next;
}

function terraformExecute(state, input) {
  let parsed;
  try { parsed = commandInput(input); } catch (error) { return failed(state, error.message); }
  const { args, data } = parsed;
  if (data?.type === "config") {
    try {
      const next = clone(state);
      next.config = safeContent(data.content, "HCL");
      next.plan = null;
      next.planReviewed = false;
      return result(next, "Configuración actualizada; crea un plan nuevo.");
    } catch (error) {
      return failed(state, error.message);
    }
  }
  if (args[0] !== "terraform") return failed(state, "Usa terraform fmt, validate, plan, apply o destroy.");
  const [subcommand, ...rest] = args.slice(1);
  try {
    if (subcommand === "fmt") {
      parseHcl(state.config);
      return result(state, "Configuración HCL con formato válido.");
    }
    if (subcommand === "validate") {
      const resources = parseHcl(state.config);
      dependencyOrder(resources);
      return result(state, "Success! The configuration is valid.");
    }
    if (subcommand === "plan") {
      const plan = planTerraform(state, rest);
      const next = clone(state);
      next.plan = plan;
      next.planReviewed = true;
      const summary = Object.entries(plan.actions).map(([id, action]) => `${action.action}: ${id}`).join("\n") || "No changes.";
      return result(next, `Plan revisado:\n${summary}`);
    }
    if (subcommand === "apply") {
      const next = applyTerraform(state);
      return result(next, "Apply complete! Infrastructure matches the reviewed plan.");
    }
    if (subcommand === "destroy") {
      const plan = planTerraform(state, ["-destroy", ...rest]);
      const next = clone(state);
      next.plan = plan;
      next.planReviewed = true;
      if (rest.includes("-auto-approve")) return result(applyTerraform(next), "Destroy complete! Resources removed.");
      return result(next, "Destroy plan revisado. Ejecuta `terraform apply` para confirmar.");
    }
    return failed(state, "Subcomando Terraform no reconocido.");
  } catch (error) {
    return failed(state, error.message);
  }
}

const driftHcl = `resource "web_pool" "primary" {
  replicas = 2
  region = "us-west-2"
}`;
const dependencyHcl = `resource "network" "vpc" {
  cidr = "10.0.0.0/16"
}
resource "subnet" "app" {
  cidr = "10.0.1.0/24"
  depends_on = [network.vpc]
}
resource "service" "api" {
  replicas = 2
  depends_on = [subnet.app]
}`;
const destroyHcl = `resource "instance" "sandbox" {
  size = "small"
}
resource "database" "production" {
  size = "large"
}`;

const iacMissions = [
  mission({
    labId: "iac", id: "review-drift", title: "Planifica y corrige drift",
    description: "Compara el estado real con HCL y aplica únicamente los cambios revisados.",
    objective: "El plan debe detectar drift y, después de apply, el estado real debe coincidir con HCL.",
    hints: [
      "Revisa las réplicas y región declaradas frente al estado real.",
      "Ejecuta `terraform plan` antes de mutar recursos.",
      "Aplica el plan revisado con `terraform apply`.",
    ],
  }, () => iacSetup(driftHcl, {
    "web_pool.primary": { id: "web_pool.primary", type: "web_pool", name: "primary", attributes: { replicas: 1, region: "us-east-1" }, dependsOn: [] },
  }), validation([
    objective("plan", "Terraform detectó las diferencias entre la configuración y el estado."),
    objective("applied", "El recurso remoto coincide con la configuración declarada."),
    objective("reviewed", "Apply utilizó un plan revisado."),
  ], [
    (state) => state.plan?.actions["web_pool.primary"]?.action === "update",
    (state) => state.remote["web_pool.primary"]?.attributes.replicas === 2 && state.remote["web_pool.primary"]?.attributes.region === "us-west-2",
    (state) => state.history.some((entry) => entry.id === "web_pool.primary" && entry.action === "update"),
  ])),
  mission({
    labId: "iac", id: "dependencies", title: "Dependencias de infraestructura",
    description: "Valida y aplica una red, su subnet y un servicio respetando sus dependencias.",
    objective: "Todos los recursos deben quedar creados y cada dependencia debe preceder a su consumidor.",
    hints: [
      "Declara `depends_on` con referencias a otros recursos.",
      "Terraform valida que cada referencia exista y no forme ciclos.",
      "Revisa el plan y aplica; el orden de historial debe seguir las dependencias.",
    ],
  }, () => iacSetup(dependencyHcl, {}), validation([
    objective("all-created", "Los tres recursos existen en el estado remoto."),
    objective("dependency-order", "La red y subnet se aplicaron antes de sus dependientes."),
    objective("valid", "El grafo de dependencias es válido y sin ciclos."),
  ], [
    (state) => ["network.vpc", "subnet.app", "service.api"].every((id) => Boolean(state.remote[id])),
    (state) => state.history.findIndex((entry) => entry.id === "network.vpc")
      < state.history.findIndex((entry) => entry.id === "subnet.app")
      && state.history.findIndex((entry) => entry.id === "subnet.app")
      < state.history.findIndex((entry) => entry.id === "service.api"),
    (state) => state.history.length >= 3 && !state.plan,
  ])),
  mission({
    labId: "iac", id: "targeted-destroy", title: "Destruye un recurso objetivo",
    description: "Elimina el entorno sandbox sin afectar la base de datos de producción.",
    objective: "Destruye solo instance.sandbox tras revisar el plan y conserva database.production.",
    hints: [
      "Los planes de destrucción pueden limitarse con `-target`.",
      "Usa `terraform plan -destroy -target=instance.sandbox`.",
      "Confirma con `terraform apply`; revisa que production siga en el estado.",
    ],
  }, () => iacSetup(destroyHcl, {
    "instance.sandbox": { id: "instance.sandbox", type: "instance", name: "sandbox", attributes: { size: "small" }, dependsOn: [] },
    "database.production": { id: "database.production", type: "database", name: "production", attributes: { size: "large" }, dependsOn: [] },
  }), validation([
    objective("sandbox-gone", "El recurso sandbox se destruyó."),
    objective("production-kept", "La base de datos de producción se conservó."),
    objective("destroyed", "El historial registra la destrucción del objetivo."),
  ], [
    (state) => !state.remote["instance.sandbox"],
    (state) => Boolean(state.remote["database.production"]),
    (state) => state.history.some((entry) => entry.id === "instance.sandbox" && entry.action === "destroy"),
  ])),
];

function pipelineInfo(text) {
  if (typeof text !== "string" || !text.trim() || text.length > 100_000) throw new Error("Workflow YAML vacío o demasiado largo.");
  const lines = text.split(/\r?\n/);
  const jobsLine = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (jobsLine < 0) throw new Error("Workflow inválido: falta jobs.");
  const jobs = {};
  let current = null;
  for (let index = jobsLine + 1; index < lines.length; index += 1) {
    const line = lines[index];
    const jobHeader = line.match(/^  ([A-Za-z_][\w-]*):\s*$/);
    if (jobHeader) {
      current = jobs[jobHeader[1]] = { id: jobHeader[1], needs: [], commands: [], cache: false, condition: "", secret: false, secretLiteral: false };
      continue;
    }
    if (!current || !line.trim()) continue;
    const needs = line.match(/^\s{4}needs:\s*(.*)$/);
    if (needs) {
      current.needs = [...needs[1].matchAll(/[\w-]+/g)].map((match) => match[0]);
      continue;
    }
    const condition = line.match(/^\s{4}if:\s*(.+)$/);
    if (condition) current.condition = condition[1];
    if (/actions\/cache|^\s{8,}key:\s*/.test(line)) current.cache = true;
    const run = line.match(/^\s*(?:-\s*)?run:\s*(.+)$/);
    if (run) current.commands.push(run[1].replace(/^["']|["']$/g, ""));
    if (/^\s{4}env:\s*$/.test(line)) current.hasEnv = true;
    if (/secrets\.[A-Za-z_][\w]*/.test(line)) current.secret = true;
    if (/^\s*[\w-]*TOKEN:\s*(?!.*\$\{\{)\S+/i.test(line)) current.secretLiteral = true;
  }
  if (!Object.keys(jobs).length) throw new Error("Workflow inválido: declara al menos un job.");
  for (const job of Object.values(jobs)) {
    for (const dependency of job.needs) if (!jobs[dependency]) throw new Error(`Job ${job.id} depende del job desconocido ${dependency}.`);
  }
  const events = {};
  const onIndex = lines.findIndex((line) => /^on:\s*$/.test(line));
  if (onIndex >= 0) {
    let event = null;
    for (let index = onIndex + 1; index < lines.length; index += 1) {
      const eventMatch = lines[index].match(/^  ([\w-]+):\s*$/);
      if (eventMatch) {
        event = events[eventMatch[1]] = { branches: [] };
        continue;
      }
      const branches = lines[index].match(/^\s{4,}branches:\s*\[([^\]]*)\]/);
      if (branches && event) event.branches = branches[1].split(",").map((item) => item.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    }
  }
  const stageLine = lines.find((line) => /^\s*stages:\s*\[/.test(line));
  const stages = stageLine ? stageLine.match(/\[([^\]]*)\]/)[1].split(",").map((item) => item.trim().replace(/^["']|["']$/g, "").toLowerCase()) : [];
  const task = (job) => job.commands.map((command) => {
    if (/npm\s+run\s+lint|yarn\s+lint/.test(command)) return "lint";
    if (/npm\s+run\s+build|yarn\s+build/.test(command)) return "build";
    if (/npm\s+(?:test|run\s+test)|yarn\s+test/.test(command)) return "test";
    if (/\bdeploy\b|npm\s+run\s+release/.test(command)) return "deploy";
    return "unknown";
  });
  return { jobs, events, stages, tasks: Object.fromEntries(Object.values(jobs).map((job) => [job.id, task(job)])) };
}

function pipelineSetup(config) {
  return { config, runs: [], cache: {}, sequence: 0 };
}

function pipelineRun(state, eventType, branch) {
  const info = pipelineInfo(state.config);
  if (!/^[\w-]+$/.test(eventType) || !/^[\w./-]+$/.test(branch)) throw new Error("Evento o rama inválidos.");
  const trigger = info.events[eventType];
  const accepted = Boolean(trigger && (!trigger.branches.length || trigger.branches.includes(branch)));
  const completed = {};
  const pending = new Set(Object.keys(info.jobs));
  const ordered = [];
  while (pending.size) {
    const ready = [...pending].filter((id) => info.jobs[id].needs.every((need) => completed[need] !== undefined));
    if (!ready.length) throw new Error("El workflow contiene una dependencia circular.");
    for (const id of ready) {
      pending.delete(id);
      ordered.push(id);
      const job = info.jobs[id];
      const tasks = info.tasks[id];
      const deploy = id.toLowerCase().includes("deploy") || tasks.includes("deploy");
      const onlyMain = /github\.ref.*refs\/heads\/main|branch\s*==\s*['"]?main/i.test(job.condition);
      const skipped = !accepted || (deploy && onlyMain && branch !== "main");
      const dependenciesPassed = job.needs.every((need) => completed[need] === "success");
      const recognized = tasks.length > 0 && tasks.every((item) => item !== "unknown");
      completed[id] = skipped ? "skipped" : dependenciesPassed && recognized ? "success" : "failure";
    }
  }
  const next = clone(state);
  next.sequence += 1;
  for (const id of ordered) {
    const job = info.jobs[id];
    if (completed[id] === "success" && job.cache) {
      const key = `${id}-dependencies-v1`;
      next.cache[key] = (next.cache[key] || 0) + 1;
    }
  }
  const run = { id: next.sequence, event: eventType, branch, accepted, jobs: completed, stages: info.stages };
  next.runs.push(run);
  const output = !accepted
    ? `Workflow no ejecutado: el evento ${eventType} en ${branch} no coincide con los triggers.`
    : Object.entries(completed).map(([id, status]) => `${id}: ${status}`).join("\n");
  return result(next, output, accepted && Object.values(completed).every((status) => status !== "failure"));
}

function cicdExecute(state, input) {
  let parsed;
  try { parsed = commandInput(input); } catch (error) { return failed(state, error.message); }
  const { args, data } = parsed;
  if (data?.type === "workflow") {
    try {
      const next = clone(state);
      next.config = safeContent(data.content, "Workflow");
      return result(next, "Workflow actualizado; ejecuta un evento para validarlo.");
    } catch (error) {
      return failed(state, error.message);
    }
  }
  if (args[0] === "workflow" && args[1] === "set") {
    const next = clone(state);
    next.config = args.slice(2).join(" ");
    return result(next, "Workflow actualizado.");
  }
  if (args[0] !== "pipeline") return failed(state, "Usa pipeline validate o pipeline run <evento> <rama>.");
  try {
    if (args[1] === "validate") {
      const info = pipelineInfo(state.config);
      if (!info.stages.length) throw new Error("Declara la secuencia de stages.");
      return result(state, `Workflow válido. Jobs: ${Object.keys(info.jobs).join(", ")}.`);
    }
    if (args[1] === "run") {
      if (args.length !== 4) throw new Error("Uso: pipeline run <evento> <rama>.");
      return pipelineRun(state, args[2], args[3]);
    }
    return failed(state, "Subcomando pipeline no reconocido.");
  } catch (error) {
    return failed(state, error.message);
  }
}

const pipelineBase = `name: release
on:
  push:
    branches: [main]
stages: [lint, build, test, deploy]
jobs:
  lint:
    steps:
      - run: npm run lint
  build:
    needs: [lint]
    steps:
      - run: npm run build
  test:
    needs: [build]
    steps:
      - run: npm test
`;
const pipelineMissions = [
  mission({
    labId: "cicd", id: "stage-dependencies", title: "Stages y dependencias",
    description: "Configura lint, build y test en orden con dependencias explícitas.",
    objective: "Un push a main debe ejecutar lint, build y test en el orden declarado, todos en verde.",
    hints: [
      "Declara los stages lint, build y test.",
      "Usa `needs` para que build espere a lint y test espere a build.",
      "Valida y ejecuta `pipeline run push main`.",
    ],
  }, () => pipelineSetup(`name: release
on:
  push:
    branches: [main]
stages: [build, lint, deploy]
jobs:
  lint:
    steps:
      - run: npm run lint
  build:
    steps:
      - run: npm run build
  deploy:
    steps:
      - run: deploy
`), validation([
    objective("stages", "Los stages lint, build y test están definidos en orden."),
    objective("needs", "Los jobs dependen de sus predecesores."),
    objective("green", "Push a main ejecuta lint, build y test con éxito."),
  ], [
    (state) => {
      try {
        const stages = pipelineInfo(state.config).stages;
        return ["lint", "build", "test"].every((name, index) => stages[index] === name);
      } catch { return false; }
    },
    (state) => {
      try {
        const { jobs } = pipelineInfo(state.config);
        return jobs.build?.needs.includes("lint") && jobs.test?.needs.includes("build");
      } catch { return false; }
    },
    (state) => state.runs.some((run) => run.event === "push" && run.branch === "main"
      && ["lint", "build", "test"].every((job) => run.jobs[job] === "success")),
  ])),
  mission({
    labId: "cicd", id: "cache-and-events", title: "Cache y filtros de evento",
    description: "Limita el workflow a push en main y reutiliza dependencias en un job.",
    objective: "El workflow debe ignorar otras ramas, pasar lint/build/test y registrar uso de caché.",
    hints: [
      "Filtra `push` mediante `branches: [main]`.",
      "Configura el cache de dependencias con actions/cache y una key estable.",
      "Prueba tanto `pipeline run push feature` como `pipeline run push main`.",
    ],
  }, () => pipelineSetup(pipelineBase), validation([
    objective("trigger", "El trigger push está limitado a main."),
    objective("cache", "Al menos un job de dependencias configura cache."),
    objective("runs", "La rama feature se omite y main ejecuta los jobs correctamente."),
  ], [
    (state) => {
      try { return pipelineInfo(state.config).events.push?.branches.includes("main"); } catch { return false; }
    },
    (state) => {
      try { return Object.values(pipelineInfo(state.config).jobs).some((job) => job.cache); } catch { return false; }
    },
    (state) => state.runs.some((run) => run.branch === "feature" && !run.accepted)
      && state.runs.some((run) => run.branch === "main" && run.accepted
        && ["lint", "build", "test"].every((job) => run.jobs[job] === "success")),
  ])),
  mission({
    labId: "cicd", id: "safe-deploy", title: "Deploy seguro condicionado",
    description: "Despliega únicamente desde main y entrega credenciales mediante un secreto.",
    objective: "El job de deploy requiere test, usa un secreto y no se ejecuta en ramas no principales.",
    hints: [
      "El job deploy debe declarar `needs: [test]`.",
      "Usa `${{ secrets.DEPLOY_TOKEN }}` en env; no escribas el valor del token.",
      "Ejecuta eventos en feature y main; solo main debe desplegar.",
    ],
  }, () => pipelineSetup(`${pipelineBase}  deploy:
    needs: [test]
    if: github.ref == 'refs/heads/main'
    env:
      DEPLOY_TOKEN: insecure-literal
    steps:
      - run: deploy --token insecure-literal
`), validation([
    objective("dependency", "Deploy depende del job test."),
    objective("secret", "La credencial se referencia como secreto, sin valor literal."),
    objective("condition", "Deploy se omite en feature y pasa en main."),
  ], [
    (state) => {
      try { return pipelineInfo(state.config).jobs.deploy?.needs.includes("test"); } catch { return false; }
    },
    (state) => {
      try {
        const deploy = pipelineInfo(state.config).jobs.deploy;
        return Boolean(deploy?.secret && !deploy.secretLiteral
          && !deploy.commands.some((command) => /--token\s+(?!\$\{\{)/i.test(command)));
      } catch { return false; }
    },
    (state) => state.runs.some((run) => run.branch === "feature" && run.jobs.deploy === "skipped")
      && state.runs.some((run) => run.branch === "main" && run.jobs.deploy === "success"),
  ])),
];

export const definitions = Object.freeze({
  containers: Object.freeze({
    id: "containers",
    chapterId: CHAPTERS.containers,
    title: "Docker y contenedores",
    description: "Construye imágenes reproducibles, ejecuta servicios y diagnostica redes y logs sin un daemon real.",
    missions: dockerMissions,
    execute: dockerExecute,
  }),
  orchestration: Object.freeze({
    id: "orchestration",
    chapterId: CHAPTERS.orchestration,
    title: "Kubernetes",
    description: "Aplica manifiestos YAML simulados y valida deployments, servicios, pods y rollouts.",
    missions: kubeMissions,
    execute: kubeExecute,
  }),
  iac: Object.freeze({
    id: "iac",
    chapterId: CHAPTERS.iac,
    title: "Infrastructure as Code",
    description: "Valida HCL, revisa planes, detecta drift y aplica o destruye recursos simulados.",
    missions: iacMissions,
    execute: terraformExecute,
  }),
  cicd: Object.freeze({
    id: "cicd",
    chapterId: CHAPTERS.cicd,
    title: "CI/CD",
    description: "Valida workflows y simula eventos, stages, dependencias, cache y deploys condicionados.",
    missions: pipelineMissions,
    execute: cicdExecute,
  }),
});

export { tokenize, parseYamlResource, parseHcl, pipelineInfo };

import * as THREE from "../vendor/three/three.module.js";
import {
  createAtmosphereDome,
  createBloomPipeline,
  createCircuitBumpMap,
  createCircuitFloorTexture,
  createContainerTexture,
  createEnergyTube,
  createGlowSprite,
  createLabelSprite,
  createParticleField,
  createRackTexture,
  createStudioEnvMap,
} from "./graphics-3d.mjs";

function el(doc, tag, attrs = {}, text = "") {
  const node = doc.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "className") node.className = value;
    else if (value !== null && value !== undefined) node.setAttribute(key, String(value));
  }
  if (text) node.textContent = text;
  return node;
}

const OK_COLOR = 0x10b981;
const WARN_COLOR = 0xf59e0b;
const ERR_COLOR = 0xef4444;
const INFO_COLOR = 0x38bdf8;
const NEUTRAL_DARK = 0x334155;
const NEUTRAL_LIGHT = 0x94a3b8;

function makeBox(w, h, d, color, emissiveIntensity = 0.25, label = "", detail = "", map = null) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color: map ? 0xffffff : color,
      map,
      emissive: color,
      emissiveIntensity,
      roughness: 0.28,
      metalness: 0.55,
    }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { label, detail };
  return mesh;
}

function makeSphere(r, color, emissiveIntensity = 0.45, label = "", detail = "") {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, 22, 22),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity,
      roughness: 0.2,
      metalness: 0.65,
    }),
  );
  mesh.castShadow = true;
  mesh.userData = { label, detail };
  return mesh;
}

function populateSceneByKind(group, kind, state = {}, isDark = true) {
  const hitObjects = [];
  const animated = [];
  const neutral = isDark ? NEUTRAL_DARK : NEUTRAL_LIGHT;

  const addInteractive = (obj, anim = null) => {
    group.add(obj);
    if (obj.userData?.label) hitObjects.push(obj);
    if (anim) animated.push(anim);
    return obj;
  };

  if (kind === "git") {
    const commits = Object.values(state.commits || {});
    const branches = state.branches || {};
    const branchNames = Object.keys(branches);
    const posMap = new Map();

    commits.forEach((c, idx) => {
      const branchIdx = Math.max(0, branchNames.findIndex((b) => branches[b] === c.id));
      const x = (idx - (commits.length - 1) / 2) * 2.1;
      const z = branchIdx * 1.35 - (branchNames.length > 1 ? 0.6 : 0);
      const y = 1.05 + (c.parents?.length > 1 ? 0.45 : 0);
      posMap.set(c.id, new THREE.Vector3(x, y, z));

      const isHead = (state.head?.type === "branch" && branches[state.head.ref] === c.id) || state.head?.commitId === c.id;
      const col = isHead ? OK_COLOR : INFO_COLOR;
      const node = makeSphere(
        isHead ? 0.44 : 0.34,
        col,
        isHead ? 0.7 : 0.4,
        `Commit ${c.id}`,
        `${c.message} · padres: ${(c.parents || []).join(", ") || "raíz"}`,
      );
      node.position.copy(posMap.get(c.id));
      const halo = createGlowSprite(col, isHead ? 1.85 : 1.25, isHead ? 0.72 : 0.42);
      node.add(halo);

      const branchTag = Object.entries(branches).filter(([, cid]) => cid === c.id).map(([b]) => b).join(", ");
      const lbl = createLabelSprite(c.id, branchTag || c.message.slice(0, 14), col, isDark);
      lbl.scale.set(2.0, 0.58, 1);
      lbl.position.set(0, 0.85, 0);
      node.add(lbl);

      addInteractive(node, (t) => {
        node.position.y = y + Math.sin(t * 2.2 + idx) * 0.08;
      });
    });

    commits.forEach((c) => {
      (c.parents || []).forEach((pid) => {
        const from = posMap.get(pid);
        const to = posMap.get(c.id);
        if (!from || !to) return;
        const mid = from.clone().lerp(to, 0.5);
        mid.y += 0.25;
        const { mesh } = createEnergyTube([from, mid, to], INFO_COLOR, 0.055, 0.82);
        group.add(mesh);
      });
    });
    return { hitObjects, animated, summary: `${commits.length} commits · ${branchNames.length} ramas` };
  }

  if (kind === "code") {
    const jobs = Object.entries(state.jobs || {});
    const logsCount = (state.logs || []).length;
    const envOk = Boolean(state.envValidation && Object.values(state.envValidation).every(Boolean));
    jobs.forEach(([name, job], i) => {
      const col = job.status === "succeeded" ? OK_COLOR : job.status === "retrying" ? WARN_COLOR : ERR_COLOR;
      const box = makeBox(1.15, 1.15, 1.15, col, 0.4, `Job ${name}`, `Estado: ${job.status} · intentos: ${job.attempts}/${job.maxAttempts}`, createRackTexture(col, isDark));
      box.position.set((i - (jobs.length - 1) / 2) * 2.2, 1.0, 0);
      box.add(createGlowSprite(col, 2.0, 0.42));
      const lbl = createLabelSprite(name, job.status.toUpperCase(), col, isDark);
      lbl.scale.set(2.1, 0.62, 1);
      lbl.position.set(0, 1.1, 0);
      box.add(lbl);
      addInteractive(box, (t) => { box.rotation.y = t * 0.5 + i; });
    });
    const envOrb = makeSphere(0.46, envOk ? OK_COLOR : WARN_COLOR, 0.65, "Entorno (ENV)", envOk ? "Variables validadas ✓" : "Pendiente env validate");
    envOrb.position.set(0, 2.35, -1.2);
    envOrb.add(createGlowSprite(envOk ? OK_COLOR : WARN_COLOR, 1.8, 0.55));
    addInteractive(envOrb, (t) => { envOrb.position.y = 2.35 + Math.sin(t * 2.2) * 0.1; });
    return { hitObjects, animated, summary: `${jobs.length} jobs · ${logsCount} logs · ENV ${envOk ? "OK" : "pendiente"}` };
  }

  if (kind === "linux") {
    const procs = Object.values(state.processes || {});
    const dirCount = Object.keys(state.dirs || {}).length;
    const core = makeBox(1.45, 2.05, 1.45, INFO_COLOR, 0.2, "Kernel Linux VFS", `${dirCount} directorios montados`, createRackTexture(INFO_COLOR, isDark));
    core.position.set(-1.35, 1.05, 0);
    const lblCore = createLabelSprite("Linux VFS", `${dirCount} rutas`, INFO_COLOR, isDark);
    lblCore.scale.set(2.1, 0.6, 1);
    lblCore.position.set(0, 1.5, 0);
    core.add(lblCore);
    addInteractive(core);

    procs.forEach((p, idx) => {
      const running = p.status !== "killed";
      const col = p.name === "rogue-worker" && running ? ERR_COLOR : running ? OK_COLOR : neutral;
      const orb = makeSphere(0.36, col, running ? 0.55 : 0.15, `PID ${p.pid} (${p.name})`, `CPU: ${p.cpu}% · Estado: ${p.status}`);
      orb.position.set(0.95 + idx * 1.15, 1.15 + (idx % 2) * 0.45, (idx - 1) * 0.55);
      orb.add(createGlowSprite(col, 1.35, running ? 0.55 : 0.15));
      const lbl = createLabelSprite(`PID ${p.pid}`, p.name, col, isDark);
      lbl.scale.set(1.85, 0.54, 1);
      lbl.position.set(0, 0.72, 0);
      orb.add(lbl);
      addInteractive(orb, (t) => {
        if (running) orb.position.y = 1.15 + Math.sin(t * 3 + idx) * 0.12;
      });
    });
    return { hitObjects, animated, summary: `${procs.length} procesos · ${dirCount} rutas VFS` };
  }

  if (kind === "network" || kind === "server") {
    const ok = kind === "network"
      ? Boolean(state.dnsLookups?.length && state.httpChecks?.length && state.osiChecks?.length)
      : Boolean(state.reloaded && state.testPassed && (!state.ufw || state.ufw.enabled));
    const stages = kind === "network"
      ? [
          { name: "Cliente", col: INFO_COLOR, detail: "Origen HTTP/HTTPS" },
          { name: "DNS", col: state.dnsLookups?.length ? OK_COLOR : WARN_COLOR, detail: `${state.dnsLookups?.length || 0} consultas dig` },
          { name: "TLS/FW", col: state.httpChecks?.length ? OK_COLOR : ERR_COLOR, detail: `${state.httpChecks?.length || 0} checks curl` },
          { name: "Capa App", col: state.osiChecks?.length ? OK_COLOR : neutral, detail: `${state.osiChecks?.length || 0} trazas OSI` },
        ]
      : [
          { name: "Firewall UFW", col: state.ufw?.enabled ? OK_COLOR : WARN_COLOR, detail: state.ufw?.enabled ? "UFW activo" : "UFW inactivo" },
          { name: "Nginx Proxy", col: state.testPassed && state.reloaded ? OK_COLOR : ERR_COLOR, detail: `host: ${state.active?.server_name || "_"}` },
          { name: "Upstream :3000", col: state.active?.proxy_pass?.includes("3000") ? OK_COLOR : WARN_COLOR, detail: state.active?.proxy_pass || "sin upstream" },
        ];

    const pts = [];
    stages.forEach((st, i) => {
      const x = (i - (stages.length - 1) / 2) * 2.1;
      const box = makeBox(1.15, 1.45, 0.8, st.col, 0.35, st.name, st.detail, createRackTexture(st.col, isDark));
      box.position.set(x, 0.85, 0);
      box.add(createGlowSprite(st.col, 1.8, 0.35));
      const lbl = createLabelSprite(st.name, st.detail.slice(0, 18), st.col, isDark);
      lbl.scale.set(1.95, 0.56, 1);
      lbl.position.set(0, 1.25, 0);
      box.add(lbl);
      pts.push(new THREE.Vector3(x, 1.75, 0));
      addInteractive(box);
    });
    const { mesh: pipe, curve } = createEnergyTube(pts, ok ? OK_COLOR : WARN_COLOR, 0.055, 0.75);
    group.add(pipe);

    const packet = makeSphere(0.22, ok ? OK_COLOR : ERR_COLOR, 0.9, "Paquete de red", ok ? "Tráfico fluido 200 OK" : "Paquete bloqueado o con error");
    packet.add(createGlowSprite(ok ? OK_COLOR : ERR_COLOR, 1.25, 0.8));
    addInteractive(packet, (t) => {
      packet.position.copy(curve.getPointAt((t * 0.45) % 1));
    });
    return { hitObjects, animated, summary: ok ? "Flujo de red saludable" : "Diagnóstico pendiente" };
  }

  if (kind === "containers") {
    const imgs = Object.keys(state.images || {});
    const containers = Object.values(state.containers || {});
    const nets = Object.keys(state.networks || {});

    // Base Docker Engine Pier
    const pier = makeBox(4.8, 0.25, 2.4, INFO_COLOR, 0.15, "Docker Engine Pier", `${imgs.length} imágenes · ${nets.length} redes`);
    pier.position.set(0, 0.15, 0);
    addInteractive(pier);

    if (!containers.length) {
      const dock = makeBox(1.8, 0.95, 1.15, imgs.length ? OK_COLOR : WARN_COLOR, 0.35, "Imagen OCI", `${imgs.length} imagen(es) listas`, createContainerTexture(imgs.length ? OK_COLOR : WARN_COLOR));
      dock.position.set(0, 0.82, 0);
      dock.add(createGlowSprite(imgs.length ? OK_COLOR : WARN_COLOR, 2.1, 0.4));
      const lbl = createLabelSprite(imgs[0] || "Sin imagen", imgs.length ? "Construida ✓" : "Ejecuta docker build", imgs.length ? OK_COLOR : WARN_COLOR, isDark);
      lbl.scale.set(2.2, 0.64, 1);
      lbl.position.set(0, 1.1, 0);
      dock.add(lbl);
      addInteractive(dock, (t) => { dock.rotation.y = Math.sin(t * 0.8) * 0.2; });
    }

    containers.forEach((c, i) => {
      const col = c.running ? OK_COLOR : ERR_COLOR;
      const box = makeBox(1.3, 0.95, 0.95, col, 0.3, `Contenedor ${c.name}`, `Imagen: ${c.image} · Red: ${c.network || "bridge"}`, createContainerTexture(col));
      box.position.set((i - (containers.length - 1) / 2) * 1.95, 0.95, 0);
      box.add(createGlowSprite(col, 1.9, 0.45));
      const lbl = createLabelSprite(c.name, c.running ? "RUNNING ✓" : "EXITED ×", col, isDark);
      lbl.scale.set(2.0, 0.58, 1);
      lbl.position.set(0, 1.0, 0);
      box.add(lbl);
      addInteractive(box, (t) => {
        if (c.running) box.position.y = 0.95 + Math.sin(t * 2.2 + i) * 0.08;
      });
    });
    return { hitObjects, animated, summary: `${imgs.length} imágenes · ${containers.length} contenedores · ${nets.length} redes` };
  }

  if (kind === "orchestration") {
    const pods = Object.values(state.pods || {}).flat();
    const svcs = Object.keys(state.services || {});

    // Control Plane Hexagonal Hub
    const cpCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.82, 0.85, 6),
      new THREE.MeshStandardMaterial({
        color: svcs.length ? OK_COLOR : INFO_COLOR,
        emissive: svcs.length ? OK_COLOR : INFO_COLOR,
        emissiveIntensity: 0.45,
        metalness: 0.72,
        roughness: 0.22,
      }),
    );
    cpCore.position.set(0, 0.55, 0);
    cpCore.castShadow = true;
    cpCore.userData = { label: "Control Plane & Service", detail: `${svcs.length} services · ${pods.length} pods` };
    cpCore.add(createGlowSprite(svcs.length ? OK_COLOR : INFO_COLOR, 2.4, 0.42));
    const cpLbl = createLabelSprite("K8s Cluster", `${pods.length} pods · ${svcs.length} svc`, svcs.length ? OK_COLOR : INFO_COLOR, isDark);
    cpLbl.scale.set(2.2, 0.62, 1);
    cpLbl.position.set(0, 1.35, 0);
    cpCore.add(cpLbl);
    addInteractive(cpCore);

    // Outer rotating Service Ring
    const svcRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.065, 12, 36),
      new THREE.MeshStandardMaterial({
        color: svcs.length ? OK_COLOR : INFO_COLOR,
        emissive: svcs.length ? OK_COLOR : INFO_COLOR,
        emissiveIntensity: 0.65,
      }),
    );
    svcRing.rotation.x = Math.PI / 2;
    svcRing.position.y = 0.85;
    group.add(svcRing);
    animated.push((t) => { svcRing.rotation.z = t * 0.45; });

    const podList = pods.length ? pods : [{ name: "pod-pendiente", ready: false, status: "Pending" }];
    podList.forEach((pod, i, arr) => {
      const ang = (i / Math.max(1, arr.length)) * Math.PI * 2;
      const px = Math.cos(ang) * 1.85;
      const pz = Math.sin(ang) * 1.85;
      const col = pod.ready ? OK_COLOR : ERR_COLOR;

      const cap = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.28, 0.46, 8, 16),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.2 }),
      );
      cap.position.set(px, 1.35, pz);
      cap.castShadow = true;
      cap.userData = { label: pod.name, detail: `${pod.status} · ${pod.ready ? "Ready" : "NotReady"}` };
      cap.add(createGlowSprite(col, 1.45, 0.58));

      const pLbl = createLabelSprite(pod.name, pod.ready ? "Ready ✓" : pod.status, col, isDark);
      pLbl.scale.set(1.85, 0.52, 1);
      pLbl.position.set(0, 0.78, 0);
      cap.add(pLbl);

      const { mesh: link } = createEnergyTube([new THREE.Vector3(0, 0.7, 0), new THREE.Vector3(px, 1.25, pz)], col, 0.035, 0.7);
      group.add(link);

      addInteractive(cap, (t) => { cap.position.y = 1.35 + Math.sin(t * 2.5 + i) * 0.12; });
    });
    return { hitObjects, animated, summary: `${pods.length} pods · ${svcs.length} services` };
  }

  if (kind === "iac") {
    const resources = Object.values(state.resources || {});
    resources.forEach((r, i) => {
      const hasDrift = Boolean(state.drift?.[r.id]);
      const col = hasDrift ? WARN_COLOR : OK_COLOR;
      const box = makeBox(1.25, 1.25, 1.25, col, 0.35, r.id, JSON.stringify(r.attributes || {}), createRackTexture(col, isDark));
      box.position.set((i - (resources.length - 1) / 2) * 2.1, 1.0, 0);
      box.add(createGlowSprite(col, 1.85, 0.45));
      const lbl = createLabelSprite(r.id, hasDrift ? "DRIFT !" : "SYNCED ✓", col, isDark);
      lbl.scale.set(2.1, 0.6, 1);
      lbl.position.set(0, 1.1, 0);
      box.add(lbl);
      addInteractive(box, (t) => { box.rotation.y = t * 0.38; });
    });
    if (!resources.length) {
      const blueprint = makeBox(2.2, 0.28, 2.2, INFO_COLOR, 0.4, "Blueprint Terraform", "Ejecuta plan + apply para materializar recursos");
      blueprint.position.set(0, 0.55, 0);
      blueprint.add(createGlowSprite(INFO_COLOR, 2.4, 0.4));
      addInteractive(blueprint);
    }
    return { hitObjects, animated, summary: `${resources.length} recursos · plan ${state.planReviewed ? "revisado" : "pendiente"}` };
  }

  if (kind === "cicd") {
    const lastRun = (state.runs || []).at(-1);
    const stages = ["lint", "build", "test", "deploy"];
    const pts = [];
    stages.forEach((st, i) => {
      const status = lastRun?.jobs?.[st] || "pending";
      const col = status === "success" ? OK_COLOR : status === "failed" ? ERR_COLOR : status === "skipped" ? WARN_COLOR : neutral;
      const x = (i - 1.5) * 1.75;
      const gate = makeBox(0.95, 1.55, 0.45, col, 0.45, `Stage ${st}`, `Última ejecución: ${status}`);
      gate.position.set(x, 0.95, 0);
      gate.add(createGlowSprite(col, 1.7, 0.42));
      const lbl = createLabelSprite(st.toUpperCase(), status, col, isDark);
      lbl.scale.set(1.75, 0.5, 1);
      lbl.position.set(0, 1.2, 0);
      gate.add(lbl);
      pts.push(new THREE.Vector3(x, 0.35, 0));
      addInteractive(gate);
    });
    const { mesh: rail } = createEnergyTube(pts, INFO_COLOR, 0.06, 0.7);
    group.add(rail);
    return { hitObjects, animated, summary: `${(state.runs || []).length} ejecuciones de pipeline` };
  }

  if (kind === "observability") {
    const latency = state.metrics?.checkout?.latency ?? 2480;
    const cpu = state.metrics?.checkout?.cpu ?? 87;
    const alertOn = Boolean(state.alerts?.["api-latency"]?.triggered);
    const metrics = [
      { label: "Latencia p99", val: Math.min(2.6, Math.max(0.45, latency / 950)), col: latency > 300 ? ERR_COLOR : OK_COLOR, detail: `${latency} ms` },
      { label: "CPU Checkout", val: Math.max(0.45, (cpu / 100) * 2.2), col: cpu > 80 ? WARN_COLOR : INFO_COLOR, detail: `${cpu}%` },
      { label: "Alerta SLO", val: 1.55, col: alertOn ? ERR_COLOR : OK_COLOR, detail: alertOn ? "DISPARADA" : "OK ✓" },
    ];
    metrics.forEach((m, i) => {
      const bar = makeBox(0.92, m.val, 0.92, m.col, 0.45, m.label, m.detail, createRackTexture(m.col, isDark));
      bar.position.set((i - 1) * 1.9, m.val / 2 + 0.15, 0);
      bar.add(createGlowSprite(m.col, 1.8, 0.45));
      const lbl = createLabelSprite(m.label, m.detail, m.col, isDark);
      lbl.scale.set(2.0, 0.56, 1);
      lbl.position.set(0, m.val / 2 + 0.55, 0);
      bar.add(lbl);
      addInteractive(bar);
    });
    return { hitObjects, animated, summary: `p99: ${latency}ms · Alerta: ${alertOn ? "ACTIVA" : "OK"}` };
  }

  if (kind === "cloud") {
    const pub = makeBox(1.9, 0.36, 1.9, INFO_COLOR, 0.35, "Public Subnet", "Balanceador & Gateway");
    pub.position.set(-1.55, 0.45, 0);
    const priv = makeBox(1.9, 0.36, 1.9, OK_COLOR, 0.35, "Private Subnet", "App & Datos protegidos");
    priv.position.set(1.55, 0.45, 0);
    const iam = makeSphere(0.52, state.iam ? OK_COLOR : WARN_COLOR, 0.6, "Escudo IAM", "Principio de mínimo privilegio");
    iam.position.set(0, 1.9, 0);
    iam.add(createGlowSprite(state.iam ? OK_COLOR : WARN_COLOR, 2.0, 0.55));
    const { mesh: bridge } = createEnergyTube([new THREE.Vector3(-1.5, 0.65, 0), new THREE.Vector3(0, 1.25, 0), new THREE.Vector3(1.5, 0.65, 0)], INFO_COLOR, 0.05, 0.8);
    group.add(bridge);
    addInteractive(pub);
    addInteractive(priv);
    addInteractive(iam, (t) => { iam.rotation.y = t; });
    return { hitObjects, animated, summary: "Topología Cloud + IAM + Costo" };
  }

  if (kind === "workflow") {
    const cols = ["backlog", "ready", "in-progress", "review", "done"];
    const entries = Object.entries(state.kanban || {});
    cols.forEach((colName, cIdx) => {
      const colMesh = makeBox(1.0, 1.85, 0.25, neutral, 0.15, `Columna ${colName}`, "Flujo Kanban");
      colMesh.position.set((cIdx - 2) * 1.4, 1.0, -0.35);
      addInteractive(colMesh);
    });
    entries.forEach(([ticket, colName], idx) => {
      const cIdx = Math.max(0, cols.indexOf(colName));
      const col = colName === "done" ? OK_COLOR : INFO_COLOR;
      const card = makeBox(0.76, 0.44, 0.2, col, 0.5, ticket, `Columna: ${colName}`);
      card.position.set((cIdx - 2) * 1.4, 1.45 - (idx % 3) * 0.52, 0.05);
      card.add(createGlowSprite(col, 1.2, 0.4));
      addInteractive(card);
    });
    return { hitObjects, animated, summary: `${entries.length} tarjetas en tablero` };
  }

  // devsecops
  const openSecrets = (state.secrets || []).filter((s) => s.active).length;
  const openVulns = (state.vulnerabilities || []).filter((v) => v.open).length;
  const policyOk = Boolean(state.policy?.passed);
  const coreCol = openSecrets === 0 && openVulns === 0 ? OK_COLOR : ERR_COLOR;
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    new THREE.MeshStandardMaterial({ color: coreCol, emissive: coreCol, emissiveIntensity: 0.65, metalness: 0.8, roughness: 0.15 }),
  );
  core.position.y = 1.35;
  core.userData = { label: "Núcleo DevSecOps", detail: `Secretos activos: ${openSecrets} · Hallazgos: ${openVulns}` };
  core.add(createGlowSprite(coreCol, 2.4, 0.65));
  const lblSec = createLabelSprite("Bóveda DevSecOps", `Secretos: ${openSecrets} · CVE: ${openVulns}`, coreCol, isDark);
  lblSec.scale.set(2.3, 0.64, 1);
  lblSec.position.set(0, 1.35, 0);
  core.add(lblSec);
  addInteractive(core, (t) => { core.rotation.y = t * 0.8; });

  const ringCol = policyOk ? OK_COLOR : WARN_COLOR;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.3, 0.07, 12, 32),
    new THREE.MeshStandardMaterial({ color: ringCol, emissive: ringCol, emissiveIntensity: 0.6 }),
  );
  ring.rotation.x = Math.PI / 3;
  ring.position.y = 1.35;
  ring.userData = { label: "Policy Gate", detail: policyOk ? "Política aprobada ✓" : "Controles pendientes" };
  addInteractive(ring, (t) => { ring.rotation.z = -t * 0.6; });

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.04, 10, 32),
    new THREE.MeshStandardMaterial({ color: INFO_COLOR, emissive: INFO_COLOR, emissiveIntensity: 0.5 }),
  );
  ring2.rotation.y = Math.PI / 3;
  ring2.position.y = 1.35;
  group.add(ring2);
  animated.push((t) => { ring2.rotation.x = t * 0.55; });

  return { hitObjects, animated, summary: `Secretos: ${openSecrets} · Hallazgos: ${openVulns} · Policy: ${policyOk ? "OK" : "pendiente"}` };
}

export function mountMissionScene3D(container, {
  kind = "git",
  initialState = {},
} = {}) {
  const doc = container.ownerDocument;
  let currentState = initialState;
  let autoOrbit = true;
  let renderer = null;
  let rafId = 0;
  let hitObjects = [];
  let animated = [];
  let dynamicGroup = null;
  const spherical = new THREE.Spherical(6.8, 1.02, 0.45);

  container.replaceChildren();
  const wrap = el(doc, "div", { className: "scene-3d-wrap" });
  const toolbar = el(doc, "div", { className: "scene-3d-toolbar" });
  const statusPill = el(doc, "span", { className: "scene-3d-pill" }, "Escena 3D activa");
  const orbitBtn = el(doc, "button", { type: "button", className: "btn btn-ghost scene-3d-btn", "aria-pressed": "true" }, "Órbita");
  const resetBtn = el(doc, "button", { type: "button", className: "btn btn-ghost scene-3d-btn" }, "Centrar");
  toolbar.append(statusPill, orbitBtn, resetBtn);

  const canvasBox = el(doc, "div", { className: "scene-3d-canvas-box" });
  const inspector = el(doc, "p", { className: "scene-3d-inspector", "aria-live": "polite" }, "Haz clic en un objeto 3D para inspeccionarlo o arrastra para rotar.");

  wrap.append(toolbar, canvasBox, inspector);
  container.append(wrap);

  orbitBtn.addEventListener("click", () => {
    autoOrbit = !autoOrbit;
    orbitBtn.setAttribute("aria-pressed", autoOrbit ? "true" : "false");
  });
  resetBtn.addEventListener("click", () => {
    spherical.set(6.8, 1.02, 0.45);
  });

  function rebuildGroup() {
    if (!dynamicGroup) return;
    dynamicGroup.clear();
    const isDark = doc.documentElement.dataset.theme === "dark";
    const built = populateSceneByKind(dynamicGroup, kind, currentState, isDark);
    hitObjects = built.hitObjects;
    animated = built.animated;
    statusPill.textContent = built.summary;
  }

  let cleanup = () => {};
  try {
    const canvas = el(doc, "canvas", { className: "scene-3d-canvas", "aria-label": `Visualizador 3D de ${kind}` });
    canvasBox.append(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 80);
    const target = new THREE.Vector3(0, 1.05, 0);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.05);
    const dir = new THREE.DirectionalLight(0xffffff, 1.55);
    dir.position.set(6, 10, 7);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    const rim = new THREE.PointLight(0x38bdf8, 1.4, 22);
    rim.position.set(-5, 4, -5);
    scene.add(hemi, dir, rim);

    const skyDome = createAtmosphereDome(34, true);
    scene.add(skyDome);

    const floorMat = new THREE.MeshStandardMaterial({
      roughness: 0.38,
      metalness: 0.52,
      bumpMap: createCircuitBumpMap(),
      bumpScale: 0.035,
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, 0.14, 48), floorMat);
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    scene.add(floor);

    const holoRing = new THREE.Mesh(
      new THREE.RingGeometry(5.55, 5.78, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.42 }),
    );
    holoRing.rotation.x = -Math.PI / 2;
    holoRing.position.y = -0.005;
    scene.add(holoRing);

    const particles = createParticleField(65, 14, 0x76d8ff);
    scene.add(particles);

    dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const pipeline = createBloomPipeline(renderer, scene, camera, {
      strength: 0.4,
      radius: 0.46,
      threshold: 0.88,
    });

    const syncTheme = () => {
      const dark = doc.documentElement.dataset.theme === "dark";
      const bgHex = dark ? 0x070e17 : 0xdde7f3;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, dark ? 0.036 : 0.012);
      skyDome.userData.updateTheme(dark);
      floorMat.map = createCircuitFloorTexture(dark);
      floorMat.color.setHex(0xffffff);
      floorMat.needsUpdate = true;
      scene.environment = createStudioEnvMap(renderer, dark);
      pipeline.setDark(dark);
      rebuildGroup();
    };
    syncTheme();
    const obs = new MutationObserver(syncTheme);
    obs.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = 0;
    let lx = 0;
    let ly = 0;

    canvas.addEventListener("pointerdown", (ev) => {
      dragging = true;
      moved = 0;
      lx = ev.clientX;
      ly = ev.clientY;
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - lx;
      const dy = ev.clientY - ly;
      moved += Math.hypot(dx, dy);
      lx = ev.clientX;
      ly = ev.clientY;
      autoOrbit = false;
      orbitBtn.setAttribute("aria-pressed", "false");
      spherical.theta -= dx * 0.008;
      spherical.phi = Math.max(0.35, Math.min(1.42, spherical.phi - dy * 0.007));
    });
    canvas.addEventListener("pointerup", (ev) => {
      dragging = false;
      if (moved < 6 && hitObjects.length) {
        const r = canvas.getBoundingClientRect();
        pointer.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(hitObjects, false);
        if (hits.length) {
          const { label, detail } = hits[0].object.userData;
          inspector.textContent = `${label}: ${detail}`;
        }
      }
    });
    canvas.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      spherical.radius = Math.max(3.8, Math.min(13, spherical.radius + ev.deltaY * 0.01));
    }, { passive: false });

    const resize = () => {
      const w = Math.max(260, canvasBox.clientWidth);
      const h = 285;
      renderer.setSize(w, h, false);
      pipeline.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvasBox);
    resize();

    let pulseBoost = 0;
    const origRebuild = rebuildGroup;
    rebuildGroup = () => {
      origRebuild();
      pulseBoost = 1;
    };

    const clock = new THREE.Clock();
    const tick = () => {
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      if (autoOrbit && !dragging) spherical.theta += dt * 0.28;
      if (pulseBoost > 0) {
        pulseBoost = Math.max(0, pulseBoost - dt * 2.2);
        const scalePop = 1 + Math.sin(pulseBoost * Math.PI) * 0.065;
        dynamicGroup.scale.setScalar(scalePop);
        holoRing.material.opacity = 0.42 + pulseBoost * 0.48;
      } else {
        dynamicGroup.scale.setScalar(1);
        holoRing.material.opacity = 0.35 + Math.sin(t * 2) * 0.08;
      }
      holoRing.rotation.z = t * 0.2;
      particles.rotation.y = t * 0.05;
      animated.forEach((fn) => fn(t));
      camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(spherical));
      camera.lookAt(target);
      pipeline.renderFrame();
      rafId = requestAnimationFrame(tick);
    };
    tick();

    cleanup = () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      obs.disconnect();
      pipeline.dispose();
      renderer.dispose();
    };
  } catch {
    statusPill.textContent = `Vista 3D simulada (${kind})`;
  }

  return {
    updateState(nextState) {
      currentState = nextState || {};
      rebuildGroup();
    },
    destroy() {
      cleanup();
    },
  };
}

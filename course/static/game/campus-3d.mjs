import * as THREE from "../vendor/three/three.module.js";
import { computeGameStats } from "./game-state.mjs";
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
  createVolumetricBeacon,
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

function buildStationSculpture(station, isDark) {
  const group = new THREE.Group();
  const accent = new THREE.Color(station.color);
  const statusColor = station.solved ? 0x10b981 : station.color;

  // Tiered beveled platform
  const tier1 = new THREE.Mesh(
    new THREE.CylinderGeometry(1.72, 1.95, 0.24, 8),
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x141e2e : 0xffffff,
      roughness: 0.35,
      metalness: 0.55,
    }),
  );
  tier1.position.y = 0.12;
  tier1.castShadow = true;
  tier1.receiveShadow = true;

  const tier2 = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.56, 0.18, 8),
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e2c40 : 0xe2e8f0,
      roughness: 0.3,
      metalness: 0.65,
    }),
  );
  tier2.position.y = 0.31;
  tier2.castShadow = true;
  tier2.receiveShadow = true;
  group.add(tier1, tier2);

  // Glowing status ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.58, 0.06, 10, 36),
    new THREE.MeshStandardMaterial({
      color: statusColor,
      emissive: statusColor,
      emissiveIntensity: station.solved ? 0.95 : 0.65,
      roughness: 0.2,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.41;
  group.add(ring);

  // Subtle vertical light aura & volumetric beacon beam
  const beaconGlow = createGlowSprite(statusColor, 2.7, station.solved ? 0.48 : 0.32);
  beaconGlow.position.y = 1.25;
  const beam = createVolumetricBeacon(statusColor, 3.8, 1.2);
  group.add(beaconGlow, beam);

  // Materials
  const coreMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: isDark ? 0.55 : 0.3,
    roughness: 0.22,
    metalness: 0.65,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xcbd5e1 : 0x1e293b,
    roughness: 0.25,
    metalness: 0.78,
  });

  const sculpture = new THREE.Group();
  sculpture.position.y = 1.35;
  const n = station.num;

  if (n === 1) {
    const pts = [
      new THREE.Vector3(-0.55, -0.35, 0),
      new THREE.Vector3(0.05, 0.12, 0.25),
      new THREE.Vector3(0.55, 0.55, -0.15),
      new THREE.Vector3(-0.2, 0.6, 0.35),
    ];
    pts.forEach((p, idx) => {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(idx === 2 ? 0.28 : 0.22, 18, 18), idx === 3 ? metalMat : coreMat);
      sp.position.copy(p);
      sp.castShadow = true;
      sculpture.add(sp);
    });
    const edge1 = createEnergyTube([pts[0], pts[1], pts[2]], station.color, 0.045, 0.85);
    const edge2 = createEnergyTube([pts[1], pts[3]], 0x38bdf8, 0.04, 0.85);
    sculpture.add(edge1.mesh, edge2.mesh);
  } else if (n === 6) {
    const texMat = new THREE.MeshStandardMaterial({
      map: createContainerTexture(station.color),
      roughness: 0.4,
      metalness: 0.45,
    });
    [
      [-0.36, -0.22, 0.2],
      [0.36, -0.22, -0.15],
      [0, 0.28, 0.04],
    ].forEach(([x, y, z]) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.46), texMat);
      box.position.set(x, y, z);
      box.castShadow = true;
      sculpture.add(box);
    });
  } else if (n === 7) {
    const helm = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 12, 6), coreMat);
    helm.castShadow = true;
    sculpture.add(helm);
    for (let i = 0; i < 3; i += 1) {
      const ang = (i / 3) * Math.PI * 2;
      const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 6, 12), metalMat);
      pod.position.set(Math.cos(ang) * 0.78, Math.sin(ang) * 0.78, 0);
      pod.castShadow = true;
      sculpture.add(pod);
    }
  } else if (n === 10) {
    [0.55, 1.05, 0.72, 1.3].forEach((h, idx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), idx >= 2 ? coreMat : metalMat);
      bar.position.set((idx - 1.5) * 0.32, h / 2 - 0.65, 0);
      bar.castShadow = true;
      sculpture.add(bar);
    });
  } else if (n === 11) {
    const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 20), coreMat);
    const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 18), coreMat);
    const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), metalMat);
    c2.position.set(0.42, -0.06, 0.12);
    c3.position.set(-0.38, -0.1, -0.12);
    const ringOrb = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.04, 8, 28), metalMat);
    ringOrb.rotation.x = Math.PI / 2.6;
    sculpture.add(c1, c2, c3, ringOrb);
  } else if (n === 13) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), coreMat);
    const s1 = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 10, 28), metalMat);
    const s2 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.035, 10, 28), coreMat);
    s1.rotation.x = Math.PI / 3;
    s2.rotation.y = Math.PI / 3;
    sculpture.add(gem, s1, s2);
  } else if (n === 3 || n === 9 || n === 5) {
    const rackMat = new THREE.MeshStandardMaterial({
      map: createRackTexture(station.color, isDark),
      roughness: 0.32,
      metalness: 0.6,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.32, 0.72), rackMat);
    tower.castShadow = true;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 8, 24), coreMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.75;
    sculpture.add(tower, crown);
  } else {
    const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 0), coreMat);
    ico.castShadow = true;
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 10, 28), metalMat);
    orbit.rotation.x = Math.PI / 3;
    const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 10, 28), coreMat);
    orbit2.rotation.y = Math.PI / 2.4;
    sculpture.add(ico, orbit, orbit2);
  }

  group.add(sculpture);

  // Floating 3D holographic label above sculpture
  const labelSprite = createLabelSprite(
    `${station.id} · ${station.short.toUpperCase()}`,
    station.solved ? "ONLINE ✓" : `${station.pct}% · Misión`,
    statusColor,
    isDark,
  );
  labelSprite.position.set(0, 3.1, 0);
  group.add(labelSprite);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.85, 1.85, 3.6, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.6;
  hitMesh.userData.stationId = station.id;
  group.add(hitMesh);

  return { group, hitMesh, sculpture, ring, beaconGlow, beam, solved: station.solved };
}

function buildDrone() {
  const drone = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 1),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.8 }),
  );
  chassis.castShadow = true;
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.16, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
  );
  visor.position.set(0, 0.05, 0.3);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.045, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0xff7387, emissive: 0xff7387, emissiveIntensity: 0.9 }),
  );
  halo.rotation.x = Math.PI / 2;

  const rotors = new THREE.Group();
  [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]].forEach(([rx, rz]) => {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.025, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0x76d8ff, emissive: 0x76d8ff, emissiveIntensity: 0.8 }),
    );
    r.rotation.x = Math.PI / 2;
    r.position.set(rx, 0.22, rz);
    rotors.add(r);
  });

  const aura = createGlowSprite(0x38bdf8, 2.2, 0.55);
  const spot = new THREE.PointLight(0x38bdf8, 2.2, 9);
  spot.position.y = -0.3;

  drone.add(chassis, visor, halo, rotors, aura, spot);
  drone.position.set(0, 3.4, 6.5);
  return { group: drone, rotors };
}

function mountFallbackCanvas(canvasHost, stats, onSelectStation) {
  const doc = canvasHost.ownerDocument;
  const canvas = el(doc, "canvas", { className: "campus-3d-canvas" });
  canvasHost.replaceChildren(canvas);
  const ctx = canvas.getContext("2d");
  let selectedId = stats.recommendedId;
  let raf = 0;
  let tick = 0;

  const draw = () => {
    const rect = canvasHost.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(360, Math.floor(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const isDark = doc.documentElement.dataset.theme === "dark";
    ctx.fillStyle = isDark ? "#0b111a" : "#eef2f7";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 12;
    const rx = Math.min(w, h) * 0.37;
    const ry = rx * 0.56;

    ctx.fillStyle = isDark ? "#1e293b" : "#ffffff";
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    stats.stations.forEach((st, i) => {
      const ang = (i / stats.stations.length) * Math.PI * 2 - Math.PI / 2;
      const sx = cx + Math.cos(ang) * rx;
      const sy = cy + Math.sin(ang) * ry + Math.sin(tick * 0.04 + i) * 3;
      st._screen = { x: sx, y: sy };

      ctx.strokeStyle = st.solved ? "#10b981" : (isDark ? "#334155" : "#cbd5e1");
      ctx.lineWidth = st.solved ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      ctx.fillStyle = st.id === selectedId ? "#ff7387" : (st.solved ? "#10b981" : (isDark ? "#1b242e" : "#ffffff"));
      ctx.beginPath();
      ctx.arc(sx, sy, st.id === selectedId ? 17 : 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? "#e2e8f0" : "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = st.id === selectedId || st.solved ? "#0b0f14" : (isDark ? "#ece7de" : "#17212b");
      ctx.font = "700 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(st.id, sx, sy);
    });

    tick += 1;
    raf = requestAnimationFrame(draw);
  };

  canvas.addEventListener("click", (ev) => {
    const r = canvas.getBoundingClientRect();
    const x = ev.clientX - r.left;
    const y = ev.clientY - r.top;
    const hit = stats.stations.find((st) => st._screen && Math.hypot(st._screen.x - x, st._screen.y - y) < 22);
    if (hit) {
      selectedId = hit.id;
      onSelectStation(hit.id);
    }
  });

  draw();
  return {
    focusStation(id) { selectedId = id; },
    refresh(nextStats) { stats = nextStats; },
    destroy() { cancelAnimationFrame(raf); },
  };
}

export function mountCampus3D(root, {
  getStore = () => ({}),
  onToggleMode = () => {},
} = {}) {
  const doc = root.ownerDocument;
  let stats = computeGameStats(getStore());
  let selectedId = stats.recommendedId;
  let renderer = null;
  let rafId = 0;
  let fallbackCtrl = null;

  root.replaceChildren();
  const shell = el(doc, "div", { className: "campus-3d-shell" });
  const canvasHost = el(doc, "div", { className: "campus-3d-stage" });

  const topHud = el(doc, "div", { className: "campus-hud-top" });
  const playerCard = el(doc, "div", { className: "campus-hud-card" });
  const rankLine = el(doc, "p", { className: "campus-hud-kicker", "data-hud-rank": "" });
  const xpLine = el(doc, "strong", { className: "campus-hud-xp", "data-hud-xp": "" });
  const healthLine = el(doc, "span", { className: "campus-hud-health", "data-hud-health": "" });
  playerCard.append(rankLine, xpLine, healthLine);

  const hudControls = el(doc, "div", { className: "campus-hud-actions" });
  const routeWrap = el(doc, "div", { className: "ws-route-switch", role: "group", "aria-label": "Modo de juego" });
  const stdBtn = el(doc, "button", { type: "button", className: "ws-route-btn", "data-game-mode": "standard" }, "Estándar");
  const hackBtn = el(doc, "button", { type: "button", className: "ws-route-btn", "data-game-mode": "hacker" }, "Hacker");
  stdBtn.addEventListener("click", () => onToggleMode("standard"));
  hackBtn.addEventListener("click", () => onToggleMode("hacker"));
  routeWrap.append(stdBtn, hackBtn);
  hudControls.append(routeWrap);
  topHud.append(playerCard, hudControls);

  const stationCard = el(doc, "aside", { className: "campus-station-hud", "aria-live": "polite" });

  const bottomHud = el(doc, "div", { className: "campus-hud-bottom" });
  const dock = el(doc, "nav", { className: "campus-station-dock", "aria-label": "Estaciones 3D del Campus" });
  const hintBar = el(doc, "p", { className: "campus-controls-hint" }, "Controles 3D: Arrastra para orbitar · Rueda para zoom · WASD/Flechas para volar con el dron Bit · Clic en una isla");
  bottomHud.append(dock, hintBar);

  shell.append(canvasHost, topHud, stationCard, bottomHud);
  root.append(shell);

  let stationObjects = new Map();
  let droneTarget = new THREE.Vector3(0, 3.2, 6.5);
  let camTarget = new THREE.Vector3(0, 1.0, 0);
  let desiredCamTarget = new THREE.Vector3(0, 1.0, 0);
  const spherical = new THREE.Spherical(27, 1.02, 0.25);
  const targetSpherical = spherical.clone();
  let drone = null;
  let towerRings = [];
  let packets = [];
  let scene = null;
  let camera = null;

  function renderHud() {
    stats = computeGameStats(getStore());
    const st = stats.stations.find((item) => item.id === selectedId) || stats.stations[0];

    rankLine.textContent = `Rango ${stats.level} · ${stats.rankTitle}`;
    xpLine.textContent = `${stats.totalXp} XP`;
    healthLine.textContent = `Sistema Vivo: ${stats.systemHealth}% (${stats.solvedStations}/${stats.totalStations} online)`;

    stdBtn.classList.toggle("is-on", stats.mode === "standard");
    stdBtn.setAttribute("aria-pressed", stats.mode === "standard" ? "true" : "false");
    hackBtn.classList.toggle("is-on", stats.mode === "hacker");
    hackBtn.setAttribute("aria-pressed", stats.mode === "hacker" ? "true" : "false");

    stationCard.replaceChildren();
    stationCard.append(
      el(doc, "p", { className: "campus-hud-kicker" }, `Estación ${st.id} · ${st.solved ? "EN LÍNEA ✓" : "LISTA PARA EXPLORAR"}`),
      el(doc, "h2", { className: "campus-station-title" }, st.title),
      el(doc, "p", { className: "campus-station-role" }, stats.mode === "hacker" ? st.role : (st.plainTip || st.role)),
      el(doc, "p", { className: "campus-station-meta" }, `Misiones: ${st.completedMissions}/${st.totalMissions} · Avance: ${st.pct}% · +${st.totalMissions * 140} XP`),
    );
    stationCard.append(el(doc, "a", { className: "btn campus-enter-btn", href: st.href }, st.solved ? "Rejugar estación 3D →" : "Entrar a misión 3D →"));

    dock.replaceChildren();
    stats.stations.forEach((item) => {
      const btn = el(doc, "button", {
        type: "button",
        className: `campus-dock-pill${item.id === selectedId ? " is-selected" : ""}${item.solved ? " is-online" : ""}`,
        "aria-pressed": item.id === selectedId ? "true" : "false",
      }, `${item.id} ${item.short}`);
      btn.addEventListener("click", () => selectStation(item.id));
      dock.append(btn);
    });
  }

  function selectStation(id) {
    selectedId = id;
    const st = stats.stations.find((item) => item.id === id);
    if (st) {
      droneTarget.set(st.coords.x * 0.84, st.coords.y + 3.0, st.coords.z * 0.84);
      desiredCamTarget.set(st.coords.x * 0.42, 1.1, st.coords.z * 0.42);
    }
    fallbackCtrl?.focusStation(id);
    renderHud();
  }

  function initThree() {
    try {
      const canvas = el(doc, "canvas", { className: "campus-3d-canvas", "aria-label": "Campus interactivo 3D de DevOps" });
      canvasHost.replaceChildren(canvas);
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 200);

      const hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.0);
      const dirLight = new THREE.DirectionalLight(0xffffff, 1.65);
      dirLight.position.set(18, 30, 18);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(1024, 1024);
      dirLight.shadow.camera.near = 4;
      dirLight.shadow.camera.far = 75;
      const d = 24;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;

      const rimLight = new THREE.PointLight(0xff7387, 1.5, 42);
      rimLight.position.set(-16, 12, -16);
      const coreLight = new THREE.PointLight(0x38bdf8, 2.4, 38);
      coreLight.position.set(0, 7, 0);
      scene.add(hemiLight, dirLight, rimLight, coreLight);
      const skyDome = createAtmosphereDome(90, true);
      scene.add(skyDome);

      // Textured architectural circuit floor
      const circuitBump = createCircuitBumpMap();
      const floorMat = new THREE.MeshStandardMaterial({
        roughness: 0.36,
        metalness: 0.52,
        bumpMap: circuitBump,
        bumpScale: 0.045,
      });
      const floor = new THREE.Mesh(new THREE.CircleGeometry(28, 72), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.05;
      floor.receiveShadow = true;
      scene.add(floor);

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(18.8, 19.2, 64),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.32 }),
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = -0.02;
      scene.add(outerRing);

      // Distant atmospheric skyline spires
      const spireMat = new THREE.MeshStandardMaterial({ color: 0x162233, roughness: 0.6, metalness: 0.5 });
      for (let i = 0; i < 24; i += 1) {
        const ang = (i / 24) * Math.PI * 2;
        const rad = 26 + (i % 3) * 2.5;
        const h = 2.5 + (i % 5) * 1.6;
        const spire = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1), spireMat);
        spire.position.set(Math.cos(ang) * rad, h / 2 - 0.1, Math.sin(ang) * rad);
        scene.add(spire);
      }

      // Floating ambient telemetry particles
      const particles = createParticleField(180, 48, 0x76d8ff);
      scene.add(particles);

      // Central Citadel "Torre Sistema Vivo"
      const coreGroup = new THREE.Group();
      const basePillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 2.35, 1.35, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.78 }),
      );
      basePillar.position.y = 0.67;
      basePillar.castShadow = true;
      basePillar.receiveShadow = true;
      coreGroup.add(basePillar);

      const coreSpire = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.92, 0),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.75,
          roughness: 0.15,
          metalness: 0.85,
        }),
      );
      coreSpire.position.y = 6.2;
      const coreGlow = createGlowSprite(0x10b981, 3.8, 0.55);
      coreGlow.position.y = 6.2;
      const coreBeam = createVolumetricBeacon(0x10b981, 8.2, 1.8);
      coreBeam.material.uniforms.uOpacity.value = 0.24;
      coreGroup.add(coreSpire, coreGlow, coreBeam);

      towerRings = [];
      for (let i = 0; i < 6; i += 1) {
        const active = (stats.systemHealth / 100) * 6 > i;
        const rMesh = new THREE.Mesh(
          new THREE.TorusGeometry(1.3 - i * 0.12, 0.085, 12, 28),
          new THREE.MeshStandardMaterial({
            color: active ? 0x10b981 : 0x475569,
            emissive: active ? 0x10b981 : 0x0f172a,
            emissiveIntensity: active ? 0.85 : 0.2,
            metalness: 0.7,
            roughness: 0.2,
          }),
        );
        rMesh.rotation.x = Math.PI / 2;
        rMesh.position.y = 1.7 + i * 0.65;
        coreGroup.add(rMesh);
        towerRings.push(rMesh);
      }

      const centerLabel = createLabelSprite("SISTEMA VIVO", `${stats.systemHealth}% salud global`, 0x10b981, doc.documentElement.dataset.theme === "dark");
      centerLabel.position.y = 7.7;
      coreGroup.add(centerLabel);
      scene.add(coreGroup);

      // 13 Station Dioramas + 3D Energy Conduit Tubes + Glowing Light Packets
      stationObjects = new Map();
      packets = [];
      const hitMeshes = [];
      const isDarkNow = doc.documentElement.dataset.theme === "dark";

      stats.stations.forEach((st) => {
        const built = buildStationSculpture(st, isDarkNow);
        built.group.position.set(st.coords.x, st.coords.y, st.coords.z);
        scene.add(built.group);
        stationObjects.set(st.id, built);
        hitMeshes.push(built.hitMesh);

        const tubeColor = st.solved ? 0x10b981 : st.color;
        const { mesh: tubeMesh, curve } = createEnergyTube(
          [
            new THREE.Vector3(0, 0.9, 0),
            new THREE.Vector3(st.coords.x * 0.5, 0.35, st.coords.z * 0.5),
            new THREE.Vector3(st.coords.x, st.coords.y + 0.24, st.coords.z),
          ],
          tubeColor,
          st.solved ? 0.08 : 0.045,
          st.solved ? 0.88 : 0.35,
        );
        scene.add(tubeMesh);

        const pkt = new THREE.Group();
        pkt.add(
          new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: st.solved ? 0x34d399 : st.color })),
          createGlowSprite(st.solved ? 0x34d399 : st.color, 0.95, st.solved ? 0.85 : 0.45),
        );
        scene.add(pkt);
        packets.push({ mesh: pkt, curve, t: Math.random(), speed: st.solved ? 0.42 : 0.16 });
      });

      drone = buildDrone();
      scene.add(drone.group);

      const pipeline = createBloomPipeline(renderer, scene, camera, {
        strength: 0.44,
        radius: 0.52,
        threshold: 0.74,
      });

      const syncSceneTheme = () => {
        const dark = doc.documentElement.dataset.theme === "dark";
        const bgHex = dark ? 0x070c14 : 0xdde7f3;
        scene.background = new THREE.Color(bgHex);
        scene.fog = new THREE.FogExp2(bgHex, dark ? 0.011 : 0.0038);
        skyDome.userData.updateTheme?.(dark);
        floorMat.map = createCircuitFloorTexture(dark);
        floorMat.color.setHex(0xffffff);
        floorMat.needsUpdate = true;
        spireMat.color.setHex(dark ? 0x121d2e : 0x64748b);
        scene.environment = createStudioEnvMap(renderer, dark);
        hemiLight.intensity = dark ? 0.8 : 1.15;
        pipeline.setDark(dark);
      };
      syncSceneTheme();

      const themeObserver = new MutationObserver(syncSceneTheme);
      themeObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let dragging = false;
      let movedDist = 0;
      let lastX = 0;
      let lastY = 0;

      canvas.addEventListener("pointerdown", (ev) => {
        dragging = true;
        movedDist = 0;
        lastX = ev.clientX;
        lastY = ev.clientY;
        canvas.setPointerCapture?.(ev.pointerId);
      });
      canvas.addEventListener("pointermove", (ev) => {
        if (!dragging) return;
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        movedDist += Math.hypot(dx, dy);
        lastX = ev.clientX;
        lastY = ev.clientY;
        targetSpherical.theta -= dx * 0.0065;
        targetSpherical.phi = Math.max(0.38, Math.min(1.36, targetSpherical.phi - dy * 0.0055));
      });
      canvas.addEventListener("pointerup", (ev) => {
        dragging = false;
        if (movedDist < 6) {
          const rect = canvas.getBoundingClientRect();
          pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(hitMeshes, false);
          if (hits.length > 0) {
            const id = hits[0].object.userData.stationId;
            if (id) selectStation(id);
          }
        }
      });
      canvas.addEventListener("wheel", (ev) => {
        ev.preventDefault();
        targetSpherical.radius = Math.max(12, Math.min(44, targetSpherical.radius + ev.deltaY * 0.02));
      }, { passive: false });

      const keys = new Set();
      const onKeyDown = (ev) => {
        if (["INPUT", "TEXTAREA", "SELECT"].includes(ev.target?.tagName)) return;
        const k = ev.key.toLowerCase();
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) keys.add(k);
      };
      const onKeyUp = (ev) => keys.delete(ev.key.toLowerCase());
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);

      const resize = () => {
        const w = Math.max(300, canvasHost.clientWidth);
        const h = Math.max(380, canvasHost.clientHeight);
        renderer.setSize(w, h, false);
        pipeline.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(canvasHost);
      resize();

      const clock = new THREE.Clock();
      const animate = () => {
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;

        let moveX = 0;
        let moveZ = 0;
        if (keys.has("w") || keys.has("arrowup")) moveZ -= 1;
        if (keys.has("s") || keys.has("arrowdown")) moveZ += 1;
        if (keys.has("a") || keys.has("arrowleft")) moveX -= 1;
        if (keys.has("d") || keys.has("arrowright")) moveX += 1;
        if (moveX || moveZ) {
          droneTarget.x = Math.max(-21, Math.min(21, droneTarget.x + moveX * dt * 11));
          droneTarget.z = Math.max(-21, Math.min(21, droneTarget.z + moveZ * dt * 11));
          desiredCamTarget.set(droneTarget.x * 0.5, 1.1, droneTarget.z * 0.5);
          let closest = null;
          let bestDist = 4.5;
          stats.stations.forEach((st) => {
            const dDist = Math.hypot(droneTarget.x - st.coords.x, droneTarget.z - st.coords.z);
            if (dDist < bestDist) {
              bestDist = dDist;
              closest = st.id;
            }
          });
          if (closest && closest !== selectedId) {
            selectedId = closest;
            renderHud();
          }
        }

        drone.group.position.lerp(
          new THREE.Vector3(droneTarget.x, droneTarget.y + Math.sin(elapsed * 2.5) * 0.22, droneTarget.z),
          0.08,
        );
        drone.group.rotation.y += dt * 0.9;
        drone.rotors.children.forEach((r, idx) => { r.rotation.z = elapsed * (idx % 2 === 0 ? 12 : -12); });

        camTarget.lerp(desiredCamTarget, 0.08);
        spherical.theta += (targetSpherical.theta - spherical.theta) * 0.1;
        spherical.phi += (targetSpherical.phi - spherical.phi) * 0.1;
        spherical.radius += (targetSpherical.radius - spherical.radius) * 0.1;
        const offset = new THREE.Vector3().setFromSpherical(spherical);
        camera.position.copy(camTarget).add(offset);
        camera.lookAt(camTarget);

        particles.rotation.y = elapsed * 0.025;
        coreSpire.rotation.y = elapsed * 0.65;
        coreSpire.position.y = 6.2 + Math.sin(elapsed * 2) * 0.18;

        stationObjects.forEach((obj, id) => {
          obj.sculpture.rotation.y = elapsed * 0.55 + Number(id) * 0.4;
          obj.sculpture.position.y = 1.35 + Math.sin(elapsed * 1.7 + Number(id)) * 0.1;
          const isSel = id === selectedId;
          obj.ring.scale.setScalar(isSel ? 1.16 + Math.sin(elapsed * 4) * 0.05 : 1);
          obj.beaconGlow.material.opacity = isSel ? 0.68 : 0.35;
          if (obj.beam?.material?.uniforms?.uOpacity) {
            obj.beam.material.uniforms.uOpacity.value = isSel ? 0.34 : (obj.solved ? 0.2 : 0.1);
          }
        });
        towerRings.forEach((r, idx) => {
          r.rotation.z = elapsed * (0.4 + idx * 0.12);
        });
        packets.forEach((p) => {
          p.t = (p.t + dt * p.speed) % 1;
          p.mesh.position.copy(p.curve.getPointAt(p.t));
        });

        pipeline.renderFrame();
        rafId = requestAnimationFrame(animate);
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        themeObserver.disconnect();
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        pipeline.dispose();
        renderer.dispose();
      };
    } catch (error) {
      console.warn("WebGL no disponible, usando vista 2.5D de respaldo:", error);
      fallbackCtrl = mountFallbackCanvas(canvasHost, stats, (id) => selectStation(id));
      return () => fallbackCtrl?.destroy();
    }
  }

  renderHud();
  const cleanup = initThree();

  return {
    refresh() {
      renderHud();
      fallbackCtrl?.refresh(stats);
    },
    destroy() {
      cleanup?.();
    },
  };
}

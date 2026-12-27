import * as THREE from "../vendor/three/three.module.js";

export function createGlowTexture(hexColor = "#38bdf8") {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.22, hexColor);
  grad.addColorStop(0.55, `${hexColor}66`);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSprite(colorInt, size = 1.6, opacity = 0.72) {
  const hex = `#${new THREE.Color(colorInt).getHexString()}`;
  const mat = new THREE.SpriteMaterial({
    map: createGlowTexture(hex),
    color: 0xffffff,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size, size, 1);
  return sprite;
}

export function createCircuitFloorTexture(isDark = true) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = isDark ? "#0d1522" : "#dce5f0";
  ctx.fillRect(0, 0, 512, 512);

  // Subtle metallic panel seams
  ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(30, 41, 59, 0.12)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle circuit traces & nodes
  ctx.strokeStyle = isDark ? "rgba(56, 189, 248, 0.22)" : "rgba(14, 165, 233, 0.24)";
  ctx.lineWidth = 2;
  for (let y = 32; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(160, y);
    ctx.lineTo(224, y + 64);
    ctx.lineTo(512, y + 64);
    ctx.stroke();

    ctx.fillStyle = isDark ? "rgba(56, 189, 248, 0.45)" : "rgba(2, 132, 199, 0.4)";
    ctx.beginPath();
    ctx.arc(160, y, 4, 0, Math.PI * 2);
    ctx.arc(224, y + 64, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRackTexture(accentColor = 0x38bdf8, isDark = true) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const hex = `#${new THREE.Color(accentColor).getHexString()}`;

  ctx.fillStyle = isDark ? "#111927" : "#223042";
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 18; y < 490; y += 44) {
    ctx.fillStyle = "#1b2638";
    ctx.fillRect(16, y, 224, 34);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.strokeRect(16, y, 224, 34);

    // Vent slots
    ctx.fillStyle = "#0b111a";
    for (let x = 28; x < 160; x += 14) {
      ctx.fillRect(x, y + 9, 8, 16);
    }

    // Status LEDs
    ctx.fillStyle = y % 88 === 18 ? "#10b981" : hex;
    ctx.beginPath();
    ctx.arc(196, y + 17, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(216, y + 17, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContainerTexture(accentColor = 0x06b6d4) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const base = new THREE.Color(accentColor);
  const darkShade = base.clone().multiplyScalar(0.55);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugated ribs
  for (let x = 8; x < 248; x += 18) {
    ctx.fillStyle = `#${darkShade.getHexString()}`;
    ctx.fillRect(x, 12, 7, 232);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 244);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelSprite(title, subtitle = "", accentColor = 0x38bdf8, isDark = true) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  const hex = `#${new THREE.Color(accentColor).getHexString()}`;

  // Rounded pill background
  const r = 24;
  ctx.beginPath();
  ctx.roundRect(8, 8, 368, 96, r);
  ctx.fillStyle = isDark ? "rgba(11, 18, 28, 0.88)" : "rgba(255, 255, 255, 0.92)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = hex;
  ctx.stroke();

  // Accent dot
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.arc(36, 42, 8, 0, Math.PI * 2);
  ctx.fill();

  // Title
  ctx.fillStyle = isDark ? "#f1f5f9" : "#0f172a";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(String(title).slice(0, 22), 56, subtitle ? 42 : 56);

  if (subtitle) {
    ctx.fillStyle = isDark ? "#94a3b8" : "#475569";
    ctx.font = "600 20px monospace";
    ctx.fillText(String(subtitle).slice(0, 28), 32, 78);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.82, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function createStudioEnvMap(renderer, isDark = true) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isDark ? 0x0f1a2b : 0xdbe7f3);

    const lightA = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: isDark ? 0x38bdf8 : 0xffffff, side: THREE.DoubleSide }),
    );
    lightA.position.set(10, 14, 10);
    lightA.lookAt(0, 0, 0);

    const lightB = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: isDark ? 0xff7387 : 0xbae6fd, side: THREE.DoubleSide }),
    );
    lightB.position.set(-12, 8, -10);
    lightB.lookAt(0, 0, 0);

    envScene.add(lightA, lightB);
    const target = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return target.texture;
  } catch {
    return null;
  }
}

export function createParticleField(count = 160, spread = 36, color = 0x76d8ff) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * spread;
    positions[i * 3 + 1] = 0.6 + Math.random() * (spread * 0.35);
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: 0.24,
    map: createGlowTexture(`#${new THREE.Color(color).getHexString()}`),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

export function createEnergyTube(points, color = 0x38bdf8, radius = 0.06, opacity = 0.72) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 24, radius, 8, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    transparent: true,
    opacity,
  });
  return { mesh: new THREE.Mesh(tubeGeo, tubeMat), curve };
}

export const STATIONS = Object.freeze([
  { id: "01", num: 1, labId: "git", chapterKey: "01-git", title: "Git · Bóveda Temporal", short: "Git", href: "semana-01.html", color: 0xe63946, totalMissions: 4, totalCheckpoints: 5, role: "Control de versiones y ramas", plainTip: "Guarda fotos de tus proyectos para probar ideas sin miedo y regresar atrás cuando quieras." },
  { id: "02", num: 2, labId: "code", chapterKey: "02-lenguaje", title: "Automatización · Núcleo", short: "Código", href: "semana-02.html", color: 0x2b8cbe, totalMissions: 3, totalCheckpoints: 4, role: "Scripts idempotentes y logs", plainTip: "Crea recetas claras para que la computadora trabaje sola, reintente con calma y guarde secretos." },
  { id: "03", num: 3, labId: "linux", chapterKey: "03-linux", title: "Linux · Monolito OS", short: "Linux", href: "semana-03.html", color: 0xd97706, totalMissions: 3, totalCheckpoints: 4, role: "VFS, permisos y procesos", plainTip: "Explora cuartos ordenados del sistema, diarios de eventos, permisos y programas activos." },
  { id: "04", num: 4, labId: "network", chapterKey: "04-redes", title: "Redes · Puente DNS/TLS", short: "Redes", href: "semana-04.html", color: 0x0ea5e9, totalMissions: 3, totalCheckpoints: 4, role: "DNS, HTTP, puertos y OSI", plainTip: "Sigue cómo un mensaje busca dirección, cruza puertos seguros y viaja cifrado con candado." },
  { id: "05", num: 5, labId: "server", chapterKey: "05-servidores", title: "Proxy · Puerta Nginx", short: "Servidores", href: "semana-05.html", color: 0x10b981, totalMissions: 3, totalCheckpoints: 4, role: "Reverse proxy y firewall UFW", plainTip: "Pon un recepcionista amable y veloz frente a tus programas y cierra puertas innecesarias." },
  { id: "06", num: 6, labId: "containers", chapterKey: "06-contenedores", title: "Docker · Muelle OCI", short: "Contenedores", href: "semana-06.html", color: 0x06b6d4, totalMissions: 3, totalCheckpoints: 4, role: "Imágenes ligeras no-root", plainTip: "Empaca tu aplicación en cajas idénticas que funcionan exactamente igual en cualquier máquina." },
  { id: "07", num: 7, labId: "orchestration", chapterKey: "07-kubernetes", title: "K8s · Anillo de Pods", short: "Kubernetes", href: "semana-07.html", color: 0x2563eb, totalMissions: 3, totalCheckpoints: 4, role: "Deployments, Services y Probes", plainTip: "Coordina una flota automática de contenedores que se reparan y reemplazan solos sin pausas." },
  { id: "08", num: 8, labId: "iac", chapterKey: "08-iac", title: "IaC · Planos Terraform", short: "Terraform", href: "semana-08.html", color: 0x14b8a6, totalMissions: 3, totalCheckpoints: 4, role: "State, plan, drift y destroy", plainTip: "Describe ciudades de servidores en planos escritos que revisas antes de construir." },
  { id: "09", num: 9, labId: "cicd", chapterKey: "09-cicd", title: "CI/CD · Túnel de Entrega", short: "CI/CD", href: "semana-09.html", color: 0xf59e0b, totalMissions: 3, totalCheckpoints: 4, role: "Lint, build, test y deploy", plainTip: "Arma una cinta automática de robots que revisan, prueban y entregan cada cambio." },
  { id: "10", num: 10, labId: "observability", chapterKey: "10-observabilidad", title: "Observabilidad · Radar", short: "Monitoreo", href: "semana-10.html", color: 0xec4899, totalMissions: 3, totalCheckpoints: 4, role: "Métricas, logs y trazas OTel", plainTip: "Lee el pulso de tu sistema con medidores, diarios y mapas de viaje en tiempo real." },
  { id: "11", num: 11, labId: "cloud", chapterKey: "11-cloud", title: "Cloud · Nube Multi-AZ", short: "Cloud", href: "semana-11.html", color: 0x38bdf8, totalMissions: 3, totalCheckpoints: 4, role: "VPC, IAM mínimo y FinOps", plainTip: "Organiza barrios privados en la nube con llaves mínimas, doble respaldo y ahorro real." },
  { id: "12", num: 12, labId: "workflow", chapterKey: "12-ingenieria", title: "Agilidad · Tablero 3D", short: "Flujo PR", href: "semana-12.html", color: 0x84cc16, totalMissions: 3, totalCheckpoints: 4, role: "WIP, DoD y postmortems", plainTip: "Colabora en orden terminando lo empezado y aprendiendo juntos sin culpas tras cada fallo." },
  { id: "13", num: 13, labId: "devsecops", chapterKey: "13-devsecops", title: "DevSecOps · Bóveda", short: "DevSecOps", href: "semana-13.html", color: 0xf43f5e, totalMissions: 3, totalCheckpoints: 4, role: "Secretos, SAST/DAST y Policy", plainTip: "Protege cada paso con escáneres de secretos, pruebas de seguridad y sellos de verificación." },
]);

const RANKS = [
  { minXp: 0, level: 1, title: "Aprendiz de Repositorio" },
  { minXp: 450, level: 2, title: "Operador de Sistemas" },
  { minXp: 1200, level: 3, title: "Ingeniero de Contenedores" },
  { minXp: 2400, level: 4, title: "Arquitecto de Plataforma" },
  { minXp: 3800, level: 5, title: "Principal SRE" },
];

export function stationCoordinates(index, total = STATIONS.length) {
  const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
  const radius = 15.5 + (index % 2 === 0 ? 1.2 : -1.2);
  return {
    x: Math.cos(angle) * radius,
    y: 0.35 * Math.sin(index * 1.1),
    z: Math.sin(angle) * radius,
    angle,
  };
}

export function computeChapterPercent(station, store = {}) {
  const ch = store.chapters?.[station.id];
  const lab = store.labs?.[station.labId];
  const missionsDone = Array.isArray(store.labMissions?.[station.chapterKey])
    ? store.labMissions[station.chapterKey].length
    : 0;
  const missionRatio = lab?.solved
    ? 1
    : Math.min(1, missionsDone / station.totalMissions);

  if (ch) {
    const cpDone = Object.values(ch.checkpoints || {}).filter(Boolean).length;
    const cpRatio = Math.min(1, cpDone / station.totalCheckpoints);
    if (station.id === "01") {
      const trouble = ch.troubleshootSolved ? 20 : 0;
      return Math.min(100, Math.round(cpRatio * 45) + Math.round(missionRatio * 35) + trouble);
    }
    return Math.min(100, Math.round(cpRatio * 45) + Math.round(missionRatio * 55));
  }

  const w = store.weeks?.[station.id];
  if (!w) return Math.round(missionRatio * 20);
  let legacy = 0;
  if (w.lecture) legacy += 25;
  if (w.shorts) legacy += 15;
  if (w.quizDone) legacy += 25;
  const psetDone = Array.isArray(w.pset) ? w.pset.filter(Boolean).length : 0;
  legacy += Math.round((psetDone / 4) * 35);
  return Math.min(100, Math.round(legacy * 0.8) + Math.round(missionRatio * 20));
}

export function computeGameStats(store = {}) {
  let totalXp = 0;
  let solvedStations = 0;
  let recommendedId = null;

  const stations = STATIONS.map((station, index) => {
    const ch = store.chapters?.[station.id] || {};
    const lab = store.labs?.[station.labId] || {};
    const missionsArr = Array.isArray(store.labMissions?.[station.chapterKey])
      ? store.labMissions[station.chapterKey]
      : [];
    const completedMissions = lab.solved
      ? station.totalMissions
      : Math.min(station.totalMissions, missionsArr.length);
    const checkpointsDone = Object.values(ch.checkpoints || {}).filter(Boolean).length;
    const troubleshootBonus = ch.troubleshootSolved ? 150 : 0;
    const pct = computeChapterPercent(station, store);
    const solved = Boolean(lab.solved || completedMissions >= station.totalMissions);

    if (solved) solvedStations += 1;
    else if (!recommendedId) recommendedId = station.id;

    const xp = checkpointsDone * 75 + completedMissions * 140 + troubleshootBonus + (solved ? 180 : 0);
    totalXp += xp;

    return {
      ...station,
      index,
      coords: stationCoordinates(index, STATIONS.length),
      completedMissions,
      checkpointsDone,
      pct,
      solved,
      xp,
      status: solved ? "online" : "alert",
    };
  });

  if (!recommendedId) recommendedId = STATIONS[0].id;
  const rank = [...RANKS].reverse().find((r) => totalXp >= r.minXp) || RANKS[0];
  const nextRank = RANKS.find((r) => r.minXp > totalXp) || null;
  const systemHealth = Math.round(
    stations.reduce((acc, s) => acc + s.pct, 0) / stations.length,
  );

  return {
    mode: store.comfort === "hacker" ? "hacker" : "standard",
    totalXp,
    level: rank.level,
    rankTitle: rank.title,
    nextRankXp: nextRank ? nextRank.minXp : null,
    solvedStations,
    totalStations: STATIONS.length,
    recommendedId,
    systemHealth,
    stations,
  };
}

const STORAGE_KEY = "devops-roadmap-2026";
const CHAPTER_TO_LAB = Object.freeze({
  "01-git": "git",
  "02-lenguaje": "code",
  "03-linux": "linux",
  "04-redes": "network",
  "05-servidores": "server",
  "06-contenedores": "containers",
  "07-kubernetes": "orchestration",
  "08-iac": "iac",
  "09-cicd": "cicd",
  "10-observabilidad": "observability",
  "11-cloud": "cloud",
  "12-ingenieria": "workflow",
  "13-devsecops": "devsecops",
});
const DEFAULT_CHAPTER_TOTALS = Object.freeze({
  "01-git": 4,
  "02-lenguaje": 3,
  "03-linux": 3,
  "04-redes": 3,
  "05-servidores": 3,
  "06-contenedores": 3,
  "07-kubernetes": 3,
  "08-iac": 3,
  "09-cicd": 3,
  "10-observabilidad": 3,
  "11-cloud": 3,
  "12-ingenieria": 3,
  "13-devsecops": 3,
});

function defaultProgress() {
  return {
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
    certificate: null,
  };
}

function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function readStorage(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultProgress();
    return {
      ...defaultProgress(),
      ...parsed,
      weeks: parsed.weeks && typeof parsed.weeks === "object" ? parsed.weeks : {},
      labs: parsed.labs && typeof parsed.labs === "object" ? parsed.labs : {},
      labMissions: parsed.labMissions && typeof parsed.labMissions === "object" ? parsed.labMissions : {},
    };
  } catch (error) {
    console.error("No se pudo leer el progreso local; se usará un estado vacío.", error);
    return defaultProgress();
  }
}

export class ProgressStore {
  constructor({ storage = browserStorage(), eventTarget = globalThis.window } = {}) {
    this.storage = storage;
    this.eventTarget = eventTarget;
    this.chapterTotals = { ...DEFAULT_CHAPTER_TOTALS };
    this.chapterLabs = { ...CHAPTER_TO_LAB };
    this.listeners = new Set();
    this.onStorage = (event) => {
      if (event.key === STORAGE_KEY) this.notify();
    };
    this.eventTarget?.addEventListener?.("storage", this.onStorage);
  }

  registerChapter(chapterId, totalMissions, labId = CHAPTER_TO_LAB[chapterId]) {
    if (!chapterId || !Number.isInteger(totalMissions) || totalMissions < 1) {
      throw new TypeError("Registra el capítulo con un identificador y un total de misiones positivo.");
    }
    this.chapterTotals = { ...this.chapterTotals, [chapterId]: totalMissions };
    if (labId) this.chapterLabs = { ...this.chapterLabs, [chapterId]: labId };
  }

  getData() {
    return readStorage(this.storage);
  }

  getCompletedMissions(chapterId) {
    const missions = this.getData().labMissions[chapterId];
    return Array.isArray(missions) ? [...new Set(missions.filter((id) => typeof id === "string"))] : [];
  }

  markMissionCompleted(chapterId, missionId) {
    if (!chapterId || !missionId) throw new TypeError("Se requieren chapterId y missionId.");
    const data = this.getData();
    const completed = new Set(this.getCompletedMissions(chapterId));
    completed.add(missionId);
    data.labMissions[chapterId] = [...completed];

    const total = this.chapterTotals?.[chapterId];
    const labId = this.chapterLabs?.[chapterId] || CHAPTER_TO_LAB[chapterId];
    if (total && completed.size >= total && labId) {
      data.labs[labId] = { ...(data.labs[labId] || {}), solved: true };
    }

    try {
      if (!this.storage) return false;
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("No se pudo guardar el progreso del laboratorio.", error);
      return false;
    }
    this.notify();
    return true;
  }

  resetChapter(chapterId) {
    const data = this.getData();
    delete data.labMissions[chapterId];
    const labId = this.chapterLabs?.[chapterId] || CHAPTER_TO_LAB[chapterId];
    if (labId && data.labs[labId]) data.labs[labId] = { ...data.labs[labId], solved: false };
    try {
      if (!this.storage) return false;
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("No se pudo reiniciar el progreso del laboratorio.", error);
      return false;
    }
    this.notify();
    return true;
  }

  isMissionCompleted(chapterId, missionId) {
    return this.getCompletedMissions(chapterId).includes(missionId);
  }

  getChapterProgress(chapterId, totalMissions) {
    const total = Number.isInteger(totalMissions) && totalMissions > 0
      ? totalMissions
      : this.chapterTotals?.[chapterId] || 0;
    const data = this.getData();
    const labId = this.chapterLabs?.[chapterId] || CHAPTER_TO_LAB[chapterId];
    const stored = data.labMissions[chapterId];
    const legacyCompleted = (!Array.isArray(stored) || stored.length === 0) && data.labs[labId]?.solved;
    const completed = legacyCompleted ? total : this.getCompletedMissions(chapterId).length;
    const bounded = Math.min(completed, total);
    return { completed: bounded, total, ratio: total ? bounded / total : 0 };
  }

  getRoadmapProgress(chapterTotals = this.chapterTotals || {}) {
    const chapters = Object.entries(chapterTotals).map(([chapterId, total]) => ({
      chapterId,
      ...this.getChapterProgress(chapterId, total),
    }));
    const total = chapters.reduce((sum, chapter) => sum + chapter.total, 0);
    const completed = chapters.reduce((sum, chapter) => sum + chapter.completed, 0);
    return { completed, total, percentage: total ? Math.round((completed / total) * 100) : 0, chapters };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((listener) => listener(this.getData()));
    this.eventTarget?.dispatchEvent?.(new Event("progress-change"));
  }

  destroy() {
    this.eventTarget?.removeEventListener?.("storage", this.onStorage);
    this.listeners.clear();
  }
}

export const progressStore = new ProgressStore();
export { CHAPTER_TO_LAB, DEFAULT_CHAPTER_TOTALS, STORAGE_KEY };

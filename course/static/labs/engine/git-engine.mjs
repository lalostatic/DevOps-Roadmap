const clone = (value) => structuredClone(value);

export function tokenize(command) {
  const tokens = [];
  let token = "";
  let quote = null;
  let escaped = false;

  for (const character of command) {
    if (escaped) {
      token += character;
      escaped = false;
    } else if (character === "\\" && quote) {
      escaped = true;
    } else if (quote) {
      if (character === quote) quote = null;
      else token += character;
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (/\s/.test(character)) {
      if (token) tokens.push(token);
      token = "";
    } else {
      token += character;
    }
  }
  if (quote) throw new Error("Falta cerrar una comilla.");
  if (token) tokens.push(token);
  return tokens;
}

export function createInitialState({ commits, branches, head, workingTree = {}, stagingArea = {}, tags = {} }) {
  const state = {
    commits: Object.fromEntries(commits.map((commit) => [commit.id, clone(commit)])),
    branches: { ...branches },
    tags: { ...tags },
    head: { ...head },
    workingTree: { ...workingTree },
    stagingArea: { ...stagingArea },
    reflog: [],
  };
  assertState(state);
  return state;
}

export function currentCommitId(state) {
  return state.head.type === "branch" ? state.branches[state.head.ref] : state.head.commitId;
}

export function isAncestor(state, ancestorId, descendantId) {
  if (!ancestorId || !descendantId) return false;
  const pending = [descendantId];
  const visited = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === ancestorId) return true;
    if (visited.has(id)) continue;
    visited.add(id);
    state.commits[id]?.parents.forEach((parent) => pending.push(parent));
  }
  return false;
}

function commitOrder(state) {
  return Object.values(state.commits);
}

function nextCommitId(state) {
  const maximum = commitOrder(state).reduce((max, commit) => {
    const number = Number(commit.id.replace(/^c/, ""));
    return Number.isInteger(number) ? Math.max(max, number) : max;
  }, 0);
  return `c${maximum + 1}`;
}

function logEntry(state, message, id = currentCommitId(state)) {
  return [...state.reflog, { ref: state.head.type === "branch" ? state.head.ref : "HEAD", id, message }];
}

function commitFiles(state, parentId, changes) {
  return { ...(state.commits[parentId]?.files || {}), ...changes };
}

function findMergeBase(state, leftId, rightId) {
  const ancestors = new Set();
  const pending = [leftId];
  while (pending.length) {
    const id = pending.pop();
    if (ancestors.has(id)) continue;
    ancestors.add(id);
    state.commits[id]?.parents.forEach((parent) => pending.push(parent));
  }
  const candidates = [];
  const rightPending = [rightId];
  const visited = new Set();
  while (rightPending.length) {
    const id = rightPending.pop();
    if (visited.has(id)) continue;
    visited.add(id);
    if (ancestors.has(id)) candidates.push(id);
    state.commits[id]?.parents.forEach((parent) => rightPending.push(parent));
  }
  return candidates.sort((a, b) => {
    const depth = (start) => {
      const queue = [[start, 0]];
      const seen = new Set();
      while (queue.length) {
        const [id, distance] = queue.shift();
        if (id === leftId || id === rightId) return distance;
        if (seen.has(id)) continue;
        seen.add(id);
        state.commits[id]?.parents.forEach((parent) => queue.push([parent, distance + 1]));
      }
      return Infinity;
    };
    return depth(a) - depth(b);
  })[0];
}

function mergeFiles(state, baseId, currentId, incomingId) {
  const base = state.commits[baseId]?.files || {};
  const current = state.commits[currentId].files;
  const incoming = state.commits[incomingId].files;
  const files = {};
  const names = new Set([...Object.keys(base), ...Object.keys(current), ...Object.keys(incoming)]);
  for (const name of names) {
    const baseValue = base[name];
    const currentValue = current[name];
    const incomingValue = incoming[name];
    const currentChanged = currentValue !== baseValue;
    const incomingChanged = incomingValue !== baseValue;
    if (currentChanged && incomingChanged && currentValue !== incomingValue) {
      throw new Error(`Conflicto en ${name}; este simulador solo fusiona cambios en archivos distintos.`);
    }
    const value = incomingChanged ? incomingValue : currentValue;
    if (value !== undefined) files[name] = value;
  }
  return files;
}

function appendCommit(state, message, parents, files) {
  const id = nextCommitId(state);
  const timestamp = Math.max(0, ...commitOrder(state).map((commit) => commit.timestamp || 0)) + 1;
  return {
    ...state,
    commits: {
      ...state.commits,
      [id]: { id, message, parents, timestamp, files },
    },
  };
}

function checkoutConflicts(state, targetId) {
  const currentFiles = state.commits[currentCommitId(state)]?.files || {};
  const targetFiles = state.commits[targetId]?.files || {};
  const changes = [...Object.entries(state.stagingArea), ...Object.entries(state.workingTree)];
  return changes.some(([name, value]) =>
    targetFiles[name] !== currentFiles[name] && targetFiles[name] !== value);
}

export function dispatch(state, command) {
  const [executable, verb, ...args] = tokenize(command);
  if (executable !== "git" || !verb) throw new Error("Usa `git` seguido de un comando compatible.");

  if (verb === "status") {
    const ref = state.head.type === "branch" ? `En la rama ${state.head.ref}` : `HEAD separado en ${state.head.commitId}`;
    const staged = Object.keys(state.stagingArea);
    const modified = Object.keys(state.workingTree);
    const lines = [ref];
    if (staged.length) lines.push(`Cambios preparados: ${staged.join(", ")}`);
    if (modified.length) lines.push(`Cambios sin preparar: ${modified.join(", ")}`);
    if (!staged.length && !modified.length) lines.push("El árbol de trabajo está limpio.");
    return { state, output: lines.join("\n"), kind: "info" };
  }

  if (verb === "log") {
    const pending = [currentCommitId(state)];
    const visited = new Set();
    const entries = [];
    while (pending.length && entries.length < 20) {
      const id = pending.shift();
      if (visited.has(id)) continue;
      visited.add(id);
      const commit = state.commits[id];
      if (!commit) continue;
      entries.push(`${id} ${commit.message}`);
      pending.push(...commit.parents);
    }
    return { state, output: entries.join("\n") || "No hay commits.", kind: "info" };
  }

  if (verb === "add") {
    if (!args.length) throw new Error("Indica archivos para preparar con `git add <archivo>`.");
    const selected = args.includes(".") || args.includes("-A")
      ? Object.keys(state.workingTree)
      : args.filter((name) => Object.hasOwn(state.workingTree, name));
    if (!selected.length) throw new Error("No hay cambios que coincidan con esos archivos.");
    const workingTree = { ...state.workingTree };
    const stagingArea = { ...state.stagingArea };
    selected.forEach((name) => {
      stagingArea[name] = workingTree[name];
      delete workingTree[name];
    });
    const next = { ...state, workingTree, stagingArea };
    return { state: next, output: `Preparados: ${selected.join(", ")}`, kind: "success" };
  }

  if (verb === "commit") {
    const messageIndex = args.indexOf("-m");
    const message = messageIndex < 0 ? "" : args[messageIndex + 1];
    if (!message) throw new Error('Incluye un mensaje con `git commit -m "mensaje"`.');
    if (!Object.keys(state.stagingArea).length) throw new Error("No hay cambios preparados. Usa `git add` antes del commit.");
    const parentId = currentCommitId(state);
    let next = appendCommit(state, message, parentId ? [parentId] : [], commitFiles(state, parentId, state.stagingArea));
    const id = nextCommitId(state);
    if (state.head.type === "branch") {
      next = { ...next, branches: { ...next.branches, [state.head.ref]: id } };
    } else {
      next = { ...next, head: { type: "detached", commitId: id } };
    }
    next = { ...next, stagingArea: {}, reflog: logEntry(next, `commit: ${message}`, id) };
    return { state: next, output: `[${id}] ${message}`, kind: "success" };
  }

  if (verb === "branch") {
    const headId = currentCommitId(state);
    if (args[0] === "-d" && args[1]) {
      const name = args[1];
      if (!state.branches[name]) throw new Error(`La rama ${name} no existe.`);
      if (state.head.type === "branch" && state.head.ref === name) throw new Error("No puedes borrar la rama actual.");
      if (!isAncestor(state, state.branches[name], headId)) throw new Error(`La rama ${name} no está integrada.`);
      const branches = { ...state.branches };
      delete branches[name];
      return { state: { ...state, branches }, output: `Rama ${name} eliminada.`, kind: "success" };
    }
    if (args.length) {
      const name = args[0];
      if (state.branches[name]) throw new Error(`La rama ${name} ya existe.`);
      return { state: { ...state, branches: { ...state.branches, [name]: headId } }, output: `Rama ${name} creada en ${headId}.`, kind: "success" };
    }
    return { state, output: Object.entries(state.branches).map(([name, id]) => `${state.head.type === "branch" && state.head.ref === name ? "* " : "  "}${name} ${id}`).join("\n"), kind: "info" };
  }

  if (verb === "checkout" || verb === "switch") {
    const create = args[0] === "-b" || (verb === "switch" && args[0] === "-c");
    const ref = args[create ? 1 : 0];
    if (!ref) throw new Error("Indica la rama o el commit al que quieres cambiar.");
    if (create) {
      if (state.branches[ref]) throw new Error(`La rama ${ref} ya existe.`);
      const branches = { ...state.branches, [ref]: currentCommitId(state) };
      const next = { ...state, branches, head: { type: "branch", ref } };
      return { state: { ...next, reflog: logEntry(next, `${verb}: crear ${ref}`) }, output: `Cambiado a la nueva rama ${ref}.`, kind: "success" };
    }
    if (state.branches[ref]) {
      if (checkoutConflicts(state, state.branches[ref])) throw new Error("Tus cambios entrarían en conflicto con esa rama.");
      const next = { ...state, head: { type: "branch", ref } };
      return { state: { ...next, reflog: logEntry(next, `${verb}: ${ref}`) }, output: `Cambiado a la rama ${ref}.`, kind: "success" };
    }
    if (verb === "switch" || !state.commits[ref]) throw new Error(`No existe la rama${verb === "checkout" ? " ni el commit" : ""} ${ref}.`);
    if (checkoutConflicts(state, ref)) throw new Error("Tus cambios entrarían en conflicto con ese commit.");
    const next = { ...state, head: { type: "detached", commitId: ref } };
    return { state: { ...next, reflog: logEntry(next, `checkout: ${ref}`, ref) }, output: `HEAD separado en ${ref}.`, kind: "success" };
  }

  if (verb === "merge") {
    if (state.head.type !== "branch") throw new Error("Cambia a una rama antes de fusionar.");
    const incomingRef = args.find((arg) => !arg.startsWith("-"));
    const incomingId = state.branches[incomingRef];
    if (!incomingRef || !incomingId) throw new Error("Indica una rama existente para fusionar.");
    const currentId = currentCommitId(state);
    if (isAncestor(state, incomingId, currentId)) return { state, output: "La rama actual ya contiene esos cambios.", kind: "info" };
    if (isAncestor(state, currentId, incomingId)) {
      const next = { ...state, branches: { ...state.branches, [state.head.ref]: incomingId } };
      return { state: { ...next, reflog: logEntry(next, `merge: avance rápido de ${incomingRef}`, incomingId) }, output: `Avance rápido hasta ${incomingId}.`, kind: "success" };
    }
    const baseId = findMergeBase(state, currentId, incomingId);
    if (!baseId) throw new Error("No se encontró un ancestro común para la fusión.");
    const files = mergeFiles(state, baseId, currentId, incomingId);
    let next = appendCommit(state, `Merge ${incomingRef}`, [currentId, incomingId], files);
    const id = nextCommitId(state);
    next = {
      ...next,
      branches: { ...next.branches, [state.head.ref]: id },
    };
    next = { ...next, reflog: logEntry(next, `merge: ${incomingRef}`, id) };
    return { state: next, output: `Fusión de tres vías creada: ${id}.`, kind: "success" };
  }

  throw new Error(`Comando no disponible: git ${verb}.`);
}

export function assertState(state) {
  if (!state || typeof state !== "object" || !state.commits || !state.branches || !state.tags) {
    throw new Error("El estado del repositorio no es válido.");
  }
  for (const [id, commit] of Object.entries(state.commits)) {
    if (id !== commit.id || !Array.isArray(commit.parents) || !commit.parents.every((parent) => state.commits[parent])) {
      throw new Error(`El commit ${id} tiene referencias inválidas.`);
    }
  }
  if (state.head.type === "branch" && !state.branches[state.head.ref]) throw new Error("HEAD apunta a una rama inexistente.");
  if (state.head.type === "detached" && !state.commits[state.head.commitId]) throw new Error("HEAD separado apunta a un commit inexistente.");
  return true;
}

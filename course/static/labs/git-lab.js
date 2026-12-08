const NS = "http://www.w3.org/2000/svg";

export const definition = {
  id: "git",
  title: "Grafo de commits",
  description: "Integra una corrección desde una rama de trabajo a main sin perder la historia.",
  hints: [
    "Crea una rama nueva desde main; el puntero inicial queda en el commit actual.",
    "Cambia a la rama nueva, crea un commit y vuelve a main.",
    "Usa `git merge --no-ff feature` en main para conservar un commit de fusión con dos padres.",
  ],
  render(stage, engine) {
    stage.innerHTML = `
      <p class="lab-objective"><strong>Objetivo:</strong> crea la rama <code>feature</code>, añade un commit y fusiónala en <code>main</code>. Conserva el commit de incidente.</p>
      <div class="git-graph-scroll"><svg class="git-graph" data-git-graph role="img" aria-label="Grafo de commits"></svg></div>
      <div class="lab-terminal">
        <div class="lab-terminal-top"><span>git · simulador local</span><button type="button" class="btn btn-ghost" data-git-clear>Limpiar salida</button></div>
        <ol class="lab-terminal-output" data-git-output aria-live="polite"></ol>
        <form class="lab-terminal-form" data-git-form>
          <label for="git-command">git$</label>
          <input id="git-command" data-git-command autocomplete="off" spellcheck="false" aria-label="Comando Git"${engine.mode === "standard" ? ' list="git-suggestions"' : ""}/>
          ${engine.mode === "standard" ? '<datalist id="git-suggestions"><option value="git status"><option value="git branch"><option value="git switch -c feature"><option value="git commit -m &quot;fix: restore service&quot;"><option value="git checkout main"><option value="git merge --no-ff feature"><option value="git rebase main"><option value="git cherry-pick c2"><option value="git reset --hard c2"></datalist>' : ""}
          <button type="submit" class="btn">Ejecutar</button>
        </form>
        <p class="tiny lab-terminal-help">Prueba <code>git branch</code>, <code>git checkout</code>, <code>git merge</code>, <code>git rebase</code>, <code>git cherry-pick</code> y <code>git reset</code>.</p>
      </div>`;
    this.graph = stage.querySelector("[data-git-graph]");
    this.output = stage.querySelector("[data-git-output]");
    this.input = stage.querySelector("[data-git-command]");
    this.form = stage.querySelector("[data-git-form]");
    this.state = null;
    stage.querySelector("[data-git-clear]").addEventListener("click", () => {
      this.output.replaceChildren();
    });
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const command = this.input.value.trim();
      if (!command) return;
      this.input.value = "";
      engine.countAction();
      this.execute(command, engine);
    });
  },
  reset() {
    this.state = {
      commits: [
        { id: "c1", message: "baseline", parents: [], lane: 0 },
        { id: "c2", message: "production incident", parents: ["c1"], lane: 0 },
      ],
      branches: { main: "c2" },
      current: "main",
      next: 3,
    };
    this.print("HEAD -> main (c2)", "info");
    this.draw();
  },
  execute(command, engine) {
    const words = command.match(/"[^"]*"|'[^']*'|\S+/g) || [];
    if (words[0] !== "git" || words.length < 2) {
      this.reject(engine, "Usa el prefijo git y un subcomando válido.", "fatal: invalid invocation");
      return;
    }
    const verb = words[1];
    const args = words.slice(2).map((part) => part.replace(/^['"]|['"]$/g, ""));
    const currentTip = this.state.branches[this.state.current];
    let response = "";
    switch (verb) {
      case "status":
        response = `On ${this.state.current}; HEAD ${currentTip}`;
        break;
      case "branch":
        if (args[0] === "-d" && args[1]) {
          if (!this.state.branches[args[1]]) return this.reject(engine, `No existe la rama ${args[1]}.`, "fatal: ref not found");
          if (args[1] === this.state.current) return this.reject(engine, "No puedes borrar la rama actual.", "fatal: cannot delete current branch");
          delete this.state.branches[args[1]];
          response = `Deleted branch ${args[1]}`;
        } else if (args.length) {
          if (this.state.branches[args[0]]) return this.reject(engine, `La rama ${args[0]} ya existe.`, "fatal: branch exists");
          this.state.branches[args[0]] = currentTip;
          response = `Created branch ${args[0]} at ${currentTip}`;
        } else {
          response = Object.entries(this.state.branches)
            .map(([name, id]) => `${name === this.state.current ? "* " : "  "}${name} ${id}`)
            .join("\n");
        }
        break;
      case "checkout":
      case "switch": {
        const create = args[0] === "-b" || args[0] === "-c";
        const name = args[create ? 1 : 0];
        if (!name) return this.reject(engine, "Indica una rama existente o un nombre nuevo.", "fatal: missing ref");
        if (create) {
          if (this.state.branches[name]) return this.reject(engine, `La rama ${name} ya existe.`, "fatal: branch exists");
          this.state.branches[name] = currentTip;
        } else if (!this.state.branches[name]) {
          if (!this.commit(name)) return this.reject(engine, `No existe la rama ni el commit ${name}.`, "fatal: invalid reference");
          this.state.current = null;
          response = `HEAD detached at ${name}`;
          break;
        }
        this.state.current = name;
        response = `${create ? "Switched to a new branch" : "Switched to branch"} '${name}'`;
        break;
      }
      case "commit": {
        const messageIndex = args.indexOf("-m");
        const message = messageIndex >= 0 ? args[messageIndex + 1] : "";
        if (!message) return this.reject(engine, 'Añade un mensaje con git commit -m "mensaje".', "fatal: empty commit message");
        const id = this.addCommit(message, currentTip ? [currentTip] : []);
        if (this.state.current) this.state.branches[this.state.current] = id;
        response = `[${this.state.current || "detached"} ${id}] ${message}`;
        break;
      }
      case "merge": {
        if (!this.state.current) return this.reject(engine, "Cambia a una rama antes de fusionar.", "fatal: detached HEAD");
        const noFastForward = args.includes("--no-ff");
        const branch = args.find((item) => !item.startsWith("-"));
        const target = this.state.branches[branch];
        if (!target) return this.reject(engine, `No existe la rama ${branch || ""}.`, "fatal: ref not found");
        if (target === currentTip || this.isAncestor(target, currentTip)) {
          response = "Already up to date.";
          break;
        }
        if (!noFastForward && this.isAncestor(currentTip, target)) {
          this.state.branches[this.state.current] = target;
          response = `Fast-forward to ${target}`;
          break;
        }
        const merge = this.addCommit(`Merge ${branch}`, [currentTip, target]);
        this.state.branches[this.state.current] = merge;
        response = `Merge made by the simulator: ${merge}`;
        break;
      }
      case "rebase": {
        const target = this.state.branches[args[0]];
        if (!target || !this.state.current) return this.reject(engine, "Rebase requiere una rama activa y un destino existente.", "fatal: invalid upstream");
        const history = [];
        let cursor = currentTip;
        while (cursor && !this.isAncestor(cursor, target)) {
          const item = this.commit(cursor);
          if (!item) break;
          history.unshift(item);
          cursor = item.parents[0] || null;
        }
        let parent = target;
        history.forEach((item) => { parent = this.addCommit(item.message, [parent]); });
        this.state.branches[this.state.current] = parent;
        response = `Rebased ${history.length} commit(s) onto ${args[0]}`;
        break;
      }
      case "cherry-pick": {
        const picked = this.commit(args[0]);
        if (!picked || !this.state.current) return this.reject(engine, "Cherry-pick requiere un commit y una rama activa.", "fatal: invalid object");
        const id = this.addCommit(picked.message, [currentTip]);
        this.state.branches[this.state.current] = id;
        response = `[${id}] cherry-picked ${picked.id}`;
        break;
      }
      case "reset": {
        const ref = args.find((item) => !item.startsWith("-"));
        const target = this.commit(ref);
        if (!args.includes("--hard") || !target || !this.state.current) {
          return this.reject(engine, "En este simulador usa git reset --hard <commit> sobre una rama.", "fatal: invalid reset");
        }
        this.state.branches[this.state.current] = target.id;
        response = `HEAD is now at ${target.id}`;
        break;
      }
      case "log":
        response = this.history(currentTip).map((item) => `${item.id} ${item.message}`).join("\n");
        break;
      default:
        return this.reject(engine, `Subcomando no disponible: ${verb}.`, "fatal: unknown subcommand");
    }
    this.print(response, "info");
    this.draw();
    if (this.targetReached()) engine.complete("Historial restaurado: feature quedó integrada en main.", 4);
    else engine.feedback.textContent = this.state.current
      ? `Paso válido. HEAD está en ${this.state.branches[this.state.current]}; aún falta alcanzar el árbol objetivo.`
      : "Paso válido en HEAD separado; vuelve a una rama para continuar.";
  },
  reject(engine, standard, hacker) {
    this.print(engine.mode === "hacker" ? hacker : standard, "error");
    engine.fail("git:command", standard, hacker);
  },
  addCommit(message, parents) {
    const id = `c${this.state.next++}`;
    const lane = this.state.current && this.state.current !== "main"
      ? Object.keys(this.state.branches).indexOf(this.state.current)
      : 0;
    this.state.commits.push({ id, message, parents, lane: Math.max(lane, 0) });
    return id;
  },
  commit(id) {
    return this.state.commits.find((item) => item.id === id);
  },
  isAncestor(ancestor, descendant) {
    if (!ancestor || !descendant) return false;
    const pending = [descendant];
    const visited = new Set();
    while (pending.length) {
      const id = pending.pop();
      if (id === ancestor) return true;
      if (visited.has(id)) continue;
      visited.add(id);
      this.commit(id)?.parents.forEach((parent) => pending.push(parent));
    }
    return false;
  },
  history(tip) {
    const result = [];
    const visited = new Set();
    const pending = [tip];
    while (pending.length) {
      const id = pending.pop();
      if (visited.has(id)) continue;
      visited.add(id);
      const item = this.commit(id);
      if (!item) continue;
      result.push(item);
      item.parents.forEach((parent) => pending.push(parent));
    }
    return result.reverse();
  },
  targetReached() {
    const tip = this.commit(this.state.branches.main);
    return Boolean(
      tip &&
      tip.parents.length === 2 &&
      this.state.branches.feature &&
      this.isAncestor(this.state.branches.feature, tip.id),
    );
  },
  print(text, kind) {
    const row = document.createElement("li");
    row.dataset.kind = kind;
    row.textContent = text;
    this.output.append(row);
    this.output.scrollTop = this.output.scrollHeight;
  },
  draw() {
    const commits = this.state.commits;
    const width = Math.max(400, 90 + commits.length * 92);
    const height = 150;
    this.graph.setAttribute("viewBox", `0 0 ${width} ${height}`);
    this.graph.setAttribute("width", width);
    this.graph.setAttribute("height", height);
    this.graph.replaceChildren();
    const points = new Map(commits.map((item, index) => [
      item.id,
      { x: 38 + index * 92, y: item.lane === 0 ? 52 : 112 },
    ]));
    commits.forEach((item) => {
      item.parents.forEach((parentId) => {
        const from = points.get(parentId);
        const to = points.get(item.id);
        if (!from || !to) return;
        const edge = document.createElementNS(NS, "path");
        edge.setAttribute("d", `M ${from.x} ${from.y} C ${from.x + 38} ${from.y}, ${to.x - 38} ${to.y}, ${to.x} ${to.y}`);
        edge.setAttribute("class", "git-edge");
        this.graph.append(edge);
      });
    });
    commits.forEach((item) => {
      const point = points.get(item.id);
      const group = document.createElementNS(NS, "g");
      group.setAttribute("class", "git-node");
      const circle = document.createElementNS(NS, "circle");
      circle.setAttribute("cx", point.x);
      circle.setAttribute("cy", point.y);
      circle.setAttribute("r", "9");
      group.append(circle);
      const id = document.createElementNS(NS, "text");
      id.setAttribute("x", point.x);
      id.setAttribute("y", point.y - 17);
      id.textContent = item.id;
      group.append(id);
      const message = document.createElementNS(NS, "text");
      message.setAttribute("x", point.x);
      message.setAttribute("y", point.y + 27);
      message.textContent = item.message.slice(0, 18);
      group.append(message);
      this.graph.append(group);
    });
    Object.entries(this.state.branches).forEach(([name, id]) => {
      const point = points.get(id);
      if (!point) return;
      const label = document.createElementNS(NS, "text");
      label.setAttribute("x", point.x + 14);
      label.setAttribute("y", point.y + (name === this.state.current ? -11 : 7));
      label.setAttribute("class", name === this.state.current ? "git-branch is-current" : "git-branch");
      label.textContent = `${name}${name === this.state.current ? " · HEAD" : ""}`;
      this.graph.append(label);
    });
  },
};

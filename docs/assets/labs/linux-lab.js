function words(input) {
  return [...input.matchAll(/'([^']*)'|"([^"]*)"|(\S+)/g)]
    .map((match) => match[1] ?? match[2] ?? match[3]);
}

function parentPath(path) {
  const parts = path.split("/").filter(Boolean);
  parts.pop();
  return `/${parts.join("/")}`;
}

export const definition = {
  id: "linux",
  title: "Terminal Linux",
  description: "Un sistema de archivos virtual aislado: practica comandos sin ejecutar nada en tu equipo.",
  hints: [
    "Busca ERROR en /var/log/app.log y redirige el resultado a un archivo bajo /tmp.",
    "Una tubería conecta grep con la salida de cat; `>` guarda el texto en un archivo.",
    "El archivo de logs debe quedar con permisos 640: `chmod 640 /var/log/app.log`.",
  ],
  render(stage, engine) {
    stage.innerHTML = `
      <p class="lab-objective"><strong>Objetivo:</strong> guarda las líneas ERROR de <code>/var/log/app.log</code> en <code>/tmp/incident-summary.txt</code> y deja el log con permisos <code>640</code>.</p>
      <div class="lab-terminal">
        <div class="lab-terminal-top"><span>learner@devops:~ · VFS en memoria</span><button type="button" class="btn btn-ghost" data-linux-clear>Limpiar salida</button></div>
        <ol class="lab-terminal-output" data-linux-output aria-live="polite"></ol>
        <form class="lab-terminal-form" data-linux-form>
          <label for="linux-command" data-linux-prompt>~$</label>
          <input id="linux-command" data-linux-command autocomplete="off" spellcheck="false" aria-label="Comando Linux"${engine.mode === "standard" ? ' list="linux-suggestions"' : ""}/>
          ${engine.mode === "standard" ? '<datalist id="linux-suggestions"><option value="ls"><option value="cd /var/log"><option value="cat /var/log/app.log"><option value="grep ERROR /var/log/app.log"><option value="ps"><option value="chmod 640 /var/log/app.log"><option value="bash /home/learner/diagnose.sh"></datalist>' : ""}
          <button type="submit" class="btn">Ejecutar</button>
        </form>
        <p class="tiny lab-terminal-help">Comandos simulados: ls, cd, cat, grep, chmod, ps, awk, pipes, redirección y bash. Prueba <code>help</code>.</p>
      </div>`;
    this.output = stage.querySelector("[data-linux-output]");
    this.input = stage.querySelector("[data-linux-command]");
    this.prompt = stage.querySelector("[data-linux-prompt]");
    this.cwd = "/";
    this.fs = {};
    stage.querySelector("[data-linux-clear]").addEventListener("click", () => this.output.replaceChildren());
    stage.querySelector("[data-linux-form]").addEventListener("submit", (event) => {
      event.preventDefault();
      const command = this.input.value.trim();
      if (!command) return;
      this.input.value = "";
      engine.countAction();
      this.run(command, engine);
    });
    this.input.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || engine.mode !== "standard") return;
      const suggestions = ["ls", "cd", "cat", "grep", "chmod", "ps", "awk", "pwd", "bash"];
      const token = this.input.value.split(/\s/).at(-1);
      const match = suggestions.find((item) => item.startsWith(token) && item !== token);
      if (!match) return;
      event.preventDefault();
      this.input.value = `${this.input.value.slice(0, -token.length)}${match}`;
    });
  },
  reset() {
    this.cwd = "/home/learner";
    this.fs = {
      "/": { type: "dir", mode: "755" },
      "/etc": { type: "dir", mode: "755" },
      "/home": { type: "dir", mode: "755" },
      "/home/learner": { type: "dir", mode: "755" },
      "/home/learner/diagnose.sh": {
        type: "file",
        mode: "644",
        content: "cat /var/log/app.log | grep ERROR > /tmp/incident-summary.txt\nchmod 640 /var/log/app.log",
      },
      "/tmp": { type: "dir", mode: "1777" },
      "/var": { type: "dir", mode: "755" },
      "/var/log": { type: "dir", mode: "755" },
      "/var/log/app.log": {
        type: "file",
        mode: "644",
        content: "2026-12-08T01:10:01Z INFO api ready\n2026-12-08T01:11:14Z ERROR: worker queue is saturated\n2026-12-08T01:11:15Z INFO retry scheduled",
      },
    };
    this.output?.replaceChildren();
    this.updatePrompt();
    this.print("VFS listo. Usa help para ver los comandos disponibles.", "info");
  },
  updatePrompt() {
    if (this.prompt) this.prompt.textContent = `${this.cwd === "/home/learner" ? "~" : this.cwd}$`;
  },
  resolve(path) {
    const parts = (path.startsWith("/") ? [] : this.cwd.split("/").filter(Boolean));
    path.split("/").forEach((part) => {
      if (!part || part === ".") return;
      if (part === "..") parts.pop();
      else parts.push(part);
    });
    return `/${parts.join("/")}`;
  },
  run(raw, engine, depth = 0, printResult = true) {
    if (depth > 4) return this.error(engine, "El script excede el límite de llamadas anidadas.", "bash: recursion limit");
    const redirectAt = raw.indexOf(">");
    const redirect = redirectAt >= 0 ? raw.slice(redirectAt + 1).trim() : "";
    const pipeline = (redirectAt >= 0 ? raw.slice(0, redirectAt) : raw).split("|").map((part) => part.trim());
    let input = "";
    for (const segment of pipeline) {
      const result = this.command(words(segment), input, engine, depth);
      if (result.error) {
        if (printResult) this.print(result.error, "error");
        engine.fail("linux:command", result.message, result.error);
        return "";
      }
      input = result.output;
    }
    if (redirect) {
      const path = this.resolve(redirect);
      const entry = this.fs[path];
      if (entry && entry.type !== "file") {
        return this.error(engine, `${path} es un directorio; elige una ruta de archivo.`, "bash: not a file");
      }
      if (!entry && !this.fs[parentPath(path)]) {
        return this.error(engine, `No existe el directorio de destino ${parentPath(path)}.`, "bash: parent path missing");
      }
      this.fs[path] = { type: "file", mode: entry?.mode || "644", content: input };
    }
    if (printResult && input) this.print(input, "info");
    this.updatePrompt();
    if (this.targetReached()) engine.complete("Incidente resuelto: resumen guardado y permisos mínimos aplicados.", 2);
    return input;
  },
  command(args, input, engine, depth) {
    if (!args.length) return { output: input };
    const [verb, ...rest] = args;
    const path = (value) => this.resolve(value || ".");
    const entry = (value) => this.fs[path(value)];
    switch (verb) {
      case "help":
        return { output: "ls cd pwd cat grep chmod ps awk echo head touch mkdir bash clear" };
      case "clear":
        this.output.replaceChildren();
        return { output: "" };
      case "pwd":
        return { output: this.cwd };
      case "ls": {
        const target = path(rest.find((item) => !item.startsWith("-")) || ".");
        if (!this.fs[target]) return { error: `ls: ${target}: no existe`, message: `No existe ${target}.` };
        if (this.fs[target].type === "file") return { output: target.split("/").pop() };
        const prefix = target === "/" ? "/" : `${target}/`;
        const names = new Set(Object.keys(this.fs)
          .filter((name) => name.startsWith(prefix) && name !== target)
          .map((name) => name.slice(prefix.length).split("/")[0]));
        return { output: [...names].sort().join("  ") || "(vacío)" };
      }
      case "cd": {
        const target = path(rest[0] || "/home/learner");
        if (!this.fs[target] || this.fs[target].type !== "dir") {
          return { error: `cd: ${target}: no es un directorio`, message: `${target} no es un directorio.` };
        }
        this.cwd = target;
        return { output: "" };
      }
      case "cat": {
        if (input && !rest.length) return { output: input };
        const files = rest.map((name) => entry(name));
        if (files.some((item) => !item || item.type !== "file")) {
          return { error: `cat: ${rest.find((name, i) => !files[i] || files[i].type !== "file")}: no existe`, message: "Verifica la ruta del archivo." };
        }
        return { output: files.map((item) => item.content).join("\n") };
      }
      case "grep": {
        const pattern = rest.find((part) => !part.startsWith("-"));
        if (!pattern) return { error: "grep: falta un patrón", message: "Indica el texto que quieres buscar." };
        const fileName = rest.find((part, index) => index > rest.indexOf(pattern) && !part.startsWith("-"));
        const content = input || (fileName ? entry(fileName)?.content : "");
        if (!content && !input) return { error: `grep: ${fileName || "entrada"}: no disponible`, message: "Conecta una entrada o indica un archivo." };
        const insensitive = rest.includes("-i");
        const query = insensitive ? pattern.toLowerCase() : pattern;
        const lines = content.split("\n").filter((line) => (insensitive ? line.toLowerCase() : line).includes(query));
        return { output: lines.join("\n") };
      }
      case "chmod": {
        const mode = rest[0];
        const target = path(rest[1]);
        if (!/^[0-7]{3,4}$/.test(mode || "") || !this.fs[target] || this.fs[target].type !== "file") {
          return { error: `chmod: uso: chmod 640 archivo`, message: "Usa chmod con un modo numérico y una ruta de archivo existente." };
        }
        this.fs[target].mode = mode.slice(-3);
        return { output: `mode of '${target}' changed to ${this.fs[target].mode}` };
      }
      case "ps":
        return { output: "PID TTY          TIME CMD\n  1 ?        00:00:02 systemd\n 42 ?        00:00:08 api-worker\n 57 ?        00:00:01 nginx" };
      case "awk": {
        if (!input) return { error: "awk: no hay entrada; conecta un archivo o tubería", message: "Usa awk sobre la salida de un comando anterior." };
        const program = rest.join(" ");
        const field = program.match(/\$([1-9]\d*|NF)/)?.[1];
        if (!field) return { error: "awk: formato de programa no disponible", message: "En este simulador usa awk '{print $1}' o awk '{print $NF}'." };
        return { output: input.split("\n").map((line) => {
          const columns = line.trim().split(/\s+/);
          return columns[field === "NF" ? columns.length - 1 : Number(field) - 1] || "";
        }).join("\n") };
      }
      case "echo":
        return { output: rest.join(" ").replace(/^['"]|['"]$/g, "") };
      case "touch":
      case "mkdir": {
        const target = path(rest[0]);
        if (!rest[0]) return { error: `${verb}: falta una ruta`, message: `Indica una ruta para ${verb}.` };
        if (verb === "mkdir") {
          if (!this.fs[parentPath(target)] && parentPath(target) !== "/") return { error: `mkdir: directorio padre inexistente`, message: "Crea primero el directorio padre." };
          this.fs[target] = { type: "dir", mode: "755" };
        } else {
          this.fs[target] = this.fs[target] || { type: "file", mode: "644", content: "" };
        }
        return { output: "" };
      }
      case "bash": {
        const script = entry(rest[0]);
        if (!script || script.type !== "file") return { error: `bash: ${rest[0] || ""}: no existe`, message: "Indica un script que exista en el VFS." };
        let output = "";
        for (const line of script.content.split("\n").map((item) => item.trim()).filter(Boolean)) {
          const result = this.run(line, engine, depth + 1, false);
          output = [output, result].filter(Boolean).join("\n");
        }
        return { output };
      }
      default:
        return { error: `${verb}: comando no encontrado (VFS simulado)`, message: `Comando no disponible: ${verb}.` };
    }
  },
  error(engine, standard, hacker) {
    this.print(engine.mode === "hacker" ? hacker : standard, "error");
    engine.fail("linux:command", standard, hacker);
    return "";
  },
  targetReached() {
    const summary = this.fs["/tmp/incident-summary.txt"];
    const log = this.fs["/var/log/app.log"];
    return Boolean(
      summary &&
      summary.content.includes("ERROR: worker queue is saturated") &&
      log &&
      log.mode === "640",
    );
  },
  print(text, kind) {
    if (!text) return;
    const row = document.createElement("li");
    row.dataset.kind = kind;
    row.textContent = text;
    this.output.append(row);
    this.output.scrollTop = this.output.scrollHeight;
  },
};

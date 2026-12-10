export class TerminalBase {
  constructor(root, {
    prompt = "$",
    onCommand = () => {},
    suggestions = [],
    form = null,
    input = null,
    output = null,
    promptElement = null,
    echoCommand = true,
  } = {}) {
    this.root = root;
    this.onCommand = onCommand;
    this.echoCommand = echoCommand;
    this.history = [];
    this.historyIndex = 0;
    const doc = root.ownerDocument;
    this.output = output || doc.createElement("ol");
    this.form = form || doc.createElement("form");
    this.label = promptElement || doc.createElement("label");
    this.input = input || doc.createElement("input");
    if (!output) {
      this.output.className = "lab-terminal-output";
      this.output.setAttribute("aria-live", "polite");
    }
    if (!form) {
      this.form.className = "lab-terminal-form";
      this.label.textContent = prompt;
      this.input.autocomplete = "off";
      this.input.spellcheck = false;
      this.input.setAttribute("aria-label", "Comando");
      const submit = doc.createElement("button");
      submit.type = "submit";
      submit.className = "btn";
      submit.textContent = "Ejecutar";
      this.form.append(this.label, this.input, submit);
    }
    this.root.classList.add("lab-terminal");
    if (!form) this.root.replaceChildren(this.output, this.form);
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      const command = this.input.value.trim();
      if (!command) return;
      this.history.push(command);
      this.historyIndex = this.history.length;
      this.input.value = "";
      if (command === "clear") this.clear();
      else {
        if (this.echoCommand) this.print(command, "command");
        this.onCommand(command);
      }
    });
    this.input.addEventListener("keydown", (event) => {
      if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      this.historyIndex = event.key === "ArrowUp"
        ? Math.max(0, this.historyIndex - 1)
        : Math.min(this.history.length, this.historyIndex + 1);
      this.input.value = this.history[this.historyIndex] || "";
    });
    this.suggestions = suggestions;
  }

  setPrompt(prompt) {
    this.label.textContent = prompt;
  }

  print(text, kind = "info") {
    const row = this.root.ownerDocument.createElement("li");
    row.dataset.kind = kind;
    row.textContent = text;
    this.output.append(row);
    this.output.scrollTop = this.output.scrollHeight;
  }

  clear() {
    this.output.replaceChildren();
  }
}

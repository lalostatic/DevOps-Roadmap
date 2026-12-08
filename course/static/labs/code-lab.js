const STARTER = `function findDown(servers) {
  return servers.map((server) => server.name);
}`;

const CASES = [
  {
    servers: [
      { name: "api-a", status: "up" },
      { name: "api-b", status: "down" },
      { name: "worker-c", status: "down" },
    ],
    expected: ["api-b", "worker-c"],
  },
  { servers: [], expected: [] },
];
const WORKER_SOURCE = `
  self.onmessage = ({ data }) => {
    try {
      if (/\\b(fetch|XMLHttpRequest|WebSocket|importScripts|eval|globalThis|self|window|document|navigator|postMessage|Worker|constructor|WebAssembly|process|require|location)\\b/i.test(data.source) || /\\bFunction\\b/.test(data.source)) {
        throw new Error("La práctica solo admite lógica determinista; elimina las referencias a APIs globales de este reto.");
      }
      const run = new Function("servers", '"use strict";' + data.source + '; return findDown(servers);');
      const results = data.cases.map((test) => ({ actual: run(test.servers), expected: test.expected }));
      self.postMessage({ results });
    } catch (error) {
      self.postMessage({ error: error.message || "Error de ejecución" });
    }
  };
`;

export const definition = {
  id: "code",
  title: "Automatización JavaScript",
  description: "Edita una función que identifica servidores caídos. El código corre en un Web Worker con tiempo límite y pruebas locales.",
  hints: [
    "Usa `filter` para conservar solo objetos cuyo `status` sea `down`.",
    "Después de filtrar, transforma cada objeto al valor `name`.",
    "Devuelve `servers.filter(...).map(...)`; el test espera `api-b` y `worker-c`.",
  ],
  render(stage, engine) {
    stage.innerHTML = `
      <p class="lab-objective"><strong>Objetivo:</strong> implementa <code>findDown(servers)</code> para devolver solo los nombres de servidores con estado <code>down</code>.</p>
      <label class="code-editor-label" for="automation-code">automation.js</label>
      <textarea class="code-editor" id="automation-code" data-code-editor spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>
      <div class="code-lab-actions"><button class="btn" type="button" data-code-run>Ejecutar pruebas</button><span class="tiny">2 casos · datos sintéticos · no ejecutar código ajeno</span></div>
      <div class="code-test-results" data-code-results aria-live="polite"></div>`;
    this.editor = stage.querySelector("[data-code-editor]");
    this.results = stage.querySelector("[data-code-results]");
    this.editor.value = STARTER;
    stage.querySelector("[data-code-run]").addEventListener("click", () => this.run(engine));
  },
  reset() {
    if (this.worker) this.worker.terminate();
    window.clearTimeout(this.timeout);
    this.worker = null;
    this.editor.value = STARTER;
    this.results.textContent = "Las pruebas todavía no se han ejecutado.";
  },
  run(engine) {
    engine.countAction();
    if (!window.Worker || !window.Blob || !window.URL?.createObjectURL) {
      engine.fail("code:worker", "Este navegador no permite ejecutar el laboratorio aislado con Web Workers.", "WORKER RUNTIME UNAVAILABLE");
      return;
    }
    if (this.worker) this.worker.terminate();
    const source = this.editor.value;
    let url;
    try {
      url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
      this.worker = new Worker(url);
    } catch (error) {
      engine.fail("code:worker", `No se pudo iniciar el worker: ${error.message}`, "WORKER START FAILED");
      return;
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
    this.results.textContent = "Ejecutando pruebas en un Web Worker…";
    this.timeout = window.setTimeout(() => {
      this.worker?.terminate();
      this.worker = null;
      this.results.textContent = "Tiempo límite excedido (800 ms); el worker se detuvo.";
      engine.fail("code:timeout", "El script tardó demasiado y se detuvo para proteger la interfaz.", "WORKER TIMEOUT · PROCESS TERMINATED");
    }, 800);
    this.worker.onmessage = ({ data }) => {
      window.clearTimeout(this.timeout);
      this.worker?.terminate();
      this.worker = null;
      if (data.error) {
        this.results.textContent = `Error del test: ${data.error}`;
        engine.fail("code:runtime", `Revisa la función: ${data.error}`, "AUTOMATION TEST ERROR");
        return;
      }
      const correct = data.results?.length === CASES.length && data.results.every((result, index) =>
        JSON.stringify(result.actual) === JSON.stringify(CASES[index].expected) &&
        JSON.stringify(result.expected) === JSON.stringify(CASES[index].expected),
      );
      this.results.textContent = correct
        ? `✓ ${data.results.length} pruebas aprobadas · findDown devuelve ${JSON.stringify(data.results[0].actual)}`
        : `✗ Se esperaban ${CASES.length} resultados correctos; revisa findDown y vuelve a ejecutar.`;
      if (!correct) {
        engine.fail("code:assertion", "El resultado no coincide: devuelve únicamente nombres de servidores down.", "ASSERTION FAILED · OUTPUT MISMATCH");
        return;
      }
      engine.complete("Suite aprobada: la automatización identifica correctamente los servicios caídos.", 1);
    };
    this.worker.onerror = (event) => {
      window.clearTimeout(this.timeout);
      this.worker?.terminate();
      this.worker = null;
      this.results.textContent = "El worker no pudo ejecutar el script.";
      engine.fail("code:syntax", `Error de sintaxis o ejecución: ${event.message}`, "WORKER EXCEPTION");
    };
    this.worker.postMessage({ source, cases: CASES });
  },
  destroy() {
    this.worker?.terminate();
    window.clearTimeout(this.timeout);
  },
};

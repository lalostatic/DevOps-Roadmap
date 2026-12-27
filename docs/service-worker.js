const CACHE_PREFIX = `devops-roadmap:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}1ca7d92703b86454`;
const PRECACHE_URLS = ["./assets/app.css", "./assets/app.js", "./assets/components/arch-diagram.mjs", "./assets/components/chapter-workspace.mjs", "./assets/components/checkpoint-widget.mjs", "./assets/components/feedback-fx.mjs", "./assets/components/inline-format.mjs", "./assets/components/live-project.mjs", "./assets/components/terminal-sandbox.mjs", "./assets/components/troubleshoot-lab.mjs", "./assets/components/universal-lab.mjs", "./assets/components/visual-analogy.mjs", "./assets/favicon.svg", "./assets/game/campus-3d.mjs", "./assets/game/game-state.mjs", "./assets/game/graphics-3d.mjs", "./assets/game/mission-scene-3d.mjs", "./assets/icon-192.png", "./assets/icon-512.png", "./assets/labs/chapters/chapters-02-05.mjs", "./assets/labs/chapters/chapters-06-09.mjs", "./assets/labs/chapters/chapters-10-13.mjs", "./assets/labs/code-lab.js", "./assets/labs/engine/git-engine.mjs", "./assets/labs/git-lab.js", "./assets/labs/lab-core/components/lab-shell.mjs", "./assets/labs/lab-core/components/mission-panel.mjs", "./assets/labs/lab-core/components/terminal-base.mjs", "./assets/labs/lab-core/mission-lab.mjs", "./assets/labs/lab-core/progress-store.mjs", "./assets/labs/lab-core/types.mjs", "./assets/labs/lab-engine.js", "./assets/labs/linux-lab.js", "./assets/labs/missions/git-missions.mjs", "./assets/labs/observability-lab.js", "./assets/labs/platform-labs.js", "./assets/og.jpg", "./assets/pwa.js", "./assets/styles/game3d.css", "./assets/styles/workspace.css", "./assets/vendor/three/LICENSE", "./assets/vendor/three/postprocessing/EffectComposer.js", "./assets/vendor/three/postprocessing/MaskPass.js", "./assets/vendor/three/postprocessing/OutputPass.js", "./assets/vendor/three/postprocessing/Pass.js", "./assets/vendor/three/postprocessing/RenderPass.js", "./assets/vendor/three/postprocessing/ShaderPass.js", "./assets/vendor/three/postprocessing/UnrealBloomPass.js", "./assets/vendor/three/shaders/CopyShader.js", "./assets/vendor/three/shaders/LuminosityHighPassShader.js", "./assets/vendor/three/shaders/OutputShader.js", "./assets/vendor/three/three.core.js", "./assets/vendor/three/three.module.js", "./index.html", "./manifest.webmanifest", "./metodo.html", "./proyecto.html", "./repaso.html", "./semana-01.html", "./semana-02.html", "./semana-03.html", "./semana-04.html", "./semana-05.html", "./semana-06.html", "./semana-07.html", "./semana-08.html", "./semana-09.html", "./semana-10.html", "./semana-11.html", "./semana-12.html", "./semana-13.html", "./temario.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(
    PRECACHE_URLS.map((url) => new Request(url, { cache: "reload" })),
  )));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key)));
      await self.clients.claim();
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const scope = new URL(self.registration.scope);
  if (event.request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname === scope.pathname ? new URL("index.html", scope).href : url.href;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(path, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(event.request);
      } catch (error) {
        if (event.request.mode !== "navigate") throw error;
        return new Response("No hay conexión y esta página no está disponible sin conexión.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    }),
  );
});

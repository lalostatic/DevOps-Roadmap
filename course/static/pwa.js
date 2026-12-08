if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./service-worker.js").then(() => navigator.serviceWorker.ready).then(() => {
    const status = document.querySelector("[data-pwa-status]");
    if (status) status.textContent = "Curso listo para usar sin conexión.";
  }).catch((error) => {
    console.error("No se pudo activar el modo sin conexión.", error);
    const status = document.querySelector("[data-pwa-status]");
    if (status) status.textContent = "No se pudo activar el modo sin conexión. Comprueba tu conexión y recarga.";
  });
}

let installPrompt;
const installButton = document.querySelector("[data-pwa-install]");
const installStatus = document.querySelector("[data-pwa-status]");

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  if (installButton) installButton.hidden = false;
});

installButton?.addEventListener("click", async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null;
  installButton.hidden = true;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (installStatus) installStatus.textContent = choice.outcome === "accepted" ? "Instalación aceptada." : "Instalación cancelada.";
  } catch (error) {
    console.error("No se pudo iniciar la instalación.", error);
    if (installStatus) installStatus.textContent = "No se pudo iniciar la instalación. Usa el menú del navegador.";
  }
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  if (installButton) installButton.hidden = true;
  if (installStatus) installStatus.textContent = "Aplicación instalada.";
});

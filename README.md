# DevOps Roadmap

Curso abierto en español, generado con **Python** y publicado como sitio estático para **GitHub Pages**.

Temario basado en el [DevOps Roadmap 2026](https://github.com/milanm/DevOps-Roadmap) de Dr. Milan Milanović y Romano Roth. La pedagogía sigue el espíritu de CS50 (Harvard): piso bajo y techo alto, conferencia → cortos → problem set, vías estándar y hacker, rúbrica de correctitud / diseño / estilo, recuerdo activo y repetición espaciada.

## Sitio

**https://lalostatic.github.io/DevOps-Roadmap/**

La primera vez hay que encender Pages (GitHub no lo permite por API con este token):

1. Abre [Settings → Pages](https://github.com/lalostatic/DevOps-Roadmap/settings/pages)
2. **Build and deployment** → Source: **Deploy from a branch**
3. Branch: **main** · carpeta: **/docs**
4. Save. En uno o dos minutos el curso queda en el enlace de arriba.

## Índice

En cualquier página, **Buscar temario** (o la tecla `/`) abre el índice del documento: 12 semanas + bonus, herramientas, libros, glosario y recursos. La página [Índice](https://lalostatic.github.io/DevOps-Roadmap/temario.html) es la tabla de contenidos completa.

## Cómo está hecho

GitHub Pages no ejecuta Python en el navegador. Python **genera** HTML/CSS/JS estáticos:

```bash
python3 course/build.py
```

La salida queda en `docs/`. No hay dependencias: solo Python 3 de la biblioteca estándar.

## Instalación móvil y uso sin conexión

Abre el sitio con conexión y espera a que termine de cargar: el navegador descarga los capítulos y laboratorios para poder usarlos sin conexión. En Android, usa **Instalar aplicación** al pie de página cuando aparezca o el menú del navegador. En iPhone o iPad, abre el sitio en Safari y elige **Compartir → Añadir a pantalla de inicio**. La instalación requiere HTTPS y depende del navegador.

El progreso permanece en el almacenamiento local de cada navegador o aplicación; exporta tu JSON desde Repaso antes de borrar datos o cambiar de dispositivo. Los enlaces externos, Codespaces y las fuentes de Google necesitan conexión; sin ellas se usan fuentes de respaldo. Las actualizaciones del curso se descargan con conexión y se activan al cerrar todas las ventanas o pestañas del curso y volver a abrirlo.

## Método

El curso se lee como un **cuaderno de conferencia**: portada, índice, prólogo y semanas completas en una sola página. Hay transiciones suaves al cambiar de semana y sonidos opcionales (papel, tinta, acierto); el altavoz del encabezado los silencia.

Leer, practicar, volver a leer. En cada sección hay un recuadro para escribir; al final de la semana, un refuerzo. Si te atas, **Me atoré** abre una pista. El progreso se conserva localmente en el navegador; no hay cuentas ni servidor.

1. Elige la vía estándar (pistas y errores explicativos) o la vía hacker (SLA simulado y criterios de eficiencia).
2. Abre el capítulo y pasa folios: conferencia → cortos → recorrido → problem set → recuerdo → Feynman → tarjetas.
3. Cortos de un concepto.
4. Recorrido para arrancar.
5. Problem set estándar o hacker.
6. Quiz de recuerdo, Feynman y tarjetas Leitner.

El progreso y las notas se guardan en `localStorage` del navegador y permanecen entre sesiones. Los datos anteriores de `sessionStorage` se migran al abrir el curso. En Repaso puedes practicar tarjetas creadas a partir de errores frecuentes; exporta o importa tu progreso como JSON desde esa página.

Los laboratorios interactivos de los 12 capítulos y el Bonus se cargan bajo demanda. Incluyen simulaciones locales de Git, Linux, JavaScript, red, servidores, contenedores, Kubernetes, IaC, CI/CD, observabilidad, Cloud, flujo de PR y DevSecOps; no ejecutan comandos del equipo ni administran infraestructura real. El editor JavaScript ejecuta pruebas sintéticas en un Web Worker con límite de tiempo; el worker mejora la capacidad de respuesta, pero no es un sandbox para ejecutar código ajeno. El certificado del Proyecto es un resumen local imprimible con huella SHA-256; no está firmado ni acredita identidad.

El laboratorio de Git incluye cuatro misiones sobre commits, ramas, Fast-Forward y fusión de tres vías. El motor y el repositorio son simulados en memoria: prepara los archivos con `git add`, ejecuta los comandos en la terminal y observa el grafo y los objetivos cambiar en vivo. El progreso de las misiones se guarda localmente; al completar las cuatro, el laboratorio Git queda resuelto en el progreso global. La vía estándar muestra objetivos y pistas progresivas; la vía hacker muestra solo el objetivo final.

Los laboratorios comparten contratos JavaScript, `ProgressStore`, `LabShell`, `MissionPanel` y `TerminalBase` en `course/static/labs/lab-core/`. El store conserva la estructura existente de `devops-roadmap-2026` y sincroniza los retos resueltos con el porcentaje del curso. Los módulos de laboratorios se incluyen automáticamente en el precache del Service Worker.

Para profundizar en Git, consulta el [libro Pro Git en español](https://git-scm.com/book/es/v2); los laboratorios del curso usan ejercicios y explicaciones originales.

## Créditos

Roadmap original: TechWorld With Milan. Este repositorio es un curso derivado en español, no un reemplazo del PDF original.

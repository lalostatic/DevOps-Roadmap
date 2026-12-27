# Referencia de Esquema de Capítulos y Escenas 3D

## 1. Claves raíz obligatorias (`course/chapters/<NN>-<slug>.json`)

Definidas en `course/schema.py` (`REQUIRED_CHAPTER_KEYS`):
- `schemaVersion`: entero `1`
- `id`: identificador (ej. `"06-contenedores"`)
- `num`, `title`, `hours`, `goal`, `why`, `skills`
- `glossary`: mapa `{ término: definición }`
- `liveProject`: mapa con `chapterTitle`, `role`, `artifact` y `milestone`
- `lessons`: lista no vacía de micro-lecciones
- `feynman`, `flash`, `resources`, `rubric`

## 2. Estructura de cada micro-lección (`lessons[]`)

Cada elemento requiere:
- `id`, `title`, `duration`, `summary`
- `standard`: objeto `{ blocks: [...] }` con guía paso a paso y pistas
- `hacker`: objeto `{ blocks: [...] }` sin pistas y con retos avanzados
- `stage`: etapa interactiva derecha (`stage.kind` en `VALID_STAGE_KINDS`):
  - `"visual-analogy"` (analogía de dominio antes de la jerga; no usar términos de Git en otros capítulos)
  - `"arch-diagram"` (diagrama de arquitectura clicable con simulación de fallo por nodo)
  - `"terminal-sandbox"` (Capítulo 01 Git DAG conectado a escena 3D `git`)
  - `"mission-3d"` (Capítulos 02–13 conectados a `mission-scene-3d.mjs` y `universal-lab.mjs`)
  - `"troubleshoot-lab"` (escenarios rompe-y-arregla)
  - `"live-project"` (evolución incremental del Proyecto Integrador Vivo)
- `checkpoint`: bloque de desbloqueo (`"single-choice"` o `"block-builder"`)

## 3. Escenas 3D disponibles (`mission-scene-3d.mjs`)

Identificadores soportados en `stage.sceneKind` o `stage.labId`:
`git`, `code`, `linux`, `network`, `server`, `containers`, `orchestration`, `iac`, `cicd`, `observability`, `cloud`, `workflow`, `devsecops`.

---
name: devops-3d-course-builder
description: Transforms multi-chapter technical courses into an offline-first interactive 3D DevOps Campus web game with declarative JSON chapters, Three.js PBR mission scenes, Standard/Hacker dual modes, automated Python/Node/browser QA gates, and GitHub Pages publishing.
---

# DevOps 3D Course Builder

## Dependencies

- **`web-app-development`**: Use for typography, high-contrast light/dark theme tokens, vanilla responsive CSS, and layout QA.
- **`github`**: Use for `gh auth status`, repository pushes to `main`, and monitoring GitHub Actions / GitHub Pages deployments.
- **`uv`**: Use to run the packaged workflow CLI reproducibly via `uv run`.

## When to Use

Use this skill when:
- Adding, refactoring, or auditing declarative interactive chapters (`course/chapters/*.json`) in the 3D DevOps Campus architecture.
- Extending the shared Three.js PBR toolkit (`graphics-3d.mjs`), 3D campus overworld (`campus-3d.mjs`), or chapter-specific 3D mission scenes (`mission-scene-3d.mjs`).
- Running strict pre-publish quality gates (schema validation, single-WebGL-context enforcement, Python/Node suites, fresh-port Chromium inspection) and deploying `docs/` to GitHub Pages.

## Strict Error-Handling Policy

This skill operates in **Strict Mode**:
1. Never proceed to `publish` if `validate`, `build`, or `verify` reports any schema error, missing offline Three.js vendor file, copy leak across chapters (e.g., Git analogy text inside non-Git chapters), duplicate `WebGLRenderer` mount inside a `render()` loop, or failed Python/Node test.
2. Always preserve existing PWA invariants (`assets/app.css?v=8` link version tested by `tests/test_pwa.py`) and preserve the `docs/` directory inode across rebuilds.
3. Never reuse a port with an active `service-worker.js` cache during local browser verification without unregistering the worker or launching a fresh localhost port.

## CLI Workflow (`uv run`)

All machine verification and structured reporting is performed by [`devops_course_workflow.py`](scripts/devops_course_workflow.py), which writes deterministic JSON reports via `--output`:

```bash
# 1. Validate chapter JSON contracts, analogy hygiene, and single-WebGL invariants
uv run .agents/skills/devops-3d-course-builder/scripts/devops_course_workflow.py validate \
  --repo . \
  --output /tmp/devops-validate.json

# 2. Rebuild docs/ static site and check offline Three.js + PWA artifacts
uv run .agents/skills/devops-3d-course-builder/scripts/devops_course_workflow.py build \
  --repo . \
  --output /tmp/devops-build.json

# 3. Run full Python unittest + Node test suites + emit browser verification checklist
uv run .agents/skills/devops-3d-course-builder/scripts/devops_course_workflow.py verify \
  --repo . \
  --output /tmp/devops-verify.json

# 4. Run strict preflight and inspect/push/watch GitHub Pages deployment
uv run .agents/skills/devops-3d-course-builder/scripts/devops_course_workflow.py publish \
  --repo . \
  --output /tmp/devops-publish.json
```

Pass `--push` and `--watch` to `publish` only when ready to push `main` to GitHub and wait for the GitHub Pages workflow.

## Step-by-Step Procedure

### Phase 1: Declarative Chapter Authoring & Schema Validation
1. Author or update chapter data under `course/chapters/<NN>-<slug>.json` using micro-lessons of 3–5 minutes (`standard` with hints and command chips; `hacker` with SLA countdown, zero hints, and edge-case rules).
2. Populate universal everyday analogies (`storyLead`), `visualTheme`, `guidedSteps`, and checkpoint `hint` fields via `course/domain_stories.py` without introducing age/level labels in visible copy.
3. Check exact JSON contract fields in [the schema reference](references/chapter-schema-guide.md).
4. Run `validate` and inspect `--output` JSON to ensure zero schema errors and zero cross-chapter analogy leaks.

### Phase 2: Offline 3D Graphics & Persistent WebGL Lifecycle
1. Keep Three.js and its postprocessing/shader modules (`EffectComposer`, `UnrealBloomPass`, `OutputPass`) locally vendored under `course/static/vendor/three/`—never add external CDN URLs that break offline PWA support.
2. Put reusable PBR + HDR helpers (procedural circuit bump maps, atmospheric sky domes, volumetric beacons, `createBloomPipeline`, `PMREMGenerator` reflections, crisp `toneMapped: false` dark labels) in `course/static/game/graphics-3d.mjs`, keeping `bloomPass.threshold >= 0.88` (dark) / `>= 0.98` (light) and low daylight fog (`<= 0.0045` campus).
3. Instantiate `stage3dBox` and `mountMissionScene3D(...)` **once** outside `render()` inside sandbox components (`terminal-sandbox.mjs`, `universal-lab.mjs`), calling only `scene3d.updateState(...)` inside `render()` and `scene3d.destroy()` inside component `destroy()`.
4. Trigger non-blocking micro-celebrations (`burstCelebration`, optional WebAudio tones) via `course/static/components/feedback-fx.mjs` on solved checkpoints and 3D missions.

### Phase 3: Build & Automated Suites
1. Run `build` to execute `course/build.py` and regenerate all HTML, ESM modules, CSS, and Service Worker assets under `docs/`.
2. Run `verify` and confirm 100% pass across Python (`tests/test_*.py`) and Node (`tests/*.test.mjs`).

### Phase 4: Headless Browser Visual & Responsive QA
1. Stop any prior local preview server process and launch a fresh HTTP daemon on an unused port from `docs/`.
2. Using the browser verification checklist from `verify --output`, inspect at minimum:
   - **Desktop (`1280x800`)** and **Mobile (`390x844`)** on `index.html` (`Campus 3D` in light and dark themes; crisp daylight geometry without fog washout; crisp readable 3D plaques without bloom glare when toggling themes; zero prohibited age/level strings; all 13 station pills visible/accessible; mobile HUD stacked below canvas without occlusion).
   - **Representative chapters** (Chapter 01 Git, a mid-course container/K8s chapter like 06/07, and Chapter 13 DevSecOps): 1 intact canvas per `.mission-3d-host`, real simulator command (including Bit 1-click guided step in `Estándar`) updating the 3D scene live, single-line stage switcher tabs, comfortable bottom padding, and **0 console errors**.
3. Stop the temporary preview server once screenshots confirm all visual fixes.

### Phase 5: Strict Publish to GitHub Pages
1. Execute `publish` (with `--commit-message "..." --push --watch` when ready to release).
2. Confirm both `GitHub Pages` and `pages-build-deployment` workflows finish with `success` and verify the live repository Pages URL.

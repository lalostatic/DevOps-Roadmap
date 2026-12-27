---
summary: Guardrails for intuitive DevOps pedagogy (no age/level labels), kinetic interactive UI, and offline HDR UnrealBloomPass 3D rendering in this repository.
---

# Pedagogy, Kinetic UI, and Offline HDR 3D Standards

## 1. Universal Intuitive Clarity (Zero Level/Age Branding)
- Never add extra difficulty tabs or print age, school-grade, or tier labels (`"primaria"`, `"para niños"`, `"nivel 1/2/3"`, `"explorador"`) in UI copy, chapter JSON, or HUD badges (use `Rango` instead of `Nivel`).
- Inside `Estándar`, introduce every concept via a concrete everyday story (`storyLead`), interactive visual analogy stages, glossary tooltips, optional hints (`"Pedir pista a Bit"`), and 1-click guided actions (`guidedSteps`).
- Keep `Hacker` free of guided spoilers, with real SLA constraints and strict YAML/CLI validations.

## 2. Kinetic Interface Over Static Layouts
- Pair conceptual chapters with animated SVG tracks/shuttles (`visual-analogy.mjs`), moving data-packet pulses along curved architecture edges (`arch-diagram.mjs`), per-station accent SVGs (`STATION_VISUALS`), and celebratory feedback (`feedback-fx.mjs` with opt-out audio toggle).

## 3. Offline HDR 3D (`UnrealBloomPass`) & Theme Contrast
- Keep Three.js core, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, and shaders vendored locally under `course/static/vendor/three/` with zero external CDN links.
- Calibrate `UnrealBloomPass` threshold above max sRGB albedo (`>= 0.88` dark, `>= 0.98` light) and use dark high-contrast floating label plaques (`toneMapped: false`) so bloom never blurs text into white headlights across theme toggles.
- Keep daylight `FogExp2` density low (`<= 0.0045` on large campus scenes, `<= 0.015` on mission turntables) and verify both `dark` and `light` themes in headless Chromium.

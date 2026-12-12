# Changelog

## 6.0.0 (2026-12-12)

DragonBonesJS 6.0.0 brings the 6.0 feature set to the core runtime and the
PixiJS 8.x runtime, on a modernized TypeScript 5.8 build. Legacy engine
runtimes (Pixi 4.x/5.x, Cocos, Egret, Phaser, Hilo, ThreeJS) are frozen:
they still compile and play existing data, but new features land in the
core + PixiJS 8.x only.

### New features

- Independent timeline: bone/slot timelines can carry
  `timelineConfig { scale, offset, loop }` and run at their own speed,
  offset and loop length, independent of the main timeline.
- Shape display and animation: bezier shape displays with fill/stroke
  styles, vertex deform animation and skinned shapes (PixiJS 8.x renders
  via `PIXI.Graphics`).
- Path constraint enhancements: constraint animation
  (position/spacing/weight), path deform animation, position beyond
  0-1 with tangent extrapolation, spacing percent mode, snip fit mode,
  skinned paths, split rotate/x/y weights.
- Transform constraint: bones follow a target bone with
  rotate/scale/translate weights, offset and local mode, plus a weight
  animation timeline.
- Physics constraint: spring physics with inertia, strength, damping,
  mass, gravity, wind and wind disturbance, plus a weight animation
  timeline. Wind disturbance is deterministic (seeded by constraint and
  bone name).
- Mask: slot displays can mask neighbouring slots with range and
  direction (`mask`, `maskRange`, `maskUp`); shapes can be masks; image
  masks are baked to a white silhouette when `factory.pixiApp` is set.
- Fixed-frequency heartbeat: opt-in fixed timestep accumulator
  (`BaseFactory.tickMode = TickMode.FixedFPS`) so animation and physics
  behave identically at 30/60/120 Hz. Default real-time mode is unchanged.

### Fixes

- Rotated atlas textures no longer crash PixiJS 8 atlas parsing and are
  no longer squeezed (rotate enum and orig/trim width/height swap).
- Rotated texture pivot offset, dispose cleanup (immediate clock removal
  and constraint/bone recycling, idempotent dispose), and `fadeIn` no
  longer resets to setup pose by default (`resetToPose = false`;
  `play()`/`gotoAndPlay*()` still reset).
- Numerous fixes over the original 6.0.2 implementation, including
  shape double scaling, path extrapolation sign, transform weight
  creep on idle frames, physics long-frame substep clamping, and mask
  not being released when switched off.

### Build

- TypeScript unified to 5.8.3 across all sub-projects with a shared
  root `tsconfig.base.json`; root build scripts (`build:core`,
  `build:pixi8`, `build:all`, `typecheck`).
- All 10 runtimes compile with 0 errors. See
  `docs/PROJECT_STRUCTURE.md` for structure and maintenance policy.

### Compatibility

- Existing JSON data (including 5.5/5.6) plays unchanged; new fields are
  additive and optional. Data version 6.0 is accepted.
- Binary `.dbbin` layout is unchanged and old binaries play as before;
  new 6.0 fields are JSON-only for now.
- Legacy engine runtimes do not render Shape/Mask and ignore new
  constraint types gracefully instead of crashing.

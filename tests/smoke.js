// Smoke test for the built runtimes. Run after `npm run build:all`:
//   npm test
// Loads the compiled bundles in a vm with a minimal PIXI stub (no rendering),
// parses the particle demo data, builds an armature through a headless
// BaseFactory subclass, advances time, and checks particle determinism.
// Exits non-zero on any failure.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const DEMO_JSON = path.join(ROOT, "Pixi/Demos/8.x/resource/particle_demo_ske.json");
const VERSION6_JSON = path.join(ROOT, "Pixi/Demos/resource/version6/version6_ske.json");

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) {
    passed++;
    console.log("PASS", name);
  } else {
    failed++;
    console.log("FAIL", name);
  }
}

function loadBundle(relativePath) {
  const file = path.join(ROOT, relativePath);
  if (!fs.existsSync(file)) {
    throw new Error("missing build output " + relativePath + " (run npm run build:all first)");
  }
  class Stub {
    constructor() {
      this.children = [];
      this.scale = { x: 1, y: 1, set() {} };
      this.position = { x: 0, y: 0, set() {} };
      this.pivot = { x: 0, y: 0, set() {} };
      this.skew = { x: 0, y: 0, set() {} };
    }
    addChild(child) { this.children.push(child); return child; }
    removeChild() {}
    setTransform() {}
    updateTransform() {}
  }
  const sandbox = {
    console,
    PIXI: {
      VERSION: "0.0.0-stub",
      Container: Stub,
      Sprite: Stub,
      Graphics: Stub,
      MeshSimple: Stub,
      SimpleMesh: Stub,
      ParticleContainer: Stub,
      Particle: Stub,
      Texture: { EMPTY: {}, WHITE: {} },
      BLEND_MODES: { NORMAL: 0, ADD: 1, MULTIPLY: 2, SCREEN: 3 },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: relativePath });
  if (!sandbox.dragonBones) {
    throw new Error(relativePath + " did not define the dragonBones namespace");
  }
  return sandbox.dragonBones;
}

function readDemoData() {
  return JSON.parse(fs.readFileSync(DEMO_JSON, "utf8"));
}

// Headless factory: no display objects, core logic only.
function buildArmature(db, rawData, armatureName = "mage") {
  // TextureAtlasData.toString() is abstract (throws); pool keying needs a
  // concrete subclass, same as PixiTextureAtlasData in the Pixi runtimes.
  class HeadlessTextureAtlasData extends db.TextureAtlasData {
    static toString() { return "[class HeadlessTextureAtlasData]"; }
  }
  class HeadlessSlot extends db.Slot {
    static toString() { return "[class HeadlessSlot]"; }
    _initDisplay() {}
    _disposeDisplay() {}
    _onUpdateDisplay() {}
    _addDisplay() {}
    _replaceDisplay() {}
    _removeDisplay() {}
    _updateZOrder() {}
    _updateVisible() {}
    _updateBlendMode() {}
    _updateColor() {}
    _updateFrame() {}
    _updateMesh() {}
    _updateTransform() {}
    _identityTransform() {}
  }
  class HeadlessFactory extends db.BaseFactory {
    constructor() {
      super();
      // BaseFactory leaves _dragonBones to subclasses (PixiFactory creates
      // the shared instance); Armature.dispose needs it for bufferObject.
      const eventManager = {
        dispatchDBEvent() { return false; },
        hasDBEventListener() { return false; },
        addDBEventListener() {},
        removeDBEventListener() {},
      };
      this._dragonBones = new db.DragonBones(eventManager);
    }
    _buildTextureAtlasData(textureAtlasData) {
      return textureAtlasData || db.BaseObject.borrowObject(HeadlessTextureAtlasData);
    }
    _buildArmature(dataPackage) {
      const armature = db.BaseObject.borrowObject(db.Armature);
      const proxy = {
        dbInit() {},
        dbClear() {},
        dbUpdate() {},
        dispose() {},
        dispatchDBEvent() { return false; },
        hasDBEventListener() { return false; },
        addDBEventListener() {},
        removeDBEventListener() {},
      };
      armature.init(dataPackage.armature, proxy, null, this._dragonBones);
      return armature;
    }
    _buildSlot(_dataPackage, slotData, armature) {
      const slot = db.BaseObject.borrowObject(HeadlessSlot);
      slot.init(slotData, armature, null, null, null, null);
      return slot;
    }
  }
  const factory = new HeadlessFactory();
  const data = factory.parseDragonBonesData(rawData);
  const armature = factory.buildArmature(armatureName);
  return { factory, data, armature };
}

function particleHash(db, definition) {
  const sim = new db.ParticleSimulation(definition);
  const emitter = { x: 100, y: 50, rotation: 0, scale: 1, intensity: 1, emitting: true };
  for (let i = 0; i < 60; i++) {
    sim.advance(1 / 60, emitter);
  }
  return { hash: sim.hash(), alive: sim.aliveCount };
}

// --- full builds (Pixi 8 + Pixi 7): parse, build, advance, determinism ---
for (const bundle of ["Pixi/8.x/out/dragonBones.full.js", "Pixi/7.x/out/dragonBones.full.js"]) {
  const label = bundle.includes("8.x") ? "pixi8-full" : "pixi7-full";
  const db = loadBundle(bundle);
  check(label + " exposes ParticleSimulation", typeof db.ParticleSimulation === "function");

  const { data, armature } = buildArmature(db, readDemoData());
  check(label + " parses demo data", data !== null && data.name === "particle_demo");
  check(
    label + " particle definitions parsed",
    ["flameTrail", "magicStars", "burst", "dust"].every((name) => data.getParticle(name) !== null)
  );
  check(label + " shape definitions parsed", data.getShape("robe") !== null && data.getShape("star") !== null);
  check(label + " armature built with 12 bones", armature !== null && armature.getBones().length === 12);

  armature.animation.play("idle");
  for (let i = 0; i < 48; i++) {
    armature.advanceTime(1 / 24);
  }
  const staff = armature.getBone("staff");
  check(label + " advanceTime moves bones", staff !== null && isFinite(staff.global.x) && isFinite(staff.global.y));

  const flame = data.getParticle("flameTrail");
  const runA = particleHash(db, flame);
  const runB = particleHash(db, flame);
  check(label + " particle deterministic same seed", runA.hash === runB.hash && runA.alive > 0);

  armature.dispose();
  data.returnToPool();

  // version6 path constraint: numeric modes (percent/length/snap).
  // Snap (rotateMode 3) puts head and tail points on the curve, tail one
  // bone length of arc past the head, and constrains rotation only:
  // bones must never scale, however large the spacing gets.
  const version6 = buildArmature(
    db,
    JSON.parse(fs.readFileSync(VERSION6_JSON, "utf8")),
    "pathConsArm"
  );
  const pathConstraint = version6.data.getArmature("pathConsArm").constraints["slot_path_con"];
  check(
    label + " version6 path modes parsed",
    pathConstraint.positionMode === 1 &&
      pathConstraint.spacingMode === 0 &&
      pathConstraint.rotateMode === 3
  );
  let pathMaxScale = 0;
  for (const animation of ["position", "gap", "weight"]) {
    version6.armature.animation.play(animation);
    for (let i = 0; i < 240; i++) {
      version6.armature.advanceTime(1 / 60);
      for (const bone of version6.armature.getBones()) {
        const matrix = bone.globalTransformMatrix;
        pathMaxScale = Math.max(
          pathMaxScale,
          Math.hypot(matrix.a, matrix.b),
          Math.hypot(matrix.c, matrix.d)
        );
      }
    }
  }
  check(label + " version6 path snap never scales bones", pathMaxScale > 0.99 && pathMaxScale < 1.01);
  version6.armature.dispose();
  version6.data.returnToPool();
}

// --- standard builds: particle data parses without crashing, no simulation ---
for (const bundle of ["Pixi/8.x/out/dragonBones.js", "Pixi/7.x/out/dragonBones.js", "DragonBones/out/dragonBones.js"]) {
  const label = bundle.replace("/out/dragonBones.js", "") + "-standard";
  const db = loadBundle(bundle);
  check(label + " has no particle simulation", typeof db.ParticleSimulation === "undefined");
  let ok = true;
  try {
    const { data, armature } = buildArmature(db, readDemoData());
    armature.animation.play("idle");
    armature.advanceTime(1 / 24);
    armature.dispose();
    data.returnToPool();
  } catch (error) {
    ok = false;
    console.log("  error:", error && error.message);
  }
  check(label + " parses particle data without crashing", ok);
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);

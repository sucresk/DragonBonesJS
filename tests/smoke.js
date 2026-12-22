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
  const point = (x, y) => ({
    x: x || 0, y: y || 0,
    set(nx, ny) { this.x = nx || 0; this.y = ny === undefined ? this.x : ny; },
  });
  class Stub {
    constructor(options) {
      this.children = [];
      this.scale = point(1, 1);
      this.position = point(0, 0);
      this.pivot = point(0, 0);
      this.skew = point(0, 0);
      this.anchor = point(0, 0);
      this.x = 0; this.y = 0; this.rotation = 0;
      this.alpha = 1; this.visible = true; this.tint = 0xffffff;
      this.texture = options && options.texture ? options.texture : null;
      this.scaleX = 1; this.scaleY = 1;
    }
    addChild(child) { this.children.push(child); child.parent = this; return child; }
    addParticle(child) { this.children.push(child); return child; }
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) { this.children.splice(index, 1); }
      return child;
    }
    setTransform() {}
    updateTransform() {}
    update() {}
    clear() { return this; }
    lineStyle() { return this; }
    beginFill() { return this; }
    endFill() { return this; }
    fill() { return this; }
    stroke() { return this; }
    moveTo() { return this; }
    bezierCurveTo() { return this; }
    destroy() { this.destroyed = true; }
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
      Texture: {
        EMPTY: { width: 1, height: 1 },
        WHITE: { width: 16, height: 16 },
        from() { return { width: 64, height: 64 }; },
      },
      Ticker: { shared: { deltaMS: 16.67, add() {}, remove() {} } },
      BLEND_MODES: { NORMAL: 0, ADD: 1, MULTIPLY: 2, SCREEN: 3 },
    },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(file, "utf8"), sandbox, { filename: relativePath });
  if (!sandbox.dragonBones) {
    throw new Error(relativePath + " did not define the dragonBones namespace");
  }
  sandbox.dragonBones.__toArrayBuffer = vm.runInContext(
    "(b) => { const u = new Uint8Array(b.length); u.set(b); return u.buffer; }", sandbox
  );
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


// --- binary data: legacy 5.5 .dbbin and 6.0 scheme A ---
{
  const db = loadBundle("Pixi/8.x/out/dragonBones.full.js");

  const oldPath = path.join(ROOT, "Pixi/Demos/resource/mecha_1002_101d_show/mecha_1002_101d_show_ske.dbbin");
  const old = buildArmature(db, db.__toArrayBuffer(fs.readFileSync(oldPath)), "mecha_1002_101d");
  check("legacy dbbin version parsed", old.data.version === "5.5" && old.data.compatibleVersion === "5.5");
  old.armature.animation.play("idle");
  for (let i = 0; i < 60; i++) old.armature.advanceTime(1 / 60);
  check("legacy dbbin plays finite", old.armature.getBones().every((bone) => {
    bone.updateGlobalTransform();
    const m = bone.globalTransformMatrix;
    return [m.a, m.b, m.c, m.d, m.tx, m.ty].every(Number.isFinite);
  }));
  old.armature.dispose();
  old.data.returnToPool();

  // Minimal 6.0 .dbbin: shape geometry in header, binary frame values,
  // timelineConfig sidecar (60-frame timeline in a 30-frame animation),
  // and an unknown timeline type that must be skipped, not crash.
  const header = {
    frameRate: 30, name: "bin6", version: "6.0", compatibleVersion: "6.0",
    armature: [{
      type: "Armature", frameRate: 30, name: "arm",
      bone: [
        { name: "root", length: 0, transform: {} },
        { name: "bone", parent: "root", length: 10, transform: {} },
      ],
      slot: [{ name: "slot", parent: "bone" }],
      ik: [],
      skin: [{ name: "", slot: [{ name: "slot", display: [{
        name: "shape", path: "shape", type: "shape", transform: {},
        shape: {
          vertices: [0, 0, 10, 0, 10, 10, 0, 10],
          paths: [{ indexes: [0, 1, 2, 3, 0], style: { fill: { color: 16777215, opacity: 1 } } }],
        },
      }] }] }],
      animation: [{
        name: "anim", duration: 30, offset: [0, 0, 0],
        bone: { bone: [11, 0, 99, 0] },
        slot: { slot: [25, 7] },
        timelineConfig: [{ kind: "bone", name: "bone", type: 11, scale: 1, offset: 0, loop: true, duration: 60 }],
      }],
    }],
  };
  const arrays = [
    new Int16Array(0), new Float32Array(0),
    new Int16Array([0, 8, 8, 0, 4]), // deform descriptor, geometry offset 0 (header space)
    new Float32Array([0, 0, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 5, 5]),
    new Int16Array([0, 1, 60, 0, 1, 30]),
    new Uint16Array([100, 0, 2, 2, 0, 0, 2, 100, 0, 2, 0, 4, 3, 5]),
    new Int16Array(0),
  ];
  const offsets = [];
  let cursor = 0;
  for (const array of arrays) {
    offsets.push(cursor, array.byteLength);
    cursor += array.byteLength;
    if (cursor % 4) cursor += 4 - (cursor % 4);
  }
  header.offset = offsets;
  const headerBytes = Buffer.from(JSON.stringify(header), "utf8");
  const binary = Buffer.alloc(12 + headerBytes.length + cursor);
  binary.write("DBDT", 0, "ascii");
  binary[7] = 1;
  binary.writeUInt32LE(headerBytes.length, 8);
  headerBytes.copy(binary, 12);
  arrays.forEach((array, i) => {
    Buffer.from(array.buffer, array.byteOffset, array.byteLength)
      .copy(binary, 12 + headerBytes.length + offsets[i * 2]);
  });

  const bin6 = buildArmature(db, db.__toArrayBuffer(binary), "arm");
  check("6.0 dbbin version parsed", bin6.data.version === "6.0" && bin6.data.compatibleVersion === "6.0");
  const animation = bin6.data.getArmature("arm").getAnimation("anim");
  const boneTimeline = animation.boneTimelines.bone[0];
  check("6.0 dbbin timelineConfig sidecar", boneTimeline.hasTimelineConfig && boneTimeline.duration === 60 && boneTimeline.loop);
  const skinName = Object.keys(bin6.data.getArmature("arm").skins)[0];
  const display = bin6.data.getArmature("arm").getDisplay(skinName, "slot", "shape");
  check("6.0 dbbin header geometry merged",
    bin6.data.intArray[display.geometry.offset] === 4 &&
    bin6.data.frameIntArray[0] === display.geometry.offset);
  bin6.armature.animation.gotoAndStopByProgress("anim", 0.5);
  bin6.armature.advanceTime(0);
  const bone = bin6.armature.getBone("bone");
  bone.updateGlobalTransform();
  check("6.0 dbbin independent timeline plays", Math.abs(bone.globalTransformMatrix.tx - 15) < 0.01);
  bin6.armature.dispose();
  bin6.data.returnToPool();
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


// --- standalone particle builds: emitter only, no skeletal system ---
for (const bundle of ["Pixi/8.x/out/dragonBones.particle.js", "Pixi/7.x/out/dragonBones.particle.js"]) {
  const label = bundle.includes("8.x") ? "pixi8-particle" : "pixi7-particle";
  const db = loadBundle(bundle);
  check(label + " exposes PixiParticleEmitter", typeof db.PixiParticleEmitter === "function");
  check(label + " has no skeletal runtime",
    typeof db.PixiFactory === "undefined" && typeof db.Armature === "undefined" &&
    typeof db.BaseFactory === "undefined");

  const definition = {
    name: "fire", emissionRate: 90, lifetime: [0.4, 0.9], speed: [60, 130],
    angle: -90, spread: 35, emitter: { shape: "circle", radius: 14 },
    gravity: [0, -40], size: { start: 42, end: 6 },
    color: { start: "#ffd27a", end: "#ff4d00", alpha: [0.9, 0] },
    blendMode: "add", maxParticles: 500, seed: 7, prewarm: true,
    appearance: { type: "builtin", name: "softCircle" },
  };
  const runEmitter = () => {
    const emitter = new db.PixiParticleEmitter(definition);
    emitter.x = 100; emitter.y = 50;
    for (let i = 0; i < 60; i++) { emitter.update(1 / 60); }
    return emitter;
  };
  const a = runEmitter();
  const b = runEmitter();
  check(label + " emitter spawns particles", a.aliveCount > 0);
  check(label + " emitter deterministic same seed", a.hash() === b.hash());

  // Same definition through the raw simulation at the same emitter
  // transform must produce the identical particle state.
  const simData = db.parseParticleDefinition(definition, 1);
  const sim = new db.ParticleSimulation(simData);
  const state = { x: 100, y: 50, rotation: 0, scale: 1, intensity: 1, emitting: true };
  sim.prewarm(state);
  for (let i = 0; i < 60; i++) { sim.advance(1 / 60, state); }
  check(label + " emitter matches simulation core", a.hash() === sim.hash());

  // Hot definition swap keeps live particles; restart replays by seed.
  const aliveBefore = a.aliveCount;
  a.setDefinition(Object.assign({}, definition, { emissionRate: 10 }));
  check(label + " setDefinition keeps live particles", a.aliveCount === aliveBefore && a.data.emissionRate === 10);
  a.restart();
  check(label + " restart clears particles", a.aliveCount === 0 && a.emitting);
  a.stop();
  check(label + " stop halts emitting", !a.emitting);
  a.play();
  for (let i = 0; i < 30; i++) { a.update(1 / 60); }
  check(label + " play resumes emitting", a.aliveCount > 0);

  // Texture and shape appearances resolve from provided resources.
  const textured = new db.PixiParticleEmitter(
    Object.assign({}, definition, { appearance: { type: "texture", name: "fire_tex" } }),
    { textures: { fire_tex: { width: 32, height: 32 } } }
  );
  textured.update(1 / 60);
  check(label + " texture appearance spawns", textured.aliveCount > 0);
  const shaped = new db.PixiParticleEmitter(
    Object.assign({}, definition, { appearance: { type: "shape", shape: "star", bake: false } }),
    { shapes: { star: {
      name: "star",
      vertices: [0, -20, 0, -20, 0, -20, 5, -5, 20, 0, 20, 0, 20, 0, 5, 5, 0, 20, 0, 20, 0, 20, -5, 5, -20, 0, -20, 0, -20, 0, -5, -5, 0, -20],
      paths: [{ indexes: [0, 1, 2, 3, 4, 5], style: { fill: { color: 16755200, opacity: 1 } } }],
    } } }
  );
  shaped.update(1 / 60);
  check(label + " shape appearance spawns", shaped.aliveCount > 0);
  a.destroy(); b.destroy(); textured.destroy(); shaped.destroy();
  simData.returnToPool();
}

// Full builds also expose the standalone emitter class.
for (const bundle of ["Pixi/8.x/out/dragonBones.full.js", "Pixi/7.x/out/dragonBones.full.js"]) {
  const label = bundle.includes("8.x") ? "pixi8-full" : "pixi7-full";
  const db = loadBundle(bundle);
  check(label + " exposes PixiParticleEmitter", typeof db.PixiParticleEmitter === "function");
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);

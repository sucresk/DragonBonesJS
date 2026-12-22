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


// --- fsm in .dbbin header sidecar behaves like JSON ---
{
  const db = loadBundle("Pixi/8.x/out/dragonBones.js");
  const header = {
    frameRate: 30, name: "binfsm", version: "6.0", compatibleVersion: "6.0",
    fsm: [{
      name: "binHero",
      variables: [{ name: "speed", type: "number", default: 0 }],
      layers: [{
        name: "movement", entry: "idle",
        states: [
          { name: "idle", kind: "clip", animation: "anim", loop: true },
          { name: "run", kind: "clip", animation: "anim", loop: true, timeScale: 2 },
        ],
        transitions: [
          { from: "idle", to: "run", duration: 0.1, conditions: [{ variable: "speed", op: ">", value: 0.1 }] },
          { from: "run", to: "idle", duration: 0.1, conditions: [{ variable: "speed", op: "<=", value: 0.1 }] },
        ],
      }],
    }],
    armature: [{
      type: "Armature", frameRate: 30, name: "arm", fsm: "binHero",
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
    new Int16Array([0, 8, 8, 0, 4]),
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

  const bin = buildArmature(db, db.__toArrayBuffer(binary), "arm");
  check("fsm dbbin header definition parsed", bin.data.getFsm("binHero") !== null && bin.armature.fsm !== null);
  check("fsm dbbin entry state", bin.armature.fsm.getCurrentState("movement") === "idle");
  bin.armature.fsm.setNumber("speed", 3);
  bin.armature.advanceTime(1 / 30);
  check("fsm dbbin speed drives idle->run", bin.armature.fsm.getCurrentState("movement") === "run");
  bin.armature.fsm.setNumber("speed", 0);
  bin.armature.advanceTime(1 / 30);
  check("fsm dbbin speed drives run->idle", bin.armature.fsm.getCurrentState("movement") === "idle");
  bin.armature.dispose();
  bin.data.returnToPool();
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


// --- fsm: hand-written JSON examples on the mage demo armature ---
// The fsm definitions in tests/fsm/*.json are hand-written test data
// (not editor exports); run/die/face/button states reuse the demo
// idle/attack clips. Standard build must contain fsm.
{
  const db = loadBundle("Pixi/8.x/out/dragonBones.js");
  check("fsm standard build exposes FsmInstance", typeof db.FsmInstance === "function");

  function buildWithFsm(fixture) {
    const raw = readDemoData();
    const example = JSON.parse(fs.readFileSync(path.join(ROOT, "tests/fsm/" + fixture), "utf8"));
    raw.fsm = example.fsm;
    raw.armature[0].fsm = example.fsm[0].name;
    return buildArmature(db, raw);
  }
  function advance(armature, frames) {
    for (let i = 0; i < frames; i++) armature.advanceTime(1 / 24);
  }
  function groupState(armature, group) {
    return armature.animation.getStates().find((s) => s.group === group) || null;
  }

  // Game: movement + expression layers.
  {
    const { data, armature } = buildWithFsm("hero.json");
    const fsm = armature.fsm;
    check("fsm hero instance bound", fsm !== null && fsm.name === "hero");
    check("fsm hero entry states", fsm.getCurrentState("movement") === "idle" && fsm.getCurrentState("expression") === "neutral");
    check("fsm hero definition parsed", data.getFsm("hero") !== null && data.fsmNames.length === 1);
    const changes = [];
    fsm.onStateChange = (layer, from, to) => changes.push(layer + ":" + from + "->" + to);

    fsm.setNumber("speed", 4.2);
    advance(armature, 1);
    check("fsm speed drives idle->run", fsm.getCurrentState("movement") === "run");
    const runState = groupState(armature, "fsm:movement");
    check("fsm layer mapping layer/group", runState !== null && runState.layer === 0);
    fsm.setNumber("speed", 0);
    advance(armature, 1);
    check("fsm speed drives run->idle", fsm.getCurrentState("movement") === "idle");

    // Expression layer is independent; empty lets lower layers show.
    fsm.setEnum("mood", "happy");
    advance(armature, 1);
    check("fsm mood drives expression only",
      fsm.getCurrentState("expression") === "happy" && fsm.getCurrentState("movement") === "idle");
    const faceState = groupState(armature, "fsm:expression");
    check("fsm expression layer/boneMask mapping",
      faceState !== null && faceState.layer === 1 && faceState.containsBoneMask("head") && !faceState.containsBoneMask("legL"));
    fsm.setEnum("mood", "neutral");
    advance(armature, 12);
    check("fsm empty state fades layer out",
      fsm.getCurrentState("expression") === "neutral" && groupState(armature, "fsm:expression") === null);

    // Trigger + condition, exitTime returns to idle, no self-restart.
    fsm.fireTrigger("attack");
    advance(armature, 1);
    check("fsm trigger enters attack", fsm.getCurrentState("movement") === "attack");
    advance(armature, 12);
    const attackState = groupState(armature, "fsm:movement");
    const attackTime = attackState.currentTime;
    fsm.fireTrigger("attack");
    advance(armature, 1);
    check("fsm self transition does not restart",
      groupState(armature, "fsm:movement") === attackState && attackState.currentTime > attackTime);
    let frames = 0;
    while (fsm.getCurrentState("movement") === "attack" && frames < 60) {
      advance(armature, 1);
      frames++;
    }
    check("fsm exitTime returns attack->idle", fsm.getCurrentState("movement") === "idle" && frames >= 20 && frames <= 30);

    // Trigger is not retained when its other condition is false.
    fsm.setBool("isGrounded", false);
    fsm.fireTrigger("attack");
    advance(armature, 1);
    fsm.setBool("isGrounded", true);
    advance(armature, 1);
    check("fsm trigger not retained", fsm.getCurrentState("movement") === "idle");

    // Priority interrupts a playing state.
    fsm.fireTrigger("attack");
    advance(armature, 3);
    fsm.fireTrigger("die");
    advance(armature, 1);
    check("fsm priority interrupts attack->die", fsm.getCurrentState("movement") === "die");
    check("fsm onStateChange reported", changes.includes("movement:attack->die"));

    // API surface and tolerance.
    fsm.reset();
    check("fsm reset restores entry and defaults",
      fsm.getCurrentState("movement") === "idle" && fsm.getNumber("speed") === 0 && fsm.getEnum("mood") === "neutral");
    fsm.gotoState("movement", "run");
    check("fsm gotoState", fsm.getCurrentState("movement") === "run");
    let tolerated = true;
    try {
      fsm.setNumber("nope", 1);
      fsm.setEnum("mood", "sleepy");
      fsm.setBool("speed", true);
      fsm.fireTrigger("speed");
      fsm.gotoState("nope", "run");
      tolerated = fsm.getNumber("nope") === 0 && fsm.getEnum("mood") === "neutral" && fsm.getCurrentState("nope") === "";
    } catch (error) {
      tolerated = false;
    }
    check("fsm unknown/illegal API calls tolerated", tolerated);
    check("fsm string variable roundtrip", (fsm.setString("weapon", "bow"), fsm.getString("weapon") === "bow"));

    armature.dispose();
    data.returnToPool();
  }

  // Set order within a frame does not matter.
  {
    const a = buildWithFsm("hero.json");
    a.armature.fsm.setBool("isGrounded", false);
    advance(a.armature, 1);
    a.armature.fsm.fireTrigger("attack");
    a.armature.fsm.setBool("isGrounded", true);
    advance(a.armature, 1);
    const b = buildWithFsm("hero.json");
    b.armature.fsm.setBool("isGrounded", false);
    advance(b.armature, 1);
    b.armature.fsm.setBool("isGrounded", true);
    b.armature.fsm.fireTrigger("attack");
    advance(b.armature, 1);
    check("fsm set order independent",
      a.armature.fsm.getCurrentState("movement") === "attack" &&
      b.armature.fsm.getCurrentState("movement") === "attack");
    a.armature.dispose(); a.data.returnToPool();
    b.armature.dispose(); b.data.returnToPool();
  }

  // Arbitration: equal priority keeps declaration order, higher wins.
  {
    function arbitrationData(diePriority) {
      const raw = readDemoData();
      raw.fsm = [{
        name: "arb",
        variables: [{ name: "speed", type: "number", default: 0 }],
        layers: [{
          name: "main", entry: "idle",
          states: [
            { name: "idle", kind: "clip", animation: "idle", loop: true },
            { name: "run", kind: "clip", animation: "idle", loop: true },
            { name: "attack", kind: "clip", animation: "attack", loop: false },
          ],
          transitions: [
            { from: "idle", to: "run", conditions: [{ variable: "speed", op: ">", value: 0 }] },
            { from: "idle", to: "attack", priority: diePriority, conditions: [{ variable: "speed", op: ">", value: 0 }] },
          ],
        }],
      }];
      raw.armature[0].fsm = "arb";
      return buildArmature(db, raw);
    }
    const equal = arbitrationData(0);
    equal.armature.fsm.setNumber("speed", 1);
    advance(equal.armature, 1);
    check("fsm equal priority declaration order", equal.armature.fsm.getCurrentState("main") === "run");
    equal.armature.dispose(); equal.data.returnToPool();
    const higher = arbitrationData(5);
    higher.armature.fsm.setNumber("speed", 1);
    advance(higher.armature, 1);
    check("fsm higher priority wins same frame", higher.armature.fsm.getCurrentState("main") === "attack");
    higher.armature.dispose(); higher.data.returnToPool();
  }

  // Interactive UI: button + glow.
  {
    const { data, armature } = buildWithFsm("button.json");
    const fsm = armature.fsm;
    check("fsm button entry", fsm.getCurrentState("base") === "normal" && fsm.getCurrentState("effect") === "off");
    fsm.setBool("hover", true);
    fsm.setBool("glow", true);
    advance(armature, 1);
    check("fsm button hover+glow", fsm.getCurrentState("base") === "hover" && fsm.getCurrentState("effect") === "on");
    fsm.setBool("pressed", true);
    advance(armature, 1);
    check("fsm button pressed", fsm.getCurrentState("base") === "pressed");
    fsm.setBool("disabled", true);
    advance(armature, 1);
    check("fsm button disabled interrupts pressed", fsm.getCurrentState("base") === "disabled");
    fsm.setBool("disabled", false);
    fsm.setBool("pressed", false);
    fsm.setBool("hover", false);
    fsm.setBool("glow", false);
    advance(armature, 2);
    check("fsm button back to normal/off",
      fsm.getCurrentState("base") === "normal" && fsm.getCurrentState("effect") === "off");
    armature.dispose();
    data.returnToPool();
  }

  // Virtual streamer: body sway + expression.
  {
    const { data, armature } = buildWithFsm("vtuber.json");
    const fsm = armature.fsm;
    fsm.setEnum("mood", "angry");
    advance(armature, 1);
    check("fsm vtuber angry, body independent",
      fsm.getCurrentState("expression") === "angry" && fsm.getCurrentState("body") === "sway");
    fsm.setEnum("mood", "neutral");
    fsm.fireTrigger("wink");
    advance(armature, 1);
    check("fsm vtuber wink trigger wins one frame", fsm.getCurrentState("expression") === "happy");
    armature.dispose();
    data.returnToPool();
  }

  // Old data without fsm, and missing fsm reference.
  {
    const plain = buildArmature(db, readDemoData());
    check("fsm absent on old data", plain.armature.fsm === null);
    plain.armature.animation.play("idle");
    advance(plain.armature, 4);
    check("fsm old data still plays", plain.armature.getBones().every((bone) => isFinite(bone.global.x)));
    plain.armature.dispose(); plain.data.returnToPool();

    const raw = readDemoData();
    raw.armature[0].fsm = "missing";
    const missing = buildArmature(db, raw);
    check("fsm missing reference degrades to null", missing.armature.fsm === null);
    missing.armature.dispose(); missing.data.returnToPool();
  }

  // Structural errors are collected and thrown at load time.
  {
    const raw = readDemoData();
    raw.fsm = [{
      name: "broken",
      variables: [
        { name: "mood", type: "enum", values: ["a"], default: "b" },
        { name: "mood", type: "number" },
      ],
      layers: [{
        name: "main", entry: "nope",
        states: [{ name: "idle", kind: "clip", animation: "idle" }],
        transitions: [{ from: "idle", to: "gone", duration: -1, conditions: [{ variable: "ghost", op: "==", value: 1 }] }],
      }],
    }];
    raw.armature[0].fsm = "broken";
    let message = "";
    try {
      buildArmature(db, raw);
    } catch (error) {
      message = error.message;
    }
    check("fsm structural errors collected and thrown",
      message.includes("duplicate variable") && message.includes("entry state") &&
      message.includes("to state") && message.includes("duration") &&
      message.includes("not declared") && message.includes("not in enum values"));
  }

  // Illegal condition ops: warned once at parse time, silently false
  // during per-frame evaluation (no log flooding from bad data).
  {
    const raw = readDemoData();
    raw.fsm = [{
      name: "badops",
      variables: [
        { name: "speed", type: "number", default: 0 },
        { name: "flag", type: "boolean", default: false },
      ],
      layers: [{
        name: "main", entry: "idle",
        states: [
          { name: "idle", kind: "clip", animation: "idle", loop: true },
          { name: "run", kind: "clip", animation: "idle", loop: true },
          { name: "attack", kind: "clip", animation: "attack", loop: false },
        ],
        transitions: [
          { from: "idle", to: "run", conditions: [{ variable: "speed", op: "triggered" }] },
          { from: "idle", to: "run", conditions: [{ variable: "flag", op: ">", value: 1 }] },
          { from: "idle", to: "attack", conditions: [{ variable: "flag", op: "==", value: true }] },
        ],
      }],
    }];
    raw.armature[0].fsm = "badops";
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    let built = null;
    try {
      built = buildArmature(db, raw);
      const illegalAtLoad = warnings.filter((w) => w.includes("illegal condition op")).length;
      check("fsm illegal ops warned once each at load", illegalAtLoad === 2);
      built.armature.fsm.setNumber("speed", 5);
      advance(built.armature, 30);
      check("fsm illegal op conditions stay false",
        built.armature.fsm.getCurrentState("main") === "idle");
      check("fsm illegal ops do not warn per frame",
        warnings.filter((w) => w.includes("illegal condition op")).length === illegalAtLoad);
      built.armature.fsm.setBool("flag", true);
      advance(built.armature, 1);
      check("fsm legal transition unaffected by illegal ops",
        built.armature.fsm.getCurrentState("main") === "attack");
    } finally {
      console.warn = originalWarn;
      if (built !== null) {
        built.armature.dispose();
        built.data.returnToPool();
      }
    }
  }

  // Reserved variable scope/bind: parsed and stored, not evaluated yet.
  // Non-fsm scope warns and is treated as fsm; bind warns once and the
  // variable keeps its default. Old field names (inputs/input) are not
  // read at all (no legacy data exists).
  {
    const raw = readDemoData();
    raw.fsm = [{
      name: "reserved",
      variables: [
        { name: "speed", type: "number", default: 0, scope: "global" },
        { name: "lean", type: "number", default: 7, bind: "sin(time * 2) * 15" },
      ],
      layers: [{
        name: "main", entry: "idle",
        states: [
          { name: "idle", kind: "clip", animation: "idle", loop: true },
          { name: "run", kind: "clip", animation: "idle", loop: true },
        ],
        transitions: [
          { from: "idle", to: "run", conditions: [{ variable: "speed", op: ">", value: 0.1 }] },
        ],
      }],
    }];
    raw.armature[0].fsm = "reserved";
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
    let built = null;
    try {
      built = buildArmature(db, raw);
      check("fsm non-fsm scope warned once at load",
        warnings.filter((w) => w.includes("scope") && w.includes("treated as fsm")).length === 1);
      check("fsm bind warned once at load",
        warnings.filter((w) => w.includes("bind expression is not evaluated")).length === 1);
      advance(built.armature, 30);
      check("fsm bind variable keeps default (not evaluated)",
        built.armature.fsm.getNumber("lean") === 7);
      check("fsm scope/bind warnings do not repeat per frame",
        warnings.filter((w) => w.includes("treated as fsm") || w.includes("not evaluated")).length === 2);
      built.armature.fsm.setNumber("speed", 5);
      advance(built.armature, 1);
      check("fsm non-fsm scope variable still works as fsm variable",
        built.armature.fsm.getCurrentState("main") === "run");
    } finally {
      console.warn = originalWarn;
      if (built !== null) {
        built.armature.dispose();
        built.data.returnToPool();
      }
    }

    const legacy = readDemoData();
    legacy.fsm = [{
      name: "legacy",
      inputs: [{ name: "speed", type: "number", default: 0 }],
      layers: [{
        name: "main", entry: "idle",
        states: [{ name: "idle", kind: "clip", animation: "idle", loop: true }],
        transitions: [{ from: "idle", to: "idle", conditions: [{ input: "speed", op: ">", value: 0 }] }],
      }],
    }];
    legacy.armature[0].fsm = "legacy";
    let legacyMessage = "";
    try {
      buildArmature(db, legacy);
    } catch (error) {
      legacyMessage = error.message;
    }
    check("fsm old inputs/input field names are not read",
      legacyMessage.includes("missing variable"));
  }
}

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed === 0 ? 0 : 1);

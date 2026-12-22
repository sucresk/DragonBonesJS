/**
 * Assemble the @loongbones/pixi7 and @loongbones/pixi8 npm packages.
 *
 * Usage:
 *   npm run build:pixi7 && npm run build:pixi7:full && npm run build:pixi7:particle
 *   npm run build:pixi8 && npm run build:pixi8:full && npm run build:pixi8:particle
 *   node scripts/package-npm.js [--version 6.1.0]
 *
 * Output: dist-npm/pixi7 and dist-npm/pixi8, ready for `npm publish`
 * (publishConfig.access is public; publishing needs the @loongbones
 * npm organization and an account with 2FA).
 *
 * The runtime bundles are global-namespace scripts that read a global
 * PIXI. The package entries are thin wrappers: they import pixi.js,
 * expose it as the global the bundle expects, evaluate the bundle in a
 * closure and re-export the dragonBones namespace. No core changes.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const rootPkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

let version = rootPkg.version;
const versionArg = process.argv.indexOf("--version");
if (versionArg >= 0 && process.argv[versionArg + 1]) {
    version = process.argv[versionArg + 1];
}

// Named exports surfaced next to the default namespace export, per
// entry: the standard build has no particle classes, the full build
// adds the standalone emitter, the particle build is emitter-only.
const NAMED_EXPORTS = [
    "PixiFactory",
    "PixiArmatureDisplay",
    "BaseFactory",
    "Armature",
    "Bone",
    "Slot",
    "Surface",
    "Animation",
    "AnimationState",
    "WorldClock",
    "DragonBones",
    "EventObject",
    "DisplayType",
    "BlendMode",
    "TickMode",
];
const FULL_NAMED_EXPORTS = NAMED_EXPORTS.concat(["PixiParticleEmitter"]);
const PARTICLE_NAMED_EXPORTS = [
    "PixiParticleEmitter",
    "ParticleSimulation",
    "ParticleData",
    "ShapeData",
    "BaseObject",
];

function readRequired(file) {
    if (!fs.existsSync(file)) {
        throw new Error("Missing build output: " + file + " (build Pixi 7/8 standard and full first)");
    }
    return fs.readFileSync(file, "utf8");
}

function esmEntry(bundle, namedExports) {
    const named = namedExports.map((name) => "export const " + name + " = dragonBones." + name + ";").join("\n");
    return [
        'import * as PIXI from "pixi.js";',
        "",
        "if (!globalThis.PIXI) {",
        "    globalThis.PIXI = PIXI;",
        "}",
        "",
        "const dragonBones = (() => {",
        bundle,
        "return dragonBones;",
        "})();",
        "",
        named,
        "export { dragonBones };",
        "export default dragonBones;",
        "",
    ].join("\n");
}

function cjsEntry(bundle) {
    return [
        '"use strict";',
        'const PIXI = require("pixi.js");',
        "",
        "if (!globalThis.PIXI) {",
        "    globalThis.PIXI = PIXI;",
        "}",
        "",
        "const dragonBones = (() => {",
        bundle,
        "return dragonBones;",
        "})();",
        "",
        "module.exports = dragonBones;",
        "module.exports.default = dragonBones;",
        "module.exports.dragonBones = dragonBones;",
        "",
    ].join("\n");
}

const CLASS_EXPORTS = new Set([
    "PixiFactory", "PixiArmatureDisplay", "BaseFactory", "Armature",
    "Bone", "Slot", "Surface", "Animation", "AnimationState",
    "WorldClock", "DragonBones", "EventObject",
    "PixiParticleEmitter", "ParticleSimulation", "ParticleData",
    "ShapeData", "BaseObject",
]);

function typeEntry(declarations, namedExports) {
    const named = namedExports.map((name) =>
        "export declare const " + name + ": typeof dragonBones." + name + ";" +
        (CLASS_EXPORTS.has(name)
            ? "\nexport type " + name + " = dragonBones." + name + ";"
            : "")
    ).join("\n");
    return [
        'import type * as PIXI from "pixi.js";',
        "",
        declarations.replace(/^declare namespace dragonBones/m, "declare namespace dragonBones"),
        "",
        "declare const dragonBonesExport: typeof dragonBones;",
        named,
        "export { dragonBonesExport as dragonBones };",
        "export default dragonBonesExport;",
        "",
    ].join("\n");
}

function readme(pixiMajor) {
    return [
        "# @loongbones/pixi" + pixiMajor,
        "",
        "DragonBones / LoongBones 2D skeletal animation runtime for PixiJS " + pixiMajor + ".x.",
        "Includes Shape displays, Mask, Transform/Physics/Path constraints (with snap mode),",
        "independent timelines and binary (.dbbin) data support.",
        "",
        "## Install",
        "",
        "```bash",
        "npm install @loongbones/pixi" + pixiMajor + " pixi.js@^" + pixiMajor + ".0.0",
        "```",
        "",
        "## Usage",
        "",
        "Standard build (no particles):",
        "",
        "```js",
        'import { PixiFactory } from "@loongbones/pixi' + pixiMajor + '";',
        "",
        "const factory = PixiFactory.factory;",
        "factory.parseDragonBonesData(skeletonData);",
        "factory.parseTextureAtlasData(atlasData, texture);",
        'const armatureDisplay = factory.buildArmatureDisplay("armatureName");',
        "app.stage.addChild(armatureDisplay);",
        'armatureDisplay.animation.play("idle");',
        "```",
        "",
        "Full build (with the particle system):",
        "",
        "```js",
        'import { PixiFactory } from "@loongbones/pixi' + pixiMajor + '/full";',
        "```",
        "",
        "Standalone particle build (no skeletal animation; this is what",
        "the LoongBones editor previews particles with):",
        "",
        "```js",
        'import { PixiParticleEmitter } from "@loongbones/pixi' + pixiMajor + '/particle";',
        "",
        "const emitter = new PixiParticleEmitter(definition, {",
        "  textures: { fire_tex: texture },",
        "});",
        "app.stage.addChild(emitter);",
        "emitter.position.set(x, y);",
        "// every frame:",
        "emitter.update(dtSeconds);",
        "```",
        "",
        "The default export is the whole `dragonBones` namespace, matching the",
        "script-tag builds (`dragonBones.js` / `dragonBones.full.js`).",
        "",
        "## License",
        "",
        "MIT",
        "",
    ].join("\n");
}

function buildPackage(pixiMajor) {
    const srcDir = path.join(root, "Pixi", pixiMajor + ".x", "out");
    const outDir = path.join(root, "dist-npm", "pixi" + pixiMajor);
    const distDir = path.join(outDir, "dist");
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(distDir, { recursive: true });

    const variants = [
        { name: "index", bundle: "dragonBones.js", types: "dragonBones.d.ts", named: NAMED_EXPORTS },
        { name: "full", bundle: "dragonBones.full.js", types: "dragonBones.full.d.ts", named: FULL_NAMED_EXPORTS },
        { name: "particle", bundle: "dragonBones.particle.js", types: "dragonBones.particle.d.ts", named: PARTICLE_NAMED_EXPORTS },
    ];
    for (const variant of variants) {
        const bundle = readRequired(path.join(srcDir, variant.bundle));
        const declarations = readRequired(path.join(srcDir, variant.types));
        fs.writeFileSync(path.join(distDir, variant.name + ".mjs"), esmEntry(bundle, variant.named));
        fs.writeFileSync(path.join(distDir, variant.name + ".cjs"), cjsEntry(bundle));
        fs.writeFileSync(path.join(distDir, variant.name + ".d.ts"), typeEntry(declarations, variant.named));
    }

    const pkg = {
        name: "@loongbones/pixi" + pixiMajor,
        version: version,
        description:
            "DragonBones / LoongBones 2D skeletal animation runtime for PixiJS " + pixiMajor + ".x",
        license: "MIT",
        homepage: "https://www.loongbones.app",
        repository: {
            type: "git",
            url: "git+https://github.com/sucresk/DragonBonesJS.git",
        },
        keywords: ["dragonbones", "loongbones", "pixi", "pixijs", "skeletal", "animation", "2d"],
        main: "./dist/index.cjs",
        module: "./dist/index.mjs",
        types: "./dist/index.d.ts",
        exports: {
            ".": {
                types: "./dist/index.d.ts",
                import: "./dist/index.mjs",
                require: "./dist/index.cjs",
            },
            "./full": {
                types: "./dist/full.d.ts",
                import: "./dist/full.mjs",
                require: "./dist/full.cjs",
            },
            "./particle": {
                types: "./dist/particle.d.ts",
                import: "./dist/particle.mjs",
                require: "./dist/particle.cjs",
            },
            "./package.json": "./package.json",
        },
        files: ["dist", "README.md", "LICENSE"],
        sideEffects: ["./dist/index.mjs", "./dist/full.mjs", "./dist/particle.mjs", "./dist/index.cjs", "./dist/full.cjs", "./dist/particle.cjs"],
        peerDependencies: {
            "pixi.js": "^" + pixiMajor + ".0.0",
        },
        publishConfig: {
            access: "public",
        },
    };
    fs.writeFileSync(path.join(outDir, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
    fs.writeFileSync(path.join(outDir, "README.md"), readme(pixiMajor));
    fs.copyFileSync(path.join(root, "LICENSE"), path.join(outDir, "LICENSE"));
    console.log("packaged " + pkg.name + "@" + version + " -> " + path.relative(root, outDir));
}

buildPackage(7);
buildPackage(8);

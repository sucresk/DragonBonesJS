# npm packages: @loongbones/pixi7 and @loongbones/pixi8

The PixiJS runtimes are published as two npm packages, one per PixiJS
major version, so `peerDependencies` can pin `pixi.js ^7.0.0` or
`^8.0.0` and a mismatched install fails at install time.

Each package has two entries matching the dual builds:

- `@loongbones/pixi8` — standard build, no particles
- `@loongbones/pixi8/full` — full build, with the particle system

Both entries ship ESM (`import`), CJS (`require`) and TypeScript
declarations. The default export is the whole `dragonBones` namespace,
the same object the script-tag builds expose; common classes such as
`PixiFactory` are also named exports.

```js
import { PixiFactory } from "@loongbones/pixi8/full";

const factory = PixiFactory.factory;
factory.parseDragonBonesData(skeletonData);
factory.parseTextureAtlasData(atlasData, texture);
const armatureDisplay = factory.buildArmatureDisplay("armatureName");
app.stage.addChild(armatureDisplay);
armatureDisplay.animation.play("idle");
```

## How it is built

The runtime bundles are global-namespace scripts that read a global
`PIXI`. `scripts/package-npm.js` wraps each bundle in a thin entry that
imports `pixi.js`, exposes it as that global, evaluates the bundle in a
closure and re-exports the namespace. The core source is unchanged.

```bash
npm run build:pixi7 && npm run build:pixi7:full
npm run build:pixi8 && npm run build:pixi8:full
npm run package:npm            # assembles dist-npm/pixi7 and dist-npm/pixi8
node scripts/package-npm.js --version 6.1.0
```

Package versions track the runtime version. Publishing requires the
`@loongbones` npm organization and an account with 2FA:

```bash
cd dist-npm/pixi8 && npm publish
cd ../pixi7 && npm publish
```

The official `dragonbones-runtime` package is maintained by the
DragonBones team; if maintainer access is granted later, the same
entries can be published there as subpaths.

# DragonBones JavaScript / TypeScript Runtime
[中文 README](./README-zh_CN.md)
## [DragonBones common library](./DragonBones/)
## Highly suggest use [LoongBones](http://www.loongbones.app/) to create animation.

## Supported engines
* [Egret](http://www.egret.com/) - [How to use DragonBones in Egret](./Egret/)
* [PixiJS](http://www.pixijs.com/) - [How to use DragonBones in PixiJS](./Pixi/)
* [Phaser](https://phaser.io/) - [How to use DragonBones in Phaser](./Phaser/)
* [Hilo](http://hiloteam.github.io/) - [How to use DragonBones in Hilo](./Hilo/)
* [Cocos creator](http://www.cocos.com/) - [How to use DragonBones in Cocos creator](./Cocos/)

## Install via npm (PixiJS)

The PixiJS runtimes are published on npm, one package per PixiJS major
version. Each package ships a standard entry (no particles) and a `./full`
entry (with the particle system), with ESM, CJS and TypeScript declarations.

```bash
# PixiJS 8.x
npm install @loongbones/pixi8 pixi.js@^8.0.0
# PixiJS 7.x
npm install @loongbones/pixi7 pixi.js@^7.0.0
```

```js
import { PixiFactory } from "@loongbones/pixi8/full"; // or "@loongbones/pixi8"

const factory = PixiFactory.factory;
factory.parseDragonBonesData(skeletonData);
factory.parseTextureAtlasData(atlasData, texture);
const armatureDisplay = factory.buildArmatureDisplay("armatureName");
app.stage.addChild(armatureDisplay);
armatureDisplay.animation.play("idle");
```

See [docs/NPM_PACKAGES.md](./docs/NPM_PACKAGES.md) for details. Script-tag
builds (`dragonBones.js` / `dragonBones.full.js`) remain available from the
GitHub releases.

## To learn more about
* [DragonBones offical website](http://www.loongbones.app/)

## Online demos
[![PerformanceTest](https://dragonbones.github.io/demo/demos.jpg)](https://github.com/DragonBones/Demos)

Copyright (c) 2012-2025 The DragonBones team and other contributors.

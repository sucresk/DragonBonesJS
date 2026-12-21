# DragonBones JavaScript / TypeScript 运行时
[README in English](./README.md)
## [DragonBones 公共库](./DragonBones/)
## 强烈建议使用 [LoongBones](http://www.loongbones.com/) 制作动画。
## 强烈建议使用 [LoongBones] English:(http://www.loongbones.app/) 制作动画。

## 支持的引擎
* [Egret](http://www.egret.com/) - [如何在 Egret 中使用 DragonBones](./Egret/)
* [PixiJS](http://www.pixijs.com/) - [如何在 PixiJS 中使用 DragonBones](./Pixi/)
* [Phaser](https://phaser.io/) - [如何在 Phaser 中使用 DragonBones](./Phaser/)
* [Hilo](http://hiloteam.github.io/) - [如何在 Hilo 中使用 DragonBones](./Hilo/)
* [Cocos Creator](http://www.cocos.com/) - [如何在 Cocos Creator 中使用 DragonBones](./Cocos/) 

## 通过 npm 安装（PixiJS）

PixiJS 运行时已发布到 npm，按 PixiJS 大版本分两个包。每包包含标准版入口
（不含粒子）和 `./full` 完整版入口（含粒子系统），提供 ESM、CJS 与
TypeScript 类型声明。

```bash
# PixiJS 8.x
npm install @loongbones/pixi8 pixi.js@^8.0.0
# PixiJS 7.x
npm install @loongbones/pixi7 pixi.js@^7.0.0
```

```js
import { PixiFactory } from "@loongbones/pixi8/full"; // 或 "@loongbones/pixi8"

const factory = PixiFactory.factory;
factory.parseDragonBonesData(skeletonData);
factory.parseTextureAtlasData(atlasData, texture);
const armatureDisplay = factory.buildArmatureDisplay("armatureName");
app.stage.addChild(armatureDisplay);
armatureDisplay.animation.play("idle");
```

详情见 [docs/NPM_PACKAGES.md](./docs/NPM_PACKAGES.md)。脚本标签版
（`dragonBones.js` / `dragonBones.full.js`）仍可从 GitHub Releases 获取。

## 了解更多
* [DragonBones 官网](http://www.loongbones.com/)
* [Loongbones English](http://www.loongbones.app/)

## 在线示例
[![PerformanceTest](https://dragonbones.github.io/demo/demos.jpg)](https://github.com/DragonBones/Demos)

## 生成各引擎依赖的文件
执行 `npm install -g dragonbones-runtime` 在全局安装 `dragonbones-runtime`。  

然后执行 `dbr <engine-name>@<version>` 即可在执行命令的目录下的 `dragonbones-out` 目录下生成该引擎依赖的 `dragonbones` 文件(.js,.d.ts)，ex：  
Egret: `dbr egret@4.1.0`  
PixiJS: `dbr pixijs@4.6.2`  
Phaser: `dbr phaser@2.6.2` or `dbr phaser-ce@2.7.0`  
Hilo: `dbr hilo@1.1.6`

也可以配合 `-o` 指令，指定输出的目录（默认为 `dragonbones-out`），ex:  
`dbr egret@4.1.0 -o ./egret-db-out`  

其中 `phaser` 的下载来源于 `npm register`，可以使用 `-r` 指定 `register`，ex:  
`dbr phaser@2.6.2 -r taobao`（默认为：npm）  
可用的 `register` 如下：
```
npm - https://registry.npmjs.org/
taobao - https://registry.npm.taobao.org/
cnpm - http://r.cnpmjs.org/
```

Copyright (c) 2012-2025 The DragonBones team and other contributors.

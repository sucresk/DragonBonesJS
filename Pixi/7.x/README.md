## PixiJS 7.x runtime

功能与 Pixi 8.x runtime 一致：图片/网格/Shape/Mask/粒子、固定频率心跳、
旋转纹理修复。API 命名与 8.x 相同（`PixiFactory` 等），编辑器使用 Pixi 7
时用这一版。已按 pixi.js 7.4.x 验证。

双产物：

* `npm run build` → `out/dragonBones.js` 标准版，不含粒子模拟/渲染
  （带粒子数据不崩溃，粒子不显示）。
* `npm run build:full` → `out/dragonBones.full.js` 完整版，含粒子系统。
* `npm run build:all` 两个都构建。

## How to build
* Clone or download [DragonBonesJS](https://github.com/DragonBones/DragonBonesJS/).
* Install [Node.JS](https://nodejs.org/).
* Open `DragonBonesJS/Pixi/7.x/` in command.
* $ `npm install`
* $ `npm run build`

## Pixi declaration
`libs/pixi.js.d.ts` 是只覆盖本 runtime 所用 API 的最小 Pixi 7.x 类型声明
（构建用），不 vendor 官方全量声明。应用项目需要完整 PixiJS 类型时，
用官方 pixi.js 包自带类型。

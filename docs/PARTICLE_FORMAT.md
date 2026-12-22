# LoongBones 粒子格式 v1

粒子是插槽的一种显示类型（`type: "particle"`），挂在骨骼上发射。
编辑器预览与 runtime 使用同一份数据、同一套确定性模拟
（种子随机 + 1/60 固定子步），所见即所得。

## 数据结构：定义库 + 引用

粒子配置不写在插槽里。文件顶层 `particle` 数组是定义库，
一份配置存一份；插槽 display 只引用定义名并带少量实例覆盖。
与 Shape 定义库（顶层 `shape`）同构。

```json
{
  "name": "hero",
  "version": "6.0",
  "shape": [
    { "name": "star", "vertices": ["...贝塞尔点..."], "paths": ["..."] }
  ],
  "particle": [
    {
      "name": "fire",
      "version": 1,
      "emissionRate": 90,
      "lifetime": [0.4, 0.9],
      "speed": [60, 130],
      "angle": -90,
      "spread": 35,
      "emitter": { "shape": "circle", "radius": 14 },
      "gravity": [0, -40],
      "size": { "start": 42, "end": 6 },
      "color": { "start": "#ffd27a", "end": "#ff4d00", "alpha": [0.9, 0] },
      "blendMode": "add",
      "maxParticles": 500,
      "seed": 7,
      "prewarm": true,
      "appearance": { "type": "builtin", "name": "softCircle" }
    }
  ],
  "armature": [{
    "name": "hero",
    "bone": [{ "name": "root" }, { "name": "hand", "parent": "root" }],
    "slot": [{ "name": "fireSlot", "parent": "hand" }],
    "skin": [{ "name": "", "slot": [
      { "name": "fireSlot", "display": [
        { "name": "fire1", "type": "particle", "particle": "fire",
          "emissionScale": 1.5, "sizeScale": 0.8, "seedOffset": 7 }
      ] }
    ] }]
  }]
}
```

同一定义挂多个插槽只存一份配置；改定义，所有引用同步。
重名定义保留第一份并警告；引用找不到定义时警告并按空显示处理，不崩溃。

## 实例覆盖（display 上）

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `particle` | 必填 | 引用的粒子定义名 |
| `emissionScale` | 1 | 发射率倍率 |
| `sizeScale` | 1 | 粒子大小倍率 |
| `seedOffset` | 0 | 种子偏移，同定义多实例错开随机流 |
| `intensity` | 1 | 静态发射强度倍率 |

## 定义参数表

| 字段 | 默认 | 说明 |
| --- | --- | --- |
| `name` | 必填 | 定义名 |
| `version` | 1 | 格式版本，未知字段忽略，向后扩展 |
| `emissionRate` | 30 | 每秒发射数 |
| `burst` | 无 | `{ "count": 160, "interval": 0 }` 爆发；interval 为 0 只爆一次，>0 按间隔重复（loop 或 duration 内） |
| `duration` | 0 | 发射时长（秒）；`loop: false` 时到时停喷 |
| `loop` | true | 循环发射；false 为一次性，重新激活时按种子重启 |
| `prewarm` | false | 预热：激活时先模拟一个最大生命时长，火焰一打开就是满的 |
| `localSpace` | false | false 世界（骨架）空间模拟：发射点跟随骨骼，喷出后不被拖走；true 本地空间：粒子整体跟随插槽变换 |
| `lifetime` | [0.5, 1] | 生命区间（秒），也可写单个数 |
| `speed` | [50, 100] | 初速度区间（px/s），也可写单个数 |
| `angle` | -90 | 发射方向（度，y 向下坐标，-90 为向上），叠加骨骼旋转 |
| `spread` | 30 | 发射角度散布（度） |
| `emitter` | point | `{ "shape": "point" \| "circle" \| "box", "radius": r, "width": w, "height": h }` |
| `gravity` | [0, 0] | 重力加速度（px/s²），也可写 `{ "x": 0, "y": 260 }` |
| `drag` | 0 | 速度阻尼系数 |
| `size` | {16, 4} | `{ "start": 起始大小, "end": 结束大小 }`（px），生命内线性插值 |
| `sizeVariation` | 0 | 大小随机浮动比例（0~1） |
| `color` | 白→白 | `{ "start": "#ffd27a", "end": "#ff4d00", "alpha": [0.9, 0] }`，颜色作乘色，alpha 生命内插值 |
| `blendMode` | normal | `normal` / `add` / `screen` / `multiply` |
| `maxParticles` | 500 | 单发射器粒子上限（硬护栏，解析钳制 1~10000） |
| `seed` | 1 | 随机种子，同数据同种子同结果 |
| `rotationSpeed` | [0, 0] | 自转速度区间（度/秒） |
| `randomRotation` | false | 初始角度随机 |
| `appearance` | builtin softCircle | 见下 |

空间类参数（speed、gravity、size、emitter 尺寸）在解析时按文件
parse scale 缩放，与 Shape 顶点一致。

## 外观三选一 appearance

```json
"appearance": { "type": "texture", "name": "图集纹理名" }
"appearance": { "type": "shape", "shape": "star", "bake": true }
"appearance": { "type": "builtin", "name": "softCircle" }
```

- `texture`：骨骼图集里的纹理，和图片显示共用图集。
- `shape`：引用 Shape 定义库里的形状。`bake: true`（默认）加载时
  一次性烘焙成纹理，粒子走图片管线（ParticleContainer + 对象池）；
  `bake: false` 逐个矢量绘制（Graphics 池，上限 200 个，超出不画），
  适合需要极致清晰的少量粒子。Shape 本身的填充色再乘粒子颜色曲线。
- `builtin`：内置图形，`softCircle`（柔边圆，默认）、`spark`（星芒）、
  `ring`（圆环）、`square`（方块），不用美术资源。

## 时间轴控制

v1 不新增时间轴类型，复用现有机制：

- **开关**：显示时间轴（displayFrame）切到粒子显示开始喷，
  切走停喷，已喷出的粒子自然消亡（容器保留到最后一个粒子死亡）。
- **强度**：插槽颜色时间轴的 alpha 控制视觉强度；
  display 的 `intensity` 是静态发射强度；
  运行时 `slot.particleIntensity`（1 正常、0 停喷）可代码控制。
- `slot.resetParticle()` 下一次推进时按种子重启。

## 三产物打包

同一套源码，三个构建产物（Pixi 7 / 8 各一份，命令把 `pixi8`
换成 `pixi7`）：

| 产物 | 构建命令 | 内容 |
| --- | --- | --- |
| `dragonBones.js`（标准版） | `npm run build:pixi8` | 骨骼 runtime，不带粒子模拟/渲染；解析粒子定义与引用并跳过，不崩溃 |
| `dragonBones.full.js`（完整版） | `npm run build:pixi8:full` | 骨骼 runtime + 粒子模拟与渲染 |
| `dragonBones.particle.js`（独立粒子版） | `npm run build:pixi8:particle` | 只有粒子定义解析、模拟与渲染（约 6KB gzip），不含骨骼/动画/约束 |

编译期区分：粒子模拟（`DragonBones/src/dragonBones/particle/`）与
渲染（`Pixi/8.x/src/dragonBones/pixi/PixiParticleEmitter.ts`）是
独立文件，只出现在 `tsconfig.full.json` 与
`tsconfig.particle.json` 的 files 清单里；标准版只留极小桩
（`DisplayType.Particle`、数据模型、解析容错、
`Slot._updateParticle` 空钩子）。完整版的插槽粒子与独立版的
发射器共用同一个 `PixiParticleRenderer`，预览与播放不会分叉。

npm 入口对应为 `@loongbones/pixi8`、`@loongbones/pixi8/full`、
`@loongbones/pixi8/particle`（Pixi 7 同理）。

## 独立粒子发射器（编辑器预览）

编辑器只引独立粒子版，不需要整套骨骼 runtime：

```js
import { PixiParticleEmitter } from "@loongbones/pixi7/particle";

const emitter = new PixiParticleEmitter(definition, {
  textures: { fire_tex: texture },    // appearance.type = "texture" 时按名字给
  shapes: { star: shapeDefinition },  // appearance.type = "shape" 时给顶层 shape 定义 JSON
  emissionScale: 1, sizeScale: 1, seedOffset: 0, intensity: 1,
});
stage.addChild(emitter);
emitter.position.set(x, y);   // 位置/旋转/均匀缩放即发射变换
emitter.update(dt);           // 每帧调用，单位秒；或 autoUpdate: true 挂共享 ticker
```

- `definition` 就是导出文件顶层 `particle` 定义库里的那一份 JSON，
  字段一字不改；编辑的就是将来导出的那份数据。
- 参数面板拖动时 `emitter.setDefinition(def)` 热更新：活粒子继续飞
  并套用新重力/颜色/大小曲线，新粒子用新参数；
  `setDefinition(def, { restart: true })` 或 `emitter.restart()`
  按种子从头播（爆发类预览）。`play()` / `stop()` 开关发射，
  停喷后活粒子自然消亡，与时间轴切走显示一致。
- 实例覆盖是四个属性：`emissionScale` / `sizeScale` /
  `seedOffset`（下次重启生效）/ `intensity`，可直接绑定实例面板。
- `localSpace: false`（默认）发射点跟随容器、喷出的粒子留在父空间，
  与骨骼挂载效果一致；`true` 粒子整体跟随容器。
  容器变换假设均匀缩放、无 skew/pivot，与骨骼变换同口径。
- 纹理/Shape 资源变化时 `emitter.setResources(textures, shapes)`
  重新解析外观；找不到资源时警告并回退内置柔边圆，不崩溃。
- `emitter.aliveCount` 供面板显示粒子计数；`emitter.hash()`
  是确定性指纹，可与 runtime 同定义同变换对照验收。

旧引擎 runtime（Pixi 4/5、Cocos、Egret、Phaser、Hilo、ThreeJS）
冻结不改：遇到粒子数据解析不崩溃、不显示。

## 编辑器对接

1. 粒子是独立资产：编辑器里建定义、拖到任意插槽，参数面板改定义，
   所有引用同步；实例面板只暴露 emissionScale / sizeScale /
   seedOffset / intensity。
2. 预览用独立粒子版 `PixiParticleEmitter` 喂同一份定义即可与导出效果一致；
   确定性模拟保证同一时刻截图可复现（方便做验收图）。
3. 导出时只写定义库 + 引用，不要把配置展开进每个 display。
4. 导出带粒子的骨架时提示用户引完整版 `dragonBones.full.js`。

## v1 不做什么

子发射器、拖尾、噪声场、吸引子、溶解、外部粒子文件引用、
二进制 `.dbbin` 携带粒子（旧二进制照常播放）。
格式已留扩展位：未知字段忽略，`version` 递增时旧 runtime
按已知字段子集播放。

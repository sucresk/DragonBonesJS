# DragonBonesJS 项目结构与 TypeScript 升级说明

本文记录 2026-12-12 在 `master`（5.7.0）上做的第一阶段整理：统一 TypeScript 版本和编译配置，
为后续把 `6.0.2` 分支的新功能逐个移植到主分支铺路。本阶段**不合并 6.0.2、不删除任何引擎目录、
不移动文件、不改 `out/` 编译产物**。同日第二阶段（`fix/runtime-builds`）修复了旧 runtime 的
既有编译问题，见下方「阶段二」与验证表。

## 维护策略（2026-12-12 决定）

- **旧引擎 runtime 冻结维护（legacy）**：Pixi 4.x / 5.x、Cocos 1.x、Egret 4.x、
  Phaser 2.x / 3.x、Hilo 1.x、ThreeJS 等都太老了。这次只做最小修复到**能编译通过、能用即可**，
  不做深度重构、不补完整类型体系，后续不再更新这些老库。
- **新功能只加在核心 + 最新库**：核心 `DragonBones/` 和 Pixi 8.x / 7.x runtime 是活跃线
  （2026-12-12 新增 Pixi 7.x，编辑器使用 Pixi 7；7.x 与 8.x 同为现行 runtime，
  新功能双写、功能保持一致，含 Shape/Mask/粒子双产物）。**不要求旧引擎逐个适配**
  `_updateShape` / `_updateMask` 等新核心 API；如果核心演进导致某个 legacy runtime 编译不过，
  处理方式是让它停留在最后一个可编译版本（或从 `build:all` 移除），而不是为它适配新功能，
  更不能让 legacy 阻塞核心演进。
- **日常开发只看 core + pixi8 + pixi7**：`build:all` / `typecheck` 包含全部能通过的 runtime，
  用作改动核心共享文件时的回归检查；日常迭代跑 `build:core`、`build:pixi8`、`build:pixi7`
  （含各自 `:full` 完整版）。
- 各引擎 Demos 同属 legacy，不再投入修复（既有错误见下方验证表说明）。

## 当前结构的问题

- **多引擎目录平铺**：`DragonBones/`（核心）、`Pixi/{4.x,5.x,8.x}`、`Cocos/1.x`、`Egret/4.x`、
  `Phaser/{2.x,3.x}`、`Hilo/1.x`、`ThreeJS/Current` 并列在根目录，每个 runtime 又各带
  `package.json`、`tsconfig.json`、`tslint.json`、`libs/`、`out/`、`Demos/`，改一处配置要改十几处。
- **TypeScript 版本不一致**：核心和多数 runtime 是 `^2.4.2`，Pixi 5.x 是 `^3.3.4000`，
  只有 Pixi 8.x 是 `^5.8.3`；Demos 全部停在 2.x，装出来的 2.9.2 已解析不了现在的
  `@types/node` 等新版 `.d.ts`。
- **tsconfig 大量重复**：17 份 tsconfig 各抄一份 strict 相关选项，`lib` 还不一致。
  已知坑：`target: es6` 但 `lib` 只有 `es5` 时，`for...of` 数组会报
  `TS2488: Type 'X[]' must have a '[Symbol.iterator]()' method`（6.0.2 的 Pixi 7.x 就有 175 个这种错误）。
- **`files` 列表手工维护**：每个 runtime 的 tsconfig 用 `files` 逐个列核心源文件，
  核心新增文件（例如 6.0.2 的 `ShapeData.ts`）时，每个 runtime 都要手工补一行，漏补就编译缺类。
- **`out/` 编译产物入库**：`out/dragonBones.js`、`.d.ts`、`.min.js` 都提交在仓库里，
  合并时必然冲突（master 与 6.0.2 试合并有 105 个冲突，大半是产物和目录改名）。
  产物应该由构建生成，源码才是唯一事实来源。
- **`libs/` vendored `.d.ts`**：Pixi/Phaser 等引擎类型定义整份拷进仓库
  （`Phaser/3.x/types/phaser.d.ts` 约 4 MB），且 Pixi 4.x、Egret 4.x、Phaser 2.x、Hilo 1.x 的
  `libs/` 里只有 `.gitkeep`，tsconfig 的 `files` 却引用了不存在的 `libs/*.d.ts`，
  这几个 runtime 在干净检出下根本编译不了，要靠 `builds/` 旧工具链先下载补齐
  （阶段二已补最小声明文件修复，见下方）。
- **Demos 资源与代码混杂**：Cocos Demos 的 assets 约 19 MB；各 Demos 靠 `copyfiles`
  把 runtime 的 `out/` 拷进 `libs/dragonBones/` 才能编译，顺序错了就满屏
  `Cannot find namespace 'dragonBones'`。Demos 应该依赖已构建的 runtime 包，而不是拷贝产物。
- **`builds/` 旧工具链**：根目录 `builds/*.js` 是早年的构建/下载脚本，依赖
  `lodash@4.17.4`、`async@2.6.0`、`download@6.2.5` 等老版本，和各子项目的 npm scripts 功能重叠。
- **build 脚本用单个 `&`**：`tsc & uglifyjs ...` 在 Unix 下是后台并行，
  uglify 可能在 tsc 写完之前就读 `out/dragonBones.js`，结果不确定；Windows cmd 下语义又不同。

## 本次已做的整理（chore/typescript-upgrade）

1. **统一 TypeScript 到 `^5.8.3`**：所有 `package.json`（含根目录和全部 Demos），
   与 6.0.2 分支和现有 Pixi 8.x 一致。`@types/three` 等其他依赖未动。
2. **build 脚本 `&` 改 `&&`**：保证 tsc 成功后才跑 uglify / modify / copyfiles，顺序确定，
   Windows 与 Unix 语义一致。`start` 脚本最后的 `anywhere` 静态服务器仍在最后一步阻塞运行，行为不变。
3. **新增根目录 `tsconfig.base.json`**，抽取重复的 compilerOptions：
   `target: es5`、`lib: [es5, dom, es2015.promise, es2015.iterable]`（补齐 iterable，
   修 `for...of` 的 TS2488）、`declaration`、`stripInternal`、`alwaysStrict`、
   `noImplicitAny`、`noImplicitThis`、`noUnusedLocals`、`noUnusedParameters`、
   `strictNullChecks`、`experimentalDecorators`、`allowSyntheticDefaultImports`、
   `forceConsistentCasingInFileNames`，以及新增的：
   - `skipLibCheck: true`：vendored 的老 `.d.ts`（Pixi、Phaser、Cocos creator 等）
     不应因为新版 TS 更严格的 lib 检查而挡住业务代码编译；代价是 `.d.ts` 本身的错误不再报告，
     这是当前阶段的合理取舍，物理迁移到 npm 类型包后再评估关闭。
   - `types: []`：禁止自动引入 `node_modules/@types/*`。Demos 升级 TS 后，
     传递依赖带进来的新版 `@types/node` 会污染全局类型并让旧 TS 直接语法报错；
     本仓库代码是浏览器/引擎全局命名空间风格，不依赖 Node 类型。
     ThreeJS 的 `@types/three` 是在 `files` 里显式引用的，不受影响。
4. **17 份子 tsconfig 改为 `extends` 根 base**（按目录深度算相对路径），
   只保留各自差异：`target`（Pixi 8.x/Demos 8.x 为 es6）、`module`、`lib` 差异、
   `outFile`/`outDir`、`sourceMap`、`declaration: false`（Demos），
   以及原配置里本来就关掉的严格选项（例如 Phaser 3.x 的 `noImplicitAny: false`、
   各 Demos 的 `strictNullChecks: false`）——保持原有严格程度，不借升级偷偷改语义。
   已删除过时的 `"watch": false`。
5. **根 `package.json` 增加统一 scripts**（在根目录 `npm install` 后可用）：
   `build:core`、`build:pixi8`、`build:pixi5`、`build:pixi4`、`build:cocos`、`build:egret`、
   `build:phaser`（3.x）、`build:phaser2`、`build:hilo`、`build:three`，均为
   `npm --prefix <dir> run build`；阶段二修复后 `typecheck` 与 `build:all` 包含全部
   10 个 runtime（core、pixi8、pixi5、pixi4、cocos、egret、phaser、phaser2、hilo、three），
   日常开发只看 core + pixi8，`build:all` 作回归检查用（见维护策略）。
6. **未引入 npm workspaces**：当前各子项目有同名包（两个 `dragonbones-pixi`、
   两个 `dragonbones-phaser`、多个 demos 同名），且依赖各自 `node_modules` 里的
   `@types/three` 等，workspaces 的 hoisting 会改变解析结果、可能直接破坏现有安装。
   等物理迁移到 `packages/` 并改唯一包名时再引入。
7. **`.gitignore` 只新增**：`.DS_Store`、`.idea/`、`.vscode/`、`*.tsbuildinfo`、`coverage/`、`.npm/`
   （`node_modules/` 原本已有）。

## 阶段二已做的修复（fix/runtime-builds）

按维护策略，旧 runtime 只做最小修复到能编译，不补完整类型体系：

1. **补齐缺失的 `libs/*.d.ts`**：Pixi 4.x、Egret 4.x、Phaser 2.x、Hilo 1.x 的 `libs/`
   原本只有 `.gitkeep`。仓库内没有现成的对应类型文件可复用（Pixi 5.x 的 legacy 声明与
   4.x API 不完全一致），因此各手写一份**最小声明文件**，只覆盖该 runtime 源码实际用到的 API，
   文件头注明了这一取舍。Phaser 2.x 的声明同时包含其内置的旧 `PIXI` 命名空间；
   Egret 的声明包含批渲染依赖的 `egret.sys` 渲染节点内部 API。
2. **Phaser 3.x 的 24 个类型错误**：
   - `types/phaser-plugin.d.ts` 原本没被 tsconfig 引用，现已加入 `files`；并在其中补
     全局别名 `type XHRSettingsObject = Phaser.Types.Loader.XHRSettingsObject`
     （源码用的是裸名，新版 Phaser 类型只暴露全名）和 `Phaser.Scene` 接口扩展
     `dragonbone: DragonBonesScenePlugin`（插件安装在每个 scene 上）。
   - 两处类型层面的源码最小修正（运行时逻辑不变）：`util/TransformMatrix.ts` 给
     vendored phaser.d.ts 里只标为 `object` 的 `decomposedMatrix` 定义了
     `DecomposedMatrix` 接口并局部引用；`display/Slot.ts` 普通贴图分支把
     `_renderDisplay` 收窄为 `SlotImage | SlotSprite`（`SlotMesh` 在 Phaser 类型里
     没有 `setDisplayOrigin`）。
3. **根 `package.json`**：`build:all` 与 `typecheck` 扩到全部 10 个 runtime。
4. 未改任何 runtime 运行时逻辑，未改 `out/` 产物，未引入新依赖
   （ThreeJS 验证时临时装的 `@types/three` 未提交）。

## 验证结果（TypeScript 5.8.3，产物写 /tmp，未改 out/）

阶段二修复后，10 个 runtime 全部编译通过（`tsc -p <dir> --outFile /tmp/...`，exit 0）：

| Runtime | 结果 | 说明 |
|---|---|---|
| DragonBones（核心） | ✅ 0 错误 | 活跃线 |
| Pixi/8.x | ✅ 0 错误 | 活跃线（最新库） |
| Pixi/5.x | ✅ 0 错误 | legacy 冻结 |
| Pixi/4.x | ✅ 0 错误 | legacy 冻结；阶段二补最小 `libs/pixi.js.d.ts` |
| Cocos/1.x | ✅ 0 错误 | legacy 冻结 |
| Egret/4.x | ✅ 0 错误 | legacy 冻结；阶段二补最小 `libs/egret.d.ts` |
| Phaser/3.x | ✅ 0 错误 | legacy 冻结；阶段二修 24 个类型错误（见上） |
| Phaser/2.x | ✅ 0 错误 | legacy 冻结；阶段二补最小 `libs/phaser.d.ts` |
| Hilo/1.x | ✅ 0 错误 | legacy 冻结；阶段二补最小 `libs/hilo.d.ts` |
| ThreeJS/Current | ✅ 0 错误 | legacy 冻结；需先在该目录 `npm install` 装 `@types/three`（tsconfig 的 files 引用它） |

Demos（`tsc --noEmit`）：Cocos/Demos ✅；其余 Demos 均有既有错误，
主要是 `libs/dragonBones/` 里没有拷贝进来的 `.d.ts`（Pixi Demos 4.x 245 个、Hilo Demos 69 个、
Egret Demos 324 个 `Cannot find name 'egret'` 等）、Pixi Demos 8.x 的
`PixiArmatureDisplay` 类型缺 `x/y/on`（170 个）、ThreeJS Demos 缺 `THREE` 全局类型（23 个）、
Phaser Demos 的 `Scene.dragonbone`（9 个）。这些都不是 TS 升级引入的，
而是 Demos 依赖拷贝产物和全局类型、且长期没人跑通的现状；本次只保证 Demos 的 TS 版本和配置跟上，
不再被 `@types/node` 污染挡住。按维护策略 Demos 同属 legacy，阶段二未投入修复，
遗留错误如上，不影响 runtime 本体编译。

## 建议的目标结构（后续阶段，不在本次做）

```text
packages/
  core/            # 原 DragonBones/，唯一核心，包名 dragonbones-core
  pixi/            # 最新 Pixi 8.x runtime，唯一活跃的引擎适配
examples/          # Pixi 8.x 示例，依赖 packages 的构建产物，不再 copyfiles
tools/             # 原 builds/，或直接删除、由根 scripts + CI 取代
docs/
tsconfig.base.json
package.json       # workspaces: ["packages/*", "examples/*"]
# legacy 目录（Pixi 4.x/5.x、Cocos、Egret、Phaser、Hilo、ThreeJS 及各 Demos）
# 原地冻结，不迁移、不更新；确认无人使用后再整体删除。
```

配套原则：

- 每个包唯一包名，引入 npm workspaces，根目录一份 lockfile、一份 TypeScript。
- `out/` 改为 `dist/` 且不入库，发布时由 CI 构建；`.d.ts` 由 tsc 生成，不再手工拷贝。
- 活跃线（core + Pixi 8.x）的引擎类型改用 npm 包（`pixi.js` 等），删掉 vendored `libs/*.d.ts`；
  legacy 目录的类型声明原样冻结，不再维护。
- 核心源文件清单改用 `include: ["src"]` + 入口 `index.ts` 的模块化导出，
  逐步告别全局命名空间 + `outFile` + 手工 `files` 列表；这一步要和 6.0.2 功能移植配合，
  避免两次大改同一批文件。
- `tslint.json` 已过时（TSLint 早已停止维护），迁移时换 ESLint 或先只保留 tsc 检查。

## 分阶段迁移路线

1. **阶段一（已完成）**：配置统一——TS 版本、tsconfig.base、根 scripts、本文档。不动目录、不动源码。
2. **阶段二（已完成，`fix/runtime-builds`）**：修既有编译问题——补齐 Pixi 4.x / Egret /
   Phaser 2.x / Hilo 的最小 `libs/*.d.ts`，修 Phaser 3.x 的 24 个类型错误，
   10 个 runtime 全部可编译，`build:all` 覆盖全部。引擎去留已决策：旧引擎 legacy 冻结，
   新功能只加核心 + Pixi 8.x（见维护策略）。
3. **阶段三**：活跃线物理迁移到 `packages/` + workspaces + `dist/` 不入库；
   legacy 目录原地冻结、不迁移。这一步涉及大量文件移动和删除，
   需要能完整 push 的通道（本地 git push），不要用只支持新增/修改的 snapshot 推送硬做。
4. **阶段四（已完成）**：把 6.0.2 新功能逐个移植到主分支，**只面向核心 + Pixi 8.x**，
   每个功能一个 PR、带验证：
   ✅ 独立时间轴循环/缩放/偏移（`feat/independent-timeline`）→
   ✅ Shape 显示与动画（`feat/shape-display`）→
   ✅ Path 约束与动画（`feat/path-constraint`）→
   ✅ Transform 约束（`feat/transform-constraint`）→
   ✅ Physics 约束（含风扰动、重力，`feat/physics-constraint`）→
   ✅ Mask 方向与更新顺序（`feat/mask`）→
   ✅ 固定频率心跳（`feat/fixed-timestep`）→
   ✅ 收尾小修复 pivot / dispose / fadeIn（`fix/pivot-dispose-fadein`）。
   至此 6.0.2 的实质功能已全部移植（剩余差异见文末清单）。

### 独立时间轴（已移植）

6.0 数据可在骨骼/插槽的动画时间轴上加 `timelineConfig`，按帧类型 key 配置
该时间轴自己的循环、缩放和偏移，时间轴长度（各帧 `duration` 之和）可以和
动画总长度不一致：

```json
"bone": [{
  "name": "bullet",
  "translateFrame": [{ "duration": 4, "x": 0 }, { "duration": 4, "x": 40 }, { "duration": 0, "x": 80 }],
  "timelineConfig": { "translateFrame": { "scale": 2, "offset": 6, "loop": true } }
}]
```

语义：`scale` 是直接速度倍率（2 = 两倍速），`offset` 是帧数偏移，
`loop: true` 时在该时间轴自身长度内取模循环，`loop: false`（默认）时
超出自身长度停在最后一帧、小于 0 停在第一帧。主（事件）时间轴不受影响，
仍决定动画总时长与循环次数。没有 `timelineConfig` 的旧数据行为与 5.7 完全一致，
旧的骨骼 `scale`/`offset` 语义也保留；二进制 `.dbbin` 布局未改动
（新配置存放在 `TimelineData` 对象字段上），旧二进制数据照常播放。
与 6.0.2 原实现的差异：原实现改了 `BinaryOffset` 布局导致旧二进制不兼容、
且无配置的短时间轴也会被钳制；移植版只在有 `timelineConfig` 时启用独立
时间轴，保证旧数据兼容。
   注意：6.0 核心在 `Slot` 上新增了抽象方法 `_updateShape`、`_updateMask`，
   `Slot.init` 也多了 `shapeDisplay` 参数；只有 Pixi 8.x runtime 需要适配这些，
   legacy 引擎不逐个适配——这正是 6.0.2 删掉其他引擎的原因，也是冻结策略的依据。
   移植涉及核心 API 变更时，legacy runtime 若编译不过，按维护策略停留在最后可编译版本，
   不阻塞移植。

### Shape 显示与动画（已移植）

6.0 数据的插槽显示可以是 `type: "shape"` 的矢量形状，不依赖贴图。
形状由贝塞尔点和路径组成：每个贝塞尔点占 6 个数
`[c0.x, c0.y, p.x, p.y, c1.x, c1.y]`（锚点前的控制点、锚点、锚点后的控制点），
`paths` 按索引引用贝塞尔点，每条路径带自己的填充与描边样式：

形状定义放在骨架文件顶层的 Shape 定义库里存一份，插槽显示只引用
定义名并带少量实例覆盖，同一形状挂多个插槽不重复存数据、改定义
所有引用同步。编辑器应只导出这种新格式：

```json
{
  "shape": [{
    "name": "star",
    "vertices": [-10, 0, 0, 0, 10, 0, 10, 20, 20, 20, 30, 20],
    "paths": [{
      "indexes": [0, 1, 0],
      "style": {
        "fill": { "color": 16711680, "opacity": 0.5 },
        "stroke": { "color": 65280, "opacity": 1, "width": 2 }
      }
    }]
  }],
  "armature": [{ "skin": [{ "slot": [{
    "name": "s",
    "display": [{
      "name": "shape1", "type": "shape", "shape": "star",
      "color": 16711680, "opacity": 0.8
    }]
  }] }] }]
}
```

实例覆盖只有两个：`color` 是乘色（0xRRGGBB 数字，也接受
`"#RRGGBB"`），对填充和描边颜色逐通道相乘；`opacity` 是透明度
倍率。覆盖在渲染时应用，不修改共享定义。定义只解析一份共享
`ShapeData`，每个实例的 geometry（权重、pose、形变身份）仍是
独立的。引用找不到定义时警告并按空显示处理，不崩溃。

旧的内嵌格式只读兼容：`display.shape` 是
`{ "vertices": [...], "paths": [...] }` 对象时按原方式解析，
行为与改造前一致；是字符串时查定义库。

动画里加 `shape` 时间轴即可驱动形状顶点形变（与 mesh 的 FFD 同构，
帧的 `vertices` 是相对基础顶点的偏移，支持 `offset` 稀疏写法）：

```json
"shape": [{
  "name": "shape1", "slot": "s",
  "frame": [
    { "duration": 12, "tweenEasing": 0, "vertices": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { "duration": 12, "vertices": [0, 0, 0, 0, 0, 0, 0, 0, 10, 5, 0, 0] }
  ]
}]
```

Shape 支持 skinned（权重和 pose 继续留在 display 实例上，定义库只存
顶点、路径和样式；显示上带 `weights`/`slotPose`/`bonePose`，权重按
贝塞尔点展开后的每个顶点计算，和 mesh 的 rigging 一致），此时顶点在
骨架空间解析、显示对象变换为单位变换；不带权重时形状跟随插槽变换。

适配决策：核心 `Slot._updateShape` 是带默认空实现的可选钩子，不是
6.0.2 的抽象方法，`Slot.init` 的 `shapeDisplay` 参数可选——legacy
runtime 不用改代码、照常编译，只是不绘制 Shape；只有 Pixi 8.x 的
`PixiSlot` 覆盖 `_updateShape`，用 `PIXI.Graphics` 的
`moveTo`/`bezierCurveTo`/`fill`/`stroke` 绘制。Mask 后续已单独移植
（见下文 Mask 一节），Shape 显示也可以作遮罩。与 6.0.2 原实现的差异：修复了非 skinned 时形状
顶点被解析器和 Pixi 各缩放一次的双重缩放；pose 时间轴按几何
offset 判断且 Shape 与 Deform 互斥（原实现用未赋值的
`ShapeData.offset` 判断、还会同时建 Deform pose 时间轴）。
二进制 `.dbbin` 暂不支持携带 Shape 数据，旧二进制照常播放。

### Path 约束与动画（已移植）

基础 Path 约束在 5.7 已有（插槽显示 `type: "path"` 是贝塞尔路径，
每个路径点占 3 个顶点 `[inControl, anchor, outControl]`，`lengths` 是
各段曲线的累计长度，约束把一串骨骼沿路径排布）。本次移植 6.0.2 的
增强：约束动画、路径形变动画、position 超出 0–1、贴合模式、绑骨路径。

约束数据（骨架顶层 `path` 数组）新增字段，旧字段仍兼容：

```json
"path": [{
  "name": "pc", "target": "pathSlot", "targetDisplay": "path1",
  "bones": ["b1", "b2"],
  "positionMode": "percent", "spacingMode": "percent", "rotateMode": "snip",
  "position": 0.25, "spacing": 10, "rotateOffset": 0,
  "rotateWeight": 1, "xWeight": 1, "yWeight": 1
}]
```

语义与模式：

- `positionMode: "percent"` 时 `position` 是路径总长比例（0–1），
  `"fixed"` 时是距离；两种模式下 position 都可以超出范围，骨骼沿
  路径端点切线方向外推（闭合路径 `closed: true` 则取模回绕）。
- `spacingMode: "length"` 间距 = 骨骼长度 + `spacing`；
  `"fixed"` 间距 = `spacing` 距离；`"percent"` 间距是路径总长比例，
  6.0 数据写百分比数（`10` = 10%）、旧数据写小数（`0.1`），
  大于 1 的值按百分比数读。第一根骨骼始终落在 position 处，
  spacing 是相邻骨骼之间的距离。
- `rotateMode: "tangent"` 骨骼朝向路径切线；`"chain"` 朝向下一个
  采样点；`"chainScale"` 在 chain 基础上缩放骨骼贴合采样点；
  `"snip"`/`"snap"`（LoongBones 自创模式，rotateMode=3）首尾点都在
  曲线上、尾点在头点沿曲线一个骨长处，只控制旋转、骨骼不缩放，
  spacing 变大时骨骼一节节拉开距离。
  `rotateOffset` 是附加旋转角度（度）。
- 权重从旧的 `rotateMix`/`translateMix` 拆成
  `rotateWeight`/`xWeight`/`yWeight`，解析时旧字段作 fallback，
  运行时旧字段保留为别名并保持同步。
- `constantSpeed: true` 的路径按采样弧长表匀速映射距离；
  否则段内 t 线性（经典非匀速行为）。曲线长度按当前全局顶点实测，
  不信任导出 `lengths`（闭合路径导出值可与顶点弧长不一致，
  且不反映形变与父级缩放）。

动画新增三条约束时间轴（动画顶层 `path` 数组，帧 `value` 补间）与
路径形变时间轴（复用 `shape` 段，指向 Path 显示时即为路径形变，
帧 `vertices` 是相对基础顶点的偏移，与 mesh FFD 同构）：

```json
"animation": [{
  "duration": 24, "name": "idle",
  "path": [{
    "name": "pc",
    "position": [{ "duration": 12, "tweenEasing": 0, "value": 0 }, { "duration": 12, "value": 1 }],
    "spacing": [{ "duration": 12, "tweenEasing": 0, "value": 0 }, { "duration": 12, "value": 100 }],
    "weight": [{ "duration": 12, "tweenEasing": 0, "value": [1, 1, 1] }, { "duration": 12, "value": [0, 0, 0] }]
  }],
  "shape": [{
    "name": "path1", "slot": "pathSlot",
    "frame": [
      { "duration": 12, "tweenEasing": 0, "vertices": [0, 0, 0, 0, 0, 0] },
      { "duration": 12, "vertices": [0, 0, 0, 40, 0, 0] }
    ]
  }]
}]
```

路径显示带 `weights`/`slotPose`/`bonePose` 时是绑骨（skinned）路径，
路径点跟随 rigging 骨骼，形变帧按骨骼影响存储；不带权重时路径点
跟随路径插槽的父骨骼。骨骼排序已考虑 Path 依赖：受约束骨骼排在
路径父骨骼（未绑骨）或全部 rigging 骨骼（绑骨）之后求解。
运行时可用 `armature.getPathConstraints()` 拿到约束，直接改
`position`/`spacing`/权重后调用 `invalidUpdate()` 生效。
Pixi 8.x 无需渲染代码，Path 是纯核心计算；legacy runtime 不改代码
即可编译，核心求解对所有引擎一致生效。

与 6.0.2 原实现的差异（均为修 bug）：贴合模式解析原写
`case RotateMode.Snip:`（数字）匹配字符串永远不命中、求解器也未处理，
移植版接受 `"snip"`/`"snap"`/`"fit"`/`3` 并按 snap 语义求解
（首尾点在曲线上、只控旋转不缩放，2026-12-21 苏总确认）；
position 超出末端的外推原符号错误且会落入贝塞尔求值被覆盖；
切线在 t=0/1 原返回 0 角度；未绑骨路径顶点循环只填一半；
路径形变值已被时间轴缩放、原未绑骨分支又乘一次 scale；
spacing 百分比原让 fixed 模式间距残留旧值；无约束时间轴的动画
原会给 Path 约束建 IK pose 时间轴写错字段，移植版建 Path pose
时间轴恢复 position/spacing/权重；骨骼排序加了循环依赖防死循环。
二进制 `.dbbin` 暂不支持携带新的 Path 动画/权重字段，旧二进制照常播放。

### Transform 约束（已移植）

让一根或多根骨骼按权重跟随目标骨骼的平移/旋转/缩放。约束数据在
骨架顶层 `transform` 数组：

```json
"transform": [{
  "name": "tc", "target": "targetBone", "bones": ["bone1", "bone2"],
  "rotateWeight": 1, "scaleWeight": 0.5, "translateWeight": 1,
  "local": false, "relative": false,
  "offset": { "x": 10, "y": 0, "skX": 30, "scX": 0.5, "scY": 0 }
}]
```

语义：

- `bones` 里每根骨骼各建一个运行时约束实例（共享同一份数据与
  名字），`armature.getTransformConstraints()` 可拿到全部实例。
- 世界模式（`local: false`，默认）：受约束骨骼的全局变换按权重向
  目标骨骼的全局变换混合；`offset.x/y` 在目标空间内（会被目标的
  旋转/缩放变换），`offset.skX` 是附加旋转（度，也接受
  `rotate`/`skY` 写法），`offset.scX/scY` 是附加缩放量。
- 本地模式（`local: true`）：改用目标骨骼在其父骨骼空间的本地
  变换值（位置/旋转/缩放）混合进受约束骨骼的全局变换，
  `offset` 直接相加。这是 6.0.2 的本地模式语义。
- 权重为 0 的通道不跟随；没有剪切（shear）权重，受约束骨骼
  原有剪切保留。`relative` 字段照常解析，但 6.0.2 求解器未使用，
  移植版同样不生效，待编辑器语义确认后再实现。
- 求解顺序：骨骼排序保证目标骨骼先于受约束骨骼求解（链式
  Transform 约束也成立）；同一根骨骼上 Transform 先于 IK/Path
  求解（6.0.2 的顺序）。部分权重只在骨骼或目标变换重算的帧
  混合一次，空闲帧不重复混合、不会向目标爬行。

动画可驱动权重（6.0.2 本身没有这条时间轴，移植版按 Path 权重
时间轴的同构格式新增，编辑器导出格式待确认）：动画顶层
`transform` 数组，`weight` 帧 `value` 为
`[rotateWeight, scaleWeight, translateWeight]`；没有该时间轴的
动画会用 pose 时间轴把权重恢复为约束数据值。

```json
"animation": [{
  "duration": 24, "name": "idle",
  "transform": [{
    "name": "tc",
    "weight": [
      { "duration": 12, "tweenEasing": 0, "value": [0, 0, 0] },
      { "duration": 12, "value": [1, 1, 1] }
    ]
  }]
}]
```

Pixi 8.x 无需渲染代码，Transform 是纯核心计算；legacy runtime
不改代码即可编译，核心求解对所有引擎一致生效。

与 6.0.2 原实现的差异：原实现不把约束注册进骨架约束列表、
靠 `Bone` 上的单引用驱动（同一骨骼多个 Transform 约束会互相
覆盖、约束不进 pose 时间轴、对象池不回收），移植版接入标准
约束流程；原实现缺 `offset` 时解析崩溃，移植版缺省为 0；
原实现 `offset` 旋转只读 `skX`，移植版兼容 `rotate`/`skY`；
原实现旋转混合走线性插值（跨 ±180° 会绕远路），移植版走
最短弧；原实现部分权重在空闲帧重复混合向目标爬行，移植版
用 dirty 门控并在混合前重置为未约束姿态。二进制 `.dbbin`
暂不支持携带 Transform 约束，旧二进制照常播放。

### Physics 约束（已移植）

给一根骨骼加弹簧物理：骨骼移动的惯性加上风力/重力，按固定物理
帧率积分出偏移，再叠加到骨骼全局变换上，适合头发、裙摆、飘带
这类跟随摆动。约束数据在骨架顶层 `physics` 数组：

```json
"physics": [{
  "name": "hairPhysics", "bone": "hair",
  "x": 1, "y": 1, "rotate": 1, "scX": 0, "shearX": 0,
  "limit": 50, "fps": 60, "inertia": 1, "strength": 50,
  "damping": 0.1, "mass": 1, "wind": 0, "windDisturbance": 0.5,
  "gravity": 1, "weight": 1
}]
```

语义：

- `bone` 是受约束骨骼（一根骨骼一个 Physics 约束，6.0.2 语义），
  `armature.getPhysicsConstraints()` 可拿到全部实例。
- `x`/`y`/`rotate`/`scX`/`shearX` 是通道权重（> 0 才启用该通道），
  最终偏移再乘总权重 `weight`；`limit` 是 x/y 偏移上限（也是惯性
  单帧增量上限），x/y 通道需要 `limit > 0` 才有偏移。
- `inertia` 是骨骼移动带来的惯性拖拽强度，`strength` 是回正弹簧
  强度，`damping` 是每物理子步的速度衰减比例，`mass` 是质量
  （力除以质量），`wind` 是水平风力，`windDisturbance` 是风扰动
  幅度，`gravity` 是重力。风力/重力按 100 单位参考骨架标定
  （6.0.2 重力修复后的口径），x/y 平衡偏移约为
  `wind * 100 / strength`、`gravity * 100 / strength`。
- 时间步：求解器用约束自己的 `fps` 做固定子步，从 WorldClock
  时间累加推进，所以骨架必须挂在 WorldClock 上驱动
  （`armature.clock = clock` 后 `clock.advanceTime(dt)`）；没有
  时钟时物理不运行（6.0.2 同样如此），手动
  `armature.advanceTime(dt)` 不会推进物理。固定频率心跳模式已
  移植（见下文），开启后时钟按固定步长推进，物理摆动在不同
  渲染帧率下一致；不开启时渲染帧率变化会让子步数随累加时间
  变化，平衡位置一致、摆动相位有细微差别。单帧时间间隔钳制
  在 0.25 秒内，切后台
  回来不会一次跑完积压的子步。
- 求解顺序：同一根骨骼上 Physics 最后求解（在 Transform/IK/Path
  之后，6.0.2 的顺序）；子骨骼跟随物理偏移后的父骨骼。模拟
  静止后约束会休眠，骨骼变换重算或 `invalidUpdate()` 时唤醒；
  代码里可调 `constraint.reset()` 重置模拟。
- 动画可驱动权重（6.0.2 本身没有这条时间轴，移植版按 Path/
  Transform 权重时间轴的同构格式新增，编辑器导出格式待确认）：
  动画顶层 `physics` 数组，`weight` 帧 `value` 为 `[weight]`；
  没有该时间轴的动画会用 pose 时间轴把权重恢复为约束数据值。

Pixi 8.x 无需渲染代码，Physics 是纯核心计算；legacy runtime
不改代码即可编译，核心求解对所有引擎一致生效。

与 6.0.2 原实现的差异：原实现不把约束注册进骨架约束列表、靠
`Bone` 单引用在骨骼更新末尾驱动（约束不进 pose 时间轴、对象池
不回收），移植版接入标准约束流程并保证同骨骼最后求解；风扰动
原用 `Math.random()`，移植版用按约束名播种的确定性 LCG，同一
数据每次运行扰动序列一致；原实现长帧间隔会累积出无界子步
（切后台回来可能卡死），移植版钳制单帧 0.25 秒、子步上限 120；
原实现 `fps` 缺失默认 1（物理几乎冻结）、`mass <= 0` 时质量倒数
为无穷大把偏移毒成 NaN、`damping` 超出 [0, 1] 时速度乘子为负
或放大，移植版分别默认 60、力响应为 0、钳制阻尼；重力/风扰动
的符号修复（`da992dc`、`9cf06b7`、`cf46072`）已包含。二进制
`.dbbin` 暂不支持携带 Physics 约束，旧二进制照常播放。

### Mask（已移植）

6.0 数据的插槽显示可以作遮罩，遮住相邻的若干个插槽显示。
遮罩配置写在显示上（图片、Shape 等任意显示类型都可解析，
6.0.2 编辑器只在图片和 Shape 上导出）：

```json
"display": [{
  "name": "maskImg", "mask": true, "maskUp": true, "maskRange": 2
}]
```

语义：`mask: true` 表示该显示是遮罩；`maskRange` 是遮住的相邻
插槽数量；`maskUp: true` 遮显示顺序上排在它后面的 `maskRange`
个插槽，`maskUp: false`（默认）遮排在它前面的。范围按骨架
显示列表（zOrder 排序后）的相邻位置计算，超出两端的部分忽略；
多个遮罩重叠时，显示顺序靠后的遮罩生效。没有单独的遮罩动画
时间轴，遮罩的开关和切换靠帧动画切 `displayIndex`（切到带
`mask` 的显示即开启、切走或切到 -1 即解除），zOrder 动画改变
显示顺序后遮罩范围会自动按新顺序重算。

适配决策：核心 `Slot._updateMask` 是带默认空实现的可选钩子，
不是 6.0.2 的抽象方法，legacy runtime 不改代码、照常编译，
只是不遮罩；只有 Pixi 8.x 的 `PixiSlot` 覆盖它，把遮罩显示
赋给相邻显示对象的 Pixi `mask` 属性。更新顺序按 6.0.2 的修复
（`e89c5ba`）：骨架等所有插槽更新完、显示顺序确定后才统一
应用遮罩。图片遮罩会先烘焙成白色剪影纹理（RGB 强制为白、
只保留 alpha 形状，6.0.2 行为），烘焙需要渲染器，构建骨架前
先给工厂注入应用：`factory.pixiApp = app`；没注入时遮罩照常
生效，只是图片不烘焙、遮罩效果可能受原图颜色影响。Shape
遮罩直接用 `PIXI.Graphics` 作遮罩，不需要烘焙。

与 6.0.2 原实现的差异：原实现只对开启中的遮罩调用
`_updateMask`，遮罩切走或关闭后之前被遮的显示不会解除，
移植版在遮罩状态变化时统一重算、关闭时清除并恢复原纹理；
原实现每次切帧都重新烘焙遮罩纹理且不释放，移植版按源纹理
缓存复用；遮罩字段原只解析图片和 Shape 显示，移植版所有
显示类型都解析。二进制 `.dbbin` 暂不支持携带遮罩字段
（6.0.2 同样未做），旧二进制照常播放。

### 固定频率心跳（已移植）

默认是实时模式，行为与移植前完全一致：每次 `advanceTime(dt)`
按传入的流逝时间推进一次。开启固定频率模式后，流逝时间先进入
累加器，再按固定步长整步推进、余数保留到下一帧，渲染帧率是
30 / 60 / 120Hz 模拟步长都一致，动画时间、帧事件次数和
Physics 摆动都不随渲染帧率漂移：

```ts
dragonBones.PixiFactory.tickMode = dragonBones.TickMode.FixedFPS;
dragonBones.PixiFactory.fixedFPS = 1 / 60; // 每步时长（秒），不是帧率
dragonBones.PixiFactory.fixedMaxSteps = 5; // 单帧最多跑几步
```

语义：

- `tickMode` 默认 `TickMode.RealTime`；开关和步长可以设在
  `BaseFactory` 或 `PixiFactory` 等子类上，立即生效，不必在
  创建工厂之前设置（`TickMode` 是 const enum，JS 里直接赋
  `1` 表示 FixedFPS、`0` 表示 RealTime）。
- `fixedFPS` 名字沿用 6.0.2，实际是每步时长（秒），默认
  `0.01667`；想要精确 60Hz 设为 `1 / 60`。非正数或非有限值
  时回退到实时模式。
- 累加器保留不足一步的余数，不丢时间；长帧（如切后台回来）
  单次最多跑 `fixedMaxSteps` 步（默认 5 步，约 83ms），超出
  的整步丢弃、只保留余数相位，防止追赶步数越滚越多的螺旋
  死亡。代价是长卡顿后动画时间落后于墙钟，这是固定步长的
  标准取舍，需要时调大 `fixedMaxSteps`。
- 事件在每一步之后派发、按步序排列；一步都没跑的渲染帧不
  推进动画也不派发事件。`WorldClock.timeScale` 仍在每步内
  生效，实际模拟步长为 `fixedFPS * timeScale`。手动
  `armature.advanceTime(dt)` 和直接驱动 `WorldClock` 不经过
  累加器，只有经工厂时钟（`DragonBones.advanceTime`，含
  Pixi 共享 Ticker 路径）才分步。
- 这套固定步长累加器也是后续粒子系统的地基：粒子模拟对步长
  敏感，编辑器与各 runtime 必须用统一的 fixed-step 累加器
  推进，不能直接喂渲染帧 dt。

与 6.0.2 原实现的差异：原实现没有累加器，Pixi 的 Ticker
每帧无条件推进一个 `fixedFPS` 间隔，120Hz 屏幕上动画变两倍
速、30Hz 变半速，且开关必须在创建工厂之前设置才有效；移植版
改为核心累加器分步（Pixi 8.x 无需改代码，legacy runtime
不改代码即可编译，开启后同样受益），开关随时可切换，切换回
实时模式会清掉累加余数。同提交的 `fadeIn` 设置
`resetToPose = false` 已在收尾批次移植（见下节）。

### 收尾小修复：pivot / dispose / fadeIn（已移植）

- **旋转纹理 pivot**（6.0.2 `619c383`）：图集里旋转存放且带 trim
  （`frameX/frameY`）的纹理，pivot 不再叠加未旋转坐标系下的 trim
  偏移，修复显示位置偏移一个 trim 量。6.0.2 原修复是无条件去掉
  trim 偏移；移植版只对旋转纹理去掉，未旋转的 trim 纹理保留偏移
  （pivot 需要落在 trim 后坐标系里，去掉会让所有 trim 纹理偏移）。
  需用真实的旋转+trim 导出数据在 Pixi 8 demo 目视确认。
- **dispose 清理**（6.0.2 `c591017`）：`armature.dispose()` 立即把
  骨架从时钟摘除，并把约束和骨骼立即回收到对象池，不再等下一次
  `advanceTime` 才清理（Transform/Physics 约束在 6.0.2 里根本不进
  约束列表、永远不回收；移植版已注册进约束列表，本次再保证
  dispose 当场回收）。骨架本体和插槽/显示对象仍走缓冲延迟清理，
  在事件回调里 dispose 也安全。回收后数组清空，延迟清理不会重复
  回收；`BaseObject.returnToPool()` 改为幂等，重复 dispose /
  重复回收是 no-op，不再警告，也不会把已重新借出的对象清掉。
- **fadeIn 不重置 pose**（6.0.2 `7b2d9f7` 的一半）：
  `animation.fadeIn(...)` 默认 `resetToPose = false`，新动画没有
  驱动的骨骼/插槽通道保持当前姿态，不再被 pose 时间轴拉回
  setup pose，分层叠加动画更平滑。`play()` / `gotoAndPlay*()`
  仍重置 pose。需要旧行为时对返回值显式设
  `state.resetToPose = true`。这是行为变化：依赖 fadeIn 自动
  回正姿态的项目要检查。

### 6.0.2 剩余未移植清单

全面对比 master 与 6.0.2 后，剩余差异只有以下几类，均非遗漏的
实质功能，等苏总决定是否要做：

1. **Pixi 7.x runtime 与 Demos**：按决策只维护 Pixi 8.x，不移植。
2. **二进制 `.dbbin` 6.0 布局**：6.0.2 本身也没做（解析器里只有
   TODO 注释），`timelineConfig` / Shape / Path / Transform /
   Physics / Mask 等新字段都不能进二进制；旧二进制照常播放。
   要做需单独设计带版本区分的新布局。
3. **Path 约束调试绘制**：6.0.2 的 Pixi `debugDraw` 会画 Path
   约束曲线（绿色），移植版只有包围盒调试绘制。纯调试功能，
   且原实现用了 Pixi 7 的 `name` 属性（8.x 应为 `label`），
   要做需适配后单独加。
4. **版本号与官网链接**：6.0.2 的 `VERSION = "6.0.001"`、
   package version `6.0.2`、dragonbones.com 链接；master 仍是
   5.7.0 口径和 LoongBones 链接。发新版时统一决定。
5. **已用更好实现替代的差异**（不是缺失）：`_updateShape` /
   `_updateMask` 抽象方法改为可选钩子；Transform/Physics 注册进
   约束列表并新增权重时间轴（6.0.2 没有）；心跳改为累加器；
   PixiArmatureDisplay 继承 `Container`（6.0.2 是 `Sprite`）；
   `useSharedTicker` / `newInstance` 等 master 已有而 6.0.2 没有
   的 API。旧引擎目录在 6.0.2 被删除，master 按冻结策略保留。

### 粒子系统 v1（feat/particle-system）

实时粒子系统，编辑器与 runtime 同数据同效果。形态与格式见
`docs/PARTICLE_FORMAT.md`，要点：

- 粒子是新插槽显示类型 `type: "particle"`，配置放文件顶层
  `particle` 定义库（一份存一份），display 只引用加
  emissionScale/sizeScale/seedOffset/intensity 实例覆盖，
  与 Shape 定义库同构。外观三选一：图集纹理 / Shape 定义
  （`bake` 开关：烘焙成纹理或逐个矢量绘制）/ 内置图形。
- 世界空间模拟（发射点跟随骨骼、喷出后不被拖走），
  `localSpace` 开关切本地空间。时间轴复用显示切换启停
  （切走停喷、已喷出自然消亡），强度走插槽颜色 alpha +
  display intensity + 运行时 `slot.particleIntensity`，
  不新增时间轴类型。
- 模拟核心 `DragonBones/src/dragonBones/particle/ParticleSimulation.ts`：
  确定性（mulberry32 种子随机、无 Math.random/时钟）、
  1/60 固定子步累加器与渲染帧率解耦、对象池、
  maxParticles 硬护栏。设计参照已评估的 @particlr/runtime
  0.11.0（模拟/渲染分离、确定性、固定步长），LoongBones
  自有 JSON 为 canonical 格式。
- 三产物打包：标准版 `dragonBones.js` 不带粒子模拟/渲染
  （只留 DisplayType.Particle、数据模型、解析容错与
  `Slot._updateParticle` 空钩子，解析粒子数据跳过不崩溃）；
  完整版 `dragonBones.full.js` 带模拟与 Pixi 渲染
  （`tsconfig.full.json`，根脚本 `build:pixi8:full`）；
  独立粒子版 `dragonBones.particle.js` 只有粒子解析/模拟/渲染
  与 `PixiParticleEmitter`（`tsconfig.particle.json`，根脚本
  `build:pixi8:particle`，约 6KB gzip），供编辑器预览引入，
  npm 入口 `@loongbones/pixi7/particle`、`@loongbones/pixi8/particle`。
  完整版插槽粒子与独立发射器共用 `PixiParticleRenderer`
  （`PixiParticleEmitter.ts`），插槽钩子在 `PixiParticle.ts`。
  旧引擎冻结，遇到粒子数据不崩溃不显示。
- 渲染：ParticleContainer + PIXI.Particle 对象池（纹理/内置/
  烘焙 Shape），Graphics 池逐个绘制未烘焙 Shape（上限 200）。
  注意 PIXI.Particle 数字 tint 按 BGR 存储，渲染层已交换红蓝。

### Pixi 7.x runtime（2026-12-12 新增）

编辑器使用 Pixi 7，新增 `Pixi/7.x/`，功能与 Pixi 8.x 一致：图片/网格/
Shape/Mask/粒子（双产物：标准版 `dragonBones.js` 不含粒子，完整版
`dragonBones.full.js` 含粒子）、固定频率心跳、旋转纹理修复。API 命名与
8.x 相同。已按 pixi.js 7.4.3 真实渲染验证（火焰/爆炸/Shape 外观烘焙
开与关/Shape Mask/纹理外观/旋转纹理）。

与 8.x 的适配差异：`SimpleMesh`（非 `MeshSimple`）+ `uvBuffer.update`；
`setTransform`（非 `updateTransform(object)`）；`BLEND_MODES` 枚举
（非字符串）；Graphics 旧 API（`lineStyle`/`beginFill`/`endFill`/
`drawRect`/`drawEllipse`/`drawCircle`，样式须在路径前设置）；
`Texture` 位置参数构造 + `BaseTexture`（非 options + `TextureSource`）；
容器 `name`（非 `label`）；粒子用 `ParticleContainer` 子 Sprite 对象池
+ `setProperties` 动态属性（v7 无 `PIXI.Particle`），Sprite tint 为
普通 RGB（无 BGR 交换），粒子 blendMode 字符串映射到枚举后作用于
ParticleContainer 与矢量 Graphics。

`Pixi/7.x/libs/pixi.js.d.ts` 是只覆盖本 runtime 所用 API 的最小类型
声明（约 7 KB），不 vendor 官方全量声明（约 940 KB）；应用项目需要
完整类型时用官方 pixi.js 包类型。构建：根目录 `build:pixi7` /
`build:pixi7:full` / `build:pixi7:particle`，已纳入 `build:all` 与 `typecheck`。

## CI（2026-12-13 新增）

`.github/workflows/ci.yml`：push 到 master 与所有 pull_request 触发，
ubuntu + Node 20。步骤：装根依赖 → 装 ThreeJS 子项目依赖
（其 tsconfig 引用 `./node_modules/@types/three`，必须单独装；
其他子项目的 tsc/uglifyjs 由 npm 从根 `node_modules/.bin` 解析）→
`npm run typecheck`（全部 runtime）→ `npm run build:all` →
`npm test`（`tests/smoke.js` 冒烟：PIXI 桩加载 Pixi 7/8 完整版与
标准版产物，解析粒子演示数据、无渲染构建骨架、advanceTime、
粒子同种子确定性、标准版解析粒子数据不崩溃）→
`npm run size`（`scripts/bundle-size.js` 输出 Pixi 7/8 标准版/完整版
min+gzip，gzip 超预算 CI 失败）。

本地复现（与 CI 相同顺序）：

```bash
npm install --ignore-scripts
npm --prefix ThreeJS/Current install --ignore-scripts
npm run typecheck
npm run build:all
npm test
npm run size
```

不提交 `package-lock.json`：根依赖实际只有 typescript 与 uglify-js
参与构建，其余是旧 `builds/` 工具链的遗留依赖，锁文件会把这批
老依赖的完整树钉进仓库且体积大；版本范围已在 package.json 约束，
CI 每次按范围解析。代价是 setup-node 无 lock 可做 npm cache，
但安装量小（约 200 包），可接受。将来清理旧工具链依赖后再评估
提交 lock + 开 cache。

体积预算在 `scripts/bundle-size.js` 的 `BUNDLES` 里（2026-12 实测
gzip 标准版约 52.0 KB、完整版约 56.5 KB，预算留约 12% 余量）。
正常功能增长需要调预算时，在同一 PR 里改预算并在 PR 说明里写明
增长原因，不要单独放宽。

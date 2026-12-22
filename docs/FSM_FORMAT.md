# LoongBones 状态机（FSM）格式 v1

状态机做决策、不做播放：宿主代码把变量值喂给 `armature.fsm`，
状态机决定当前播哪个动画、用哪个图层混合，播放仍走既有
AnimationState 体系。设计参考 Rive / Unity Animator 的通用概念
（图层、Any State、exit time、过渡时长、全局变量），数据格式与
实现为 LoongBones 自有。

覆盖场景：游戏角色（移动 + 表情双层）、虚拟主播（身体 + 表情）、
交互 UI（按钮状态 + 特效层）。v1 是**参数驱动交互**：交互事件由
宿主转成参数/触发器喂入，`listeners`（零代码交互监听）仅预留
格式、未实现，不要对外宣称零代码交互。

## 数据结构：顶层定义库 + armature 引用

与 Shape / 粒子定义库同构。文件顶层 `fsm` 数组存多份命名定义，
每个 armature 用 `armature[].fsm` 按名引用一份；无引用则
`armature.fsm === null`；引用了不存在的定义时警告、不崩溃，
该骨架无状态机运行。多个 armature 可共享同一份定义，各自独立
运行（变量值互不影响）。

```json
{
  "name": "hero_ske",
  "version": "6.0",
  "compatibleVersion": "6.0",
  "fsm": [
    {
      "name": "hero",
      "variables": [
        { "name": "speed", "type": "number", "default": 0 },
        { "name": "isGrounded", "type": "boolean", "default": true },
        { "name": "attack", "type": "trigger" },
        { "name": "mood", "type": "enum",
          "values": ["neutral", "happy", "angry"], "default": "neutral" }
      ],
      "layers": [
        {
          "name": "movement", "type": "override", "entry": "idle",
          "states": [
            { "name": "idle", "kind": "clip", "animation": "idle", "loop": true },
            { "name": "run", "kind": "clip", "animation": "run", "loop": true },
            { "name": "attack", "kind": "clip", "animation": "attack", "loop": false }
          ],
          "transitions": [
            { "from": "idle", "to": "run", "duration": 0.2,
              "conditions": [{ "variable": "speed", "op": ">", "value": 0.1 }] },
            { "from": "*", "to": "attack", "duration": 0.1, "priority": 10,
              "conditions": [
                { "variable": "attack", "op": "triggered" },
                { "variable": "isGrounded", "op": "==", "value": true }
              ] },
            { "from": "attack", "to": "idle", "duration": 0.15,
              "exitTime": 1.0, "conditions": [] }
          ]
        },
        {
          "name": "expression", "type": "override",
          "boneMask": ["head"], "entry": "neutral",
          "states": [
            { "name": "neutral", "kind": "empty" },
            { "name": "happy", "kind": "clip", "animation": "face_happy", "loop": true }
          ],
          "transitions": [
            { "from": "*", "to": "happy", "duration": 0.1,
              "conditions": [{ "variable": "mood", "op": "==", "value": "happy" }] },
            { "from": "*", "to": "neutral", "duration": 0.1,
              "conditions": [{ "variable": "mood", "op": "==", "value": "neutral" }] }
          ]
        }
      ]
    }
  ],
  "armature": [
    { "name": "hero", "fsm": "hero", "bone": ["..."], "animation": ["..."] }
  ]
}
```

完整可运行示例见 `tests/fsm/hero.json`（游戏）、
`tests/fsm/button.json`（交互 UI）、`tests/fsm/vtuber.json`
（虚拟主播），均为手写测试数据。

`.dbbin`：`fsm` 定义库与 `armature[].fsm` 引用都放头 JSON
（与 Shape / 粒子定义库同一条侧车路径），二进制数组不变。
编辑器导出清单见 `docs/BINARY_FORMAT.md` 的同类条目。

`compatibleVersion` 口径（已拍板）：它是能完整播放该数据的最低
runtime 版本。带 `fsm` 的数据必须标 fsm 首发 runtime 的版本
（具体数值等发版时定），未用 fsm 的数据按既有规则可标低版本；
不得为了兼容把带 fsm 的数据标 5.x，旧 runtime 会静默不跑状态机。
runtime 解析侧接受带 `fsm` 的 6.0 数据。

## variables（变量）

变量在定义里声明一份，所有图层共享，API 不带 layerId。
字段名只认 `variables` / condition 的 `variable`，不兼容旧名
`inputs` / `input`（状态机全新、无用户旧数据）。

| 字段 | 说明 |
|---|---|
| `name` | 变量名，定义内唯一 |
| `type` | `boolean` / `number` / `trigger` / `string` / `enum`（trigger 是事件，只在 conditions 以 triggered 出现） |
| `default` | 缺省值；缺省时 boolean=false、number=0、string=""、enum=values[0]；trigger 无值 |
| `values` | 仅 enum：合法值列表，default 必须是其中之一 |
| `scope` | 预留：`fsm`（本期实现）/ `armature` / `global`（后两者本期不实现，出现时警告并按 fsm 处理）；缺省 `fsm` |
| `bind` | 预留表达式字符串（语义用度）：本期只解析保存、不求值，出现时警告一次、变量保持 default；未来求值时骨骼属性读上帧快照 |

## layers（并行图层）

每层是一个并行小状态机，任一时刻每层恰好一个当前状态，多层
同时播、混合到同一骨架。数组顺序即混合顺序，index 0 最底层。

| 字段 | 说明 |
|---|---|
| `name` | 层名，定义内唯一 |
| `type` | `override`（默认）/ `additive` |
| `weight` | 0–1，默认 1；越界钳制并警告 |
| `boneMask` | 骨骼名数组，递归包含子骨骼；缺省全骨架 |
| `displayControl` | 缺省：第一层 true、其余 false；可显式覆盖 |
| `resetToPose` | 缺省：第一层 true、其余 false；可显式覆盖 |
| `entry` | 入口状态名；缺省为 states[0] |
| `states` | 状态数组，至少一个 |
| `transitions` | 转移数组，可空 |

图层自动映射（数字 layer/group 不进数据格式）：数组下标 →
AnimationState 的数字 layer，`group = "fsm:" + 层名`，
fadeOutMode = SameLayerAndGroup。状态变化时事件驱动调一次
播放（playConfig），不每帧调。宿主不要占用 `fsm:` 前缀的
group，也不要在状态机图层上手动播动画打架——状态机拥有它的
图层。

## states

| 字段 | 说明 |
|---|---|
| `name` | 状态名，层内唯一 |
| `kind` | `clip` / `empty`；`blend1d` 预留，v1 遇到警告并按 empty 处理；未知 kind 同样降级 empty |
| `animation` | clip 必填，引用 armature 动画名；动画不存在时警告、该状态按 empty |
| `loop` | clip：true 无限循环，false 播 1 次；缺省 true |
| `playTimes` | clip：显式播放次数，优先于 loop；0 = 无限 |
| `timeScale` | clip：播放速度，默认 1 |

`empty` 状态不播任何东西：进入时把本层正在播的动画淡出，
下层透出（如表情 neutral）。

## transitions 与 conditions

| 字段 | 说明 |
|---|---|
| `from` | 源状态名，或 `"*"`（Any State，任意状态可触发） |
| `to` | 目标状态名 |
| `duration` | 过渡混合秒数，默认 0.2，须 ≥ 0 |
| `exitTime` | 0–1，可选；当前状态播放进度达到后才允许转移 |
| `priority` | 整数，默认 0；大者优先，同 priority 按声明顺序 |
| `self` | 默认 false：自转移（to == 当前）跳过；true 时允许重播 |
| `conditions` | 条件数组，AND 语义；空数组 = 无条件（配合 exitTime 用） |

condition：`{ variable, op, value }`，op 按变量类型限定：

| 类型 | op |
|---|---|
| boolean / string / enum | `==` `!=` |
| number | `==` `!=` `>` `>=` `<` `<=` |
| trigger | `triggered`（无 value） |

没有 `changed`。OR 用多条同 from/to、不同 conditions 的转移
表达；区间用两条 AND 条件表达；value 只能是字面量（v1 不支持
与另一参数比较）。enum 的 condition value 必须是声明过的
values 之一。op 与类型不匹配时该条件恒假，解析期警告一次、
运行期不逐帧警告。

## 仲裁语义（单引擎）

- `set*` / `fireTrigger` 只写值，不立即评估；同一帧内 set
  顺序无关。
- 评估随 `armature.advanceTime` 自动跑，**先评估转移、再推进
  动画**。入口状态在首次 advance 时进入（骨骼/插槽已建好）。
- 每层每次 update 最多转移一次；候选 = from 为当前状态或 `*`
  的转移，conditions 全满足且 exitTime 已达到者入围，
  priority 大者胜、同 priority 声明靠前者胜。Any State 与
  普通转移同池仲裁。
- 过渡可打断：混合中途满足更高 priority 转移时立即切走。
- trigger 对所有层可见，全部层评估完后统一清除；条件不满足
  的 trigger 不保留到下一帧。
- exitTime 进度：有限次播放按总时长占比；循环播放按当前一圈
  内占比；empty / 缺动画状态进度恒未达到（exitTime 永不满足）。

## Runtime API

```ts
const fsm = armature.fsm; // 未引用定义时为 null
fsm.setNumber("speed", 4.2);
fsm.setBool("isGrounded", true);
fsm.setEnum("mood", "happy");
fsm.setString("weapon", "bow");
fsm.fireTrigger("attack");
fsm.getNumber("speed"); fsm.getBool("isGrounded");
fsm.getEnum("mood"); fsm.getString("weapon");
fsm.getCurrentState("movement"); // "idle" / "run" / ...
fsm.onStateChange = (layer, from, to) => { /* ... */ };
fsm.gotoState("movement", "run"); // 强制切换，无过渡
fsm.reset(); // 参数回默认、各层回入口
```

未知参数、类型不符、enum 非法值、未知 layer/state：警告并
忽略，不崩溃；getter 对未知参数返回零值。

打包：fsm 在核心里，标准版与完整版都含（与粒子不同，粒子
仅完整版）。旧引擎 runtime 冻结，但因共享核心源码，其构建
同样包含 fsm 代码；新功能只在核心 + Pixi 7.x/8.x 验证。

## 错误策略

- **加载期结构错误**：收集全部问题后抛错（一条列清），包括
  重复的 variable/layer/state/定义名、entry/from/to/condition
  引用的 variable 不存在、enum default 或 condition value 非法、
  duration 为负、exitTime 越界、clip 缺 animation、空
  layers/states、playTimes/timeScale 非法、boneMask 条目不是
  字符串。编辑器导出校验应拦截同类问题，不要把坏数据写出。
- **运行期错误**：警告忽略（见 API 节）；引用缺失降级不崩溃
  （定义缺失 → fsm 为 null；动画/boneMask 骨骼缺失 → 警告，
  状态按 empty / 忽略该骨骼）。
- 未知字段忽略（向前兼容）；`listeners` 字段 v1 忽略。

## v1 不做（格式预留）

- `blend1d` 连续参数混合状态（口型/方向混合）：格式预留，
  runtime 警告按 empty，编辑器不要生成。
- `listeners` 交互监听（hover/click 直接驱动）：格式预留，
  runtime 忽略；v1 由宿主喂参数。
- 子状态机、随机转移、脚本条件、数据绑定：不做。

## 编辑器导出清单

1. 顶层写 `fsm` 定义库数组；每个用状态机的 armature 写
   `fsm: "<定义名>"`；不用状态机的 armature 不要写该字段。
2. `.dbbin` 把同样两处写进头 JSON，二进制数组不变。
3. 节点坐标、颜色等编辑器私有数据只存工程文件，导出时剥离。
4. 导出前按“加载期结构错误”清单全量校验，有错拦截并定位。
5. `compatibleVersion` 按口径标能完整播放该数据的最低 runtime 版本：带 fsm 标 fsm 首发版本（数值发版时定）、不得标 5.x，未用 fsm 按既有规则。
6. 不要生成 `blend1d` 状态与 `listeners`（v1 runtime 不执行）。

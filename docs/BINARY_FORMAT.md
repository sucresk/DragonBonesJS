# DragonBones binary data (.dbbin) 6.0 — scheme A

The 6.0 binary format keeps the legacy container and array layout.
New features are carried in the header JSON and in new timeline types;
frame values stay binary. A 6.0 runtime reads 5.x and 6.0 data; the
header `version` / `compatibleVersion` fields distinguish them.

## Container (unchanged)

```
"DBDT" + 4 bytes (0,0,0,1) + uint32 headerLength + header JSON + binary arrays
```

- Pad the header JSON with trailing spaces so `12 + headerLength` is a
  multiple of 4 (typed-array alignment). The runtime tolerates unpadded
  headers by copying, but exporters should pad.
- Header `offset` is 14 numbers: `[byteOffset, byteLength]` for each of
  int / float / frameInt / frameFloat / frame / timeline / color.
  Each array starts at a 4-byte aligned offset relative to the binary
  section.

## Version marking (exporter responsibility)

- `version`: always `"6.0"` for new exports.
- `compatibleVersion`: the **minimum data version required** to play
  the data as authored, computed from the features actually used:
  - Any 6.0-only feature (shape/particle definition libraries, shape or
    path displays, mask, transform/physics/path constraints, snap
    rotate mode, independent `timelineConfig`, timeline types 25/26/31–35)
    → `"6.0"`. Older runtimes then reject the data cleanly.
  - No 6.0-only feature → `"5.6"`, older runtimes can play it.
- Never mark data containing 6.0 features as compatible with 5.x: old
  runtimes accept when either field is a version they know, then
  misplay or crash on the new content.

## Header JSON

Definitions live in the header exactly as in JSON data: bones, slots,
skins, displays, IK/transform/physics/path constraints, and the
top-level `shape` / `particle` definition libraries.

Animations keep only `name`, `duration`, `playTimes`, `fadeInTime`,
`scale`, `blendType`, `offset: [frameIntOffset, frameFloatOffset,
frameOffset]`, plus timeline maps:

```json
"bone":       { "boneName":       [type, timelineOffset, ...] },
"slot":       { "slotName":       [type, timelineOffset, ...] },
"constraint": { "constraintName": [type, timelineOffset, ...] }
```

`timelineOffset` indexes the timeline array. A timeline record is
`[scale*100, offset*100, keyFrameCount, frameValueCount,
frameValueOffset, frameOffset0, frameOffset1, ...]`; frame offsets
index the frame array relative to the animation `frameOffset`. Frame
records are `[position, tweenType, ...]` as in legacy data.

Unknown timeline types are skipped with a warning, so future types do
not crash older 6.0 runtimes.

## Independent timelines (`timelineConfig` sidecar)

Per-animation optional array; one entry per independent timeline:

```json
"timelineConfig": [
  { "kind": "bone", "name": "bone-1", "type": 11,
    "scale": 1.2, "offset": 0, "loop": true, "duration": 60 }
]
```

- `kind`: `bone` / `slot` / `constraint` / `animation` / `action` / `zOrder`
- `name`: bone/slot/constraint name (empty for action/zOrder)
- `type`: numeric timeline type
- `scale`: speed multiplier, `offset`: start offset in frames,
  `loop`: wrap within the timeline's own duration,
  `duration`: the timeline's own length in frames (required; may
  exceed the animation duration)

## Shape / path geometry stays in the header

Shape and path displays carry `vertices` (and `weights` / `slotPose` /
`bonePose` when skinned) in the header, as in JSON data. The runtime
merges their geometry records after the binary int/float arrays.

Deform timelines (SlotShape 25 / SlotPath 26) use the legacy deform
layout: the timeline record's `frameValueCount` is the frameInt offset
of a 5-int descriptor
`[geometryOffset, count, valueCount, valueOffset, floatOffset]`, and
frame values are float blocks in frameFloat. For header geometry,
`geometryOffset` is expressed in **header-geometry space**: the offset
the geometry record would have if header geometries were laid out from
0 in display parse order (each record is
`[vertexCount, triangleCount, floatOffset, weightOffset, ...]`,
followed by its weight record when skinned). The runtime rebases it
when merging. Mesh geometry may stay in the binary arrays as before
(display `offset` field, no `vertices`).

## New timeline frame values

Frame values are floats in frameFloat, same layout as JSON parsing:

| Type | Name | Floats per frame | Content |
|---|---|---|---|
| 25 | SlotShape | variable | deform block (see above) |
| 26 | SlotPath | variable | deform block (see above) |
| 31 | PathConstraintPosition | 1 | value |
| 32 | PathConstraintSpacing | 1 | value |
| 33 | PathConstraintWeight | 3 | [rotate, x, y] weight |
| 34 | TransformConstraintWeight | 3 | [rotate, scale, translate] weight |
| 35 | PhysicsConstraintWeight | 1 | weight |

## Acceptance

Export the same project as JSON and .dbbin; both must play identically
in the Pixi 8 player demo (armature/animation switching, scrubbing).
Legacy 5.x .dbbin files must keep playing unchanged.

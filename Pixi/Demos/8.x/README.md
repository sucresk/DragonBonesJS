## How to run
* $ `npm install`
* $ `npm run start`

`npm run start` (and `npm run build`) first runs
`npm run copy-resources`, which copies the shared demo skeleton/texture
resources from `Egret/Demos/resource` in this repo into `resource/`
(the copied files are git-ignored; `resource/particle_demo_ske.json`
is kept). No manual resource copying is needed.

## Make sure project structure like this:
```
Your project
    |-- libs
        |-- dragonBones
            |-- dragonBones.js
            |-- ...
        |-- pixi
            |-- pixi.js
            |-- ...
    |-- node_modules
        |-- ...
    |-- out
        |-- ...
    |-- resource
        |-- ...
    |-- src
        |-- ...
    |-- ...
```

## Pixijs
* [Get pixi.js](https://github.com/pixijs/pixi.js/releases/)
* [Get pixi.js.d.ts](https://github.com/pixijs/pixi-typescript/blob/v4.x/pixi.js.d.ts)
## Particle demo (bone + particle)
`ParticleDemo` shows skeletal animation combined with real-time particles:
a Shape-built mage (no textures) with a flame trail on the staff orb,
magic stars on the hand, ground dust, and a click-triggered burst.
Data is hand-written in `resource/particle_demo_ske.json`
(top-level `shape` + `particle` definition libraries, displays only
reference them; format: `docs/PARTICLE_FORMAT.md` in the repo root).

It needs the **full build** `dragonBones.full.js` (the standard
`dragonBones.js` plays the skeleton but does not render particles).
`npm run start` builds the full runtime, compiles the demos, copies the
runtime into `libs/dragonBones/` and serves the page; `index.html`
loads the full build and starts `ParticleDemo` by default
(switch demos by uncommenting another line).

## DragonBones Player
`player.html` is a local player for trying exported data without writing
loading code. After `npm run start`, open `player.html` (or
`index.html?demo=player`) and drop or select:

* a skeleton `.json` or `.dbbin`
* its texture atlas `_tex.json`
* the atlas image(s), usually `_tex.png`

A whole export folder can be dropped or selected. Files can also be added
one by one; dropping a skeleton alone keeps the current atlas files, which
makes it easy to compare JSON and DBBIN exports of the same character.
Dropping a skeleton together with atlas files starts a new data set.

The player supports armature and animation selection, play / pause / stop /
restart, looping, playback speed, progress scrubbing, fit / 100% view,
pan and zoom, background switching, and bone debug drawing. It uses the
full runtime build, so particle displays render too.

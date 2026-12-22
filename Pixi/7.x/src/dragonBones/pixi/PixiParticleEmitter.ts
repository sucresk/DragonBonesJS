/**
 * The MIT License (MIT)
 *
 * Copyright (c) 2012-2025 DragonBones team and other contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in
 * the Software without restriction, including without limitation the rights to
 * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 * the Software, and to permit persons to whom the Software is furnished to do so,
 * subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 * FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 * COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 * IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 * CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
namespace dragonBones {
/**
 * - PixiJS 7.x particle rendering and the standalone
 *   PixiParticleEmitter.
 *
 *   This file is included by tsconfig.full.json (armature particle
 *   displays, via the slot hook in PixiParticle.ts) and by
 *   tsconfig.particle.json (standalone particle-only build for the
 *   editor). Both go through PixiParticleRenderer, so preview and
 *   runtime cannot drift apart.
 * @internal
 */
    const MAX_VECTOR_PARTICLES = 200;
    const builtinTextures: { [name: string]: PIXI.Texture } = {};
    const bakedShapeTextures: Array<{ shape: ShapeData, texture: PIXI.Texture, scale: number }> = [];

    function lerp(a: number, b: number, t: number): number {
        return a + (b - a) * t;
    }

    function lerpColor(a: number, b: number, t: number): number {
        const r = Math.round(lerp((a >> 16) & 0xff, (b >> 16) & 0xff, t));
        const g = Math.round(lerp((a >> 8) & 0xff, (b >> 8) & 0xff, t));
        const blue = Math.round(lerp(a & 0xff, b & 0xff, t));
        return (r << 16) | (g << 8) | blue;
    }

    function canvasTexture(size: number, draw: (context: CanvasRenderingContext2D, size: number) => void): PIXI.Texture | null {
        if (typeof document === "undefined") {
            return null;
        }
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d");
        if (context === null) {
            return null;
        }
        draw(context, size);
        return PIXI.Texture.from(canvas);
    }

    function getBuiltinTexture(name: string): PIXI.Texture | null {
        if (name in builtinTextures) {
            return builtinTextures[name];
        }

        let texture: PIXI.Texture | null = null;
        if (name === "spark") {
            texture = canvasTexture(64, (context, size) => {
                const c = size / 2;
                context.fillStyle = "#ffffff";
                context.beginPath();
                context.moveTo(c, 0);
                context.quadraticCurveTo(c, c, size, c);
                context.quadraticCurveTo(c, c, c, size);
                context.quadraticCurveTo(c, c, 0, c);
                context.quadraticCurveTo(c, c, c, 0);
                context.fill();
            });
        }
        else if (name === "ring") {
            texture = canvasTexture(64, (context, size) => {
                context.strokeStyle = "#ffffff";
                context.lineWidth = size * 0.12;
                context.beginPath();
                context.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
                context.stroke();
            });
        }
        else if (name === "square") {
            texture = canvasTexture(64, (context, size) => {
                context.fillStyle = "#ffffff";
                context.fillRect(size * 0.15, size * 0.15, size * 0.7, size * 0.7);
            });
        }
        else { // softCircle, the default.
            texture = canvasTexture(64, (context, size) => {
                const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
                gradient.addColorStop(0, "rgba(255,255,255,1)");
                gradient.addColorStop(0.4, "rgba(255,255,255,0.6)");
                gradient.addColorStop(1, "rgba(255,255,255,0)");
                context.fillStyle = gradient;
                context.fillRect(0, 0, size, size);
            });
        }

        // Headless (no document): Texture.WHITE itself needs a canvas
        // in Pixi 7, so fall back to no texture and draw nothing
        // rather than crashing on construction.
        let result: PIXI.Texture | null = texture;
        if (result === null) {
            try {
                result = PIXI.Texture.WHITE;
            }
            catch (error) {
                result = null;
            }
        }
        if (result !== null) {
            builtinTextures[name] = result;
        }
        return result;
    }

    function shapeBounds(shape: ShapeData): { minX: number, minY: number, width: number, height: number } {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i + 5 < shape.vertices.length; i += 6) {
            const x = shape.vertices[i + 2];
            const y = shape.vertices[i + 3];
            if (x < minX) { minX = x; }
            if (y < minY) { minY = y; }
            if (x > maxX) { maxX = x; }
            if (y > maxY) { maxY = y; }
        }
        if (!isFinite(minX)) {
            return { minX: -1, minY: -1, width: 2, height: 2 };
        }
        return { minX, minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
    }

    function drawShapePath(
        moveTo: (x: number, y: number) => void,
        bezierTo: (c0x: number, c0y: number, c1x: number, c1y: number, x: number, y: number) => void,
        shape: ShapeData, indexes: Array<number>,
        transform: (x: number, y: number) => { x: number, y: number }
    ): void {
        for (let j = 0, l = indexes.length; j < l; ++j) {
            const pointIndex = indexes[j] * 6;
            const point = transform(shape.vertices[pointIndex + 2], shape.vertices[pointIndex + 3]);
            if (j === 0) {
                moveTo(point.x, point.y);
            }
            else {
                const prevIndex = indexes[j - 1] * 6;
                const c0 = transform(shape.vertices[prevIndex + 4], shape.vertices[prevIndex + 5]);
                const c1 = transform(shape.vertices[pointIndex], shape.vertices[pointIndex + 1]);
                bezierTo(c0.x, c0.y, c1.x, c1.y, point.x, point.y);
            }
        }
    }

    function colorToCss(color: number, opacity: number): string {
        return "rgba(" + ((color >> 16) & 0xff) + "," + ((color >> 8) & 0xff) + "," + (color & 0xff) + "," + opacity + ")";
    }

    function getBakedShapeTexture(shape: ShapeData): { texture: PIXI.Texture, scale: number } {
        for (const entry of bakedShapeTextures) {
            if (entry.shape === shape) {
                return entry;
            }
        }

        const bounds = shapeBounds(shape);
        const size = 128;
        const scale = size / Math.max(bounds.width, bounds.height);
        const centerX = bounds.minX + bounds.width / 2;
        const centerY = bounds.minY + bounds.height / 2;
        const texture = canvasTexture(size, (context) => {
            const transform = (x: number, y: number): { x: number, y: number } => ({
                x: (x - centerX) * scale + size / 2,
                y: (y - centerY) * scale + size / 2
            });
            for (const path of shape.paths) {
                context.beginPath();
                drawShapePath(
                    (x, y) => context.moveTo(x, y),
                    (c0x, c0y, c1x, c1y, x, y) => context.bezierCurveTo(c0x, c0y, c1x, c1y, x, y),
                    shape, path.indexes, transform
                );
                context.closePath();
                if (path.style.fill) {
                    context.fillStyle = colorToCss(path.style.fill.color, path.style.fill.opacity);
                    context.fill();
                }
                if (path.style.stroke) {
                    context.strokeStyle = colorToCss(path.style.stroke.color,
                        path.style.stroke.opacity !== undefined ? path.style.stroke.opacity : 1.0);
                    context.lineWidth = (path.style.stroke.width || 1) * scale;
                    context.stroke();
                }
            }
        });

        const entry = { shape, texture: texture as PIXI.Texture, scale };
        bakedShapeTextures.push(entry);
        return entry;
    }

    function syncRenderObjects(runtime: PixiParticleRenderer): void {
        const simulation = runtime.simulation as ParticleSimulation;
        const data = simulation.data;
        let poolIndex = 0;
        let graphicsIndex = 0;

        for (const particle of simulation.particles) {
            if (!particle.alive) {
                continue;
            }

            const t = particle.life > 0.0 ? Math.min(1.0, particle.age / particle.life) : 1.0;
            const size = lerp(particle.sizeStart, particle.sizeEnd, t);
            const color = lerpColor(data.colorStart, data.colorEnd, t);
            const alpha = lerp(data.alphaStart, data.alphaEnd, t);

            if (runtime.shape !== null) {
                if (graphicsIndex >= MAX_VECTOR_PARTICLES) {
                    break; // Vector guard: excess particles are not drawn.
                }
                let graphics = runtime.graphicsPool[graphicsIndex];
                if (graphics === undefined) {
                    graphics = new PIXI.Graphics();
                    runtime.graphicsPool[graphicsIndex] = graphics;
                    runtime.graphicsLayer.addChild(graphics);
                }
                graphicsIndex++;

                const shape = runtime.shape;
                const centerX = runtime.shapeCenterX;
                const centerY = runtime.shapeCenterY;
                const scale = size * runtime.shapeScale;
                graphics.clear();
                for (const path of shape.paths) {
                    // Pixi v7 Graphics: style before path, endFill after.
                    if (path.style.stroke) {
                        graphics.lineStyle(
                            (path.style.stroke.width || 1) * scale,
                            path.style.stroke.color,
                            path.style.stroke.opacity !== undefined ? path.style.stroke.opacity : 1.0
                        );
                    }
                    else {
                        graphics.lineStyle(0, 0, 0);
                    }
                    if (path.style.fill) {
                        graphics.beginFill(path.style.fill.color, path.style.fill.opacity);
                    }
                    drawShapePath(
                        (x, y) => graphics.moveTo(x, y),
                        (c0x, c0y, c1x, c1y, x, y) => graphics.bezierCurveTo(c0x, c0y, c1x, c1y, x, y),
                        shape, path.indexes,
                        (x, y) => ({ x: (x - centerX) * scale, y: (y - centerY) * scale })
                    );
                    if (path.style.fill) {
                        graphics.endFill();
                    }
                }
                graphics.position.set(particle.x, particle.y);
                graphics.rotation = particle.rotation;
                graphics.tint = color;
                graphics.alpha = alpha;
                graphics.visible = true;
            }
            else if (runtime.texture !== null) {
                const texture = runtime.texture;
                let renderParticle = runtime.pool[poolIndex];
                if (renderParticle === undefined) {
                    // Pixi v7 ParticleContainer children are Sprites.
                    renderParticle = new PIXI.Sprite(texture);
                    renderParticle.anchor.set(0.5, 0.5);
                    runtime.pool[poolIndex] = renderParticle;
                    runtime.container.addChild(renderParticle);
                }
                poolIndex++;

                renderParticle.texture = texture;
                renderParticle.x = particle.x;
                renderParticle.y = particle.y;
                const textureSize = Math.max(texture.width, texture.height, 1);
                const particleScale = size / textureSize;
                renderParticle.scale.set(particleScale, particleScale);
                renderParticle.rotation = particle.rotation;
                // Sprite tint is plain RGB in Pixi v7 (no BGR swap).
                renderParticle.tint = color;
                renderParticle.alpha = alpha;
                renderParticle.visible = true;
            }
        }

        // Hide pooled objects beyond the live count; reuse next frame.
        for (let i = poolIndex, l = runtime.pool.length; i < l; ++i) {
            runtime.pool[i].alpha = 0.0;
            runtime.pool[i].scale.set(0.0, 0.0);
            runtime.pool[i].visible = false;
        }
        for (let i = graphicsIndex, l = runtime.graphicsPool.length; i < l; ++i) {
            runtime.graphicsPool[i].visible = false;
        }
    }

    /**
     * - Shared particle renderer used by both the armature slot hook
     *   (full build) and the standalone PixiParticleEmitter, so editor
     *   preview and runtime draw particles through the same code.
     * @internal
     */
    export class PixiParticleRenderer {
        public readonly host: PIXI.Container;
        public readonly container: PIXI.ParticleContainer;
        public readonly graphicsLayer: PIXI.Container;
        public readonly pool: Array<PIXI.Sprite> = [];
        public readonly graphicsPool: Array<PIXI.Graphics> = [];
        public simulation: ParticleSimulation | null = null;
        public texture: PIXI.Texture | null = null;
        public shape: ShapeData | null = null;
        public shapeScale: number = 1.0;
        public shapeCenterX: number = 0.0;
        public shapeCenterY: number = 0.0;

        public constructor(host: PIXI.Container) {
            this.host = host;
            this.container = new PIXI.ParticleContainer(10000, {
                position: true, rotation: true, vertices: true, uvs: true, tint: true
            }, 10000, true);
            this.graphicsLayer = new PIXI.Container();
            host.addChild(this.container);
            host.addChild(this.graphicsLayer);
        }

        public setTextureAppearance(texture: PIXI.Texture | null): void {
            this.texture = texture;
            this.shape = null;
        }

        public setBuiltinAppearance(name: string): void {
            this.setTextureAppearance(getBuiltinTexture(name || "softCircle"));
        }

        public setShapeAppearance(shape: ShapeData, bake: boolean): void {
            if (bake) {
                const baked = getBakedShapeTexture(shape);
                this.texture = baked.texture;
                this.shape = null;
                this.shapeScale = baked.scale;
            }
            else {
                this.texture = null;
                this.shape = shape;
                const bounds = shapeBounds(shape);
                this.shapeScale = 1.0 / Math.max(bounds.width, bounds.height);
                this.shapeCenterX = bounds.minX + bounds.width / 2;
                this.shapeCenterY = bounds.minY + bounds.height / 2;
            }
        }

        /** - Advance the simulation and sync render objects. */
        public advance(passedTime: number, emitter: ParticleEmitterState): void {
            if (this.simulation === null) {
                return;
            }
            const data = this.simulation.data;
            this.simulation.advance(passedTime, emitter);
            syncRenderObjects(this);
            const blendMode = data.blendMode === "add" ? PIXI.BLEND_MODES.ADD
            : data.blendMode === "screen" ? PIXI.BLEND_MODES.SCREEN
            : data.blendMode === "multiply" ? PIXI.BLEND_MODES.MULTIPLY
            : PIXI.BLEND_MODES.NORMAL;
        this.container.blendMode = blendMode;
        for (const graphics of this.graphicsPool) {
            graphics.blendMode = blendMode;
        }
        }

        /** - Sync render objects without advancing (paused preview). */
        public sync(): void {
            if (this.simulation !== null) {
                syncRenderObjects(this);
            }
        }

        public dispose(): void {
            this.simulation = null;
            this.pool.length = 0;
            this.graphicsPool.length = 0;
            this.texture = null;
            this.shape = null;
        }
    }

    /**
     * - Resources a standalone emitter can resolve appearances from,
     *   plus the instance overrides a particle display carries in
     *   skeleton data.
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface PixiParticleEmitterOptions {
        /** - Atlas textures by name, for appearance.type "texture". */
        textures?: { [name: string]: PIXI.Texture };
        /** - Shape definitions by name (raw top-level `shape` JSON or
         *   parsed ShapeData), for appearance.type "shape". */
        shapes?: { [name: string]: any };
        emissionScale?: number;
        sizeScale?: number;
        seedOffset?: number;
        intensity?: number;
        /** - Parse scale for spatial definition values. Default 1. */
        scale?: number;
        /** - Advance from PIXI.Ticker.shared instead of manual
         *   update(dt) calls. Default false: the editor drives time. */
        autoUpdate?: boolean;
    }

    /**
     * - Standalone particle emitter: the same definition format,
     *   deterministic simulation and rendering as the full runtime,
     *   without the skeletal animation system. This is what the
     *   LoongBones editor previews with, so what the editor shows is
     *   what the runtime plays.
     *
     *   The emitter is a PIXI.Container; its position / rotation /
     *   uniform scale is the emission transform. With
     *   `localSpace: false` (default) emitted particles stay in parent
     *   space when the emitter moves, exactly like a bone-attached
     *   particle display; with `localSpace: true` they follow the
     *   container. Call update(dt) every frame (seconds), or pass
     *   autoUpdate to run off the shared ticker.
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 独立粒子发射器：与完整版 runtime 相同的定义格式、确定性模拟与
     *   渲染，不含骨骼动画系统。LoongBones 编辑器用它预览，所见即
     *   runtime 播放效果。发射器本身是 PIXI.Container，位置/旋转/
     *   均匀缩放即发射变换；每帧调用 update(dt)（秒），或传
     *   autoUpdate 挂共享 ticker。
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class PixiParticleEmitter extends PIXI.Container {
        private readonly _renderer: PixiParticleRenderer;
        private readonly _layer: PIXI.Container;
        private _data: ParticleData;
        private _simulation: ParticleSimulation;
        private _textures: { [name: string]: PIXI.Texture };
        private _shapes: { [name: string]: any };
        private readonly _parseScale: number;
        private _intensity: number;
        private _emitting: boolean = true;
        private _prewarmed: boolean = false;
        private _autoUpdate: boolean = false;
        private readonly _tickerCallback: (ticker: any) => void;

        public constructor(definition: any, options: PixiParticleEmitterOptions = {}) {
            super();
            this._textures = options.textures || {};
            this._shapes = options.shapes || {};
            this._parseScale = options.scale !== undefined ? options.scale : 1.0;
            this._intensity = options.intensity !== undefined ? options.intensity : 1.0;
            this._data = parseParticleDefinition(definition || {}, this._parseScale);
            this._simulation = new ParticleSimulation(
                this._data,
                options.emissionScale !== undefined ? options.emissionScale : 1.0,
                options.sizeScale !== undefined ? options.sizeScale : 1.0,
                options.seedOffset !== undefined ? options.seedOffset : 0
            );
            this._layer = new PIXI.Container();
            this.addChild(this._layer);
            this._renderer = new PixiParticleRenderer(this._layer);
            this._renderer.simulation = this._simulation;
            this._resolveAppearance();
            this._tickerCallback = (ticker: any): void => {
                const deltaMS = ticker && typeof ticker.deltaMS === "number"
                    ? ticker.deltaMS : PIXI.Ticker.shared.deltaMS;
                this.update(deltaMS * 0.001);
            };
            if (options.autoUpdate) {
                this.autoUpdate = true;
            }
        }

        /** - The parsed definition currently previewed. */
        public get data(): ParticleData {
            return this._data;
        }

        public get aliveCount(): number {
            return this._simulation.aliveCount;
        }

        public get finished(): boolean {
            return this._simulation.finished;
        }

        public get emitting(): boolean {
            return this._emitting;
        }

        public get intensity(): number {
            return this._intensity;
        }

        public set intensity(value: number) {
            this._intensity = value;
        }

        public get emissionScale(): number {
            return this._simulation.emissionScale;
        }

        public set emissionScale(value: number) {
            this._simulation.emissionScale = value;
        }

        public get sizeScale(): number {
            return this._simulation.sizeScale;
        }

        public set sizeScale(value: number) {
            this._simulation.sizeScale = value;
        }

        public get seedOffset(): number {
            return this._simulation.seedOffset;
        }

        public set seedOffset(value: number) {
            this._simulation.seedOffset = value;
        }

        public get autoUpdate(): boolean {
            return this._autoUpdate;
        }

        public set autoUpdate(value: boolean) {
            if (this._autoUpdate === value) {
                return;
            }
            this._autoUpdate = value;
            if (value) {
                PIXI.Ticker.shared.add(this._tickerCallback as any);
            }
            else {
                (PIXI.Ticker.shared as any).remove(this._tickerCallback);
            }
        }

        /**
         * - Hot-swap the definition (parameter panel edits). Live
         *   particles keep flying and pick up the new gravity / color /
         *   size curves; new spawns use the new values. Pass
         *   restart: true to replay from the seed instead.
         */
        public setDefinition(definition: any, options: { restart?: boolean } = {}): void {
            const parsed = parseParticleDefinition(definition || {}, this._parseScale);
            // Copy into the existing ParticleData so the simulation
            // (and its live particles) keeps its identity.
            const target = this._data as any;
            const source = parsed as any;
            for (const key in source) {
                if (key === "appearance" || key === "hashCode") {
                    continue;
                }
                target[key] = source[key];
            }
            this._data.appearance.type = parsed.appearance.type;
            this._data.appearance.name = parsed.appearance.name;
            this._data.appearance.shape = parsed.appearance.shape;
            this._data.appearance.bake = parsed.appearance.bake;
            parsed.returnToPool();
            this._simulation.ensureCapacity();
            this._resolveAppearance();
            if (options.restart) {
                this.restart();
            }
        }

        /** - Replace appearance resources (atlas / shape library edits). */
        public setResources(
            textures?: { [name: string]: PIXI.Texture },
            shapes?: { [name: string]: any }
        ): void {
            if (textures !== undefined) {
                this._textures = textures;
            }
            if (shapes !== undefined) {
                this._shapes = shapes;
            }
            this._resolveAppearance();
        }

        /** - Start or resume emitting. A finished one-shot effect
         *   restarts from its seed, like re-activating the display. */
        public play(): void {
            if (!this._emitting && !this._data.loop && this._simulation.aliveCount === 0) {
                this._simulation.reset();
                this._prewarmed = false;
            }
            this._emitting = true;
        }

        /** - Stop emitting; live particles die naturally. */
        public stop(): void {
            this._emitting = false;
        }

        /** - Clear all particles and replay from the seed. */
        public restart(): void {
            this._simulation.reset();
            this._prewarmed = false;
            this._emitting = true;
            this._renderer.sync();
        }

        /** - Deterministic fingerprint of live particles, for tests. */
        public hash(): string {
            return this._simulation.hash();
        }

        /**
         * - Advance by elapsed seconds and sync rendering. Safe to
         *   call with 0 to refresh a paused preview (prewarm and
         *   appearance changes still apply).
         */
        public update(passedTime: number): void {
            const data = this._data;
            let emitter: ParticleEmitterState;
            if (data.localSpace) {
                this._layer.position.set(0.0, 0.0);
                this._layer.rotation = 0.0;
                this._layer.scale.set(1.0, 1.0);
                emitter = {
                    x: 0.0, y: 0.0, rotation: 0.0, scale: 1.0,
                    intensity: this._emitting ? this._intensity : 0.0,
                    emitting: this._emitting
                };
            }
            else {
                // Particles live in parent space: counter-transform the
                // render layer so the emitter container transform only
                // moves the emission point, not emitted particles.
                // Assumes uniform scale and no skew / pivot, like a bone.
                const scale = Math.abs(this.scale.x) || 1.0;
                const cos = Math.cos(this.rotation);
                const sin = Math.sin(this.rotation);
                this._layer.rotation = -this.rotation;
                this._layer.scale.set(1.0 / scale, 1.0 / scale);
                this._layer.position.set(
                    -(cos * this.x + sin * this.y) / scale,
                    -(-sin * this.x + cos * this.y) / scale
                );
                emitter = {
                    x: this.x, y: this.y, rotation: this.rotation, scale: scale,
                    intensity: this._emitting ? this._intensity : 0.0,
                    emitting: this._emitting
                };
            }

            if (this._emitting && data.prewarm && !this._prewarmed) {
                this._prewarmed = true;
                this._simulation.prewarm(emitter);
            }
            this._renderer.advance(passedTime, emitter);
        }

        public destroy(options?: any): void {
            this.autoUpdate = false;
            this._renderer.dispose();
            super.destroy(options);
        }

        private _resolveAppearance(): void {
            const appearance = this._data.appearance;
            if (appearance.type === "texture") {
                const texture = this._textures[appearance.name];
                if (texture) {
                    this._renderer.setTextureAppearance(texture);
                }
                else {
                    console.warn("Particle texture not found: " + appearance.name);
                    this._renderer.setBuiltinAppearance("softCircle");
                }
            }
            else if (appearance.type === "shape") {
                const rawShape = this._shapes[appearance.shape];
                if (rawShape === undefined || rawShape === null) {
                    console.warn("Particle shape definition not found: " + appearance.shape);
                    this._renderer.setBuiltinAppearance("softCircle");
                }
                else {
                    const shape = rawShape instanceof ShapeData
                        ? rawShape : parseShapeDefinition(rawShape, this._parseScale);
                    this._renderer.setShapeAppearance(shape, appearance.bake);
                }
            }
            else {
                this._renderer.setBuiltinAppearance(appearance.name || "softCircle");
            }
        }
    }
}

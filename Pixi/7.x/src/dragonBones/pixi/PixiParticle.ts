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
     * - PixiJS 7.x particle rendering (full build only).
     *
     *   This file is included only by tsconfig.full.json. It registers
     *   particle support by overriding the optional Slot._updateParticle
     *   hook on PixiSlot, so the standard build keeps the empty hook and
     *   carries no simulation or rendering code.
     *
     *   Rendering uses a PIXI.ParticleContainer with pooled child
     *   Sprites (Pixi v7 has no PIXI.Particle object; dynamic properties
     *   are enabled through setProperties) for texture / builtin /
     *   baked-shape appearances, and a pooled PIXI.Graphics layer for
     *   unbaked shape appearances.
     * @internal
     */
    interface PixiParticleRuntime {
        simulation: ParticleSimulation | null;
        displayData: ParticleDisplayData | null;
        container: PIXI.ParticleContainer;
        graphicsLayer: PIXI.Container;
        pool: Array<PIXI.Sprite>;
        graphicsPool: Array<PIXI.Graphics>;
        texture: PIXI.Texture | null;
        shape: ShapeData | null;
        shapeScale: number;
        shapeCenterX: number;
        shapeCenterY: number;
        wasEmitting: boolean;
        prewarmed: boolean;
    }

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

    function getBuiltinTexture(name: string): PIXI.Texture {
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

        const result = texture !== null ? texture : PIXI.Texture.WHITE;
        builtinTextures[name] = result;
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

        const entry = { shape, texture: texture !== null ? texture : PIXI.Texture.WHITE, scale };
        bakedShapeTextures.push(entry);
        return entry;
    }

    function getRuntime(slot: Slot): PixiParticleRuntime {
        const display = slot.particleDisplay as PIXI.Container;
        let runtime = (display as any).__particleRuntime as PixiParticleRuntime | undefined;
        if (runtime === undefined) {
            // Pixi v7 ParticleContainer: maxSize + dynamic properties.
            // vertices covers scale/anchor changes, tint covers alpha+tint.
            const container = new PIXI.ParticleContainer(10000, {
                position: true, rotation: true, vertices: true, uvs: true, tint: true
            }, 10000, true);
            const graphicsLayer = new PIXI.Container();
            display.addChild(container);
            display.addChild(graphicsLayer);
            runtime = {
                simulation: null, displayData: null, container, graphicsLayer,
                pool: [], graphicsPool: [], texture: null, shape: null,
                shapeScale: 1.0, shapeCenterX: 0.0, shapeCenterY: 0.0, wasEmitting: false, prewarmed: false
            };
            (display as any).__particleRuntime = runtime;
        }
        return runtime;
    }

    function resolveAppearance(slot: Slot, runtime: PixiParticleRuntime, displayData: ParticleDisplayData): void {
        const data = displayData.particle as ParticleData;
        const appearance = data.appearance;
        runtime.texture = null;
        runtime.shape = null;

        if (appearance.type === "texture") {
            const textureData = displayData.texture as PixiTextureData | null;
            runtime.texture = textureData !== null && textureData.renderTexture !== null
                ? textureData.renderTexture : getBuiltinTexture("softCircle");
        }
        else if (appearance.type === "shape") {
            const armatureData = (slot as any)._armature._armatureData as ArmatureData;
            const dragonBonesData = armatureData.parent;
            const shape = dragonBonesData !== null ? dragonBonesData.getShape(appearance.shape) : null;
            if (shape === null) {
                console.warn("Particle shape definition not found: " + appearance.shape);
                runtime.texture = getBuiltinTexture("softCircle");
            }
            else if (appearance.bake) {
                const baked = getBakedShapeTexture(shape);
                runtime.texture = baked.texture;
                runtime.shapeScale = baked.scale;
            }
            else {
                runtime.shape = shape;
                const bounds = shapeBounds(shape);
                runtime.shapeScale = 1.0 / Math.max(bounds.width, bounds.height);
                runtime.shapeCenterX = bounds.minX + bounds.width / 2;
                runtime.shapeCenterY = bounds.minY + bounds.height / 2;
            }
        }
        else {
            runtime.texture = getBuiltinTexture(appearance.name || "softCircle");
        }
    }

    function syncRenderObjects(runtime: PixiParticleRuntime): void {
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
            else {
                const texture = runtime.texture as PIXI.Texture;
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

    const pixiSlotPrototype = PixiSlot.prototype as any;
    const originalReplaceDisplay = pixiSlotPrototype._replaceDisplay;
    const originalDisposeDisplay = pixiSlotPrototype._disposeDisplay;
    const originalUpdateTransformV4 = pixiSlotPrototype._updateTransformV4;
    const originalUpdateTransformV3 = pixiSlotPrototype._updateTransformV3;

    function isWorldParticleDisplay(slot: Slot): boolean {
        const displayData = slot._particleDisplayData;
        return displayData !== null && displayData.particle !== null && !displayData.particle.localSpace &&
            (slot as any)._renderDisplay === slot.particleDisplay;
    }

    pixiSlotPrototype._updateTransformV4 = function (this: Slot): void {
        if (isWorldParticleDisplay(this)) {
            // World-space particles live in armature space; the container
            // itself must not follow the bone.
            (this.particleDisplay as PIXI.Container).setTransform(0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 0.0);
            return;
        }
        originalUpdateTransformV4.call(this);
    };
    pixiSlotPrototype._updateTransformV3 = function (this: Slot): void {
        if (isWorldParticleDisplay(this)) {
            (this.particleDisplay as PIXI.Container).setTransform(0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 0.0);
            return;
        }
        originalUpdateTransformV3.call(this);
    };

    pixiSlotPrototype._replaceDisplay = function (this: Slot, value: any): void {
        const particleDisplay = this.particleDisplay as PIXI.Container | null;
        const runtime = particleDisplay !== null
            ? (particleDisplay as any).__particleRuntime as PixiParticleRuntime | undefined : undefined;
        const keepAlive = value === particleDisplay && runtime !== undefined &&
            runtime.simulation !== null && runtime.simulation.aliveCount > 0 &&
            particleDisplay !== null && particleDisplay.parent !== null;

        if (keepAlive) {
            // Display switched away: stop emitting (handled in
            // _updateParticle) but keep the container in the armature so
            // live particles fade out naturally. It is removed there once
            // the last particle dies.
            const container = (this as any)._armature.display as PIXI.Container;
            const renderDisplay = (this as any)._renderDisplay as PIXI.Container;
            container.addChild(renderDisplay);
            return;
        }
        originalReplaceDisplay.call(this, value);
    };

    pixiSlotPrototype._disposeDisplay = function (this: Slot, value: any, isRelease: boolean): void {
        if (value !== null && value !== undefined && (value as any).__particleRuntime !== undefined) {
            const runtime = (value as any).__particleRuntime as PixiParticleRuntime;
            runtime.simulation = null;
            runtime.displayData = null;
            runtime.pool.length = 0;
            runtime.graphicsPool.length = 0;
            (value as any).__particleRuntime = undefined;
            if (!isRelease) {
                (value as PIXI.Container).destroy({ children: true });
            }
            return;
        }
        originalDisposeDisplay.call(this, value, isRelease);
    };

    pixiSlotPrototype._updateParticle = function (this: Slot, passedTime: number): void {
        const particleDisplay = this.particleDisplay as PIXI.Container | null;
        if (particleDisplay === null) {
            return;
        }

        const displayData = this._particleDisplayData;
        const emitting = displayData !== null && displayData.particle !== null;
        const existing = (particleDisplay as any).__particleRuntime as PixiParticleRuntime | undefined;

        if (!emitting && (existing === undefined || existing.simulation === null || existing.simulation.aliveCount === 0)) {
            if (existing !== undefined && particleDisplay.parent !== null &&
                (this as any)._renderDisplay !== particleDisplay) {
                particleDisplay.parent.removeChild(particleDisplay);
            }
            return;
        }

        const runtime = getRuntime(this);

        if (emitting && runtime.displayData !== displayData) {
            runtime.displayData = displayData;
            runtime.simulation = new ParticleSimulation(
                (displayData as ParticleDisplayData).particle as ParticleData,
                (displayData as ParticleDisplayData).emissionScale,
                (displayData as ParticleDisplayData).sizeScale,
                (displayData as ParticleDisplayData).seedOffset
            );
            runtime.prewarmed = false;
            resolveAppearance(this, runtime, displayData as ParticleDisplayData);
        }

        const simulation = runtime.simulation as ParticleSimulation;
        const data = simulation.data;
        const matrix = this.globalTransformMatrix;
        const boneScale = Math.sqrt(matrix.a * matrix.a + matrix.b * matrix.b) || 1.0;
        const emitter: ParticleEmitterState = data.localSpace
            ? { x: 0.0, y: 0.0, rotation: 0.0, scale: 1.0, intensity: 0.0, emitting }
            : {
                x: matrix.tx, y: matrix.ty,
                rotation: Math.atan2(matrix.b, matrix.a),
                scale: boneScale, intensity: 0.0, emitting
            };
        emitter.intensity = emitting
            ? (displayData as ParticleDisplayData).intensity * this.particleIntensity : 0.0;

        if (this._particleResetDirty) {
            this._particleResetDirty = false;
            simulation.reset();
            runtime.prewarmed = false;
        }

        if (emitting && !runtime.wasEmitting && !data.loop && simulation.aliveCount === 0) {
            // Re-activating a one-shot effect restarts it from its seed.
            simulation.reset();
            runtime.prewarmed = false;
        }

        if (emitting && !runtime.wasEmitting && data.prewarm && !runtime.prewarmed) {
            runtime.prewarmed = true;
            simulation.prewarm(emitter);
        }
        runtime.wasEmitting = emitting;

        simulation.advance(passedTime, emitter);
        syncRenderObjects(runtime);

        // Particle blendMode is a string in the data format; Pixi v7
        // wants the BLEND_MODES enum. Apply it where it takes effect:
        // the ParticleContainer and each vector Graphics.
        const blendMode = data.blendMode === "add" ? PIXI.BLEND_MODES.ADD
            : data.blendMode === "screen" ? PIXI.BLEND_MODES.SCREEN
            : data.blendMode === "multiply" ? PIXI.BLEND_MODES.MULTIPLY
            : PIXI.BLEND_MODES.NORMAL;
        runtime.container.blendMode = blendMode;
        for (const graphics of runtime.graphicsPool) {
            graphics.blendMode = blendMode;
        }
        const parentBone = (this as any)._parent;
        particleDisplay.visible = (parentBone === null || parentBone.visible) && (this as any)._visible;

        if (!emitting && simulation.aliveCount === 0 && particleDisplay.parent !== null &&
            (this as any)._renderDisplay !== particleDisplay) {
            particleDisplay.parent.removeChild(particleDisplay);
        }
    };
}

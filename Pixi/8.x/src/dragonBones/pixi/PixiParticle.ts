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
     * - PixiJS 8.x armature particle displays (full build only).
     *
     *   This file is included only by tsconfig.full.json. It registers
     *   particle support by overriding the optional Slot._updateParticle
     *   hook on PixiSlot, so the standard build keeps the empty hook and
     *   carries no simulation or rendering code. Rendering itself lives
     *   in PixiParticleRenderer (PixiParticleEmitter.ts), shared with
     *   the standalone particle build the editor previews with.
     * @internal
     */
    interface PixiParticleRuntime {
        renderer: PixiParticleRenderer;
        displayData: ParticleDisplayData | null;
        wasEmitting: boolean;
        prewarmed: boolean;
    }

    function getRuntime(slot: Slot): PixiParticleRuntime {
        const display = slot.particleDisplay as PIXI.Container;
        let runtime = (display as any).__particleRuntime as PixiParticleRuntime | undefined;
        if (runtime === undefined) {
            runtime = {
                renderer: new PixiParticleRenderer(display),
                displayData: null,
                wasEmitting: false,
                prewarmed: false
            };
            (display as any).__particleRuntime = runtime;
        }
        return runtime;
    }

    function resolveAppearance(slot: Slot, runtime: PixiParticleRuntime, displayData: ParticleDisplayData): void {
        const data = displayData.particle as ParticleData;
        const appearance = data.appearance;

        if (appearance.type === "texture") {
            const textureData = displayData.texture as PixiTextureData | null;
            if (textureData !== null && textureData.renderTexture !== null) {
                runtime.renderer.setTextureAppearance(textureData.renderTexture);
            }
            else {
                runtime.renderer.setBuiltinAppearance("softCircle");
            }
        }
        else if (appearance.type === "shape") {
            const armatureData = (slot as any)._armature._armatureData as ArmatureData;
            const dragonBonesData = armatureData.parent;
            const shape = dragonBonesData !== null ? dragonBonesData.getShape(appearance.shape) : null;
            if (shape === null) {
                console.warn("Particle shape definition not found: " + appearance.shape);
                runtime.renderer.setBuiltinAppearance("softCircle");
            }
            else {
                runtime.renderer.setShapeAppearance(shape, appearance.bake);
            }
        }
        else {
            runtime.renderer.setBuiltinAppearance(appearance.name || "softCircle");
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
            (this.particleDisplay as PIXI.Container).updateTransform(
                { x: 0.0, y: 0.0, scaleX: 1.0, scaleY: 1.0, rotation: 0.0, skewX: 0.0, skewY: 0.0 }
            );
            return;
        }
        originalUpdateTransformV4.call(this);
    };
    pixiSlotPrototype._updateTransformV3 = function (this: Slot): void {
        if (isWorldParticleDisplay(this)) {
            (this.particleDisplay as PIXI.Container).updateTransform(
                { x: 0.0, y: 0.0, scaleX: 1.0, scaleY: 1.0, rotation: 0.0, skewX: 0.0, skewY: 0.0 }
            );
            return;
        }
        originalUpdateTransformV3.call(this);
    };

    pixiSlotPrototype._replaceDisplay = function (this: Slot, value: any): void {
        const particleDisplay = this.particleDisplay as PIXI.Container | null;
        const runtime = particleDisplay !== null
            ? (particleDisplay as any).__particleRuntime as PixiParticleRuntime | undefined : undefined;
        const keepAlive = value === particleDisplay && runtime !== undefined &&
            runtime.renderer.simulation !== null && runtime.renderer.simulation.aliveCount > 0 &&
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
            runtime.renderer.dispose();
            runtime.displayData = null;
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

        if (!emitting && (existing === undefined || existing.renderer.simulation === null ||
            existing.renderer.simulation.aliveCount === 0)) {
            if (existing !== undefined && particleDisplay.parent !== null &&
                (this as any)._renderDisplay !== particleDisplay) {
                particleDisplay.parent.removeChild(particleDisplay);
            }
            return;
        }

        const runtime = getRuntime(this);

        if (emitting && runtime.displayData !== displayData) {
            runtime.displayData = displayData;
            runtime.renderer.simulation = new ParticleSimulation(
                (displayData as ParticleDisplayData).particle as ParticleData,
                (displayData as ParticleDisplayData).emissionScale,
                (displayData as ParticleDisplayData).sizeScale,
                (displayData as ParticleDisplayData).seedOffset
            );
            runtime.prewarmed = false;
            resolveAppearance(this, runtime, displayData as ParticleDisplayData);
        }

        const simulation = runtime.renderer.simulation as ParticleSimulation;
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

        runtime.renderer.advance(passedTime, emitter);

        const parentBone = (this as any)._parent;
        particleDisplay.visible = (parentBone === null || parentBone.visible) && (this as any)._visible;

        if (!emitting && simulation.aliveCount === 0 && particleDisplay.parent !== null &&
            (this as any)._renderDisplay !== particleDisplay) {
            particleDisplay.parent.removeChild(particleDisplay);
        }
    };
}

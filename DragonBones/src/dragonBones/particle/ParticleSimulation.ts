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
     * - One live particle. Instances are pooled inside ParticleSimulation;
     *   renderers read them, never allocate per frame.
     * @internal
     */
    export interface ParticleState {
        alive: boolean;
        x: number;
        y: number;
        vx: number;
        vy: number;
        age: number;
        life: number;
        sizeStart: number;
        sizeEnd: number;
        rotation: number;
        rotationSpeed: number;
    }
    /**
     * - Emitter transform/state for one advance call. Position and angle
     *   are in the simulation space: armature space for world-space
     *   particles, slot local space (0, 0) for local-space particles.
     * @internal
     */
    export interface ParticleEmitterState {
        x: number;
        y: number;
        /** - Bone rotation in radians, added to the definition angle. */
        rotation: number;
        scale: number;
        intensity: number;
        emitting: boolean;
    }
    /**
     * - Deterministic particle simulation core (full build only).
     *
     *   Design follows the evaluated @particlr/runtime 0.11.0 approach:
     *   a simulation core separated from rendering, seeded PRNG (mulberry32),
     *   no Math.random / wall-clock reads, and a fixed 1/60 substep
     *   accumulator so the same data + seed + elapsed time produces the
     *   same frames at any render frame rate, in the editor preview and
     *   in the runtime alike. The LoongBones particle definition is the
     *   canonical format; it is converted to this simulation directly.
     *
     *   This file is intentionally not part of the standard build file
     *   list; only the full build (tsconfig.full.json) includes it.
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 确定性粒子模拟核心（仅完整版）。种子随机、无 Math.random、
     *   1/60 固定子步累加器，编辑器预览与 runtime 同数据同效果。
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class ParticleSimulation {
        public static readonly STEP: number = 1.0 / 60.0;

        public readonly data: ParticleData;
        public readonly particles: Array<ParticleState> = [];
        public aliveCount: number = 0;

        /** - Instance overrides; editable live (editor preview). Seed
         *   offset takes effect on the next reset(). */
        public emissionScale: number;
        public sizeScale: number;
        public seedOffset: number;
        private _rngState: number = 1;
        private _accumulator: number = 0.0;
        private _emissionAccumulator: number = 0.0;
        private _burstTimer: number = 0.0;
        private _emissionTime: number = 0.0;
        private _started: boolean = false;
        private _finished: boolean = false;

        public constructor(data: ParticleData, emissionScale: number = 1.0, sizeScale: number = 1.0, seedOffset: number = 0) {
            this.data = data;
            this.emissionScale = emissionScale;
            this.sizeScale = sizeScale;
            this.seedOffset = seedOffset;
            for (let i = 0, l = data.maxParticles; i < l; ++i) {
                this.particles.push({
                    alive: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1,
                    sizeStart: 0, sizeEnd: 0, rotation: 0, rotationSpeed: 0
                });
            }
            this.reset();
        }

        public reset(): void {
            const seed = (this.data.seed + this.seedOffset) | 0;
            this._rngState = (seed === 0 ? 0x9e3779b9 : seed) >>> 0;
            this._accumulator = 0.0;
            this._emissionAccumulator = 0.0;
            this._burstTimer = 0.0;
            this._emissionTime = 0.0;
            this._started = false;
            this._finished = false;
            this.aliveCount = 0;
            for (const particle of this.particles) {
                particle.alive = false;
            }
        }

        /** - Grow the particle pool when a live-edited definition
         *   raises maxParticles (editor preview). */
        public ensureCapacity(): void {
            while (this.particles.length < this.data.maxParticles) {
                this.particles.push({
                    alive: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1,
                    sizeStart: 0, sizeEnd: 0, rotation: 0, rotationSpeed: 0
                });
            }
        }

        private _random(): number {
            // mulberry32: small, fast, fully deterministic.
            let t = this._rngState = (this._rngState + 0x6D2B79F5) >>> 0;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        }

        private _range(min: number, max: number): number {
            return min + (max - min) * this._random();
        }

        private _spawn(emitter: ParticleEmitterState): void {
            const data = this.data;
            for (const particle of this.particles) {
                if (particle.alive) {
                    continue;
                }

                let offsetX = 0.0;
                let offsetY = 0.0;
                if (data.emitterShape === "circle" && data.emitterRadius > 0.0) {
                    const radius = data.emitterRadius * Math.sqrt(this._random());
                    const theta = this._random() * Math.PI * 2.0;
                    offsetX = Math.cos(theta) * radius;
                    offsetY = Math.sin(theta) * radius;
                }
                else if (data.emitterShape === "box") {
                    offsetX = (this._random() - 0.5) * data.emitterWidth;
                    offsetY = (this._random() - 0.5) * data.emitterHeight;
                }

                const angle = emitter.rotation +
                    (data.angle + (this._random() - 0.5) * data.spread) * Math.PI / 180.0;
                const speed = this._range(data.speedMin, data.speedMax) * emitter.scale;
                const sizeFactor = 1.0 + (this._random() * 2.0 - 1.0) * data.sizeVariation;

                particle.alive = true;
                particle.x = emitter.x + offsetX * emitter.scale;
                particle.y = emitter.y + offsetY * emitter.scale;
                particle.vx = Math.cos(angle) * speed;
                particle.vy = Math.sin(angle) * speed;
                particle.age = 0.0;
                particle.life = this._range(data.lifetimeMin, data.lifetimeMax);
                particle.sizeStart = data.sizeStart * this.sizeScale * emitter.scale * sizeFactor;
                particle.sizeEnd = data.sizeEnd * this.sizeScale * emitter.scale * sizeFactor;
                particle.rotation = data.randomRotation ? this._random() * Math.PI * 2.0 : 0.0;
                particle.rotationSpeed = this._range(data.rotationSpeedMin, data.rotationSpeedMax) * Math.PI / 180.0;
                this.aliveCount++;
                return;
            }
            // Pool exhausted: maxParticles is the hard guard, drop spawn.
        }

        private _step(emitter: ParticleEmitterState): void {
            const data = this.data;
            const dt = ParticleSimulation.STEP;

            const emissionActive = emitter.emitting && !this._finished && emitter.intensity > 0.0;
            if (emissionActive) {
                if (!this._started) {
                    this._started = true;
                    if (data.burstCount > 0) {
                        const count = Math.round(data.burstCount * emitter.intensity);
                        for (let i = 0; i < count; ++i) {
                            this._spawn(emitter);
                        }
                        this._burstTimer = data.burstInterval;
                    }
                }

                this._emissionTime += dt;
                if (!data.loop && data.duration > 0.0 && this._emissionTime >= data.duration) {
                    this._finished = true;
                }
                else {
                    if (data.emissionRate > 0.0) {
                        this._emissionAccumulator += data.emissionRate * this.emissionScale * emitter.intensity * dt;
                        while (this._emissionAccumulator >= 1.0) {
                            this._emissionAccumulator -= 1.0;
                            this._spawn(emitter);
                        }
                    }

                    if (data.burstCount > 0 && data.burstInterval > 0.0 && (data.loop || data.duration > 0.0)) {
                        this._burstTimer -= dt;
                        if (this._burstTimer <= 0.0) {
                            this._burstTimer += data.burstInterval;
                            const count = Math.round(data.burstCount * emitter.intensity);
                            for (let i = 0; i < count; ++i) {
                                this._spawn(emitter);
                            }
                        }
                    }
                }
            }

            const dragFactor = data.drag > 0.0 ? Math.max(0.0, 1.0 - data.drag * dt) : 1.0;
            for (const particle of this.particles) {
                if (!particle.alive) {
                    continue;
                }

                particle.age += dt;
                if (particle.age >= particle.life) {
                    particle.alive = false;
                    this.aliveCount--;
                    continue;
                }

                particle.vx = particle.vx * dragFactor + data.gravityX * dt;
                particle.vy = particle.vy * dragFactor + data.gravityY * dt;
                particle.x += particle.vx * dt;
                particle.y += particle.vy * dt;
                particle.rotation += particle.rotationSpeed * dt;
            }
        }

        /**
         * - Advance by elapsed seconds using fixed 1/60 substeps. Long
         *   hitches are clamped so a stalled frame cannot spiral.
         */
        public advance(passedTime: number, emitter: ParticleEmitterState): void {
            if (passedTime <= 0.0) {
                return;
            }

            this._accumulator += Math.min(passedTime, 0.25);
            // Epsilon keeps 24/30/60/120/144 Hz chunking on the same
            // substep count despite floating point summation order.
            while (this._accumulator >= ParticleSimulation.STEP - 1e-9) {
                this._accumulator = Math.max(0.0, this._accumulator - ParticleSimulation.STEP);
                this._step(emitter);
            }
        }

        /** - Simulate ahead so looping effects start fully developed. */
        public prewarm(emitter: ParticleEmitterState): void {
            const steps = Math.ceil(this.data.lifetimeMax / ParticleSimulation.STEP);
            for (let i = 0; i < steps; ++i) {
                this._step(emitter);
            }
        }

        public get finished(): boolean {
            return this._finished;
        }

        /** - Deterministic fingerprint of live particles, for tests. */
        public hash(): string {
            let hash = 2166136261;
            for (const particle of this.particles) {
                if (!particle.alive) {
                    continue;
                }
                const values = [particle.x, particle.y, particle.vx, particle.vy, particle.age];
                for (const value of values) {
                    const quantized = Math.round(value * 1000.0) | 0;
                    hash ^= quantized & 0xff;
                    hash = Math.imul(hash, 16777619);
                    hash ^= (quantized >> 8) & 0xff;
                    hash = Math.imul(hash, 16777619);
                    hash ^= (quantized >> 16) & 0xff;
                    hash = Math.imul(hash, 16777619);
                }
            }
            return (hash >>> 0).toString(16) + ":" + this.aliveCount;
        }
    }

/**
 * - Full particle definition parser, registered into
 *   dragonBones.particleDefinitionParser by this file. The standard
 *   build does not include this file, so definitions parse as
 *   name-only stubs there and are skipped.
 * @internal
 */
    // Raw-value readers with the same semantics as the skeleton
    // parser's, duplicated here so the standalone particle build does
    // not need the whole skeleton parser.
    function particleRawBoolean(rawData: any, key: string, defaultValue: boolean): boolean {
        if (key in rawData) {
            const value = rawData[key];
            const type = typeof value;
            if (type === "boolean") {
                return value;
            }
            else if (type === "string") {
                switch (value) {
                    case "0":
                    case "NaN":
                    case "":
                    case "false":
                    case "null":
                    case "undefined":
                        return false;
                    default:
                        return true;
                }
            }
            else {
                return !!value;
            }
        }
        return defaultValue;
    }

    function particleRawNumber(rawData: any, key: string, defaultValue: number): number {
        if (key in rawData) {
            const value = rawData[key];
            if (value === null || value === "NaN") {
                return defaultValue;
            }
            return +value || 0;
        }
        return defaultValue;
    }

    function particleRawString(rawData: any, key: string, defaultValue: string): string {
        if (key in rawData) {
            const value = rawData[key];
            return typeof value === "string" ? value : String(value);
        }
        return defaultValue;
    }

    function particleRawColor(rawData: any, key: string, defaultValue: number): number {
        if (key in rawData) {
            const value = rawData[key];
            if (typeof value === "string") {
                const text = value.trim();
                if (text.charAt(0) === "#") {
                    const parsed = parseInt(text.substring(1), 16);
                    return isNaN(parsed) ? defaultValue : parsed & 0xffffff;
                }
                if (text.length > 2 && text.charAt(0) === "0" && (text.charAt(1) === "x" || text.charAt(1) === "X")) {
                    const parsed = parseInt(text.substring(2), 16);
                    return isNaN(parsed) ? defaultValue : parsed & 0xffffff;
                }
            }
            const parsed = +value;
            return isNaN(parsed) ? defaultValue : parsed & 0xffffff;
        }
        return defaultValue;
    }

    export function parseParticleDefinition(rawData: any, scale: number): ParticleData {
        const particle = BaseObject.borrowObject(ParticleData);
        const range = (value: any, min: number, max: number): Array<number> => {
            if (Array.isArray(value)) {
                return [value.length > 0 ? +value[0] : min, value.length > 1 ? +value[1] : (value.length > 0 ? +value[0] : max)];
            }
            if (typeof value === "number") {
                return [value, value];
            }
            return [min, max];
        };
        const num = (key: string, defaultValue: number): number => particleRawNumber(rawData, key, defaultValue);

        particle.name = particleRawString(rawData, "name", "");
        particle.version = num("version", 1);
        particle.emissionRate = num("emissionRate", particle.emissionRate);
        const burst = rawData.burst;
        if (burst && typeof burst === "object") {
            particle.burstCount = particleRawNumber(burst, "count", 0);
            particle.burstInterval = particleRawNumber(burst, "interval", 1.0);
        }
        particle.burstCount = num("burstCount", particle.burstCount);
        particle.burstInterval = num("burstInterval", particle.burstInterval);
        particle.duration = num("duration", 0.0);
        particle.loop = particleRawBoolean(rawData, "loop", true);
        particle.prewarm = particleRawBoolean(rawData, "prewarm", false);
        particle.localSpace = particleRawBoolean(rawData, "localSpace", false);

        const lifetime = range(rawData.lifetime, particle.lifetimeMin, particle.lifetimeMax);
        particle.lifetimeMin = Math.max(0.01, lifetime[0]);
        particle.lifetimeMax = Math.max(particle.lifetimeMin, lifetime[1]);
        const speed = range(rawData.speed, particle.speedMin, particle.speedMax);
        particle.speedMin = speed[0] * scale;
        particle.speedMax = speed[1] * scale;
        particle.angle = num("angle", particle.angle);
        particle.spread = num("spread", particle.spread);

        const emitter = rawData.emitter && typeof rawData.emitter === "object" ? rawData.emitter : rawData;
        particle.emitterShape = particleRawString(emitter, emitter === rawData ? "emitterShape" : "shape", "point").toLowerCase();
        particle.emitterRadius = particleRawNumber(emitter, emitter === rawData ? "emitterRadius" : "radius", 0.0) * scale;
        particle.emitterWidth = particleRawNumber(emitter, emitter === rawData ? "emitterWidth" : "width", 0.0) * scale;
        particle.emitterHeight = particleRawNumber(emitter, emitter === rawData ? "emitterHeight" : "height", 0.0) * scale;

        if (Array.isArray(rawData.gravity)) {
            particle.gravityX = (+rawData.gravity[0] || 0) * scale;
            particle.gravityY = (+rawData.gravity[1] || 0) * scale;
        }
        else if (rawData.gravity && typeof rawData.gravity === "object") {
            particle.gravityX = particleRawNumber(rawData.gravity, "x", 0.0) * scale;
            particle.gravityY = particleRawNumber(rawData.gravity, "y", 0.0) * scale;
        }
        particle.drag = num("drag", 0.0);

        if (rawData.size && typeof rawData.size === "object") {
            particle.sizeStart = particleRawNumber(rawData.size, "start", particle.sizeStart) * scale;
            particle.sizeEnd = particleRawNumber(rawData.size, "end", particle.sizeEnd) * scale;
        }
        else if (typeof rawData.size === "number") {
            particle.sizeStart = rawData.size * scale;
            particle.sizeEnd = rawData.size * scale;
        }
        particle.sizeStart = num("sizeStart", particle.sizeStart / scale) * scale;
        particle.sizeEnd = num("sizeEnd", particle.sizeEnd / scale) * scale;
        particle.sizeVariation = num("sizeVariation", 0.0);

        if (rawData.color && typeof rawData.color === "object") {
            particle.colorStart = particleRawColor(rawData.color, "start", particle.colorStart);
            particle.colorEnd = particleRawColor(rawData.color, "end", particle.colorEnd);
            const alpha = range(rawData.color.alpha, particle.alphaStart, particle.alphaEnd);
            particle.alphaStart = alpha[0];
            particle.alphaEnd = alpha[1];
        }
        particle.colorStart = particleRawColor(rawData, "colorStart", particle.colorStart);
        particle.colorEnd = particleRawColor(rawData, "colorEnd", particle.colorEnd);
        particle.alphaStart = num("alphaStart", particle.alphaStart);
        particle.alphaEnd = num("alphaEnd", particle.alphaEnd);

        particle.blendMode = particleRawString(rawData, "blendMode", "normal").toLowerCase();
        particle.maxParticles = Math.max(1, Math.min(10000, Math.floor(num("maxParticles", 500))));
        particle.seed = Math.floor(num("seed", 1));
        const rotationSpeed = range(rawData.rotationSpeed, 0.0, 0.0);
        particle.rotationSpeedMin = rotationSpeed[0];
        particle.rotationSpeedMax = rotationSpeed[1];
        particle.randomRotation = particleRawBoolean(rawData, "randomRotation", false);

        const appearance = rawData.appearance;
        if (appearance && typeof appearance === "object") {
            particle.appearance.type = particleRawString(appearance, "type", "builtin").toLowerCase();
            particle.appearance.name = particleRawString(appearance, "name", "softCircle");
            particle.appearance.shape = particleRawString(appearance, "shape", "");
            particle.appearance.bake = particleRawBoolean(appearance, "bake", true);
        }
        else if (typeof rawData.texture === "string") { // Tolerated shorthand.
            particle.appearance.type = "texture";
            particle.appearance.name = rawData.texture;
        }

        return particle;
    }

    particleDefinitionParser = parseParticleDefinition;
}

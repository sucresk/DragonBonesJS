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
     * - Particle appearance: an atlas texture, a shared shape definition
     *   (optionally baked to a texture at load time), or a builtin graphic.
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 粒子外观：图集纹理、共享形状定义（可选择加载时烘焙成纹理）
     *   或内置图形。
     * @version DragonBones 6.0
     * @language zh_CN
     */
    /**
     * - Full particle definition parser hook. Null in the standard build
     *   (definitions parse as name-only stubs and are skipped); the full
     *   build registers the real parser from ParticleSimulation.ts.
     * @internal
     */
    export let particleDefinitionParser: ((rawData: any, scale: number) => ParticleData) | null = null;
    export interface ParticleAppearance {
        type: string; // "texture" | "shape" | "builtin"
        name: string; // Texture name or builtin name.
        shape: string; // Shape definition name when type is "shape".
        bake: boolean; // Bake shape appearance to a texture (default true).
    }
    /**
     * - A shared particle definition declared at the top level of the data
     *   file (`"particle": [{ "name": "fire", "version": 1, ... }]`).
     *   Particle displays reference a definition by name and only carry
     *   small instance overrides, so one configuration is stored once no
     *   matter how many slots use it. See docs/PARTICLE_FORMAT.md.
     *
     *   This class is data only and is part of the standard build so that
     *   particle data parses (and is skipped) without the particle
     *   simulation/rendering code, which ships in the full build only.
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 文件顶层声明的共享粒子定义。粒子显示按名称引用定义，
     *   只带少量实例覆盖参数，一份配置只存一份。
     *   本类只有数据，属于标准版，使粒子数据在不带模拟/渲染代码时
     *   也能解析并跳过；模拟与渲染只在完整版中。
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class ParticleData extends BaseObject {
        public static toString(): string {
            return "[class dragonBones.ParticleData]";
        }

        public name: string;
        public version: number;
        public emissionRate: number;
        public burstCount: number;
        public burstInterval: number;
        /** - Emission duration in seconds. 0 means endless when looping. */
        public duration: number;
        public loop: boolean;
        public prewarm: boolean;
        /** - Simulate in slot local space instead of armature (world) space. */
        public localSpace: boolean;
        public lifetimeMin: number;
        public lifetimeMax: number;
        public speedMin: number;
        public speedMax: number;
        /** - Emission direction in degrees, -90 is up (y-down space). */
        public angle: number;
        public spread: number;
        public emitterShape: string; // "point" | "circle" | "box"
        public emitterRadius: number;
        public emitterWidth: number;
        public emitterHeight: number;
        public gravityX: number;
        public gravityY: number;
        public drag: number;
        public sizeStart: number;
        public sizeEnd: number;
        public sizeVariation: number;
        public colorStart: number;
        public colorEnd: number;
        public alphaStart: number;
        public alphaEnd: number;
        public blendMode: string; // "normal" | "add" | "screen" | "multiply"
        public maxParticles: number;
        public seed: number;
        public rotationSpeedMin: number;
        public rotationSpeedMax: number;
        public randomRotation: boolean;
        public readonly appearance: ParticleAppearance = {
            type: "builtin",
            name: "softCircle",
            shape: "",
            bake: true
        };

        protected _onClear(): void {
            this.name = "";
            this.version = 1;
            this.emissionRate = 30.0;
            this.burstCount = 0;
            this.burstInterval = 1.0;
            this.duration = 0.0;
            this.loop = true;
            this.prewarm = false;
            this.localSpace = false;
            this.lifetimeMin = 0.5;
            this.lifetimeMax = 1.0;
            this.speedMin = 50.0;
            this.speedMax = 100.0;
            this.angle = -90.0;
            this.spread = 30.0;
            this.emitterShape = "point";
            this.emitterRadius = 0.0;
            this.emitterWidth = 0.0;
            this.emitterHeight = 0.0;
            this.gravityX = 0.0;
            this.gravityY = 0.0;
            this.drag = 0.0;
            this.sizeStart = 16.0;
            this.sizeEnd = 4.0;
            this.sizeVariation = 0.0;
            this.colorStart = 0xffffff;
            this.colorEnd = 0xffffff;
            this.alphaStart = 1.0;
            this.alphaEnd = 0.0;
            this.blendMode = "normal";
            this.maxParticles = 500;
            this.seed = 1;
            this.rotationSpeedMin = 0.0;
            this.rotationSpeedMax = 0.0;
            this.randomRotation = false;
            this.appearance.type = "builtin";
            this.appearance.name = "softCircle";
            this.appearance.shape = "";
            this.appearance.bake = true;
        }
    }
}

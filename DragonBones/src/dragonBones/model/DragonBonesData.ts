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
     * - The DragonBones data.
     * A DragonBones data contains multiple armature data.
     * @see dragonBones.ArmatureData
     * @version DragonBones 3.0
     * @language en_US
     */
    /**
     * - 龙骨数据。
     * 一个龙骨数据包含多个骨架数据。
     * @see dragonBones.ArmatureData
     * @version DragonBones 3.0
     * @language zh_CN
     */
    export class DragonBonesData extends BaseObject {
        public static toString(): string {
            return "[class dragonBones.DragonBonesData]";
        }
        /**
         * @private
         */
        public autoSearch: boolean;
        /**
         * - The animation frame rate.
         * @version DragonBones 3.0
         * @language en_US
         */
        /**
         * - 动画帧频。
         * @version DragonBones 3.0
         * @language zh_CN
         */
        public frameRate: number;
        /**
         * - The data version.
         * @version DragonBones 3.0
         * @language en_US
         */
        /**
         * - 数据版本。
         * @version DragonBones 3.0
         * @language zh_CN
         */
        public version: string;
        /**
         * Minimum data version required to play this data as authored.
         * Exporters set it from the features actually used: 6.0-only
         * features require "6.0" so older runtimes reject the data
         * instead of silently misplaying it.
         */
        public compatibleVersion: string;
        /**
         * - The DragonBones data name.
         * The name is consistent with the DragonBones project name.
         * @version DragonBones 3.0
         * @language en_US
         */
        /**
         * - 龙骨数据名称。
         * 该名称与龙骨项目名保持一致。
         * @version DragonBones 3.0
         * @language zh_CN
         */
        public name: string;
        /**
         * @private
         */
        public stage: ArmatureData | null;
        /**
         * @internal
         */
        public readonly frameIndices: Array<number> = [];
        /**
         * @internal
         */
        public readonly cachedFrames: Array<number> = [];
        /**
         * - All armature data names.
         * @version DragonBones 3.0
         * @language en_US
         */
        /**
         * - 所有的骨架数据名称。
         * @version DragonBones 3.0
         * @language zh_CN
         */
        public readonly armatureNames: Array<string> = [];
        /**
         * @private
         */
        public readonly armatures: Map<ArmatureData> = {};
        /**
         * - All shared shape definition names.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 所有的共享形状定义名称。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public readonly shapeNames: Array<string> = [];
        /**
         * - Shared shape definitions declared at the top level of the data
         *   file. Shape displays reference these by name instead of
         *   embedding a copy of the vertices and paths.
         * @private
         */
        public readonly shapes: Map<ShapeData> = {};
        /**
         * - All shared particle definition names.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 所有的共享粒子定义名称。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public readonly particleNames: Array<string> = [];
        /**
         * - Shared particle definitions declared at the top level of the
         *   data file. Particle displays reference these by name.
         * @private
         */
        public readonly particles: Map<ParticleData> = {};
        /**
         * - All shared state machine definition names.
         * @version DragonBones 6.0
         * @language en_US
         */
        public readonly fsmNames: Array<string> = [];
        /**
         * - Shared state machine definitions declared in the top-level
         *   "fsm" library. Armature data references these by name.
         * @private
         */
        public readonly fsms: Map<FsmData> = {};
        /**
         * @internal
         */
        public binary: ArrayBuffer;
        /**
         * @internal
         */
        public intArray: Int16Array;
        /**
         * @internal
         */
        public floatArray: Float32Array;
        /**
         * @internal
         */
        public frameIntArray: Int16Array;
        /**
         * @internal
         */
        public frameFloatArray: Float32Array;
        /**
         * @internal
         */
        public frameArray: Int16Array;
        /**
         * @internal
         */
        public timelineArray: Uint16Array;
        /**
         * @internal
         */
        public colorArray: Int16Array | Uint16Array;
        /**
         * @private
         */
        public userData: UserData | null = null; // Initial value.

        protected _onClear(): void {
            for (let k in this.armatures) {
                this.armatures[k].returnToPool();
                delete this.armatures[k];
            }

            for (let k in this.shapes) {
                this.shapes[k].returnToPool();
                delete this.shapes[k];
            }

            for (let k in this.particles) {
                this.particles[k].returnToPool();
                delete this.particles[k];
            }

            for (let k in this.fsms) {
                this.fsms[k].returnToPool();
                delete this.fsms[k];
            }

            if (this.userData !== null) {
                this.userData.returnToPool();
            }

            this.autoSearch = false;
            this.frameRate = 0;
            this.version = "";
            this.compatibleVersion = "";
            this.name = "";
            this.stage = null;
            this.frameIndices.length = 0;
            this.cachedFrames.length = 0;
            this.armatureNames.length = 0;
            this.shapeNames.length = 0;
            this.particleNames.length = 0;
            this.fsmNames.length = 0;
            //this.armatures.clear();
            this.binary = null as any; //
            this.intArray = null as any; //
            this.floatArray = null as any; //
            this.frameIntArray = null as any; //
            this.frameFloatArray = null as any; //
            this.frameArray = null as any; //
            this.timelineArray = null as any; //
            this.colorArray = null as any; //
            this.userData = null;
        }
        /**
         * @internal
         */
        public addArmature(value: ArmatureData): void {
            if (value.name in this.armatures) {
                console.warn("Same armature: " + value.name);
                return;
            }

            value.parent = this;
            this.armatures[value.name] = value;
            this.armatureNames.push(value.name);
        }
        /**
         * - Get a specific armature data.
         * @param armatureName - The armature data name.
         * @version DragonBones 3.0
         * @language en_US
         */
        /**
         * - 获取特定的骨架数据。
         * @param armatureName - 骨架数据名称。
         * @version DragonBones 3.0
         * @language zh_CN
         */
        public getArmature(armatureName: string): ArmatureData | null {
            return armatureName in this.armatures ? this.armatures[armatureName] : null;
        }
        /**
         * @internal
         */
        public addShape(value: ShapeData): boolean {
            if (value.name in this.shapes) {
                console.warn("Same shape: " + value.name);
                return false;
            }

            this.shapes[value.name] = value;
            this.shapeNames.push(value.name);
            return true;
        }
        /**
         * - Get a shared shape definition by name.
         * @param shapeName - The shape definition name.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 按名称获取共享形状定义。
         * @param shapeName - 形状定义名称。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public getShape(shapeName: string): ShapeData | null {
            return shapeName in this.shapes ? this.shapes[shapeName] : null;
        }
        /**
         * @internal
         */
        public addParticle(value: ParticleData): boolean {
            if (value.name in this.particles) {
                console.warn("Same particle: " + value.name);
                return false;
            }

            this.particles[value.name] = value;
            this.particleNames.push(value.name);
            return true;
        }
        /**
         * - Get a shared particle definition by name.
         * @param particleName - The particle definition name.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 按名称获取共享粒子定义。
         * @param particleName - 粒子定义名称。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public getParticle(particleName: string): ParticleData | null {
            return particleName in this.particles ? this.particles[particleName] : null;
        }
        /**
         * @internal
         */
        public addFsm(value: FsmData): boolean {
            if (value.name in this.fsms) {
                return false;
            }

            this.fsms[value.name] = value;
            this.fsmNames.push(value.name);
            return true;
        }
        /**
         * - Get a shared state machine definition by name.
         * @param fsmName - The state machine definition name.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 按名称获取共享状态机定义。
         * @param fsmName - 状态机定义名称。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public getFsm(fsmName: string): FsmData | null {
            return fsmName in this.fsms ? this.fsms[fsmName] : null;
        }
    }
}
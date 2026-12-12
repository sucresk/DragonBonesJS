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
     * @private
     */
    export class GeometryData {
        public isShared: boolean;
        public inheritDeform: boolean;
        public offset: number;
        public data: DragonBonesData;
        public weight: WeightData | null = null; // Initial value.

        public clear(): void {
            if (!this.isShared && this.weight !== null) {
                this.weight.returnToPool();
            }

            this.isShared = false;
            this.inheritDeform = false;
            this.offset = 0;
            this.data = null as any;
            this.weight = null;
        }

        public shareFrom(value: GeometryData): void {
            this.isShared = true;
            this.offset = value.offset;
            this.weight = value.weight;
        }

        public get vertexCount(): number {
            const intArray = this.data.intArray;
            return intArray[this.offset + dragonBones.BinaryOffset.GeometryVertexCount];
        }

        public get triangleCount(): number {
            const intArray = this.data.intArray;
            return intArray[this.offset + dragonBones.BinaryOffset.GeometryTriangleCount];
        }
    }
    /**
     * @private
     */
    export abstract class DisplayData extends BaseObject {
        public type: DisplayType;
        public name: string;
        public path: string;
        public readonly transform: Transform = new Transform();
        public parent: SkinData;
        /**
         * - Whether this display acts as a mask for neighbouring slots.
         * @internal
         */
        public mask: boolean;
        /**
         * - Mask direction: true masks the following slots in display order,
         *   false masks the preceding slots.
         * @internal
         */
        public maskUp: boolean;
        /**
         * - How many neighbouring slots this display masks.
         * @internal
         */
        public maskRange: number;

        protected _onClear(): void {
            this.name = "";
            this.path = "";
            this.transform.identity();
            this.parent = null as any; //
            this.mask = false;
            this.maskUp = false;
            this.maskRange = 0;
        }
    }
    /**
     * @private
     */
    export abstract class SkinnedDisplayData extends DisplayData {
        public readonly geometry: GeometryData = new GeometryData();
    }
    /**
     * @private
     */
    export class ImageDisplayData extends DisplayData {
        public static toString(): string {
            return "[class dragonBones.ImageDisplayData]";
        }

        public readonly pivot: Point = new Point();
        public texture: TextureData | null;

        protected _onClear(): void {
            super._onClear();

            this.type = DisplayType.Image;
            this.pivot.clear();
            this.texture = null;
        }
    }
    /**
     * @private
     */
    export class ArmatureDisplayData extends DisplayData {
        public static toString(): string {
            return "[class dragonBones.ArmatureDisplayData]";
        }

        public inheritAnimation: boolean;
        public readonly actions: Array<ActionData> = [];
        public armature: ArmatureData | null;

        protected _onClear(): void {
            super._onClear();

            for (const action of this.actions) {
                action.returnToPool();
            }

            this.type = DisplayType.Armature;
            this.inheritAnimation = false;
            this.actions.length = 0;
            this.armature = null;
        }
        /**
         * @private
         */
        public addAction(value: ActionData): void {
            this.actions.push(value);
        }
    }
    /**
     * @private
     */
    export class MeshDisplayData extends SkinnedDisplayData {
        public static toString(): string {
            return "[class dragonBones.MeshDisplayData]";
        }

        public texture: TextureData | null;

        protected _onClear(): void {
            super._onClear();

            this.type = DisplayType.Mesh;
            this.geometry.clear();
            this.texture = null;
        }
    }
    /**
     * @private
     */
    export class BoundingBoxDisplayData extends DisplayData {
        public static toString(): string {
            return "[class dragonBones.BoundingBoxDisplayData]";
        }

        public boundingBox: BoundingBoxData | null = null; // Initial value.

        protected _onClear(): void {
            super._onClear();

            if (this.boundingBox !== null) {
                this.boundingBox.returnToPool();
            }

            this.type = DisplayType.BoundingBox;
            this.boundingBox = null;
        }
    }
    /**
     * @private
     */
    export class PathDisplayData extends SkinnedDisplayData {
        public static toString(): string {
            return "[class dragonBones.PathDisplayData]";
        }
        public closed: boolean;
        public constantSpeed: boolean;
        public readonly curveLengths: Array<number> = [];

        protected _onClear(): void {
            super._onClear();

            this.type = DisplayType.Path;
            this.closed = false;
            this.constantSpeed = false;
            this.geometry.clear();
            this.curveLengths.length = 0;
        }
    }
    /**
     * @private
     */
    export class WeightData extends BaseObject {
        public static toString(): string {
            return "[class dragonBones.WeightData]";
        }

        public count: number;
        public offset: number;
        public readonly bones: Array<BoneData> = [];

        protected _onClear(): void {
            this.count = 0;
            this.offset = 0;
            this.bones.length = 0;
        }

        public addBone(value: BoneData): void {
            this.bones.push(value);
        }
    }
    /**
     * @private
     */
    export class ShapeDisplayData extends SkinnedDisplayData {
        public static toString(): string {
            return "[class dragonBones.ShapeDisplayData]";
        }

        public shape: ShapeData | null = null; // Initial value.
        /**
         * - Instance colour multiplier (0xRRGGBB) applied over the shape
         *   fill and stroke colours at render time. The shared shape
         *   definition is never modified.
         * @internal
         */
        public color: number;
        /**
         * - Instance opacity multiplier applied over the shape fill and
         *   stroke opacity at render time.
         * @internal
         */
        public opacity: number;

        protected _onClear(): void {
            super._onClear();

            if (this.shape !== null && !this.shape.isShared) {
                this.shape.returnToPool();
            }

            this.type = DisplayType.Shape;
            this.geometry.clear();
            this.shape = null;
            this.color = 0xffffff;
            this.opacity = 1.0;
        }
    }
    /**
     * - A particle display referencing a shared ParticleData definition.
     *   Only small instance overrides live here; the configuration itself
     *   is stored once in the top-level particle library.
     * @private
     */
    export class ParticleDisplayData extends DisplayData {
        public static toString(): string {
            return "[class dragonBones.ParticleDisplayData]";
        }

        public particle: ParticleData | null = null; // Initial value.
        /** - Atlas texture for texture appearance, resolved by the factory. */
        public texture: TextureData | null = null; // Initial value.
        public emissionScale: number;
        public sizeScale: number;
        public seedOffset: number;
        /** - Static emission intensity multiplier (timeline strength). */
        public intensity: number;

        protected _onClear(): void {
            super._onClear();

            this.type = DisplayType.Particle;
            this.particle = null;
            this.texture = null;
            this.emissionScale = 1.0;
            this.sizeScale = 1.0;
            this.seedOffset = 0;
            this.intensity = 1.0;
        }
    }
}

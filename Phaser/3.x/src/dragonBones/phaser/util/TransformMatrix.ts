namespace dragonBones.phaser.util {
    /**
     * Shape of Phaser's `decomposedMatrix`, which the vendored
     * phaser.d.ts only types as `object`.
     */
    export interface DecomposedMatrix {
        translateX: number;
        translateY: number;
        scaleX: number;
        scaleY: number;
        rotation: number;
        skewX: number;
        skewY: number;
    }

    export class TransformMatrix extends Phaser.GameObjects.Components.TransformMatrix {
        constructor(a?: number, b?: number, c?: number, d?: number, tx?: number, ty?: number) {
            super(a, b, c, d, tx, ty);
            const decomposedMatrix = this.decomposedMatrix as DecomposedMatrix;
            decomposedMatrix.skewX = 0;
            decomposedMatrix.skewY = 0;
        }

        decomposeMatrix(): any {
            const decomposedMatrix = this.decomposedMatrix as DecomposedMatrix;

            // sort out rotation / skew..
            const a = this.a;
            const b = this.b;
            const c = this.c;
            const d = this.d;

            const skewX = -Math.atan2(-c, d);
            const skewY = Math.atan2(b, a);

            const delta = Math.abs(skewX + skewY);

            if (delta < 0.00001 || Math.abs(Phaser.Math.PI2 - delta) < 0.00001) {
                decomposedMatrix.rotation = skewY;
                if (a < 0 && d >= 0)
                    decomposedMatrix.rotation += (decomposedMatrix.rotation <= 0) ? Math.PI : -Math.PI;

                decomposedMatrix.skewX = decomposedMatrix.skewY = 0;
            } else {
                decomposedMatrix.rotation = 0;
                decomposedMatrix.skewX = skewX;
                decomposedMatrix.skewY = skewY;
            }

            // next set scale
            decomposedMatrix.scaleX = Math.sqrt((a * a) + (b * b));
            decomposedMatrix.scaleY = Math.sqrt((c * c) + (d * d));

            // next set position
            decomposedMatrix.translateX = this.tx;
            decomposedMatrix.translateY = this.ty;

            return decomposedMatrix;
        }

        applyITRSC(x: number, y: number, rotation: number, scaleX: number, scaleY: number, skewX: number, skewY: number): this {
            this.a = Math.cos(rotation - skewY) * scaleX;
            this.b = Math.sin(rotation - skewY) * scaleX;
            this.c = -Math.sin(rotation + skewX) * scaleY;
            this.d = Math.cos(rotation + skewX) * scaleY;

            this.tx = x;
            this.ty = y;

            return this;
        }

        get skewX(): number {
            return -Math.atan2(-this.c, this.d);
        }

        get skewY(): number {
            return Math.atan2(this.b, this.a);
        }
    }
}

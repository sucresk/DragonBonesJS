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
     * - The PixiJS slot.
     * @version DragonBones 5.6
     * @language en_US
     */
    /**
     * - PixiJS 插槽。
     * @version DragonBones 5.6
     * @language zh_CN
     */
    export class PixiSlot extends Slot {
        public static toString(): string {
            return "[class dragonBones.PixiSlot]";
        }

        private _textureScale: number;
        private _renderDisplay: PIXI.Container | PIXI.Sprite | PIXI.SimpleMesh | PIXI.Graphics;
        private _appliedMaskDisplay: PIXI.Container | null = null;
        private _maskTextureSource: PIXI.Texture | null = null;
        private _maskTexture: PIXI.Texture | null = null;

        protected _onClear(): void {
            super._onClear();

            this._textureScale = 1.0;
            this._renderDisplay = null as any;
            this._appliedMaskDisplay = null;
            this._maskTextureSource = null;
            this._maskTexture = null;
            this._updateTransform = PIXI.VERSION[0] === "3" ? this._updateTransformV3 : this._updateTransformV4;
        }

        protected _initDisplay(value: any, isRetain: boolean): void {
            // tslint:disable-next-line:no-unused-expression
            value;
            // tslint:disable-next-line:no-unused-expression
            isRetain;
        }

        protected _disposeDisplay(value: any, isRelease: boolean): void {
            // tslint:disable-next-line:no-unused-expression
            value;
            if (!isRelease) {
                (value as PIXI.Container).destroy();
            }
        }

        protected _onUpdateDisplay(): void {
            this._renderDisplay = (this._display ? this._display : this._rawDisplay) as PIXI.Container;
        }

        protected _addDisplay(): void {
            const container = this._armature.display as PixiArmatureDisplay;
            container.addChild(this._renderDisplay);
        }

        protected _replaceDisplay(value: any): void {
            const container = this._armature.display as PixiArmatureDisplay;
            const prevDisplay = value as PIXI.Container;
            container.addChild(this._renderDisplay);
            container.swapChildren(this._renderDisplay, prevDisplay);
            container.removeChild(prevDisplay);
            this._textureScale = 1.0;
        }

        protected _removeDisplay(): void {
            this._renderDisplay.parent.removeChild(this._renderDisplay);
        }

        protected _updateZOrder(): void {
            const container = this._armature.display as PixiArmatureDisplay;
            const index = container.getChildIndex(this._renderDisplay);
            if (index === this._zOrder) {
                return;
            }

            container.addChildAt(this._renderDisplay, this._zOrder);
        }
        /**
         * @internal
         */
        public _updateVisible(): void {
            this._renderDisplay.visible = this._parent.visible && this._visible;
        }

        protected _updateBlendMode(): void {
            if (this._renderDisplay instanceof PIXI.Sprite) {
                switch (this._blendMode) {
                    case BlendMode.Normal:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.NORMAL;
                        break;

                    case BlendMode.Add:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.ADD;
                        break;

                    case BlendMode.Darken:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.DARKEN;
                        break;

                    case BlendMode.Difference:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.DIFFERENCE;
                        break;

                    case BlendMode.HardLight:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.HARD_LIGHT;
                        break;

                    case BlendMode.Lighten:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.LIGHTEN;
                        break;

                    case BlendMode.Multiply:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.MULTIPLY;
                        break;

                    case BlendMode.Overlay:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.OVERLAY;
                        break;

                    case BlendMode.Screen:
                        this._renderDisplay.blendMode = PIXI.BLEND_MODES.SCREEN;
                        break;

                    default:
                        break;
                }
            }
            // TODO child armature.
        }

        protected _updateColor(): void {
            const alpha = this._colorTransform.alphaMultiplier * this._globalAlpha;
            this._renderDisplay.alpha = alpha;

            if (this._renderDisplay instanceof PIXI.Sprite || this._renderDisplay instanceof PIXI.SimpleMesh) {
                const color = (Math.round(this._colorTransform.redMultiplier * 0xFF) << 16) + (Math.round(this._colorTransform.greenMultiplier * 0xFF) << 8) + Math.round(this._colorTransform.blueMultiplier * 0xFF);
                this._renderDisplay.tint = color;
            }
            // TODO child armature.
        }

        protected _updateFrame(): void {
            let currentTextureData = this._textureData as (PixiTextureData | null);

            if (this._displayIndex >= 0 && this._display !== null && currentTextureData !== null) {
                let currentTextureAtlasData = currentTextureData.parent as PixiTextureAtlasData;

                if (this._armature.replacedTexture !== null) { // Update replaced texture atlas.
                    if (this._armature._replaceTextureAtlasData === null) {
                        currentTextureAtlasData = BaseObject.borrowObject(PixiTextureAtlasData);
                        currentTextureAtlasData.copyFrom(currentTextureData.parent);
                        currentTextureAtlasData.renderTexture = this._armature.replacedTexture;
                        this._armature._replaceTextureAtlasData = currentTextureAtlasData;
                    }
                    else {
                        currentTextureAtlasData = this._armature._replaceTextureAtlasData as PixiTextureAtlasData;
                    }

                    currentTextureData = currentTextureAtlasData.getTexture(currentTextureData.name) as PixiTextureData;
                }

                const renderTexture = currentTextureData.renderTexture;
                if (renderTexture !== null) {
                    if (this._geometryData !== null) { // Mesh.
                        const data = this._geometryData.data;
                        const intArray = data.intArray;
                        const floatArray = data.floatArray;
                        const vertexCount = intArray[this._geometryData.offset + BinaryOffset.GeometryVertexCount];
                        const triangleCount = intArray[this._geometryData.offset + BinaryOffset.GeometryTriangleCount];
                        let vertexOffset = intArray[this._geometryData.offset + BinaryOffset.GeometryFloatOffset];

                        if (vertexOffset < 0) {
                            vertexOffset += 65536; // Fixed out of bouds bug.
                        }

                        const uvOffset = vertexOffset + vertexCount * 2;
                        const scale = this._armature._armatureData.scale;

                        const meshDisplay = this._renderDisplay as PIXI.SimpleMesh;

                        const vertices = new Float32Array(vertexCount * 2) as any;
                        const uvs = new Float32Array(vertexCount * 2) as any;
                        const indices = new Uint16Array(triangleCount * 3) as any;
                        for (let i = 0, l = vertexCount * 2; i < l; ++i) {
                            vertices[i] = floatArray[vertexOffset + i] * scale;
                        }

                        for (let i = 0; i < triangleCount * 3; ++i) {
                            indices[i] = intArray[this._geometryData.offset + BinaryOffset.GeometryVertexIndices + i];
                        }

                        for (let i = 0, l = vertexCount * 2; i < l; i += 2) {
                            const u = floatArray[uvOffset + i];
                            const v = floatArray[uvOffset + i + 1];

                            if (currentTextureData.rotated) {
                                uvs[i] = 1 - v;
                                uvs[i + 1] = u;
                            } else {
                                uvs[i] = u;
                                uvs[i + 1] = v;
                            }
                        }

                        this._textureScale = 1.0;
                        meshDisplay.texture = renderTexture as any;
                        meshDisplay.vertices = vertices;
                        meshDisplay.uvBuffer.update(uvs); // Pixi v7 SimpleMesh uv buffer.
                        meshDisplay.geometry.addIndex(indices);

                        const isSkinned = this._geometryData.weight !== null;
                        const isSurface = this._parent._boneData.type !== BoneType.Bone;
                        if (isSkinned || isSurface) {
                            this._identityTransform();
                        }
                    }
                    else {
                        // Normal texture.
                        this._textureScale = currentTextureData.parent.scale * this._armature._armatureData.scale;
                        const normalDisplay = this._renderDisplay as PIXI.Sprite;
                        normalDisplay.texture = renderTexture;

                        if (this._mask) {
                            this._applyMaskTexture();
                        }
                    }

                    this._visibleDirty = true;

                    return;
                }
            }

            if (this._geometryData !== null) {
                const meshDisplay = this._renderDisplay as PIXI.SimpleMesh;
                meshDisplay.texture = null as any;
                meshDisplay.x = 0.0;
                meshDisplay.y = 0.0;
                meshDisplay.visible = false;
            }
            else {
                const normalDisplay = this._renderDisplay as PIXI.Sprite;
                normalDisplay.texture = null as any;
                normalDisplay.x = 0.0;
                normalDisplay.y = 0.0;
                normalDisplay.visible = false;
            }
        }

        protected _updateMesh(): void {
            const scale = this._armature._armatureData.scale;
            const deformVertices = (this._displayFrame as DisplayFrame).deformVertices;
            const bones = this._geometryBones;
            const geometryData = this._geometryData as GeometryData;
            const weightData = geometryData.weight;

            const hasDeform = deformVertices.length > 0 && geometryData.inheritDeform;
            const meshDisplay = this._renderDisplay as PIXI.SimpleMesh;

            if (weightData !== null) {
                const data = geometryData.data;
                const intArray = data.intArray;
                const floatArray = data.floatArray;
                const vertexCount = intArray[geometryData.offset + BinaryOffset.GeometryVertexCount];
                let weightFloatOffset = intArray[weightData.offset + BinaryOffset.WeigthFloatOffset];

                if (weightFloatOffset < 0) {
                    weightFloatOffset += 65536; // Fixed out of bouds bug.
                }

                for (
                    let i = 0, iD = 0, iB = weightData.offset + BinaryOffset.WeigthBoneIndices + bones.length, iV = weightFloatOffset, iF = 0;
                    i < vertexCount;
                    ++i
                ) {
                    const boneCount = intArray[iB++];
                    let xG = 0.0, yG = 0.0;

                    for (let j = 0; j < boneCount; ++j) {
                        const boneIndex = intArray[iB++];
                        const bone = bones[boneIndex];

                        if (bone !== null) {
                            const matrix = bone.globalTransformMatrix;
                            const weight = floatArray[iV++];
                            let xL = floatArray[iV++] * scale;
                            let yL = floatArray[iV++] * scale;

                            if (hasDeform) {
                                xL += deformVertices[iF++];
                                yL += deformVertices[iF++];
                            }

                            xG += (matrix.a * xL + matrix.c * yL + matrix.tx) * weight;
                            yG += (matrix.b * xL + matrix.d * yL + matrix.ty) * weight;
                        }
                    }

                    meshDisplay.vertices[iD++] = xG;
                    meshDisplay.vertices[iD++] = yG;
                }
            }
            else {
                const isSurface = this._parent._boneData.type !== BoneType.Bone;
                const data = geometryData.data;
                const intArray = data.intArray;
                const floatArray = data.floatArray;
                const vertexCount = intArray[geometryData.offset + BinaryOffset.GeometryVertexCount];
                let vertexOffset = intArray[geometryData.offset + BinaryOffset.GeometryFloatOffset];

                if (vertexOffset < 0) {
                    vertexOffset += 65536; // Fixed out of bouds bug.
                }

                for (let i = 0, l = vertexCount * 2; i < l; i += 2) {
                    let x = floatArray[vertexOffset + i] * scale;
                    let y = floatArray[vertexOffset + i + 1] * scale;

                    if (hasDeform) {
                        x += deformVertices[i];
                        y += deformVertices[i + 1];
                    }

                    if (isSurface) {
                        const matrix = (this._parent as Surface)._getGlobalTransformMatrix(x, y);
                        meshDisplay.vertices[i] = matrix.a * x + matrix.c * y + matrix.tx;
                        meshDisplay.vertices[i + 1] = matrix.b * x + matrix.d * y + matrix.ty;
                    }
                    else {
                        meshDisplay.vertices[i] = x;
                        meshDisplay.vertices[i + 1] = y;
                    }
                }
            }
        }

        private static _multiplyColor(color: number, tint: number): number {
            if (tint === 0xffffff) {
                return color;
            }

            const r = Math.round(((color >> 16) & 0xff) * ((tint >> 16) & 0xff) / 255);
            const g = Math.round(((color >> 8) & 0xff) * ((tint >> 8) & 0xff) / 255);
            const b = Math.round((color & 0xff) * (tint & 0xff) / 255);
            return (r << 16) | (g << 8) | b;
        }

        private static _multiplyOpacity(opacity: number, multiplier: number): number {
            const alpha = opacity * multiplier;
            return alpha < 0.0 ? 0.0 : alpha > 1.0 ? 1.0 : alpha;
        }

        protected _updateShape(): void {
            const shapeData = this._shapeData;
            const shapeDisplay = this._renderDisplay as PIXI.Graphics;

            shapeDisplay.clear();

            if (shapeData === null) {
                return;
            }

            const scale = this._armature._armatureData.scale;
            const deformVertices = (this._displayFrame as DisplayFrame).deformVertices;
            const geometryData = this._geometryData;
            const weightData = geometryData !== null ? geometryData.weight : null;
            const hasDeform = deformVertices.length > 0 && (geometryData === null || geometryData.inheritDeform);
            // Resolved bezier vertices: [c0.x, c0.y, p.x, p.y, c1.x, c1.y] per point.
            const vertices: Array<number> = [];

            if (weightData !== null && geometryData !== null) { // Skinned: resolve in armature space.
                const bones = this._geometryBones;
                const data = geometryData.data;
                const intArray = data.intArray;
                const floatArray = data.floatArray;
                const vertexCount = intArray[geometryData.offset + BinaryOffset.GeometryVertexCount];
                let weightFloatOffset = intArray[weightData.offset + BinaryOffset.WeigthFloatOffset];

                if (weightFloatOffset < 0) {
                    weightFloatOffset += 65536; // Fixed out of bounds bug.
                }

                for (
                    let i = 0, iD = 0, iB = weightData.offset + BinaryOffset.WeigthBoneIndices + bones.length, iV = weightFloatOffset, iF = 0;
                    i < vertexCount;
                    ++i
                ) {
                    const boneCount = intArray[iB++];
                    let xG = 0.0, yG = 0.0;

                    for (let j = 0; j < boneCount; ++j) {
                        const boneIndex = intArray[iB++];
                        const bone = bones[boneIndex];
                        const weight = floatArray[iV++];
                        let xL = floatArray[iV++] * scale;
                        let yL = floatArray[iV++] * scale;

                        if (hasDeform) {
                            xL += deformVertices[iF++];
                            yL += deformVertices[iF++];
                        }

                        if (bone !== null && bone !== undefined) {
                            const matrix = bone.globalTransformMatrix;
                            xG += (matrix.a * xL + matrix.c * yL + matrix.tx) * weight;
                            yG += (matrix.b * xL + matrix.d * yL + matrix.ty) * weight;
                        }
                    }

                    vertices[iD++] = xG;
                    vertices[iD++] = yG;
                }
            }
            else { // Shape vertices are already scaled by the parser.
                for (let i = 0, l = shapeData.vertices.length; i < l; ++i) {
                    vertices[i] = shapeData.vertices[i] + (hasDeform && i < deformVertices.length ? deformVertices[i] : 0.0);
                }
            }

            const pointValueCount = 6;
            for (const path of shapeData.paths) {
                const indexes = path.indexes;
                if (indexes.length === 0) {
                    continue;
                }

                // Pixi v7 Graphics: lineStyle/beginFill must precede the
                // path, endFill closes it (no v8 fill()/stroke()).
                const style = path.style;
                if (style.stroke) {
                    shapeDisplay.lineStyle(
                        style.stroke.width || 1,
                        PixiSlot._multiplyColor(style.stroke.color || 0, this._shapeColor),
                        PixiSlot._multiplyOpacity(
                            style.stroke.opacity !== undefined ? style.stroke.opacity : 1.0,
                            this._shapeOpacity
                        )
                    );
                }
                else {
                    shapeDisplay.lineStyle(0, 0, 0);
                }

                if (style.fill) {
                    shapeDisplay.beginFill(
                        PixiSlot._multiplyColor(style.fill.color, this._shapeColor),
                        PixiSlot._multiplyOpacity(style.fill.opacity, this._shapeOpacity)
                    );
                }

                for (let j = 0, l = indexes.length; j < l; ++j) {
                    const pointIndex = indexes[j] * pointValueCount;
                    const x = vertices[pointIndex + 2];
                    const y = vertices[pointIndex + 3];

                    if (j === 0) {
                        shapeDisplay.moveTo(x, y);
                    }
                    else {
                        const prevPointIndex = indexes[j - 1] * pointValueCount;
                        shapeDisplay.bezierCurveTo(
                            vertices[prevPointIndex + 4], vertices[prevPointIndex + 5],
                            vertices[pointIndex], vertices[pointIndex + 1],
                            x, y
                        );
                    }
                }

                if (style.fill) {
                    shapeDisplay.endFill();
                }
            }
        }

        /**
         * - Bake the mask sprite into a white-silhouette texture. Pixi sprite
         *   masks otherwise depend on the source colours; forcing RGB to
         *   white keeps only the alpha shape (6.0.2 behaviour). Needs the
         *   Pixi application renderer, see PixiFactory.pixiApp.
         */
        private _applyMaskTexture(): void {
            if (!(this._renderDisplay instanceof PIXI.Sprite)) {
                return;
            }

            const container = this._armature.display as PixiArmatureDisplay;
            const sprite = this._renderDisplay as PIXI.Sprite;

            if (!container || !container.pixiApp || !container.pixiApp.renderer) {
                return;
            }

            if (sprite.texture === this._maskTexture && this._maskTexture !== null) {
                return;
            }

            const sourceTexture = sprite.texture;
            if (this._maskTextureSource === sourceTexture && this._maskTexture !== null) {
                sprite.texture = this._maskTexture;
                return;
            }

            // https://ithelp.ithome.com.tw/articles/10191374
            const colorMatrix = new PIXI.ColorMatrixFilter();
            colorMatrix.matrix = [
                1, 0, 0, 0, 1,
                0, 1, 0, 0, 1,
                0, 0, 1, 0, 1,
                0, 0, 0, 1, 0
            ];
            sprite.filters = [colorMatrix];
            const texture = container.pixiApp.renderer.generateTexture(sprite);
            sprite.filters = [];
            this._maskTextureSource = sourceTexture;
            this._maskTexture = texture;
            sprite.texture = texture;
        }

        /**
         * @internal
         */
        public _updateMask(): void {
            const container = this._armature.display as PixiArmatureDisplay;

            if (!container || !container.children) {
                return;
            }

            const active = this._mask && this._maskRange > 0 && this._displayIndex >= 0 && this._renderDisplay !== null;

            if (!active && this._appliedMaskDisplay === null) {
                return;
            }

            // Clear the previous application first, including when the mask
            // was turned off or the display object was swapped. 6.0.2 only
            // ran this for active masks, so turning a mask off never
            // cleared the previously masked displays.
            for (const eachChild of container.children) {
                const child = eachChild as PIXI.Container;
                if (child.mask === this._appliedMaskDisplay || child.mask === this._renderDisplay) {
                    child.mask = null;
                }
            }

            this._appliedMaskDisplay = null;

            if (!active) {
                // Restore the original texture if the grayscale mask texture
                // is still on the sprite.
                if (this._renderDisplay instanceof PIXI.Sprite && this._maskTexture !== null &&
                    (this._renderDisplay as PIXI.Sprite).texture === this._maskTexture &&
                    this._maskTextureSource !== null) {
                    (this._renderDisplay as PIXI.Sprite).texture = this._maskTextureSource;
                }

                return;
            }

            this._applyMaskTexture();

            const index = container.getChildIndex(this._renderDisplay);
            if (index < 0) {
                return;
            }

            const length = container.children.length;
            const step = this._maskUp ? 1 : -1;

            for (let i = 0; i < this._maskRange; ++i) {
                const maskIndex = index + step * (i + 1);

                if (maskIndex < 0 || maskIndex >= length) {
                    break;
                }

                const child = container.getChildAt(maskIndex) as PIXI.Container;
                if (child && child !== this._renderDisplay) {
                    child.mask = this._renderDisplay;
                }
            }

            this._appliedMaskDisplay = this._renderDisplay;
        }

        protected _updateTransform(): void {
            throw new Error();
        }

        protected _updateTransformV3(): void {
            this.updateGlobalTransform(); // Update transform.

            const transform = this.global;

            if (this._renderDisplay === this._rawDisplay || this._renderDisplay === this._meshDisplay) {
                const x = transform.x - (this.globalTransformMatrix.a * this._pivotX + this.globalTransformMatrix.c * this._pivotY);
                const y = transform.y - (this.globalTransformMatrix.b * this._pivotX + this.globalTransformMatrix.d * this._pivotY);
                // Pixi v7 uses setTransform(x, y, scaleX, scaleY, rotation, skewX, skewY).
                this._renderDisplay.setTransform(
                    x, y,
                    transform.scaleX * this._textureScale,
                    transform.scaleY * this._textureScale,
                    transform.rotation,
                    transform.skew, 0.0
                );
            }
            else {
                this._renderDisplay.position.set(transform.x, transform.y);
                this._renderDisplay.rotation = transform.rotation;
                this._renderDisplay.skew.set(transform.skew, 0.0);
                this._renderDisplay.scale.set(transform.scaleX, transform.scaleY);
            }
        }

        protected _updateTransformV4(): void {
            this.updateGlobalTransform(); // Update transform.

            const transform = this.global;

            if (this._renderDisplay === this._rawDisplay || this._renderDisplay === this._meshDisplay) {
                const x = transform.x - (this.globalTransformMatrix.a * this._pivotX + this.globalTransformMatrix.c * this._pivotY);
                const y = transform.y - (this.globalTransformMatrix.b * this._pivotX + this.globalTransformMatrix.d * this._pivotY);
                this._renderDisplay.setTransform(
                    x, y,
                    transform.scaleX * this._textureScale,
                    transform.scaleY * this._textureScale,
                    transform.rotation,
                    -transform.skew, 0.0
                );
            }
            else {
                this._renderDisplay.position.set(transform.x, transform.y);
                this._renderDisplay.rotation = transform.rotation;
                this._renderDisplay.skew.set(-transform.skew, 0.0);
                this._renderDisplay.scale.set(transform.scaleX, transform.scaleY);
            }
        }

        protected _identityTransform(): void {
            this._renderDisplay.setTransform(0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 0.0);
        }
    }
}

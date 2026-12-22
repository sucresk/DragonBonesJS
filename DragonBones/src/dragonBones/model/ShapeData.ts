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
    export interface ShapeFillStyle {
        color: number;
        opacity: number;
    }
    /**
     * @private
     */
    export interface ShapeStrokeStyle {
        color: number;
        opacity: number;
        width: number;
        type?: number;
    }
    /**
     * @private
     */
    export interface ShapePath {
        indexes: Array<number>;
        style: {
            fill?: ShapeFillStyle;
            stroke?: ShapeStrokeStyle;
        };
    }
    /**
     * - The shape data.
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 形状数据。
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class ShapeData extends BaseObject {
        public static toString(): string {
            return "[class dragonBones.ShapeData]";
        }

        public offset: number;
        /**
         * - The shape definition name. Empty for legacy inline shapes.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 形状定义名称。旧内嵌形状为空。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public name: string;
        /**
         * - Whether this shape is a shared library definition owned by
         *   DragonBonesData. Shared shapes must not be returned to the pool
         *   by display data that references them.
         * @internal
         */
        public isShared: boolean;
        /**
         * @private
         */
        public x: number;
        /**
         * @private
         */
        public y: number;
        /**
         * - The shape vertices. Each bezier point contains 3 vertices:
         *   the control point before the anchor, the anchor, and the control point after it.
         *   [c0.x, c0.y, p.x, p.y, c1.x, c1.y]
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 形状顶点。组成这个形状的贝塞尔点，每个贝塞尔点包含 3 个顶点：
         *   锚点前的控制点、锚点、锚点后的控制点。[c0.x, c0.y, p.x, p.y, c1.x, c1.y]
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public readonly vertices: Array<number> = [];
        /**
         * - The shape paths. Each path references bezier points by index and carries
         *   its own fill and stroke style.
         * @version DragonBones 6.0
         * @language en_US
         */
        /**
         * - 形状路径。每条路径按索引引用贝塞尔点，并带自己的填充与描边样式。
         * @version DragonBones 6.0
         * @language zh_CN
         */
        public readonly paths: Array<ShapePath> = [];

        protected _onClear(): void {
            this.name = "";
            this.isShared = false;
            this.x = 0.0;
            this.y = 0.0;
            this.offset = 0;
            this.vertices.length = 0;
            this.paths.length = 0;
        }
    }

    /**
     * - Parse one top-level shape definition (`"shape": [{ "name": ...,
     *   "vertices": [...], "paths": [...] }]`) into ShapeData. Shared by
     *   the skeleton parser and the standalone particle emitter, so a
     *   shape appearance means the same thing in the editor preview and
     *   in the runtime.
     * @internal
     */
    export function parseShapeDefinition(rawData: any, scale: number): ShapeData {
        const shape = BaseObject.borrowObject(ShapeData);
        shape.name = rawData && "name" in rawData ? String(rawData.name) : "";
        shape.isShared = true;

        const rawVertices = (rawData && rawData.vertices || []) as Array<number>;
        for (let i = 0, l = rawVertices.length; i < l; ++i) {
            shape.vertices.push(rawVertices[i] * scale);
        }

        if (rawData && rawData.paths) {
            for (const rawPath of rawData.paths) {
                // Deep copy: shared definitions must not be mutated
                // through the raw data.
                const path: ShapePath = {
                    indexes: rawPath.indexes ? rawPath.indexes.slice() : [],
                    style: {}
                };
                if (rawPath.style) {
                    if (rawPath.style.fill) {
                        path.style.fill = {
                            color: rawPath.style.fill.color,
                            opacity: rawPath.style.fill.opacity
                        };
                    }
                    if (rawPath.style.stroke) {
                        path.style.stroke = {
                            color: rawPath.style.stroke.color,
                            opacity: rawPath.style.stroke.opacity,
                            width: rawPath.style.stroke.width,
                            type: rawPath.style.stroke.type
                        };
                    }
                }
                shape.paths.push(path);
            }
        }
        return shape;
    }
}

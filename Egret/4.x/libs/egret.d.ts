/**
 * Minimal vendored type declarations for the Egret 4.x/5.x global
 * (`egret`), covering only the API surface used by this runtime,
 * including the `egret.sys` render-node internals the batch renderer
 * depends on.
 *
 * The original egret.d.ts was never committed to this repository
 * (libs/ only contained .gitkeep), which made `tsc -p Egret/4.x` fail.
 * Extend it when the runtime starts using more Egret API; do not treat
 * it as complete Egret typings.
 */
declare namespace egret {
    function getTimer(): number;
    function startTick(callback: (timeStamp: number) => boolean, thisObject: any): void;

    const $TextureScaleFactor: number;
    const $TempMatrix: Matrix;

    class Event {
        constructor(type?: string, bubbles?: boolean, cancelable?: boolean, data?: any);
        type: string;
        data: any;
        static create<T extends Event>(eventClass: new (type?: string, bubbles?: boolean, cancelable?: boolean, data?: any) => T, type: string, bubbles?: boolean, cancelable?: boolean, data?: any): T;
        static release(event: Event): void;
    }

    class EventDispatcher {
        hasEventListener(type: string): boolean;
        addEventListener(type: string, listener: Function, thisObject: any, useCapture?: boolean, priority?: number): void;
        removeEventListener(type: string, listener: Function, thisObject: any, useCapture?: boolean): void;
        dispatchEvent(event: Event): boolean;
    }

    class DisplayObject extends EventDispatcher {
        name: string;
        parent: DisplayObjectContainer;
        x: number;
        y: number;
        width: number;
        height: number;
        alpha: number;
        visible: boolean;
        blendMode: string;
        filters: Filter[];
        anchorOffsetX: number;
        anchorOffsetY: number;
        $renderNode: sys.RenderNode;
        $setMatrix(matrix: Matrix, updateProperties: boolean): void;
        $measureContentBounds(bounds: Rectangle): void;
    }

    class DisplayObjectContainer extends DisplayObject {
        numChildren: number;
        addChild<T extends DisplayObject>(child: T): T;
        addChildAt<T extends DisplayObject>(child: T, index: number): T;
        removeChild<T extends DisplayObject>(child: T): T;
        swapChildren(child1: DisplayObject, child2: DisplayObject): void;
        getChildAt(index: number): DisplayObject;
        getChildByName(name: string): DisplayObject;
        getChildIndex(child: DisplayObject): number;
    }

    class Sprite extends DisplayObjectContainer {
        graphics: Graphics;
    }

    class Shape extends DisplayObject {
        graphics: Graphics;
    }

    class Graphics {
        clear(): void;
        lineStyle(thickness?: number, color?: number, alpha?: number, pixelHinting?: boolean, scaleMode?: string, caps?: string, joints?: string, miterLimit?: number): void;
        moveTo(x: number, y: number): void;
        lineTo(x: number, y: number): void;
        drawRect(x: number, y: number, width: number, height: number): void;
        drawEllipse(x: number, y: number, width: number, height: number): void;
    }

    class Bitmap extends DisplayObject {
        constructor(texture?: Texture);
        texture: Texture;
    }

    class Mesh extends DisplayObject {
        texture: Texture;
        $updateVertices(): void;
    }

    class BitmapData {
        constructor(source?: HTMLImageElement);
        width: number;
        height: number;
    }

    class Texture {
        bitmapData: BitmapData;
        textureWidth: number;
        textureHeight: number;
        $bitmapX: number;
        $bitmapY: number;
        $bitmapWidth: number;
        $bitmapHeight: number;
        $offsetX: number;
        $offsetY: number;
        $sourceWidth: number;
        $sourceHeight: number;
        $initData(bitmapX: number, bitmapY: number, bitmapWidth: number, bitmapHeight: number, offsetX: number, offsetY: number, textureWidth: number, textureHeight: number, sourceWidth: number, sourceHeight: number, rotated?: boolean): void;
        dispose(): void;
    }

    class Rectangle {
        constructor(x?: number, y?: number, width?: number, height?: number);
        x: number;
        y: number;
        width: number;
        height: number;
        setTo(x: number, y: number, width: number, height: number): Rectangle;
        copyFrom(source: Rectangle): Rectangle;
    }

    class Matrix {
        a: number;
        b: number;
        c: number;
        d: number;
        tx: number;
        ty: number;
        identity(): Matrix;
        $transformBounds(bounds: Rectangle): void;
    }

    class Filter {
    }

    class ColorMatrixFilter extends Filter {
        constructor(matrix?: number[]);
        matrix: number[];
    }

    const BlendMode: {
        NORMAL: string;
        ADD: string;
        ERASE: string;
    };

    class Capabilities {
        static engineVersion: string;
        static renderMode: string;
        static runtimeType: string;
    }

    const RuntimeType: {
        NATIVE: string;
        WEB: string;
    };

    namespace sys {
        class RenderNode {
            cleanBeforeRender: () => void;
            alpha: number;
            blendMode: number;
            filter: Filter;
            matrix: Matrix;
            image: BitmapData;
            imageWidth: number;
            imageHeight: number;
            drawImage(sourceX: number, sourceY: number, sourceWidth: number, sourceHeight: number, destX: number, destY: number, destWidth: number, destHeight: number): void;
        }

        class BitmapNode extends RenderNode {
        }

        class MeshNode extends RenderNode {
            vertices: number[];
            uvs: number[];
            indices: number[];
            drawMesh(sourceX: number, sourceY: number, sourceWidth: number, sourceHeight: number, destX: number, destY: number, destWidth: number, destHeight: number): void;
        }

        class GroupNode extends RenderNode {
            drawData: RenderNode[];
            addNode(node: RenderNode): void;
        }

        function blendModeToNumber(blendMode: string): number;
    }
}

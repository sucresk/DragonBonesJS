/**
 * Minimal vendored type declarations for the PixiJS 4.x global (`PIXI`)
 * build, covering only the API surface used by this runtime.
 *
 * The original full pixi.js.d.ts was never committed to this repository
 * (libs/ only contained .gitkeep), which made `tsc -p Pixi/4.x` fail.
 * This file restores a buildable state without vendoring the whole
 * upstream declaration file. Extend it when the runtime starts using
 * more PixiJS API; do not treat it as complete PixiJS typings.
 */
declare namespace PIXI {
    const VERSION: string;

    const BLEND_MODES: {
        NORMAL: number;
        ADD: number;
        MULTIPLY: number;
        SCREEN: number;
        OVERLAY: number;
        DARKEN: number;
        LIGHTEN: number;
        HARD_LIGHT: number;
        DIFFERENCE: number;
    };

    class ObservablePoint {
        x: number;
        y: number;
        set(x?: number, y?: number): void;
    }

    class DisplayObject {
        name: string | null;
        parent: Container;
        position: ObservablePoint;
        pivot: ObservablePoint;
        anchor: ObservablePoint;
        scale: ObservablePoint;
        skew: ObservablePoint;
        x: number;
        y: number;
        rotation: number;
        alpha: number;
        visible: boolean;
        blendMode: number;
        interactive: boolean;
        buttonMode: boolean;
        width: number;
        height: number;
        toLocal(position: Point, from?: DisplayObject, point?: Point): Point;
        toGlobal(position: Point, point?: Point): Point;
        setTransform(x?: number, y?: number, scaleX?: number, scaleY?: number, rotation?: number, skewX?: number, skewY?: number, pivotX?: number, pivotY?: number): void;
        destroy(options?: boolean | { children?: boolean; texture?: boolean; baseTexture?: boolean }): void;
        emit(event: string | symbol, ...args: any[]): boolean;
        listeners(event: string | symbol, exists?: boolean): Function[] | boolean;
        addListener(event: string | symbol, fn: Function, context?: any): this;
        on(event: string | symbol, fn: Function, context?: any): this;
        removeListener(event: string | symbol, fn?: Function, context?: any, once?: boolean): this;
        off(event: string | symbol, fn?: Function, context?: any, once?: boolean): this;
    }

    class Container extends DisplayObject {
        children: DisplayObject[];
        addChild<T extends DisplayObject>(...children: T[]): T;
        addChildAt<T extends DisplayObject>(child: T, index: number): T;
        removeChild<T extends DisplayObject>(...children: T[]): T;
        swapChildren(child: DisplayObject, child2: DisplayObject): void;
        getChildAt(index: number): DisplayObject;
        getChildByName(name: string): DisplayObject;
        getChildIndex(child: DisplayObject): number;
    }

    class Sprite extends Container {
        constructor(texture?: Texture);
        texture: Texture;
        tint: number;
    }

    class Graphics extends Container {
        clear(): Graphics;
        lineStyle(width?: number, color?: number, alpha?: number): Graphics;
        moveTo(x: number, y: number): Graphics;
        lineTo(x: number, y: number): Graphics;
        beginFill(color?: number, alpha?: number): Graphics;
        endFill(): Graphics;
        drawRect(x: number, y: number, width: number, height: number): Graphics;
        drawCircle(x: number, y: number, radius: number): Graphics;
        drawEllipse(x: number, y: number, width: number, height: number): Graphics;
    }

    class Rectangle {
        constructor(x?: number, y?: number, width?: number, height?: number);
        x: number;
        y: number;
        width: number;
        height: number;
    }

    class BaseTexture {
        width: number;
        height: number;
        destroy(): void;
    }

    class Texture {
        static EMPTY: Texture;
        width: number;
        height: number;
        constructor(baseTexture: BaseTexture, frame?: Rectangle, orig?: Rectangle, trim?: Rectangle, rotate?: number);
        baseTexture: BaseTexture;
        destroy(destroyBase?: boolean): void;
    }

    namespace ticker {
        class Ticker {
            elapsedMS: number;
            add(fn: (deltaTime: number) => void, context?: any): Ticker;
            remove(fn: (deltaTime: number) => void, context?: any): Ticker;
        }
        const shared: Ticker;
    }

    namespace mesh {
        class Mesh extends Container {
            static DRAW_MODES: {
                TRIANGLES: number;
                TRIANGLE_MESH: number;
            };
            constructor(texture: Texture, vertices?: Float32Array, uvs?: Float32Array, indices?: Uint16Array, drawMode?: number);
            texture: Texture;
            tint: number;
            vertices: Float32Array;
            uvs: Float32Array;
            indices: Uint16Array;
            dirty: number;
            indexDirty: number;
        }
    }

    class Point {
        constructor(x?: number, y?: number);
        x: number;
        y: number;
        set(x?: number, y?: number): void;
    }

    class Text extends Sprite {
        constructor(text?: string, style?: any);
        text: string;
        style: any;
    }

    class WebGLRenderer {
        constructor(width?: number, height?: number, options?: any);
        width: number;
        height: number;
        backgroundColor: number;
        view: HTMLCanvasElement;
        render(displayObject: DisplayObject): void;
    }

    namespace interaction {
        class InteractionEvent {
            target: DisplayObject;
            data: {
                global: Point;
                [key: string]: any;
            };
            [key: string]: any;
        }
    }

    namespace loaders {
        class Resource {
            static LOAD_TYPE: { XHR: number; [key: string]: number };
            static XHR_RESPONSE_TYPE: { BUFFER: string; [key: string]: string };
            texture: Texture;
            data: any;
            [key: string]: any;
        }
        class Loader {
            add(name: string, url: string, options?: any): Loader;
            once(event: string, fn: Function, context?: any): Loader;
            load(): void;
        }
    }

    const loader: loaders.Loader;
}

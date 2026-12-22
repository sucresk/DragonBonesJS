/**
 * Minimal PixiJS 7.x type declarations for building the DragonBones
 * Pixi 7.x runtime.
 *
 * This intentionally declares only the PIXI surface the runtime uses,
 * instead of vendoring the full official declarations (~940 KB).
 * It matches pixi.js 7.4.x runtime behaviour. Applications that need
 * full PixiJS typings should use the official pixi.js package types
 * in their own project; this file is only for building this runtime.
 */
declare namespace PIXI {
    const VERSION: string;

    enum BLEND_MODES {
        NORMAL = 0,
        ADD = 1,
        MULTIPLY = 2,
        SCREEN = 3,
        OVERLAY = 4,
        DARKEN = 5,
        LIGHTEN = 6,
        COLOR_DODGE = 7,
        COLOR_BURN = 8,
        HARD_LIGHT = 9,
        SOFT_LIGHT = 10,
        DIFFERENCE = 11,
        EXCLUSION = 12,
        HUE = 13,
        SATURATION = 14,
        COLOR = 15,
        LUMINOSITY = 16,
        NORMAL_NPM = 17,
        ADD_NPM = 18,
        SCREEN_NPM = 19,
        NONE = 20,
        SRC_OVER = 0,
        SRC_IN = 21,
        SRC_OUT = 22,
        SRC_ATOP = 23,
        DST_OVER = 24,
        DST_IN = 25,
        DST_OUT = 26,
        DST_ATOP = 27,
        ERASE = 26,
        SUBTRACT = 28,
        XOR = 29
    }

    class Point {
        constructor(x?: number, y?: number);
        x: number;
        y: number;
        set(x?: number, y?: number): void;
    }

    class ObservablePoint {
        constructor(cb: () => void, scope: any, x?: number, y?: number);
        x: number;
        y: number;
        set(x?: number, y?: number): void;
    }

    class Rectangle {
        constructor(x?: number, y?: number, width?: number, height?: number);
        x: number;
        y: number;
        width: number;
        height: number;
    }

    class BaseTexture {
        constructor(resource?: any, options?: any);
        width: number;
        height: number;
        destroy(): void;
        static from(source: any, options?: any): BaseTexture;
    }

    class Texture {
        constructor(
            baseTexture: BaseTexture,
            frame?: Rectangle,
            orig?: Rectangle,
            trim?: Rectangle,
            rotate?: number,
            anchor?: Point
        );
        baseTexture: BaseTexture;
        frame: Rectangle;
        orig: Rectangle;
        trim: Rectangle;
        rotate: number;
        width: number;
        height: number;
        destroy(destroyBase?: boolean): void;
        static from(source: any, options?: any): Texture;
        static readonly EMPTY: Texture;
        static readonly WHITE: Texture;
    }

    class DisplayObject {
        name: string | null;
        alpha: number;
        visible: boolean;
        blendMode: BLEND_MODES;
        mask: DisplayObject | Graphics | null;
        filters: Array<any> | null;
        parent: Container;
        position: ObservablePoint;
        scale: ObservablePoint;
        pivot: ObservablePoint;
        skew: ObservablePoint;
        rotation: number;
        x: number;
        y: number;
        setTransform(
            x?: number, y?: number,
            scaleX?: number, scaleY?: number,
            rotation?: number,
            skewX?: number, skewY?: number,
            pivotX?: number, pivotY?: number
        ): this;
        updateTransform(): void;
        destroy(options?: boolean | { children?: boolean, texture?: boolean, baseTexture?: boolean }): void;
        emit(event: string, ...args: Array<any>): boolean;
        listenerCount(event: string): number;
        addListener(event: string, fn: (...args: Array<any>) => void, context?: any): this;
        removeListener(event: string, fn?: (...args: Array<any>) => void, context?: any): this;
    }

    class Container extends DisplayObject {
        constructor();
        children: Array<DisplayObject>;
        addChild<T extends DisplayObject>(child: T): T;
        addChildAt<T extends DisplayObject>(child: T, index: number): T;
        removeChild<T extends DisplayObject>(child: T): T;
        getChildAt(index: number): DisplayObject;
        getChildByName(name: string): DisplayObject | null;
        getChildIndex(child: DisplayObject): number;
        swapChildren(child: DisplayObject, child2: DisplayObject): void;
    }

    class Sprite extends Container {
        constructor(texture?: Texture);
        texture: Texture;
        tint: number;
        anchor: ObservablePoint;
        width: number;
        height: number;
    }

    class Graphics extends Container {
        constructor();
        tint: number;
        clear(): this;
        lineStyle(width?: number, color?: number, alpha?: number, alignment?: number, native?: boolean): this;
        beginFill(color?: number, alpha?: number): this;
        endFill(): this;
        moveTo(x: number, y: number): this;
        lineTo(x: number, y: number): this;
        bezierCurveTo(cpX: number, cpY: number, cpX2: number, cpY2: number, toX: number, toY: number): this;
        drawRect(x: number, y: number, width: number, height: number): this;
        drawEllipse(x: number, y: number, width: number, height: number): this;
        drawCircle(x: number, y: number, radius: number): this;
        drawPolygon(path: Array<number>): this;
    }

    class SimpleMesh extends Container {
        constructor(texture?: Texture, vertices?: Float32Array, uvs?: Float32Array, indices?: Uint16Array);
        texture: Texture;
        tint: number;
        vertices: Float32Array;
        uvBuffer: { update(data: Float32Array): void };
        geometry: { addIndex(indices: Uint16Array): void };
    }

    interface IParticleProperties {
        vertices?: boolean;
        position?: boolean;
        rotation?: boolean;
        uvs?: boolean;
        tint?: boolean;
        alpha?: boolean;
        scale?: boolean;
    }

    class ParticleContainer extends Container {
        constructor(maxSize?: number, properties?: IParticleProperties, batchSize?: number, autoResize?: boolean);
        blendMode: BLEND_MODES;
        setProperties(properties: IParticleProperties): void;
    }

    class ColorMatrixFilter {
        matrix: Array<number>;
    }

    class Ticker {
        deltaTime: number;
        deltaMS: number;
        elapsedMS: number;
        add(fn: (ticker: Ticker) => void, context?: any): this;
        remove(fn: (ticker: Ticker) => void, context?: any): this;
        static readonly shared: Ticker;
    }

    class Application {
        constructor(options?: any);
        stage: Container;
        renderer: {
            generateTexture(displayObject: DisplayObject, options?: any): Texture;
            render(displayObject: DisplayObject): void;
        };
        ticker: Ticker;
        view: HTMLCanvasElement;
    }

    interface ExtensionMetadataDetails {
        type: string;
        name?: string;
        priority?: number;
    }

    const ExtensionType: {
        LoadParser: string;
        [key: string]: string;
    };

    interface LoaderParser<T = any> {
        extension?: ExtensionMetadataDetails;
        name?: string;
        test?(url: string): boolean;
        load?(url: string): Promise<T>;
        parse?(asset: T): any;
    }

    const Assets: {
        loader: {
            parsers: Array<LoaderParser<any>>;
        };
    };
}

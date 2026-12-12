/**
 * Minimal vendored type declarations for the Phaser CE (2.x) globals
 * (`Phaser` and its bundled legacy `PIXI`), covering only the API
 * surface used by this runtime.
 *
 * The original phaser.d.ts was never committed to this repository
 * (libs/ only contained .gitkeep), which made `tsc -p Phaser/2.x` fail.
 * Extend it when the runtime starts using more Phaser API; do not
 * treat it as complete Phaser CE typings.
 */
declare namespace PIXI {
    const blendModes: {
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

    class Point {
        constructor(x?: number, y?: number);
        x: number;
        y: number;
        set(x?: number, y?: number): void;
    }

    class Matrix {
        a: number;
        b: number;
        c: number;
        d: number;
        tx: number;
        ty: number;
    }

    class DisplayObject {
        name: string;
        parent: DisplayObjectContainer;
        position: Point;
        scale: Point;
        pivot: Point;
        x: number;
        y: number;
        rotation: number;
        alpha: number;
        visible: boolean;
        blendMode: number;
        worldTransform: Matrix;
        worldAlpha: number;
        worldRotation: number;
        worldScale: Point;
        worldPosition: Point;
        destroy(destroyChildren?: boolean): void;
    }

    class DisplayObjectContainer extends DisplayObject {
        children: DisplayObject[];
        addChild<T extends DisplayObject>(...children: T[]): T;
        addChildAt<T extends DisplayObject>(child: T, index: number): T;
        removeChild<T extends DisplayObject>(...children: T[]): T;
        swapChildren(child: DisplayObject, child2: DisplayObject): void;
        getChildAt(index: number): DisplayObject;
        getChildIndex(child: DisplayObject): number;
    }

    class Sprite extends DisplayObjectContainer {
        texture: Texture;
        tint: number;
    }

    class Graphics extends DisplayObjectContainer {
        clear(): Graphics;
        lineStyle(lineWidth?: number, color?: number, alpha?: number): Graphics;
        moveTo(x: number, y: number): Graphics;
        lineTo(x: number, y: number): Graphics;
        beginFill(color?: number, alpha?: number): Graphics;
        endFill(): Graphics;
        drawRect(x: number, y: number, width: number, height: number): Graphics;
        drawCircle(x: number, y: number, diameter: number): Graphics;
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
    }

    class Texture {
        constructor(baseTexture: BaseTexture, frame?: Rectangle, crop?: Rectangle, trim?: Rectangle);
        baseTexture: BaseTexture;
        destroy(destroyBase?: boolean): void;
    }
}

declare namespace Phaser {
    class Game {
        world: PIXI.DisplayObjectContainer;
    }

    class Cache {
        static DEFAULT: string;
    }

    const Math: {
        PI: number;
        PI2: number;
        HALF_PI: number;
    };

    class Signal {
        add(listener: Function, listenerContext?: any, priority?: number, ...args: any[]): any;
        remove(listener: Function, listenerContext?: any): Function;
        removeAll(): void;
        dispose(): void;
        dispatch(...params: any[]): void;
        getNumListeners(): number;
    }

    class Sprite extends PIXI.Sprite {
        constructor(game: Game, x?: number, y?: number, key?: string | PIXI.Texture, frame?: string | number);
        game: Game;
    }

    class Image extends PIXI.Sprite {
        constructor(game: Game, x?: number, y?: number, key?: string | PIXI.Texture, frame?: string | number);
        game: Game;
        setTexture(texture: PIXI.Texture): void;
    }

    class Graphics extends PIXI.Graphics {
        constructor(game: Game, x?: number, y?: number);
        game: Game;
    }
}

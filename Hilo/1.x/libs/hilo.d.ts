/**
 * Minimal vendored type declarations for the Hilo 1.x global (`Hilo`),
 * covering only the API surface used by this runtime.
 *
 * The original hilo.d.ts was never committed to this repository
 * (libs/ only contained .gitkeep), which made `tsc -p Hilo/1.x` fail.
 * Extend it when the runtime starts using more Hilo API; do not treat
 * it as complete Hilo typings.
 */
declare namespace Hilo {
    interface ViewProperties {
        x?: number;
        y?: number;
        width?: number;
        height?: number;
        rotation?: number;
        scaleX?: number;
        scaleY?: number;
        alpha?: number;
        visible?: boolean;
        [key: string]: any;
    }

    class View {
        constructor(properties?: ViewProperties);
        parent: Container;
        x: number;
        y: number;
        width: number;
        height: number;
        rotation: number;
        scaleX: number;
        scaleY: number;
        alpha: number;
        visible: boolean;
        tint: number;
        addTo(container: Container, index?: number): View;
        fire(type: string, detail?: any): View;
        on(type: string, listener: (event: any) => void, capture?: boolean): View;
        off(type: string, listener?: (event: any) => void): View;
    }

    class Container extends View {
        children: View[];
        addChild<T extends View>(...children: T[]): T;
        addChildAt<T extends View>(child: T, index: number): T;
        removeChild<T extends View>(...children: T[]): T;
        swapChildren(child: View, child2: View): void;
        getChildIndex(child: View): number;
    }

    class Bitmap extends View {
        constructor(properties?: ViewProperties & { image?: HTMLImageElement; rect?: number[] });
        setImage(image: HTMLImageElement, rect?: number[]): Bitmap;
    }

    class Stage extends Container {
        constructor(properties?: ViewProperties & { renderType?: string; container?: HTMLElement | null });
        viewport: { width: number; height: number; [key: string]: any };
        enableDOMEvent(types: string[], useCapture?: boolean): void;
    }

    class Ticker {
        constructor(fps?: number);
        addTick(target: any): void;
        start(paused?: boolean): void;
        stop(): void;
    }

    class Text extends View {
        constructor(properties?: ViewProperties & { font?: string; text?: string; color?: string });
        text: string;
    }

    class EventObject {
        constructor(type: string, detail?: any);
        type: string;
        detail: any;
    }

    const event: { [key: string]: string };
}

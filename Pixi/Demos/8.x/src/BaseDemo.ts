// import * as PIXI from "pixi.js";
abstract class BaseDemo {
    private static BACKGROUND_URL: string = "resource/background.png";
    // protected readonly _renderer = new PIXI.Renderer({width:1136, height:640});
    protected readonly _background: PIXI.Sprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
    protected readonly _resources: string[] = [];
    protected _pixiResources: dragonBones.Map<any>;
    protected armatureContainer: PIXI.Container = new PIXI.Container();

    public app: PIXI.Application;
    public constructor() {
        this.app = new PIXI.Application();
        this.init();
    }

     public async init() {
        await this.app.init({width:1136, height:640, backgroundColor:0x666666, antialias:true});

        this._resources.push(BaseDemo.BACKGROUND_URL);
        document.body.appendChild(this.app.canvas);
        // 初始化一下dbbin的loader parser；
        void dragonBones.PixiFactory.factory;
        setTimeout(() => {
            this.armatureContainer.x = this.stageWidth * 0.5;
            this.armatureContainer.y = this.stageHeight * 0.5;
            this._loadResources();
        }, 10);
    }
    protected abstract _onStart(): void;

    protected _loadResources(): void {
        const bundles:{name: string, assets: any} = {name:'all', assets:[]};
        for (const resource of this._resources) {
            if (resource.indexOf("dbbin") > 0) {
                bundles.assets.push({alias: resource, src: resource});
            }
            else {
                bundles.assets.push({alias: resource, src:resource});
            }
        }
        PIXI.Assets.init({manifest: {bundles: [bundles]}});
        PIXI.Assets.loadBundle('all').then((resources:any) => {
            this._pixiResources = resources;
            this._start();
        }).catch(async () => {
            // Tolerate missing optional resources (e.g. background.png is
            // not in the repo): load what exists, skip what does not.
            this._pixiResources = {};
            const missing: string[] = [];
            for (const resource of this._resources) {
                try {
                    this._pixiResources[resource] = await PIXI.Assets.load(resource);
                }
                catch (e) {
                    missing.push(resource);
                    console.error("Demo resource failed to load:", resource);
                }
            }
            this._start(missing);
        });
    }

    private _start(missing: string[] = []): void {
        const background = this._pixiResources[BaseDemo.BACKGROUND_URL];
        if (background) {
            this._background.texture = background;
            this._background.x = -this._background.texture.width * 0.5;
            this._background.y = -this._background.texture.height * 0.5;
            this.app.stage.addChild(this._background);
        }
        this.app.stage.addChild(this.armatureContainer);
        const missingKey = missing.filter((resource) => resource !== BaseDemo.BACKGROUND_URL);
        if (missingKey.length > 0) {
            const message = "Missing demo resources:\n" + missingKey.join("\n") +
                "\nRun npm run copy-resources (or npm run start) in Pixi/Demos/8.x.";
            console.error(message);
            this.createText(message);
            return;
        }
        this._onStart();
    }

    public addChild(child: PIXI.Container): PIXI.Container {
        return this.armatureContainer.addChild(child);
    }
    public removeChild(child: PIXI.Container): PIXI.Container {
        return this.armatureContainer.removeChild(child);
    }

    public createText(string: string): PIXI.Text {
        const text = new PIXI.Text({text: string, style: { align: "center" }});
        text.text = string;
        text.scale.x = 0.7;
        text.scale.y = 0.7;
        text.x = - text.width * 0.5;
        text.y = this.stageHeight * 0.5 - 100.0;
        this.armatureContainer.addChild(text);

        return text;
    }

    public get stageWidth(): number {
        return this.app.renderer.width;
    }

    public get stageHeight(): number {
        return this.app.renderer.height;
    }
    public addListener(event: string, handler: (...args: any)=> void, thisObj: any): void {
        this.app.stage.on(event, handler, thisObj);
    }
    public set interactive(value: boolean) {
        this.app.stage.interactive = value;
    }
    public get x() {
        return this.armatureContainer.x;
    }
    public get y() {
        return this.armatureContainer.y;
    }
}
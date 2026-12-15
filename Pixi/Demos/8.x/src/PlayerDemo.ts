/**
 * PlayerDemo: a local DragonBones data player for trying exported data.
 *
 * Drop or select a skeleton JSON / DBBIN together with its texture atlas
 * JSON and atlas image(s). Files can also be added one by one: dropping a
 * skeleton alone keeps the current atlas files, while dropping a skeleton
 * with atlas files starts a new data set. A whole export folder can be
 * dropped or selected as well.
 *
 * The player uses the full runtime build in player.html / index.html, so
 * particle displays render as they do in ParticleDemo.
 */

interface PlayerSkeletonFile {
    fileName: string;
    kind: string; // "json" | "dbbin"
    size: number;
    text: string | null;
    buffer: ArrayBuffer | null;
    raw: any;
}

interface PlayerAtlasFile {
    fileName: string;
    size: number;
    text: string;
    raw: any;
}

interface PlayerImageFile {
    fileName: string;
    size: number;
    file: File;
}

interface PlayerLoadedImage {
    fileName: string;
    texture: PIXI.Texture;
    source: PIXI.TextureSource;
    width: number;
    height: number;
    url: string;
    used: boolean;
}

class PlayerDemo {
    private _app: PIXI.Application | null = null;
    private _viewport: PIXI.Container | null = null;
    private _originMarker: PIXI.Graphics | null = null;
    private _ready: boolean = false;

    private _skeleton: PlayerSkeletonFile | null = null;
    private _atlases: PlayerAtlasFile[] = [];
    private _images: PlayerImageFile[] = [];

    private _factory: dragonBones.PixiFactory | null = null;
    private _data: dragonBones.DragonBonesData | null = null;
    private _display: dragonBones.PixiArmatureDisplay | null = null;
    private _cacheName: string = "";
    private _loadedImages: PlayerLoadedImage[] = [];

    private _intakeSerial: number = 0;
    private _loadSerial: number = 0;
    private _dragDepth: number = 0;

    private _selectedArmature: string = "";
    private _selectedAnimation: string = "";
    private _speed: number = 1.0;
    private _scrubbing: boolean = false;
    private _wasPlayingBeforeScrub: boolean = false;

    private _fitMode: boolean = true;
    private _scale: number = 1.0;
    private _panX: number = 0.0;
    private _panY: number = 0.0;
    private _boundsX: number = -100.0;
    private _boundsY: number = -100.0;
    private _boundsWidth: number = 200.0;
    private _boundsHeight: number = 200.0;
    private _draggingView: boolean = false;
    private _lastPointerX: number = 0.0;
    private _lastPointerY: number = 0.0;

    private _root: HTMLElement;
    private _stage: HTMLElement;
    private _dropOverlay: HTMLElement;
    private _emptyHint: HTMLElement;
    private _status: HTMLElement;
    private _fileList: HTMLElement;
    private _info: HTMLElement;
    private _fileInput: HTMLInputElement;
    private _folderInput: HTMLInputElement;
    private _armatureSelect: HTMLSelectElement;
    private _animationSelect: HTMLSelectElement;
    private _playButton: HTMLButtonElement;
    private _pauseButton: HTMLButtonElement;
    private _stopButton: HTMLButtonElement;
    private _restartButton: HTMLButtonElement;
    private _loopCheckbox: HTMLInputElement;
    private _speedRange: HTMLInputElement;
    private _speedNumber: HTMLInputElement;
    private _progressRange: HTMLInputElement;
    private _timeLabel: HTMLElement;
    private _zoomLabel: HTMLElement;
    private _backgroundSelect: HTMLSelectElement;
    private _debugCheckbox: HTMLInputElement;

    public constructor() {
        this._injectStyle();
        this._root = this._createUi();
        document.body.appendChild(this._root);

        this._stage = this._query("#db-player-stage");
        this._dropOverlay = this._query("#db-player-drop");
        this._emptyHint = this._query("#db-player-empty");
        this._status = this._query("#db-player-status");
        this._fileList = this._query("#db-player-files");
        this._info = this._query("#db-player-info");
        this._fileInput = this._query("#db-player-file-input") as HTMLInputElement;
        this._folderInput = this._query("#db-player-folder-input") as HTMLInputElement;
        this._armatureSelect = this._query("#db-player-armature") as HTMLSelectElement;
        this._animationSelect = this._query("#db-player-animation") as HTMLSelectElement;
        this._playButton = this._query("#db-player-play") as HTMLButtonElement;
        this._pauseButton = this._query("#db-player-pause") as HTMLButtonElement;
        this._stopButton = this._query("#db-player-stop") as HTMLButtonElement;
        this._restartButton = this._query("#db-player-restart") as HTMLButtonElement;
        this._loopCheckbox = this._query("#db-player-loop") as HTMLInputElement;
        this._speedRange = this._query("#db-player-speed-range") as HTMLInputElement;
        this._speedNumber = this._query("#db-player-speed-number") as HTMLInputElement;
        this._progressRange = this._query("#db-player-progress") as HTMLInputElement;
        this._timeLabel = this._query("#db-player-time");
        this._zoomLabel = this._query("#db-player-zoom");
        this._backgroundSelect = this._query("#db-player-background") as HTMLSelectElement;
        this._debugCheckbox = this._query("#db-player-debug") as HTMLInputElement;

        this._bindUi();
        this._updateFileList();
        this._updateControls();
        this._setStatus("把骨骼 JSON / DBBIN、纹理集 JSON 和纹理图片拖进来，或点击选择文件。", false);
        void this._initPixi();
    }

    private async _initPixi(): Promise<void> {
        try {
            const app = new PIXI.Application();
            await app.init({
                resizeTo: this._stage,
                backgroundAlpha: 0,
                antialias: true,
                resolution: window.devicePixelRatio || 1,
                autoDensity: true
            });
            this._app = app;
            this._stage.appendChild(app.canvas);

            this._viewport = new PIXI.Container();
            this._originMarker = new PIXI.Graphics();
            app.stage.addChild(this._viewport);
            app.stage.addChild(this._originMarker);
            app.ticker.add(() => this._updateProgress());

            if (typeof ResizeObserver !== "undefined") {
                const observer = new ResizeObserver(() => this._layout());
                observer.observe(this._stage);
            }
            window.addEventListener("resize", () => this._layout());

            this._ready = true;
            this._layout();
            if (this._skeleton !== null) {
                await this._rebuild([]);
            }
        }
        catch (error) {
            this._setStatus("Pixi 初始化失败：" + this._errorMessage(error), true);
            console.error(error);
        }
    }

    private _createUi(): HTMLElement {
        const root = document.createElement("div");
        root.className = "db-player";
        root.innerHTML =
            '<aside class="db-player-panel">' +
            '  <h1>DragonBones Player</h1>' +
            '  <p class="db-player-subtitle">Pixi 8 本地数据播放器</p>' +
            '  <div class="db-player-actions">' +
            '    <button id="db-player-select-files" type="button">选择文件</button>' +
            '    <button id="db-player-select-folder" type="button">选择文件夹</button>' +
            '  </div>' +
            '  <div class="db-player-actions db-player-actions-secondary">' +
            '    <button id="db-player-sample" type="button">载入粒子示例</button>' +
            '    <button id="db-player-clear" type="button">清空</button>' +
            '  </div>' +
            '  <p class="db-player-hint">支持骨骼 <code>.json</code> / <code>.dbbin</code>、纹理集 <code>_tex.json</code> 和纹理图片。可以整包拖入，也可以分次补文件。</p>' +
            '  <div id="db-player-status" class="db-player-status" aria-live="polite"></div>' +
            '  <h2>已选文件</h2>' +
            '  <ul id="db-player-files" class="db-player-files"></ul>' +
            '  <label class="db-player-field">Armature' +
            '    <select id="db-player-armature"></select>' +
            '  </label>' +
            '  <label class="db-player-field">动画' +
            '    <select id="db-player-animation"></select>' +
            '  </label>' +
            '  <div class="db-player-transport">' +
            '    <button id="db-player-play" type="button">播放</button>' +
            '    <button id="db-player-pause" type="button">暂停</button>' +
            '    <button id="db-player-stop" type="button">停止</button>' +
            '    <button id="db-player-restart" type="button">重播</button>' +
            '  </div>' +
            '  <label class="db-player-check"><input id="db-player-loop" type="checkbox" checked> 循环播放</label>' +
            '  <label class="db-player-field">播放速度' +
            '    <span class="db-player-inline">' +
            '      <input id="db-player-speed-range" type="range" min="0.1" max="3" step="0.05" value="1">' +
            '      <input id="db-player-speed-number" type="number" min="0.1" max="3" step="0.05" value="1">' +
            '      <span>×</span>' +
            '    </span>' +
            '  </label>' +
            '  <label class="db-player-field">进度' +
            '    <input id="db-player-progress" type="range" min="0" max="1000" step="1" value="0">' +
            '  </label>' +
            '  <div id="db-player-time" class="db-player-time">0.00 / 0.00 秒</div>' +
            '  <h2>视图</h2>' +
            '  <div class="db-player-actions">' +
            '    <button id="db-player-fit" type="button">适应窗口</button>' +
            '    <button id="db-player-actual-size" type="button">100%</button>' +
            '  </div>' +
            '  <div class="db-player-view-row"><span>缩放</span><strong id="db-player-zoom">100%</strong></div>' +
            '  <label class="db-player-field">背景' +
            '    <select id="db-player-background">' +
            '      <option value="checker" selected>棋盘格</option>' +
            '      <option value="dark">深色</option>' +
            '      <option value="light">浅色</option>' +
            '      <option value="white">白色</option>' +
            '    </select>' +
            '  </label>' +
            '  <label class="db-player-check"><input id="db-player-debug" type="checkbox"> 显示骨骼调试线</label>' +
            '  <p class="db-player-hint">拖动画布平移，滚轮缩放。空格播放 / 暂停。</p>' +
            '  <h2>数据信息</h2>' +
            '  <div id="db-player-info" class="db-player-info">尚未载入数据。</div>' +
            '</aside>' +
            '<main class="db-player-stage-wrap">' +
            '  <div id="db-player-stage" class="db-player-stage db-player-bg-checker"></div>' +
            '  <div id="db-player-empty" class="db-player-empty">' +
            '    <strong>拖放 DragonBones 数据到这里</strong>' +
            '    <span>骨骼 JSON / DBBIN + 纹理集 JSON + 纹理图片</span>' +
            '  </div>' +
            '  <div id="db-player-drop" class="db-player-drop">松开鼠标载入文件</div>' +
            '</main>' +
            '<input id="db-player-file-input" type="file" multiple accept=".json,.dbbin,image/*" hidden>' +
            '<input id="db-player-folder-input" type="file" multiple hidden>';
        return root;
    }

    private _injectStyle(): void {
        if (document.getElementById("db-player-style") !== null) {
            return;
        }
        const style = document.createElement("style");
        style.id = "db-player-style";
        style.textContent =
            "html,body{margin:0;height:100%;}" +
            ".db-player{position:fixed;inset:0;display:flex;background:#11151c;color:#eef2f7;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}" +
            ".db-player-panel{width:320px;box-sizing:border-box;padding:20px;overflow-y:auto;background:#171c25;border-right:1px solid #2b3444;}" +
            ".db-player-panel h1{margin:0;font-size:24px;line-height:1.2;}" +
            ".db-player-panel h2{margin:22px 0 10px;font-size:14px;color:#aeb9ca;letter-spacing:.04em;}" +
            ".db-player-subtitle{margin:6px 0 18px;color:#93a1b5;}" +
            ".db-player-actions{display:flex;gap:8px;margin-bottom:8px;}" +
            ".db-player-actions button,.db-player-transport button{flex:1;}" +
            ".db-player button,.db-player select,.db-player input[type=number]{box-sizing:border-box;border:1px solid #3a465a;border-radius:8px;background:#232b38;color:#eef2f7;padding:9px 10px;font:inherit;}" +
            ".db-player button{cursor:pointer;}" +
            ".db-player button:hover:not(:disabled){background:#2c3748;}" +
            ".db-player button:disabled,.db-player select:disabled,.db-player input:disabled{opacity:.45;cursor:not-allowed;}" +
            ".db-player-actions-secondary button{background:#1c232f;color:#c6d0df;}" +
            ".db-player-hint{color:#93a1b5;font-size:13px;line-height:1.55;}" +
            ".db-player-hint code{color:#d7e3f4;}" +
            ".db-player-status{margin:14px 0;padding:11px 12px;border:1px solid #31415c;border-radius:9px;background:#1b2738;color:#d9e7fa;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;}" +
            ".db-player-status.is-error{border-color:#7a3540;background:#351d24;color:#ffd7dc;}" +
            ".db-player-files{margin:0;padding:0;list-style:none;font-size:13px;}" +
            ".db-player-files li{padding:7px 0;border-bottom:1px solid #252e3d;word-break:break-all;}" +
            ".db-player-files .db-player-role{display:inline-block;min-width:58px;color:#8fb7ff;}" +
            ".db-player-files .db-player-size{color:#7f8ca0;white-space:nowrap;}" +
            ".db-player-files li span:nth-child(2){overflow-wrap:anywhere;}" +
            ".db-player-field{display:block;margin:14px 0;color:#c6d0df;font-size:14px;}" +
            ".db-player-field select,.db-player-field input[type=range]{display:block;width:100%;margin-top:7px;}" +
            ".db-player-inline{display:flex;align-items:center;gap:8px;margin-top:7px;}" +
            ".db-player-inline input[type=range]{flex:1;margin:0;}" +
            ".db-player-inline input[type=number]{width:76px;}" +
            ".db-player-transport{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px;}" +
            ".db-player-check{display:flex;align-items:center;gap:8px;margin:14px 0;color:#dbe4f0;}" +
            ".db-player-time,.db-player-view-row{color:#aeb9ca;font-size:13px;}" +
            ".db-player-view-row{display:flex;justify-content:space-between;margin:10px 0;}" +
            ".db-player-info{padding:11px 12px;border-radius:9px;background:#11161f;color:#c6d0df;font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-word;}" +
            ".db-player-stage-wrap{position:relative;flex:1;min-width:0;min-height:0;overflow:hidden;}" +
            ".db-player-stage{position:absolute;inset:0;cursor:grab;touch-action:none;}" +
            ".db-player-stage:active{cursor:grabbing;}" +
            ".db-player-stage canvas{display:block;}" +
            ".db-player-bg-checker{background-color:#202631;background-image:linear-gradient(45deg,#293140 25%,transparent 25%),linear-gradient(-45deg,#293140 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#293140 75%),linear-gradient(-45deg,transparent 75%,#293140 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0;}" +
            ".db-player-bg-dark{background:#202631;}" +
            ".db-player-bg-light{background:#d9dee7;}" +
            ".db-player-bg-white{background:#fff;}" +
            ".db-player-empty{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;color:#dbe4f0;pointer-events:none;text-shadow:0 1px 8px rgba(0,0,0,.55);}" +
            ".db-player-empty strong{font-size:24px;}" +
            ".db-player-empty span{color:#aeb9ca;}" +
            ".db-player-empty.is-hidden{display:none;}" +
            ".db-player-drop{position:absolute;inset:18px;display:flex;align-items:center;justify-content:center;border:3px dashed #7db4ff;border-radius:18px;background:rgba(24,45,78,.72);color:#fff;font-size:26px;font-weight:700;opacity:0;pointer-events:none;transition:opacity .12s ease;}" +
            ".db-player-drop.is-visible{opacity:1;}" +
            "@media (max-width:760px){.db-player{flex-direction:column;}.db-player-stage-wrap{order:-1;flex:none;height:55vh;}.db-player-panel{width:auto;flex:1;border-right:0;border-top:1px solid #2b3444;}}";
        document.head.appendChild(style);
    }

    private _query(selector: string): HTMLElement {
        const element = this._root.querySelector(selector);
        if (element === null) {
            throw new Error("Player UI element missing: " + selector);
        }
        return element as HTMLElement;
    }

    private _bindUi(): void {
        this._folderInput.setAttribute("webkitdirectory", "");
        (this._query("#db-player-select-files") as HTMLButtonElement).addEventListener("click", () => this._fileInput.click());
        (this._query("#db-player-select-folder") as HTMLButtonElement).addEventListener("click", () => this._folderInput.click());
        (this._query("#db-player-sample") as HTMLButtonElement).addEventListener("click", () => { void this._loadSample(); });
        (this._query("#db-player-clear") as HTMLButtonElement).addEventListener("click", () => this._clearAll());
        (this._query("#db-player-fit") as HTMLButtonElement).addEventListener("click", () => this._fitView());
        (this._query("#db-player-actual-size") as HTMLButtonElement).addEventListener("click", () => {
            this._fitMode = false;
            this._scale = 1.0;
            this._panX = 0.0;
            this._panY = 0.0;
            this._layout();
        });

        this._fileInput.addEventListener("change", () => {
            if (this._fileInput.files !== null) {
                void this._addFiles(this._fileInput.files, false);
            }
            this._fileInput.value = "";
        });
        this._folderInput.addEventListener("change", () => {
            if (this._folderInput.files !== null) {
                void this._addFiles(this._folderInput.files, true);
            }
            this._folderInput.value = "";
        });

        window.addEventListener("dragenter", (event: DragEvent) => {
            event.preventDefault();
            this._dragDepth++;
            this._dropOverlay.className = "db-player-drop is-visible";
        });
        window.addEventListener("dragover", (event: DragEvent) => {
            event.preventDefault();
            if (event.dataTransfer !== null) {
                event.dataTransfer.dropEffect = "copy";
            }
        });
        window.addEventListener("dragleave", (event: DragEvent) => {
            event.preventDefault();
            this._dragDepth = Math.max(0, this._dragDepth - 1);
            if (this._dragDepth === 0) {
                this._dropOverlay.className = "db-player-drop";
            }
        });
        window.addEventListener("drop", (event: DragEvent) => {
            event.preventDefault();
            this._dragDepth = 0;
            this._dropOverlay.className = "db-player-drop";
            if (event.dataTransfer !== null) {
                void this._filesFromDrop(event.dataTransfer).then((files) => this._addFiles(files, true));
            }
        });

        this._armatureSelect.addEventListener("change", () => {
            this._selectedArmature = this._armatureSelect.value;
            this._buildArmature(this._selectedArmature);
        });
        this._animationSelect.addEventListener("change", () => {
            this._selectedAnimation = this._animationSelect.value;
            this._playSelected(true);
            this._updateInfo();
        });
        this._playButton.addEventListener("click", () => this._playSelected(false));
        this._pauseButton.addEventListener("click", () => this._pauseSelected());
        this._stopButton.addEventListener("click", () => this._stopSelected());
        this._restartButton.addEventListener("click", () => this._playSelected(true));
        this._loopCheckbox.addEventListener("change", () => {
            const state = this._currentState();
            if (state !== null) {
                state.playTimes = this._loopCheckbox.checked ? 0 : 1;
                if (this._loopCheckbox.checked && state.isCompleted) {
                    this._playSelected(true);
                }
            }
            this._updateControls();
        });

        const applySpeed = (value: string): void => {
            const speed = parseFloat(value);
            if (!isFinite(speed)) {
                return;
            }
            this._speed = Math.max(0.1, Math.min(3.0, speed));
            this._speedRange.value = String(this._speed);
            this._speedNumber.value = String(this._speed);
            if (this._display !== null) {
                this._display.animation.timeScale = this._speed;
            }
        };
        this._speedRange.addEventListener("input", () => applySpeed(this._speedRange.value));
        this._speedNumber.addEventListener("change", () => applySpeed(this._speedNumber.value));

        this._progressRange.addEventListener("pointerdown", () => {
            const state = this._currentState();
            this._wasPlayingBeforeScrub = state !== null && state.isPlaying;
            this._scrubbing = true;
        });
        this._progressRange.addEventListener("input", () => {
            if (!this._scrubbing) {
                const state = this._currentState();
                this._wasPlayingBeforeScrub = state !== null && state.isPlaying;
                this._scrubbing = true;
            }
            this._seekToProgress(parseInt(this._progressRange.value, 10) / 1000.0);
        });
        this._progressRange.addEventListener("change", () => {
            const progress = parseInt(this._progressRange.value, 10) / 1000.0;
            this._seekToProgress(progress);
            this._scrubbing = false;
            if (this._wasPlayingBeforeScrub) {
                const state = this._currentState();
                if (state !== null && !state.isCompleted) {
                    state.play();
                }
                else {
                    this._playSelected(true);
                }
            }
            this._wasPlayingBeforeScrub = false;
            this._updateControls();
        });

        this._backgroundSelect.addEventListener("change", () => {
            this._stage.className = "db-player-stage db-player-bg-" + this._backgroundSelect.value;
        });
        this._debugCheckbox.addEventListener("change", () => {
            if (this._display !== null) {
                this._display.debugDraw = this._debugCheckbox.checked;
                this._display.armature.advanceTime(0.0);
            }
        });

        this._stage.addEventListener("pointerdown", (event: PointerEvent) => {
            this._draggingView = true;
            this._lastPointerX = event.clientX;
            this._lastPointerY = event.clientY;
            this._stage.setPointerCapture(event.pointerId);
        });
        this._stage.addEventListener("pointermove", (event: PointerEvent) => {
            if (!this._draggingView) {
                return;
            }
            this._panX += event.clientX - this._lastPointerX;
            this._panY += event.clientY - this._lastPointerY;
            this._lastPointerX = event.clientX;
            this._lastPointerY = event.clientY;
            this._fitMode = false;
            this._layout();
        });
        const endDrag = (): void => { this._draggingView = false; };
        this._stage.addEventListener("pointerup", endDrag);
        this._stage.addEventListener("pointercancel", endDrag);
        this._stage.addEventListener("wheel", (event: WheelEvent) => {
            event.preventDefault();
            if (this._display === null) {
                return;
            }
            const rect = this._stage.getBoundingClientRect();
            const cursorX = event.clientX - rect.left;
            const cursorY = event.clientY - rect.top;
            const oldScale = this._scale;
            const factor = event.deltaY < 0 ? 1.1 : 1.0 / 1.1;
            const newScale = Math.max(0.01, Math.min(20.0, oldScale * factor));
            const centerX = rect.width * 0.5;
            const centerY = rect.height * 0.5;
            this._panX = cursorX - centerX - (cursorX - centerX - this._panX) * newScale / oldScale;
            this._panY = cursorY - centerY - (cursorY - centerY - this._panY) * newScale / oldScale;
            this._scale = newScale;
            this._fitMode = false;
            this._layout();
        }, { passive: false });

        window.addEventListener("keydown", (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target !== null && (target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA")) {
                return;
            }
            if (event.code === "Space") {
                event.preventDefault();
                const state = this._currentState();
                if (state !== null && state.isPlaying) {
                    this._pauseSelected();
                }
                else {
                    this._playSelected(false);
                }
            }
        });
    }

    private async _filesFromDrop(dataTransfer: DataTransfer): Promise<File[]> {
        const files: File[] = [];
        const entries: any[] = [];
        if (dataTransfer.items) {
            for (let i = 0; i < dataTransfer.items.length; i++) {
                const item = dataTransfer.items[i] as any;
                if (item.kind !== "file") {
                    continue;
                }
                const entry = typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null;
                if (entry !== null) {
                    entries.push(entry);
                }
                else {
                    const file = item.getAsFile() as File | null;
                    if (file !== null) {
                        files.push(file);
                    }
                }
            }
        }
        for (const entry of entries) {
            await this._collectEntry(entry, files);
        }
        if (files.length === 0 && dataTransfer.files) {
            for (let i = 0; i < dataTransfer.files.length; i++) {
                files.push(dataTransfer.files[i]);
            }
        }
        return files;
    }

    private async _collectEntry(entry: any, files: File[]): Promise<void> {
        if (entry.isFile) {
            const file = await new Promise<File>((resolve, reject) => {
                entry.file(resolve, reject);
            });
            files.push(file);
            return;
        }
        if (entry.isDirectory) {
            const reader = entry.createReader();
            while (true) {
                const children = await new Promise<any[]>((resolve, reject) => {
                    reader.readEntries(resolve, reject);
                });
                if (children.length === 0) {
                    break;
                }
                for (const child of children) {
                    await this._collectEntry(child, files);
                }
            }
        }
    }

    private async _addFiles(fileList: FileList | File[], ignoreUnsupported: boolean): Promise<void> {
        const serial = ++this._intakeSerial;
        const files: File[] = [];
        for (let i = 0; i < fileList.length; i++) {
            files.push(fileList[i]);
        }
        if (files.length === 0) {
            return;
        }

        let incomingSkeleton: PlayerSkeletonFile | null = null;
        const incomingAtlases: PlayerAtlasFile[] = [];
        const incomingImages: PlayerImageFile[] = [];
        const errors: string[] = [];
        const warnings: string[] = [];

        for (const file of files) {
            const extension = this._extension(file.name);
            try {
                if (extension === "dbbin") {
                    const buffer = await file.arrayBuffer();
                    if (!this._isDbbin(buffer)) {
                        throw new Error("不是有效的 DBBIN 文件（缺少 DBDT 头）");
                    }
                    if (incomingSkeleton === null) {
                        incomingSkeleton = {
                            fileName: file.name,
                            kind: "dbbin",
                            size: file.size,
                            text: null,
                            buffer: buffer,
                            raw: null
                        };
                    }
                    else {
                        warnings.push("一次只能播放一个骨骼文件，已忽略 " + file.name);
                    }
                }
                else if (extension === "json") {
                    const text = await file.text();
                    let raw: any;
                    try {
                        raw = JSON.parse(text);
                    }
                    catch (parseError) {
                        throw new Error("JSON 解析失败：" + this._errorMessage(parseError));
                    }

                    if (raw !== null && Array.isArray(raw.armature)) {
                        if (incomingSkeleton === null) {
                            incomingSkeleton = {
                                fileName: file.name,
                                kind: "json",
                                size: file.size,
                                text: text,
                                buffer: null,
                                raw: raw
                            };
                        }
                        else {
                            warnings.push("一次只能播放一个骨骼文件，已忽略 " + file.name);
                        }
                    }
                    else if (raw !== null && Array.isArray(raw.SubTexture)) {
                        incomingAtlases.push({ fileName: file.name, size: file.size, text: text, raw: raw });
                    }
                    else if (raw !== null && Array.isArray(raw.textureAtlas)) {
                        for (let i = 0; i < raw.textureAtlas.length; i++) {
                            const atlasRaw = raw.textureAtlas[i];
                            incomingAtlases.push({
                                fileName: file.name + " #" + (i + 1),
                                size: file.size,
                                text: JSON.stringify(atlasRaw),
                                raw: atlasRaw
                            });
                        }
                    }
                    else {
                        throw new Error("既不是 DragonBones 骨骼 JSON（缺少 armature），也不是纹理集 JSON（缺少 SubTexture）");
                    }
                }
                else if (this._isImageFile(file)) {
                    incomingImages.push({ fileName: file.name, size: file.size, file: file });
                }
                else if (!ignoreUnsupported) {
                    errors.push(file.name + "：不支持的文件类型");
                }
            }
            catch (error) {
                errors.push(file.name + "：" + this._errorMessage(error));
            }
        }

        if (serial !== this._intakeSerial) {
            return;
        }
        if (incomingSkeleton === null && incomingAtlases.length === 0 && incomingImages.length === 0) {
            this._setStatus(errors.length > 0 ? errors.join("\n") : "没有找到可载入的 DragonBones 文件。", true);
            return;
        }

        // A skeleton dropped together with atlas files is a new data set.
        // A skeleton dropped alone reuses the current atlas, which makes it
        // easy to compare the JSON and DBBIN exports of the same character.
        if (incomingSkeleton !== null && (incomingAtlases.length > 0 || incomingImages.length > 0)) {
            this._atlases = [];
            this._images = [];
        }
        if (incomingSkeleton !== null) {
            this._skeleton = incomingSkeleton;
        }
        for (const atlas of incomingAtlases) {
            this._replaceAtlas(atlas);
        }
        for (const image of incomingImages) {
            this._replaceImage(image);
        }

        this._updateFileList();
        const messages = warnings.concat(errors);
        await this._rebuild(messages);
    }

    private _replaceAtlas(atlas: PlayerAtlasFile): void {
        for (let i = 0; i < this._atlases.length; i++) {
            if (this._atlases[i].fileName.toLowerCase() === atlas.fileName.toLowerCase()) {
                this._atlases[i] = atlas;
                return;
            }
        }
        this._atlases.push(atlas);
    }

    private _replaceImage(image: PlayerImageFile): void {
        for (let i = 0; i < this._images.length; i++) {
            if (this._images[i].fileName.toLowerCase() === image.fileName.toLowerCase()) {
                this._images[i] = image;
                return;
            }
        }
        this._images.push(image);
    }

    private async _loadSample(): Promise<void> {
        try {
            this._setStatus("正在载入粒子示例……", false);
            const response = await fetch("resource/particle_demo_ske.json");
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            const text = await response.text();
            const raw = JSON.parse(text);
            this._skeleton = {
                fileName: "particle_demo_ske.json",
                kind: "json",
                size: text.length,
                text: text,
                buffer: null,
                raw: raw
            };
            this._atlases = [];
            this._images = [];
            this._updateFileList();
            await this._rebuild([]);
        }
        catch (error) {
            this._setStatus("粒子示例载入失败：" + this._errorMessage(error) + "\n请通过 npm run start 启动的本地服务器打开 player.html。", true);
        }
    }

    private _clearAll(): void {
        this._intakeSerial++;
        this._loadSerial++;
        this._skeleton = null;
        this._atlases = [];
        this._images = [];
        this._selectedArmature = "";
        this._selectedAnimation = "";
        this._disposeCurrent();
        this._armatureSelect.innerHTML = "";
        this._animationSelect.innerHTML = "";
        this._info.textContent = "尚未载入数据。";
        this._progressRange.value = "0";
        this._timeLabel.textContent = "0.00 / 0.00 秒";
        this._updateFileList();
        this._updateControls();
        this._layout();
        this._setStatus("已清空。把骨骼 JSON / DBBIN、纹理集 JSON 和纹理图片拖进来，或点击选择文件。", false);
    }

    private async _rebuild(extraMessages: string[]): Promise<void> {
        const serial = ++this._loadSerial;
        this._disposeCurrent();
        this._armatureSelect.innerHTML = "";
        this._animationSelect.innerHTML = "";
        this._updateControls();
        this._layout();

        if (this._skeleton === null) {
            this._info.textContent = "尚未载入骨骼数据。";
            this._setStatus("已收到纹理集文件，还差骨骼 JSON 或 DBBIN。", false);
            return;
        }
        if (!this._ready || this._app === null || this._viewport === null) {
            this._setStatus("Pixi 正在初始化，完成后会自动载入。", false);
            return;
        }

        const warnings = extraMessages.slice();
        let loadedImages: PlayerLoadedImage[] = [];
        let factory: dragonBones.PixiFactory | null = null;
        try {
            this._setStatus("正在载入 " + this._skeleton.fileName + "……", false);
            loadedImages = await this._decodeImages();
            if (serial !== this._loadSerial) {
                this._disposeLoadedImages(loadedImages);
                return;
            }

            factory = new dragonBones.PixiFactory();
            factory.pixiApp = this._app;
            const cacheName = "__player_" + serial;
            const rawSkeleton = this._skeleton.kind === "dbbin"
                ? (this._skeleton.buffer as ArrayBuffer).slice(0)
                : JSON.parse(this._skeleton.text as string);
            const data = factory.parseDragonBonesData(rawSkeleton, cacheName);
            if (data === null) {
                const version = rawSkeleton !== null && typeof rawSkeleton === "object"
                    ? String(rawSkeleton.version || rawSkeleton.compatibleVersion || "未知")
                    : "未知";
                throw new Error("骨骼数据解析失败，数据版本 " + version + " 可能不受当前 runtime 支持。");
            }
            if (data.armatureNames.length === 0) {
                throw new Error("骨骼数据里没有 armature。");
            }

            const embeddedAtlases: any[] = rawSkeleton !== null && Array.isArray(rawSkeleton.textureAtlas)
                ? rawSkeleton.textureAtlas
                : [];
            if (embeddedAtlases.length > 0) {
                const sources: any[] = [];
                for (let i = 0; i < embeddedAtlases.length; i++) {
                    const atlasRaw = embeddedAtlases[i];
                    const image = this._pairImage(atlasRaw, "", loadedImages, embeddedAtlases.length + this._atlases.length);
                    sources.push(image !== null ? image.source : null);
                    if (image === null) {
                        warnings.push("内嵌纹理集 " + (atlasRaw.name || atlasRaw.imagePath || i + 1) + " 没有配对的纹理图片。");
                    }
                }
                factory.updateTextureAtlases(sources, cacheName);
            }

            for (const atlas of this._atlases) {
                const image = this._pairImage(atlas.raw, atlas.fileName, loadedImages, embeddedAtlases.length + this._atlases.length);
                if (image === null) {
                    warnings.push("纹理集 " + atlas.fileName + " 没有配对的纹理图片，图片显示可能为空。");
                }
                factory.parseTextureAtlasData(JSON.parse(atlas.text), image !== null ? image.source : null, cacheName);
            }

            if (embeddedAtlases.length === 0 && this._atlases.length === 0 && this._skeletonNeedsTexture()) {
                warnings.push("未提供纹理集；Shape / 粒子可以播放，图片和网格显示会为空。");
            }
            else if (this._images.length === 0) {
                warnings.push("未提供纹理图片，图片和网格显示会为空。");
            }
            for (const image of loadedImages) {
                if (!image.used) {
                    warnings.push("纹理图片 " + image.fileName + " 没有被任何纹理集使用。");
                }
            }

            this._factory = factory;
            this._data = data;
            this._cacheName = cacheName;
            this._loadedImages = loadedImages;
            loadedImages = [];

            this._populateArmatures();
            this._buildArmature(this._selectedArmature);

            const lines = ["已载入 " + this._skeleton.fileName + "。"];
            for (const warning of warnings) {
                lines.push(warning);
            }
            this._setStatus(lines.join("\n"), false);
        }
        catch (error) {
            if (factory !== null) {
                factory.clear(true);
            }
            this._disposeLoadedImages(loadedImages);
            this._factory = null;
            this._data = null;
            this._display = null;
            this._info.textContent = "载入失败。";
            this._setStatus("载入失败：" + this._errorMessage(error), true);
            console.error(error);
            this._updateControls();
            this._layout();
        }
    }

    private async _decodeImages(): Promise<PlayerLoadedImage[]> {
        const loaded: PlayerLoadedImage[] = [];
        try {
            for (const imageFile of this._images) {
                const url = URL.createObjectURL(imageFile.file);
                try {
                    const image = await this._loadImageElement(url);
                    const texture = PIXI.Texture.from(image);
                    loaded.push({
                        fileName: imageFile.fileName,
                        texture: texture,
                        source: texture.source,
                        width: image.naturalWidth,
                        height: image.naturalHeight,
                        url: url,
                        used: false
                    });
                }
                catch (error) {
                    URL.revokeObjectURL(url);
                    throw new Error("纹理图片 " + imageFile.fileName + " 读取失败：" + this._errorMessage(error));
                }
            }
            return loaded;
        }
        catch (error) {
            this._disposeLoadedImages(loaded);
            throw error;
        }
    }

    private _loadImageElement(url: string): Promise<HTMLImageElement> {
        return new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("浏览器无法解码这张图片"));
            image.src = url;
        });
    }

    private _pairImage(atlasRaw: any, atlasFileName: string, images: PlayerLoadedImage[], atlasCount: number): PlayerLoadedImage | null {
        if (images.length === 0) {
            return null;
        }
        const wantedNames: string[] = [];
        if (atlasRaw !== null && typeof atlasRaw.imagePath === "string" && atlasRaw.imagePath.length > 0) {
            wantedNames.push(this._baseName(atlasRaw.imagePath).toLowerCase());
        }
        if (atlasFileName.length > 0) {
            const stem = this._stem(atlasFileName).toLowerCase();
            wantedNames.push(stem + ".png", stem + ".jpg", stem + ".jpeg", stem + ".webp");
        }
        if (atlasRaw !== null && typeof atlasRaw.name === "string" && atlasRaw.name.length > 0) {
            const name = atlasRaw.name.toLowerCase();
            wantedNames.push(name + "_tex.png", name + ".png", name + "_tex.jpg", name + ".jpg");
        }

        for (const wanted of wantedNames) {
            for (const image of images) {
                if (image.fileName.toLowerCase() === wanted) {
                    image.used = true;
                    return image;
                }
            }
        }

        const width = atlasRaw !== null ? Number(atlasRaw.width) : 0;
        const height = atlasRaw !== null ? Number(atlasRaw.height) : 0;
        if (width > 0 && height > 0) {
            for (const image of images) {
                if (!image.used && image.width === width && image.height === height) {
                    image.used = true;
                    return image;
                }
            }
        }

        if (atlasCount === 1 && images.length === 1) {
            images[0].used = true;
            return images[0];
        }
        for (const image of images) {
            if (!image.used) {
                image.used = true;
                return image;
            }
        }
        return null;
    }

    private _skeletonNeedsTexture(): boolean {
        if (this._skeleton === null || this._skeleton.raw === null) {
            return true;
        }
        const raw = this._skeleton.raw;
        if (Array.isArray(raw.particle)) {
            for (const particle of raw.particle) {
                if (particle !== null && particle.appearance !== null && particle.appearance !== undefined &&
                    particle.appearance.type === "texture") {
                    return true;
                }
            }
        }
        if (!Array.isArray(raw.armature)) {
            return true;
        }
        for (const armature of raw.armature) {
            if (armature === null || !Array.isArray(armature.skin)) {
                continue;
            }
            for (const skin of armature.skin) {
                if (skin === null || !Array.isArray(skin.slot)) {
                    continue;
                }
                for (const slot of skin.slot) {
                    if (slot === null || !Array.isArray(slot.display)) {
                        continue;
                    }
                    for (const display of slot.display) {
                        if (display !== null && (display.type === "image" || display.type === "mesh")) {
                            return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    private _populateArmatures(): void {
        if (this._data === null) {
            return;
        }
        const names = this._data.armatureNames.slice();
        let selected = this._selectedArmature;
        if (names.indexOf(selected) < 0) {
            selected = this._data.stage !== null && names.indexOf(this._data.stage.name) >= 0
                ? this._data.stage.name
                : names[0];
        }
        this._selectedArmature = selected;
        this._fillSelect(this._armatureSelect, names, selected);
    }

    private _buildArmature(armatureName: string): void {
        if (this._factory === null || this._data === null || this._viewport === null) {
            return;
        }
        this._disposeDisplay();
        const display = this._factory.buildArmatureDisplay(armatureName, this._cacheName, "", this._cacheName);
        if (display === null) {
            this._setStatus("Armature 创建失败：" + armatureName, true);
            this._updateControls();
            return;
        }
        this._display = display;
        this._selectedArmature = armatureName;
        display.debugDraw = this._debugCheckbox.checked;
        display.animation.timeScale = this._speed;
        this._viewport.addChild(display);
        display.armature.advanceTime(0.0);

        const armatureData = display.armature.armatureData;
        const animationNames = armatureData.animationNames.slice();
        let selectedAnimation = this._selectedAnimation;
        if (animationNames.indexOf(selectedAnimation) < 0) {
            selectedAnimation = armatureData.defaultAnimation !== null
                ? armatureData.defaultAnimation.name
                : (animationNames.length > 0 ? animationNames[0] : "");
        }
        this._selectedAnimation = selectedAnimation;
        this._fillSelect(this._animationSelect, animationNames, selectedAnimation);

        this._updateBounds();
        this._fitView();
        if (selectedAnimation.length > 0) {
            this._playSelected(true);
        }
        else {
            this._setStatus("Armature " + armatureName + " 没有动画，当前显示静态姿态。", false);
        }
        this._updateInfo();
        this._updateControls();
        this._layout();
    }

    private _fillSelect(select: HTMLSelectElement, values: string[], selected: string): void {
        select.innerHTML = "";
        for (const value of values) {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        }
        select.value = selected;
        select.disabled = values.length === 0;
    }

    private _currentState(): dragonBones.AnimationState | null {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return null;
        }
        return this._display.animation.getState(this._selectedAnimation);
    }

    private _playSelected(restart: boolean): void {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return;
        }
        const animation = this._display.animation;
        animation.timeScale = this._speed;
        let state = this._currentState();
        if (!restart && state !== null && !state.isCompleted) {
            state.playTimes = this._loopCheckbox.checked ? 0 : 1;
            state.play();
        }
        else {
            state = animation.play(this._selectedAnimation, this._loopCheckbox.checked ? 0 : 1);
        }
        if (state !== null) {
            state.playTimes = this._loopCheckbox.checked ? 0 : 1;
        }
        this._display.armature.advanceTime(0.0);
        this._updateProgress();
        this._updateControls();
    }

    private _pauseSelected(): void {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return;
        }
        this._display.animation.stop(this._selectedAnimation);
        this._updateControls();
    }

    private _stopSelected(): void {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return;
        }
        const state = this._display.animation.gotoAndStopByProgress(this._selectedAnimation, 0.0);
        if (state !== null) {
            state.playTimes = this._loopCheckbox.checked ? 0 : 1;
        }
        this._display.animation.timeScale = this._speed;
        this._display.armature.advanceTime(0.0);
        this._progressRange.value = "0";
        this._updateProgress();
        this._updateControls();
    }

    private _seekToProgress(progress: number): void {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return;
        }
        const animationData = this._display.animation.animations[this._selectedAnimation];
        if (animationData === undefined || animationData.duration <= 0) {
            return;
        }
        let state = this._currentState();
        if (state === null || state.isCompleted) {
            state = this._display.animation.gotoAndStopByProgress(this._selectedAnimation, progress);
        }
        if (state !== null) {
            state.stop();
            state.playTimes = this._loopCheckbox.checked ? 0 : 1;
            state.currentTime = Math.max(0.0, Math.min(0.999999, progress)) * animationData.duration;
        }
        this._display.animation.timeScale = this._speed;
        this._display.armature.advanceTime(0.0);
        this._updateProgress();
        this._updateControls();
    }

    private _updateProgress(): void {
        if (this._display === null || this._selectedAnimation.length === 0) {
            return;
        }
        const animationData = this._display.animation.animations[this._selectedAnimation];
        if (animationData === undefined) {
            return;
        }
        const duration = Math.max(0.0, animationData.duration);
        const state = this._currentState();
        let current = 0.0;
        if (state !== null && duration > 0) {
            current = state.isCompleted ? duration : state.currentTime % duration;
            if (current < 0) {
                current += duration;
            }
        }
        if (!this._scrubbing && duration > 0) {
            this._progressRange.value = String(Math.round(current / duration * 1000.0));
        }
        const frame = duration > 0 && animationData.frameCount > 0
            ? Math.min(animationData.frameCount, Math.floor(current / duration * animationData.frameCount))
            : 0;
        this._timeLabel.textContent =
            current.toFixed(2) + " / " + duration.toFixed(2) + " 秒 · 帧 " + frame + " / " + animationData.frameCount;
        this._updateControls();
    }

    private _updateControls(): void {
        const hasDisplay = this._display !== null;
        const hasAnimation = hasDisplay && this._selectedAnimation.length > 0;
        const state = this._currentState();
        const playing = state !== null && state.isPlaying;
        this._armatureSelect.disabled = !hasDisplay || this._armatureSelect.options.length === 0;
        this._animationSelect.disabled = !hasAnimation;
        this._playButton.disabled = !hasAnimation || playing;
        this._pauseButton.disabled = !hasAnimation || !playing;
        this._stopButton.disabled = !hasAnimation;
        this._restartButton.disabled = !hasAnimation;
        this._loopCheckbox.disabled = !hasAnimation;
        this._progressRange.disabled = !hasAnimation;
        this._emptyHint.className = hasDisplay ? "db-player-empty is-hidden" : "db-player-empty";
    }

    private _updateBounds(): void {
        if (this._display === null) {
            return;
        }
        const aabb = this._display.armature.armatureData.aabb;
        if (aabb.width > 0 && aabb.height > 0) {
            this._boundsX = aabb.x;
            this._boundsY = aabb.y;
            this._boundsWidth = aabb.width;
            this._boundsHeight = aabb.height;
            return;
        }
        const bounds = this._display.getLocalBounds();
        if (bounds.width > 0 && bounds.height > 0) {
            this._boundsX = bounds.x;
            this._boundsY = bounds.y;
            this._boundsWidth = bounds.width;
            this._boundsHeight = bounds.height;
        }
        else {
            this._boundsX = -100.0;
            this._boundsY = -100.0;
            this._boundsWidth = 200.0;
            this._boundsHeight = 200.0;
        }
    }

    private _fitView(): void {
        this._fitMode = true;
        this._panX = 0.0;
        this._panY = 0.0;
        const width = Math.max(1, this._stage.clientWidth);
        const height = Math.max(1, this._stage.clientHeight);
        if (this._display !== null && this._boundsWidth > 0 && this._boundsHeight > 0) {
            this._scale = Math.max(0.01, Math.min(20.0, Math.min(
                Math.max(1, width - 80) / this._boundsWidth,
                Math.max(1, height - 80) / this._boundsHeight
            )));
        }
        this._layout();
    }

    private _layout(): void {
        if (this._viewport === null || this._originMarker === null) {
            return;
        }
        if (this._fitMode && this._display !== null) {
            const width = Math.max(1, this._stage.clientWidth);
            const height = Math.max(1, this._stage.clientHeight);
            this._scale = Math.max(0.01, Math.min(20.0, Math.min(
                Math.max(1, width - 80) / Math.max(1, this._boundsWidth),
                Math.max(1, height - 80) / Math.max(1, this._boundsHeight)
            )));
        }
        const centerX = this._stage.clientWidth * 0.5 + this._panX;
        const centerY = this._stage.clientHeight * 0.5 + this._panY;
        this._viewport.position.set(centerX, centerY);
        if (this._display !== null) {
            const boundsCenterX = this._boundsX + this._boundsWidth * 0.5;
            const boundsCenterY = this._boundsY + this._boundsHeight * 0.5;
            this._display.scale.set(this._scale, this._scale);
            this._display.position.set(-boundsCenterX * this._scale, -boundsCenterY * this._scale);
        }
        this._originMarker.clear();
        if (this._display !== null) {
            const boundsCenterX = this._boundsX + this._boundsWidth * 0.5;
            const boundsCenterY = this._boundsY + this._boundsHeight * 0.5;
            const originX = centerX - boundsCenterX * this._scale;
            const originY = centerY - boundsCenterY * this._scale;
            this._originMarker
                .moveTo(originX - 14, originY)
                .lineTo(originX + 14, originY)
                .moveTo(originX, originY - 14)
                .lineTo(originX, originY + 14)
                .stroke({ width: 1, color: 0x7db4ff, alpha: 0.75 })
                .circle(originX, originY, 3)
                .stroke({ width: 1, color: 0x7db4ff, alpha: 0.9 });
        }
        this._zoomLabel.textContent = Math.round(this._scale * 100.0) + "%";
    }

    private _disposeDisplay(): void {
        if (this._display !== null) {
            if (this._display.parent !== null) {
                this._display.parent.removeChild(this._display);
            }
            this._display.dispose();
            this._display = null;
        }
    }

    private _disposeCurrent(): void {
        this._disposeDisplay();
        if (this._factory !== null) {
            this._factory.clear(true);
            this._factory = null;
        }
        this._data = null;
        this._cacheName = "";
        this._disposeLoadedImages(this._loadedImages);
        this._loadedImages = [];
    }

    private _disposeLoadedImages(images: PlayerLoadedImage[]): void {
        for (const image of images) {
            try {
                image.texture.destroy(true);
            }
            catch (error) {
                console.warn("Texture dispose failed:", image.fileName, error);
            }
            URL.revokeObjectURL(image.url);
        }
    }

    private _updateFileList(): void {
        this._fileList.innerHTML = "";
        const rows: Array<{ role: string; name: string; size: number }> = [];
        if (this._skeleton !== null) {
            rows.push({ role: "骨骼", name: this._skeleton.fileName, size: this._skeleton.size });
        }
        for (const atlas of this._atlases) {
            rows.push({ role: "图集数据", name: atlas.fileName, size: atlas.size });
        }
        for (const image of this._images) {
            rows.push({ role: "纹理图片", name: image.fileName, size: image.size });
        }
        if (rows.length === 0) {
            const item = document.createElement("li");
            item.textContent = "尚未选择文件。";
            this._fileList.appendChild(item);
            return;
        }
        for (const row of rows) {
            const item = document.createElement("li");
            const role = document.createElement("span");
            role.className = "db-player-role";
            role.textContent = row.role;
            const name = document.createElement("span");
            name.textContent = row.name + " ";
            const size = document.createElement("span");
            size.className = "db-player-size";
            size.textContent = "(" + this._formatBytes(row.size) + ")";
            item.appendChild(role);
            item.appendChild(name);
            item.appendChild(size);
            this._fileList.appendChild(item);
        }
    }

    private _updateInfo(): void {
        if (this._data === null || this._display === null || this._skeleton === null) {
            this._info.textContent = "尚未载入数据。";
            return;
        }
        const armatureData = this._display.armature.armatureData;
        const lines: string[] = [];
        lines.push("文件：" + this._skeleton.fileName + " (" + this._skeleton.kind.toUpperCase() + ")");
        lines.push("数据名：" + (this._data.name || "（空）") + " · 版本 " + (this._data.version || "未知"));
        lines.push("帧率：" + this._data.frameRate + " fps");
        lines.push("Armature：" + this._selectedArmature + "（共 " + this._data.armatureNames.length + " 个）");
        lines.push("骨骼 / 插槽：" + armatureData.sortedBones.length + " / " + armatureData.sortedSlots.length);
        if (this._selectedAnimation.length > 0) {
            const animationData = armatureData.animations[this._selectedAnimation];
            if (animationData !== undefined) {
                lines.push("动画：" + this._selectedAnimation + "（共 " + armatureData.animationNames.length + " 个）");
                lines.push("时长 / 帧数：" + animationData.duration.toFixed(3) + " 秒 / " + animationData.frameCount);
                lines.push("数据循环次数：" + (animationData.playTimes === 0 ? "无限" : String(animationData.playTimes)));
            }
        }
        lines.push("纹理集：" + this._atlases.length + " 个数据文件，" + this._images.length + " 张图片");
        this._info.textContent = lines.join("\n");
    }

    private _setStatus(message: string, isError: boolean): void {
        this._status.textContent = message;
        this._status.className = isError ? "db-player-status is-error" : "db-player-status";
    }

    private _isDbbin(buffer: ArrayBuffer): boolean {
        if (buffer.byteLength < 12) {
            return false;
        }
        const tag = new Uint8Array(buffer, 0, 4);
        return tag[0] === 68 && tag[1] === 66 && tag[2] === 68 && tag[3] === 84; // DBDT
    }

    private _isImageFile(file: File): boolean {
        if (file.type.indexOf("image/") === 0) {
            return true;
        }
        const extension = this._extension(file.name);
        return extension === "png" || extension === "jpg" || extension === "jpeg" ||
            extension === "webp" || extension === "avif" || extension === "gif" || extension === "bmp";
    }

    private _extension(fileName: string): string {
        const index = fileName.lastIndexOf(".");
        return index >= 0 ? fileName.substring(index + 1).toLowerCase() : "";
    }

    private _stem(fileName: string): string {
        const base = this._baseName(fileName);
        const index = base.lastIndexOf(".");
        return index >= 0 ? base.substring(0, index) : base;
    }

    private _baseName(path: string): string {
        const normalized = path.replace(/\\/g, "/");
        const index = normalized.lastIndexOf("/");
        return index >= 0 ? normalized.substring(index + 1) : normalized;
    }

    private _formatBytes(bytes: number): string {
        if (bytes < 1024) {
            return bytes + " B";
        }
        if (bytes < 1024 * 1024) {
            return (bytes / 1024).toFixed(1) + " KB";
        }
        return (bytes / 1024 / 1024).toFixed(2) + " MB";
    }

    private _errorMessage(error: any): string {
        if (error instanceof Error) {
            return error.message;
        }
        return String(error);
    }
}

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
    interface FsmInputState {
        data: FsmInputData;
        value: any;
        triggered: boolean;
    }
    /**
     * @private
     */
    interface FsmLayerState {
        data: FsmLayerData;
        index: number;
        current: string;
        animationState: AnimationState | null;
    }
    /**
     * - A running state machine instance bound to one armature
     *   (`armature.fsm`). Host code only sets inputs; the instance
     *   evaluates transitions once per armature advance (before the
     *   animation advances) and drives the underlying animation player.
     *
     *   Setters only write values: evaluation happens in update, so the
     *   order of set calls within a frame does not matter. Triggers are
     *   visible to every layer during one evaluation and cleared after it.
     * @see dragonBones.FsmData
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 绑定到单个骨架的运行中状态机实例（`armature.fsm`）。
     *   宿主只设置参数；实例在骨架每次 advance 时评估一次转移
     *   （在动画推进之前），并驱动底层动画播放器。
     * @see dragonBones.FsmData
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class FsmInstance {
        public static toString(): string {
            return "[class dragonBones.FsmInstance]";
        }
        /**
         * - Called after a layer changes state:
         *   `onStateChange(layerName, fromState, toState)`.
         * @version DragonBones 6.0
         * @language en_US
         */
        public onStateChange: ((layer: string, from: string, to: string) => void) | null = null;

        private readonly _armature: Armature;
        private readonly _data: FsmData;
        private readonly _inputs: Map<FsmInputState> = {};
        private readonly _layers: Array<FsmLayerState> = [];
        private _started: boolean = false;

        /**
         * @private
         */
        public constructor(armature: Armature, data: FsmData) {
            this._armature = armature;
            this._data = data;

            for (const input of data.inputs) {
                this._inputs[input.name] = { data: input, value: input.defaultValue, triggered: false };
            }
            for (let i = 0; i < data.layers.length; ++i) {
                const layer = data.layers[i];
                this._layers.push({ data: layer, index: i, current: layer.entry, animationState: null });
            }
        }
        /**
         * - The fsm definition name.
         * @version DragonBones 6.0
         * @language en_US
         */
        public get name(): string {
            return this._data.name;
        }
        /**
         * @private
         */
        public _dispose(): void {
            this.onStateChange = null;
            this._layers.length = 0;
        }

        private _warn(message: string): void {
            console.warn("FSM \"" + this._data.name + "\" on armature \"" + this._armature.name + "\": " + message);
        }
        private _getInput(name: string, type: string): FsmInputState | null {
            const input = this._inputs[name];
            if (input === undefined) {
                this._warn("unknown input \"" + name + "\", ignored.");
                return null;
            }
            if (input.data.type !== type) {
                this._warn("input \"" + name + "\" is " + input.data.type + ", not " + type + ", ignored.");
                return null;
            }
            return input;
        }
        /**
         * - Set a number input. Evaluated on the next armature advance.
         * @version DragonBones 6.0
         * @language en_US
         */
        public setNumber(name: string, value: number): void {
            const input = this._getInput(name, "number");
            if (input === null) {
                return;
            }
            if (typeof value !== "number" || !isFinite(value)) {
                this._warn("setNumber(\"" + name + "\") value is not a finite number, ignored.");
                return;
            }
            input.value = value;
        }
        public getNumber(name: string): number {
            const input = this._getInput(name, "number");
            return input === null ? 0 : input.value;
        }
        public setBool(name: string, value: boolean): void {
            const input = this._getInput(name, "boolean");
            if (input === null) {
                return;
            }
            input.value = value === true;
        }
        public getBool(name: string): boolean {
            const input = this._getInput(name, "boolean");
            return input === null ? false : input.value === true;
        }
        public setString(name: string, value: string): void {
            const input = this._getInput(name, "string");
            if (input === null) {
                return;
            }
            if (typeof value !== "string") {
                this._warn("setString(\"" + name + "\") value is not a string, ignored.");
                return;
            }
            input.value = value;
        }
        public getString(name: string): string {
            const input = this._getInput(name, "string");
            return input === null ? "" : input.value;
        }
        public setEnum(name: string, value: string): void {
            const input = this._getInput(name, "enum");
            if (input === null) {
                return;
            }
            if (input.data.values.indexOf(value) < 0) {
                this._warn("setEnum(\"" + name + "\", \"" + value + "\") is not one of [" + input.data.values.join(", ") + "], ignored.");
                return;
            }
            input.value = value;
        }
        public getEnum(name: string): string {
            const input = this._getInput(name, "enum");
            return input === null ? "" : input.value;
        }
        /**
         * - Fire a trigger input. It is visible to every layer during the
         *   next evaluation and cleared afterwards, whether or not any
         *   transition consumed it.
         * @version DragonBones 6.0
         * @language en_US
         */
        public fireTrigger(name: string): void {
            const input = this._getInput(name, "trigger");
            if (input !== null) {
                input.triggered = true;
            }
        }
        /**
         * - The current state name of a layer.
         * @version DragonBones 6.0
         * @language en_US
         */
        public getCurrentState(layerName: string): string {
            for (const layer of this._layers) {
                if (layer.data.name === layerName) {
                    return layer.current;
                }
            }
            this._warn("unknown layer \"" + layerName + "\".");
            return "";
        }
        /**
         * - Force a layer into a state immediately (cutscenes, debugging).
         *   Fires onStateChange.
         * @version DragonBones 6.0
         * @language en_US
         */
        public gotoState(layerName: string, stateName: string): void {
            for (const layer of this._layers) {
                if (layer.data.name !== layerName) {
                    continue;
                }
                if (this._findState(layer.data, stateName) === null) {
                    this._warn("gotoState: state \"" + stateName + "\" does not exist in layer \"" + layerName + "\", ignored.");
                    return;
                }
                this._start();
                const from = layer.current;
                this._enterState(layer, stateName, 0);
                if (this.onStateChange !== null) {
                    this.onStateChange(layer.data.name, from, stateName);
                }
                return;
            }
            this._warn("gotoState: unknown layer \"" + layerName + "\", ignored.");
        }
        /**
         * - Reset inputs to their defaults and every layer to its entry
         *   state. Fires onStateChange for layers that change.
         * @version DragonBones 6.0
         * @language en_US
         */
        public reset(): void {
            for (const name in this._inputs) {
                const input = this._inputs[name];
                input.value = input.data.defaultValue;
                input.triggered = false;
            }
            const wasStarted = this._started;
            this._started = true;
            for (const layer of this._layers) {
                const from = layer.current;
                this._enterState(layer, layer.data.entry, 0);
                if (wasStarted && from !== layer.current && this.onStateChange !== null) {
                    this.onStateChange(layer.data.name, from, layer.current);
                }
            }
        }
        /**
         * @private
         * Evaluate transitions once. Called by Armature.advanceTime
         * before the animation advances.
         */
        public _update(_passedTime: number): void {
            this._start();

            for (const layer of this._layers) {
                this._evaluateLayer(layer);
            }

            for (const name in this._inputs) {
                this._inputs[name].triggered = false;
            }
        }

        private _findState(layer: FsmLayerData, stateName: string): FsmStateData | null {
            for (const state of layer.states) {
                if (state.name === stateName) {
                    return state;
                }
            }
            return null;
        }
        private _start(): void {
            if (this._started) {
                return;
            }
            this._started = true;

            // Reference checks that need the built armature: missing
            // bones/animations degrade with a warning, never crash.
            for (const layer of this._layers) {
                for (const boneName of layer.data.boneMask) {
                    if (this._armature.getBone(boneName) === null) {
                        this._warn("boneMask bone \"" + boneName + "\" of layer \"" + layer.data.name + "\" does not exist, ignored.");
                    }
                }
                for (const state of layer.data.states) {
                    if (state.kind === "clip" && this._armature.armatureData.getAnimation(state.animation) === null) {
                        this._warn("animation \"" + state.animation + "\" of state \"" + state.name + "\" does not exist, state treated as empty.");
                    }
                }
            }

            for (const layer of this._layers) {
                this._enterState(layer, layer.data.entry, 0);
            }
        }
        private _enterState(layer: FsmLayerState, stateName: string, duration: number): void {
            const state = this._findState(layer.data, stateName);
            layer.current = stateName;
            layer.animationState = null;
            if (state === null) {
                return;
            }

            if (state.kind !== "clip" || this._armature.armatureData.getAnimation(state.animation) === null) {
                // Empty (or degraded) state: fade out whatever this layer
                // was playing so lower layers show through.
                const animation = this._armature.animation;
                for (const animationState of animation.getStates()) {
                    if (animationState.layer === layer.index && animationState.group === "fsm:" + layer.data.name) {
                        animationState.fadeOut(duration);
                    }
                }
                return;
            }

            const config = BaseObject.borrowObject(AnimationConfig);
            config.animation = state.animation;
            config.fadeInTime = duration;
            config.fadeOutTime = duration;
            config.fadeOutMode = AnimationFadeOutMode.SameLayerAndGroup;
            config.playTimes = state.playTimes;
            config.timeScale = state.timeScale;
            config.layer = layer.index;
            config.group = "fsm:" + layer.data.name;
            config.additive = layer.data.type === "additive";
            config.weight = layer.data.weight;
            config.displayControl = layer.data.displayControl;
            config.resetToPose = layer.data.resetToPose;
            const animationState = this._armature.animation.playConfig(config);
            config.returnToPool();
            layer.animationState = animationState;
            if (animationState !== null) {
                for (const boneName of layer.data.boneMask) {
                    animationState.addBoneMask(boneName, true);
                }
            }
        }
        private _stateProgress(layer: FsmLayerState): number {
            const animationState = layer.animationState;
            if (animationState === null || animationState.totalTime <= 0) {
                return -1; // No playable state: exitTime can never be met.
            }
            if (animationState.isCompleted) {
                return 1;
            }
            const duration = animationState.totalTime;
            const playTimes = animationState.playTimes;
            let progress: number;
            if (playTimes > 0) {
                progress = (animationState.currentPlayTimes * duration + animationState.currentTime) / (playTimes * duration);
            }
            else {
                progress = animationState.currentTime / duration;
            }
            if (animationState.timeScale < 0) {
                progress = playTimes > 0 ? progress : 1 - progress;
            }
            return progress < 0 ? 0 : progress > 1 ? 1 : progress;
        }
        private _evalCondition(condition: FsmConditionData): boolean {
            const input = this._inputs[condition.input];
            if (input === undefined) {
                return false; // Declared-input check happens at parse time.
            }
            const op = condition.op;
            const value = condition.value;
            switch (input.data.type) {
                case "trigger":
                    if (op === "triggered") {
                        return input.triggered;
                    }
                    break;
                case "boolean":
                    if (op === "==") { return input.value === (value === true); }
                    if (op === "!=") { return input.value !== (value === true); }
                    break;
                case "number":
                    if (typeof value !== "number") { break; }
                    if (op === "==") { return input.value === value; }
                    if (op === "!=") { return input.value !== value; }
                    if (op === ">") { return input.value > value; }
                    if (op === ">=") { return input.value >= value; }
                    if (op === "<") { return input.value < value; }
                    if (op === "<=") { return input.value <= value; }
                    break;
                case "string":
                case "enum":
                    if (op === "==") { return input.value === value; }
                    if (op === "!=") { return input.value !== value; }
                    break;
            }
            // Illegal op/type combination: validated and warned once at
            // parse time (FsmData.parse); stay silent here so bad data
            // does not warn every frame.
            return false;
        }
        private _evaluateLayer(layer: FsmLayerState): void {
            let winner: FsmTransitionData | null = null;
            for (const transition of layer.data.transitions) {
                if (transition.from !== "*" && transition.from !== layer.current) {
                    continue;
                }
                if (transition.to === layer.current && !transition.self) {
                    continue;
                }
                if (transition.exitTime >= 0 && this._stateProgress(layer) < transition.exitTime) {
                    continue;
                }
                let satisfied = true;
                for (const condition of transition.conditions) {
                    if (!this._evalCondition(condition)) {
                        satisfied = false;
                        break;
                    }
                }
                if (!satisfied) {
                    continue;
                }
                // Strictly greater priority replaces the winner, so equal
                // priority keeps the earlier declaration.
                if (winner === null || transition.priority > winner.priority) {
                    winner = transition;
                }
            }

            if (winner !== null) {
                const from = layer.current;
                this._enterState(layer, winner.to, winner.duration);
                if (this.onStateChange !== null) {
                    this.onStateChange(layer.data.name, from, winner.to);
                }
            }
        }
    }
}

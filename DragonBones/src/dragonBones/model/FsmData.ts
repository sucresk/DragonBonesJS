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
     * - A state machine variable definition. Variables are declared
     *   once per fsm definition and shared by all of its layers.
     *   `scope`/`bind` are reserved for the variable system: this
     *   release only implements fsm scope with host-fed values, so a
     *   non-fsm scope warns and is treated as fsm, and a bind
     *   expression is stored verbatim but not evaluated (the variable
     *   keeps its default value) until bind evaluation ships.
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface FsmVariableData {
        name: string;
        /** "boolean" | "number" | "trigger" | "string" | "enum" */
        type: string;
        /** Default value (resolved at parse time; unused for trigger). */
        defaultValue: any;
        /** Allowed values, enum variables only. */
        values: Array<string>;
        /** Reserved: "fsm" (implemented) | "armature" | "global" (stored, treated as "fsm" with a warning). */
        scope: string;
        /** Reserved bind expression, stored verbatim, not evaluated yet; "" when absent. */
        bind: string;
    }
    /**
     * - A single transition condition: `{ variable, op, value }`.
     *   The operator set depends on the variable type (see docs/FSM_FORMAT.md).
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface FsmConditionData {
        variable: string;
        op: string;
        value: any;
    }
    /**
     * - A state machine state. v1 implements "clip" and "empty";
     *   "blend1d" is a reserved format and degrades to "empty" with a
     *   warning until it is implemented.
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface FsmStateData {
        name: string;
        /** "clip" | "empty" (normalized at parse time) */
        kind: string;
        /** Animation name, clip states only. */
        animation: string;
        /** Resolved play times: 0 = loop forever, N = play N times. */
        playTimes: number;
        timeScale: number;
    }
    /**
     * - A state machine transition.
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface FsmTransitionData {
        /** Source state name, or "*" for Any State. */
        from: string;
        to: string;
        /** Fade duration in seconds. */
        duration: number;
        /** Normalized exit time 0-1, or -1 for no exit-time gate. */
        exitTime: number;
        priority: number;
        /** Allow transitioning back into the current state (replay). */
        self: boolean;
        conditions: Array<FsmConditionData>;
    }
    /**
     * - A state machine layer: an independent graph running in parallel
     *   with the other layers of the same fsm. Array order is the blend
     *   order (index 0 at the bottom); the numeric animation layer and
     *   group are derived by the runtime and never stored in the data.
     * @version DragonBones 6.0
     * @language en_US
     */
    export interface FsmLayerData {
        name: string;
        /** "override" | "additive" */
        type: string;
        weight: number;
        boneMask: Array<string>;
        displayControl: boolean;
        resetToPose: boolean;
        entry: string;
        states: Array<FsmStateData>;
        transitions: Array<FsmTransitionData>;
    }
    /**
     * - A shared state machine definition, declared in the top-level
     *   "fsm" library of the data file and referenced by name from
     *   armature data (`armature[].fsm`). One definition can be shared
     *   by several armatures; each armature gets its own FsmInstance.
     * @see dragonBones.FsmInstance
     * @version DragonBones 6.0
     * @language en_US
     */
    /**
     * - 共享状态机定义，声明在数据文件顶层 "fsm" 定义库中，
     *   由骨架数据按名字引用（`armature[].fsm`）。
     * @see dragonBones.FsmInstance
     * @version DragonBones 6.0
     * @language zh_CN
     */
    export class FsmData extends BaseObject {
        public static toString(): string {
            return "[class dragonBones.FsmData]";
        }
        /**
         * - The fsm definition name.
         * @version DragonBones 6.0
         * @language en_US
         */
        public name: string;
        /**
         * @private
         */
        public readonly variables: Array<FsmVariableData> = [];
        /**
         * @private
         */
        public readonly layers: Array<FsmLayerData> = [];

        protected _onClear(): void {
            this.name = "";
            this.variables.length = 0;
            this.layers.length = 0;
        }
        /**
         * @private
         * Parse and validate one raw fsm definition. Structural problems
         * are collected into `errors` (the caller throws with the full
         * list); recoverable problems (reserved blend1d states, unknown
         * kinds/types, out-of-range weight, illegal condition ops) warn
         * once here and degrade instead.
         */
        public static parse(rawData: any, errors: Array<string>): FsmData {
            const data = BaseObject.borrowObject(FsmData);
            const isObject = rawData !== null && typeof rawData === "object";
            const name = isObject && typeof rawData.name === "string" ? rawData.name : "";
            data.name = name;
            const path = "fsm" + (name.length > 0 ? "[" + name + "]" : "");
            if (!isObject) {
                errors.push(path + ": definition is not an object");
                return data;
            }
            if (name.length === 0) {
                errors.push(path + ": missing name");
            }

            // Variables.
            const variableMap: Map<FsmVariableData> = {};
            const rawVariables = Array.isArray(rawData.variables) ? rawData.variables : [];
            if (rawData.variables !== undefined && !Array.isArray(rawData.variables)) {
                errors.push(path + ".variables: not an array");
            }
            for (let i = 0; i < rawVariables.length; ++i) {
                const raw = rawVariables[i];
                const variablePath = path + ".variables[" + i + "]";
                if (raw === null || typeof raw !== "object" || typeof raw.name !== "string" || raw.name.length === 0) {
                    errors.push(variablePath + ": missing name");
                    continue;
                }
                if (raw.name in variableMap) {
                    errors.push(variablePath + ": duplicate variable name \"" + raw.name + "\"");
                    continue;
                }
                let type = typeof raw.type === "string" ? raw.type : "";
                if (type !== "boolean" && type !== "number" && type !== "trigger" && type !== "string" && type !== "enum") {
                    console.warn("FSM " + path + ": unknown variable type \"" + type + "\" for \"" + raw.name + "\", treated as string.");
                    type = "string";
                }
                let scope = typeof raw.scope === "string" && raw.scope.length > 0 ? raw.scope : "fsm";
                if (scope !== "fsm") {
                    console.warn("FSM " + path + ": variable \"" + raw.name + "\" scope \"" + scope + "\" is not implemented yet, treated as fsm.");
                    scope = "fsm";
                }
                let bind = "";
                if (raw.bind !== undefined) {
                    if (typeof raw.bind === "string" && raw.bind.length > 0) {
                        bind = raw.bind;
                        console.warn("FSM " + path + ": variable \"" + raw.name + "\" bind expression is not evaluated yet, variable keeps its default value.");
                    }
                    else {
                        errors.push(variablePath + " (" + raw.name + "): bind is not a non-empty string");
                    }
                }
                const variable: FsmVariableData = { name: raw.name, type: type, defaultValue: null, values: [], scope: scope, bind: bind };
                if (type === "enum") {
                    if (!Array.isArray(raw.values) || raw.values.length === 0) {
                        errors.push(variablePath + " (" + raw.name + "): enum values missing or empty");
                    }
                    else {
                        for (const value of raw.values) {
                            if (typeof value !== "string" || value.length === 0) {
                                errors.push(variablePath + " (" + raw.name + "): enum value is not a non-empty string");
                            }
                            else if (variable.values.indexOf(value) >= 0) {
                                errors.push(variablePath + " (" + raw.name + "): duplicate enum value \"" + value + "\"");
                            }
                            else {
                                variable.values.push(value);
                            }
                        }
                    }
                    variable.defaultValue = variable.values.length > 0 ? variable.values[0] : "";
                    if (raw.default !== undefined) {
                        if (variable.values.indexOf(raw.default) >= 0) {
                            variable.defaultValue = raw.default;
                        }
                        else {
                            errors.push(variablePath + " (" + raw.name + "): default \"" + raw.default + "\" is not in enum values");
                        }
                    }
                }
                else if (type === "boolean") {
                    variable.defaultValue = raw.default === undefined ? false : raw.default === true;
                    if (raw.default !== undefined && typeof raw.default !== "boolean") {
                        errors.push(variablePath + " (" + raw.name + "): default is not a boolean");
                    }
                }
                else if (type === "number") {
                    variable.defaultValue = typeof raw.default === "number" && isFinite(raw.default) ? raw.default : 0;
                    if (raw.default !== undefined && (typeof raw.default !== "number" || !isFinite(raw.default))) {
                        errors.push(variablePath + " (" + raw.name + "): default is not a finite number");
                    }
                }
                else if (type === "string") {
                    variable.defaultValue = typeof raw.default === "string" ? raw.default : "";
                    if (raw.default !== undefined && typeof raw.default !== "string") {
                        errors.push(variablePath + " (" + raw.name + "): default is not a string");
                    }
                }
                variableMap[variable.name] = variable;
                data.variables.push(variable);
            }

            // Layers.
            const rawLayers = Array.isArray(rawData.layers) ? rawData.layers : null;
            if (rawLayers === null || rawLayers.length === 0) {
                errors.push(path + ".layers: missing or empty");
                return data;
            }
            const layerNames: Map<boolean> = {};
            for (let li = 0; li < rawLayers.length; ++li) {
                const rawLayer = rawLayers[li];
                const layerPath = path + ".layers[" + li + "]";
                if (rawLayer === null || typeof rawLayer !== "object" || typeof rawLayer.name !== "string" || rawLayer.name.length === 0) {
                    errors.push(layerPath + ": missing name");
                    continue;
                }
                if (rawLayer.name in layerNames) {
                    errors.push(layerPath + ": duplicate layer name \"" + rawLayer.name + "\"");
                    continue;
                }
                layerNames[rawLayer.name] = true;

                let type = typeof rawLayer.type === "string" ? rawLayer.type : "override";
                if (type !== "override" && type !== "additive") {
                    console.warn("FSM " + path + ": unknown layer type \"" + type + "\" for layer \"" + rawLayer.name + "\", treated as override.");
                    type = "override";
                }
                let weight = typeof rawLayer.weight === "number" && isFinite(rawLayer.weight) ? rawLayer.weight : 1;
                if (weight < 0 || weight > 1) {
                    console.warn("FSM " + path + ": layer \"" + rawLayer.name + "\" weight " + weight + " clamped to 0-1.");
                    weight = weight < 0 ? 0 : 1;
                }
                const boneMask: Array<string> = [];
                if (rawLayer.boneMask !== undefined) {
                    if (Array.isArray(rawLayer.boneMask)) {
                        for (const boneName of rawLayer.boneMask) {
                            if (typeof boneName === "string" && boneName.length > 0) {
                                boneMask.push(boneName);
                            }
                            else {
                                errors.push(layerPath + " (" + rawLayer.name + "): boneMask entry is not a non-empty string");
                            }
                        }
                    }
                    else {
                        errors.push(layerPath + " (" + rawLayer.name + "): boneMask is not an array");
                    }
                }
                const layer: FsmLayerData = {
                    name: rawLayer.name,
                    type: type,
                    weight: weight,
                    boneMask: boneMask,
                    displayControl: typeof rawLayer.displayControl === "boolean" ? rawLayer.displayControl : li === 0,
                    resetToPose: typeof rawLayer.resetToPose === "boolean" ? rawLayer.resetToPose : li === 0,
                    entry: "",
                    states: [],
                    transitions: [],
                };

                // States.
                const stateMap: Map<FsmStateData> = {};
                const rawStates = Array.isArray(rawLayer.states) ? rawLayer.states : null;
                if (rawStates === null || rawStates.length === 0) {
                    errors.push(layerPath + " (" + layer.name + ").states: missing or empty");
                }
                else {
                    for (let si = 0; si < rawStates.length; ++si) {
                        const rawState = rawStates[si];
                        const statePath = layerPath + ".states[" + si + "]";
                        if (rawState === null || typeof rawState !== "object" || typeof rawState.name !== "string" || rawState.name.length === 0) {
                            errors.push(statePath + ": missing name");
                            continue;
                        }
                        if (rawState.name in stateMap) {
                            errors.push(statePath + ": duplicate state name \"" + rawState.name + "\" in layer \"" + layer.name + "\"");
                            continue;
                        }
                        let kind = typeof rawState.kind === "string" ? rawState.kind : "clip";
                        if (kind === "blend1d") {
                            console.warn("FSM " + path + ": blend1d state \"" + rawState.name + "\" is reserved and not implemented yet, treated as empty.");
                            kind = "empty";
                        }
                        else if (kind !== "clip" && kind !== "empty") {
                            console.warn("FSM " + path + ": unknown state kind \"" + kind + "\" for state \"" + rawState.name + "\", treated as empty.");
                            kind = "empty";
                        }
                        const animation = typeof rawState.animation === "string" ? rawState.animation : "";
                        if (kind === "clip" && animation.length === 0) {
                            errors.push(statePath + " (" + rawState.name + "): clip state missing animation");
                        }
                        let playTimes: number;
                        if (rawState.playTimes !== undefined) {
                            if (typeof rawState.playTimes === "number" && isFinite(rawState.playTimes) && rawState.playTimes >= 0) {
                                playTimes = rawState.playTimes;
                            }
                            else {
                                errors.push(statePath + " (" + rawState.name + "): playTimes is not a non-negative number");
                                playTimes = 0;
                            }
                        }
                        else {
                            playTimes = rawState.loop === false ? 1 : 0;
                        }
                        const timeScale = typeof rawState.timeScale === "number" && isFinite(rawState.timeScale) ? rawState.timeScale : 1;
                        if (rawState.timeScale !== undefined && (typeof rawState.timeScale !== "number" || !isFinite(rawState.timeScale))) {
                            errors.push(statePath + " (" + rawState.name + "): timeScale is not a finite number");
                        }
                        const state: FsmStateData = {
                            name: rawState.name, kind: kind, animation: animation,
                            playTimes: playTimes, timeScale: timeScale,
                        };
                        stateMap[state.name] = state;
                        layer.states.push(state);
                    }
                }

                if (typeof rawLayer.entry === "string" && rawLayer.entry.length > 0) {
                    if (rawLayer.entry in stateMap) {
                        layer.entry = rawLayer.entry;
                    }
                    else {
                        errors.push(layerPath + " (" + layer.name + "): entry state \"" + rawLayer.entry + "\" does not exist");
                        layer.entry = layer.states.length > 0 ? layer.states[0].name : "";
                    }
                }
                else {
                    layer.entry = layer.states.length > 0 ? layer.states[0].name : "";
                }

                // Transitions.
                const rawTransitions = Array.isArray(rawLayer.transitions) ? rawLayer.transitions : [];
                if (rawLayer.transitions !== undefined && !Array.isArray(rawLayer.transitions)) {
                    errors.push(layerPath + " (" + layer.name + ").transitions: not an array");
                }
                for (let ti = 0; ti < rawTransitions.length; ++ti) {
                    const rawTransition = rawTransitions[ti];
                    const transitionPath = layerPath + ".transitions[" + ti + "]";
                    if (rawTransition === null || typeof rawTransition !== "object") {
                        errors.push(transitionPath + ": not an object");
                        continue;
                    }
                    const from = typeof rawTransition.from === "string" ? rawTransition.from : "";
                    const to = typeof rawTransition.to === "string" ? rawTransition.to : "";
                    if (from !== "*" && !(from in stateMap)) {
                        errors.push(transitionPath + ": from state \"" + from + "\" does not exist in layer \"" + layer.name + "\"");
                    }
                    if (!(to in stateMap)) {
                        errors.push(transitionPath + ": to state \"" + to + "\" does not exist in layer \"" + layer.name + "\"");
                    }
                    let duration = 0;
                    if (rawTransition.duration !== undefined) {
                        if (typeof rawTransition.duration === "number" && isFinite(rawTransition.duration) && rawTransition.duration >= 0) {
                            duration = rawTransition.duration;
                        }
                        else {
                            errors.push(transitionPath + ": duration is not a non-negative number");
                        }
                    }
                    let exitTime = -1;
                    if (rawTransition.exitTime !== undefined) {
                        if (typeof rawTransition.exitTime === "number" && rawTransition.exitTime >= 0 && rawTransition.exitTime <= 1) {
                            exitTime = rawTransition.exitTime;
                        }
                        else {
                            errors.push(transitionPath + ": exitTime is not in 0-1");
                        }
                    }
                    let priority = 0;
                    if (rawTransition.priority !== undefined) {
                        if (typeof rawTransition.priority === "number" && isFinite(rawTransition.priority)) {
                            priority = rawTransition.priority;
                        }
                        else {
                            errors.push(transitionPath + ": priority is not a finite number");
                        }
                    }
                    const conditions: Array<FsmConditionData> = [];
                    const rawConditions = Array.isArray(rawTransition.conditions) ? rawTransition.conditions : [];
                    if (rawTransition.conditions !== undefined && !Array.isArray(rawTransition.conditions)) {
                        errors.push(transitionPath + ".conditions: not an array");
                    }
                    for (let ci = 0; ci < rawConditions.length; ++ci) {
                        const rawCondition = rawConditions[ci];
                        const conditionPath = transitionPath + ".conditions[" + ci + "]";
                        if (rawCondition === null || typeof rawCondition !== "object" || typeof rawCondition.variable !== "string") {
                            errors.push(conditionPath + ": missing variable");
                            continue;
                        }
                        const variable = variableMap[rawCondition.variable];
                        if (variable === undefined) {
                            errors.push(conditionPath + ": variable \"" + rawCondition.variable + "\" is not declared");
                            continue;
                        }
                        const op = typeof rawCondition.op === "string" ? rawCondition.op : "";
                        // Validate op against the variable type once, here at
                        // parse time. An illegal combination degrades to a
                        // permanently false condition; warning here (once)
                        // instead of in per-frame evaluation keeps bad data
                        // from flooding the log at frame rate.
                        let opLegal = false;
                        switch (variable.type) {
                            case "trigger":
                                opLegal = op === "triggered";
                                break;
                            case "boolean":
                            case "string":
                            case "enum":
                                opLegal = op === "==" || op === "!=";
                                break;
                            case "number":
                                opLegal = typeof rawCondition.value === "number" &&
                                    (op === "==" || op === "!=" || op === ">" || op === ">=" || op === "<" || op === "<=");
                                break;
                        }
                        if (!opLegal) {
                            console.warn("FSM " + conditionPath + ": illegal condition op \"" + op + "\" for " + variable.type + " input \"" + variable.name + "\", condition treated as false.");
                        }
                        if (variable.type === "enum" && (op === "==" || op === "!=") && variable.values.indexOf(rawCondition.value) < 0) {
                            errors.push(conditionPath + ": value \"" + rawCondition.value + "\" is not in enum \"" + variable.name + "\" values");
                        }
                        conditions.push({ variable: rawCondition.variable, op: op, value: rawCondition.value });
                    }
                    layer.transitions.push({
                        from: from, to: to, duration: duration, exitTime: exitTime,
                        priority: priority, self: rawTransition.self === true, conditions: conditions,
                    });
                }

                data.layers.push(layer);
            }

            return data;
        }
    }
}

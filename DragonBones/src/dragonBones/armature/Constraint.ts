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
     * @internal
     */
    export abstract class Constraint extends BaseObject {
        protected static readonly _helpMatrix: Matrix = new Matrix();
        protected static readonly _helpTransform: Transform = new Transform();
        protected static readonly _helpPoint: Point = new Point();
        /**
         * - For timeline state.
         * @internal
         */
        public _constraintData: ConstraintData;
        protected _armature: Armature;
        /**
         * - For sort bones.
         * @internal
         */
        public _target: Bone;
        /**
         * - For sort bones.
         * @internal
         */
        public _root: Bone;
        protected _bone: Bone | null;

        protected _onClear(): void {
            this._armature = null as any; //
            this._target = null as any; //
            this._root = null as any; //
            this._bone = null;
        }

        public abstract init(constraintData: ConstraintData, armature: Armature): void;
        public abstract update(): void;
        public abstract invalidUpdate(): void;

        public get name(): string {
            return this._constraintData.name;
        }
    }
    /**
     * @internal
     */
    export class IKConstraint extends Constraint {
        public static toString(): string {
            return "[class dragonBones.IKConstraint]";
        }

        // private _scaleEnabled: boolean; // TODO
        /**
         * - For timeline state.
         * @internal
         */
        public _bendPositive: boolean;
        /**
         * - For timeline state.
         * @internal
         */
        public _weight: number;

        protected _onClear(): void {
            super._onClear();

            // this._scaleEnabled = false;
            this._bendPositive = false;
            this._weight = 1.0;
            this._constraintData = null as any;
        }

        private _computeA(): void {
            const ikGlobal = this._target.global;
            const global = this._root.global;
            const globalTransformMatrix = this._root.globalTransformMatrix;

            let radian = Math.atan2(ikGlobal.y - global.y, ikGlobal.x - global.x);
            if (global.scaleX < 0.0) {
                radian += Math.PI;
            }

            global.rotation += Transform.normalizeRadian(radian - global.rotation) * this._weight;
            global.toMatrix(globalTransformMatrix);
        }

        private _computeB(): void {
            const boneLength = (this._bone as Bone)._boneData.length;
            const parent = this._root as Bone;
            const ikGlobal = this._target.global;
            const parentGlobal = parent.global;
            const global = (this._bone as Bone).global;
            const globalTransformMatrix = (this._bone as Bone).globalTransformMatrix;

            const x = globalTransformMatrix.a * boneLength;
            const y = globalTransformMatrix.b * boneLength;
            const lLL = x * x + y * y;
            const lL = Math.sqrt(lLL);
            let dX = global.x - parentGlobal.x;
            let dY = global.y - parentGlobal.y;
            const lPP = dX * dX + dY * dY;
            const lP = Math.sqrt(lPP);
            const rawRadian = global.rotation;
            const rawParentRadian = parentGlobal.rotation;
            const rawRadianA = Math.atan2(dY, dX);

            dX = ikGlobal.x - parentGlobal.x;
            dY = ikGlobal.y - parentGlobal.y;
            const lTT = dX * dX + dY * dY;
            const lT = Math.sqrt(lTT);

            let radianA = 0.0;
            if (lL + lP <= lT || lT + lL <= lP || lT + lP <= lL) {
                radianA = Math.atan2(ikGlobal.y - parentGlobal.y, ikGlobal.x - parentGlobal.x);
                if (lL + lP <= lT) {
                }
                else if (lP < lL) {
                    radianA += Math.PI;
                }
            }
            else {
                const h = (lPP - lLL + lTT) / (2.0 * lTT);
                const r = Math.sqrt(lPP - h * h * lTT) / lT;
                const hX = parentGlobal.x + (dX * h);
                const hY = parentGlobal.y + (dY * h);
                const rX = -dY * r;
                const rY = dX * r;

                let isPPR = false;
                const parentParent = parent.parent;
                if (parentParent !== null) {
                    const parentParentMatrix = parentParent.globalTransformMatrix;
                    isPPR = parentParentMatrix.a * parentParentMatrix.d - parentParentMatrix.b * parentParentMatrix.c < 0.0;
                }

                if (isPPR !== this._bendPositive) {
                    global.x = hX - rX;
                    global.y = hY - rY;
                }
                else {
                    global.x = hX + rX;
                    global.y = hY + rY;
                }

                radianA = Math.atan2(global.y - parentGlobal.y, global.x - parentGlobal.x);
            }

            const dR = Transform.normalizeRadian(radianA - rawRadianA);
            parentGlobal.rotation = rawParentRadian + dR * this._weight;
            parentGlobal.toMatrix(parent.globalTransformMatrix);
            //
            const currentRadianA = rawRadianA + dR * this._weight;
            global.x = parentGlobal.x + Math.cos(currentRadianA) * lP;
            global.y = parentGlobal.y + Math.sin(currentRadianA) * lP;
            //
            let radianB = Math.atan2(ikGlobal.y - global.y, ikGlobal.x - global.x);
            if (global.scaleX < 0.0) {
                radianB += Math.PI;
            }

            global.rotation = parentGlobal.rotation + rawRadian - rawParentRadian + Transform.normalizeRadian(radianB - dR - rawRadian) * this._weight;
            global.toMatrix(globalTransformMatrix);
        }

        public init(constraintData: ConstraintData, armature: Armature): void {
            if (this._constraintData !== null) {
                return;
            }

            this._constraintData = constraintData;
            this._armature = armature;
            this._target = this._armature.getBone(this._constraintData.target.name) as any;
            this._root = this._armature.getBone(this._constraintData.root.name) as any;
            this._bone = this._constraintData.bone !== null ? this._armature.getBone(this._constraintData.bone.name) : null;

            {
                const ikConstraintData = this._constraintData as IKConstraintData;
                // this._scaleEnabled = ikConstraintData.scaleEnabled;
                this._bendPositive = ikConstraintData.bendPositive;
                this._weight = ikConstraintData.weight;
            }

            this._root._hasConstraint = true;
        }

        public update(): void {
            this._root.updateByConstraint();

            if (this._bone !== null) {
                this._bone.updateByConstraint();
                this._computeB();
            }
            else {
                this._computeA();
            }
        }

        public invalidUpdate(): void {
            this._root.invalidUpdate();

            if (this._bone !== null) {
                this._bone.invalidUpdate();
            }
        }
    }

    /**
     * @internal
     */
    export class TransformConstraint extends Constraint {
        public static toString(): string {
            return "[class dragonBones.TransformConstraint]";
        }

        private readonly _helpMatrix1: Matrix = new Matrix();
        private readonly _helpMatrix2: Matrix = new Matrix();
        private readonly _helpTransform: Transform = new Transform();

        /**
         * - Index of the constrained bone in the constraint data bones.
         * @internal
         */
        public index: number = -1;
        /**
         * @internal
         */
        public _dirty: boolean = true;
        /**
         * - For timeline state.
         * @internal
         */
        public _rotateWeight: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _scaleWeight: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _translateWeight: number;

        protected _onClear(): void {
            super._onClear();

            this._constraintData = null as any; //
            this.index = -1;
            this._dirty = true;
            this._rotateWeight = 0.0;
            this._scaleWeight = 0.0;
            this._translateWeight = 0.0;
        }

        public init(constraintData: ConstraintData, armature: Armature): void {
            if (this._constraintData !== null || this.index < 0) {
                return;
            }

            const transformConstraintData = constraintData as TransformConstraintData;
            if (this.index >= transformConstraintData.bones.length) {
                return;
            }

            this._constraintData = constraintData;
            this._armature = armature;
            this._target = this._armature.getBone(constraintData.target.name) as any;
            this._bone = this._armature.getBone(transformConstraintData.bones[this.index].name);
            this._root = this._bone as Bone;

            this._rotateWeight = transformConstraintData.rotateWeight;
            this._scaleWeight = transformConstraintData.scaleWeight;
            this._translateWeight = transformConstraintData.translateWeight;

            if (this._root !== null) {
                this._root._hasConstraint = true;
                this._root._addTransformConstraint(this);
            }

            if (this._target !== null) {
                this._target._addTargetTransformConstraint(this);
            }
        }

        public update(): void {
            if (!this._dirty || this._root === null || this._target === null) {
                return;
            }

            this._root.updateByConstraint();

            if (this._rotateWeight === 0.0 && this._scaleWeight === 0.0 && this._translateWeight === 0.0) {
                this._dirty = false;
                return;
            }

            this._target.updateByConstraint();
            // Blend from the unconstrained pose, not from last frame's
            // blended result (which is what global still holds when only
            // the target moved).
            this._root.forceUpdateTransform();
            this._compute();
            this._dirty = false;
        }

        private _compute(): void {
            const transformConstraintData = this._constraintData as TransformConstraintData;
            const offsetX = transformConstraintData.offsetX;
            const offsetY = transformConstraintData.offsetY;
            const offsetRotation = transformConstraintData.offsetRotation;
            const offsetScaleX = transformConstraintData.offsetScaleX;
            const offsetScaleY = transformConstraintData.offsetScaleY;

            const global = this._root.global;
            const globalTransformMatrix = this._root.globalTransformMatrix;
            global.fromMatrix(globalTransformMatrix);

            let targetX = 0.0;
            let targetY = 0.0;
            let targetRotation = 0.0;
            let targetScaleX = 1.0;
            let targetScaleY = 1.0;

            if (transformConstraintData.local) {
                // Target transform in its parent space, blended into the
                // constrained bone global transform (6.0.2 semantics).
                const localMatrix = this._helpMatrix1.copyFrom(this._target.globalTransformMatrix);
                if (this._target.parent !== null) {
                    const parentMatrix = this._helpMatrix2.copyFrom(this._target.parent.globalTransformMatrix);
                    localMatrix.concat(parentMatrix.invert());
                }

                const localTransform = this._helpTransform.fromMatrix(localMatrix);
                targetX = localTransform.x + offsetX;
                targetY = localTransform.y + offsetY;
                targetRotation = localTransform.rotation + offsetRotation;
                targetScaleX = localTransform.scaleX + offsetScaleX;
                targetScaleY = localTransform.scaleY + offsetScaleY;
            }
            else {
                const targetTransform = this._helpTransform.fromMatrix(this._target.globalTransformMatrix);
                if (offsetX !== 0.0 || offsetY !== 0.0) {
                    // Offset is in target space: rotate/scale it by the
                    // target global matrix.
                    this._helpMatrix1.copyFrom(this._target.globalTransformMatrix);
                    this._helpMatrix2.identity();
                    this._helpMatrix2.tx = offsetX;
                    this._helpMatrix2.ty = offsetY;
                    this._helpMatrix2.concat(this._helpMatrix1);
                    targetX = this._helpMatrix2.tx;
                    targetY = this._helpMatrix2.ty;
                }
                else {
                    targetX = targetTransform.x;
                    targetY = targetTransform.y;
                }

                targetRotation = targetTransform.rotation + offsetRotation;
                targetScaleX = targetTransform.scaleX + offsetScaleX;
                targetScaleY = targetTransform.scaleY + offsetScaleY;
            }

            if (this._translateWeight !== 0.0) {
                global.x += (targetX - global.x) * this._translateWeight;
                global.y += (targetY - global.y) * this._translateWeight;
            }

            if (this._rotateWeight !== 0.0) {
                global.rotation += Transform.normalizeRadian(targetRotation - global.rotation) * this._rotateWeight;
            }

            if (this._scaleWeight !== 0.0) {
                global.scaleX += (targetScaleX - global.scaleX) * this._scaleWeight;
                global.scaleY += (targetScaleY - global.scaleY) * this._scaleWeight;
            }

            global.toMatrix(globalTransformMatrix);
        }

        public invalidUpdate(): void {
            this._dirty = true;

            if (this._root !== null) {
                this._root.invalidUpdate();
            }
        }
    }

    /**
     * - Physics constraint from 6.0.2: a spring simulation on one bone.
     *   Inertia from bone movement plus wind/gravity forces are integrated
     *   at a fixed physics fps (substeps accumulated from clock time), and
     *   the resulting offset is applied to the bone global transform.
     *   Registered in the armature constraint list and solved last on its
     *   bone (after Transform/IK/Path), matching the 6.0.2 update order.
     *   One physics constraint per bone (6.0.2 semantics).
     * @internal
     */
    export class PhysicsConstraint extends Constraint {
        public static toString(): string {
            return "[class dragonBones.PhysicsConstraint]";
        }

        /**
         * - For timeline state.
         * @internal
         */
        public _inertia: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _strength: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _damping: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _mass: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _wind: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _windDisturbance: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _gravity: number;
        /**
         * - For timeline state.
         * @internal
         */
        public _weight: number;
        /**
         * - Set to true to reset the simulation on the next update.
         * @internal
         */
        public _reset: boolean;
        /**
         * @internal
         */
        public _sleeping: boolean = false;

        private _massInverse: number = 0.0;
        private _fpsTime: number = 0.0;
        private _dump: number = 0.0;
        private _remaining: number = 0.0;
        private _lastTime: number = 0.0;
        private _lastAppliedTime: number = -1.0;
        private _xOffset: number = 0.0;
        private _xVelocity: number = 0.0;
        private _yOffset: number = 0.0;
        private _yVelocity: number = 0.0;
        private _rotateOffset: number = 0.0;
        private _rotateVelocity: number = 0.0;
        private _scaleOffset: number = 0.0;
        private _scaleVelocity: number = 0.0;
        private _lastReset: boolean = false;
        private _bx: number = 0.0;
        private _by: number = 0.0;
        private _cx: number = 0.0;
        private _cy: number = 0.0;
        private _tx: number = 0.0;
        private _ty: number = 0.0;
        private _seed: number = 0;

        protected _onClear(): void {
            super._onClear();

            this._constraintData = null as any;
            this._inertia = 0.0;
            this._strength = 0.0;
            this._damping = 0.0;
            this._mass = 0.0;
            this._wind = 0.0;
            this._windDisturbance = 0.0;
            this._gravity = 0.0;
            this._weight = 0.0;
            this._reset = false;
            this._sleeping = false;
            this._massInverse = 0.0;
            this._fpsTime = 0.0;
            this._dump = 0.0;
            this._remaining = 0.0;
            this._lastTime = 0.0;
            this._lastAppliedTime = -1.0;
            this._xOffset = 0.0;
            this._xVelocity = 0.0;
            this._yOffset = 0.0;
            this._yVelocity = 0.0;
            this._rotateOffset = 0.0;
            this._rotateVelocity = 0.0;
            this._scaleOffset = 0.0;
            this._scaleVelocity = 0.0;
            this._lastReset = false;
            this._bx = 0.0;
            this._by = 0.0;
            this._cx = 0.0;
            this._cy = 0.0;
            this._tx = 0.0;
            this._ty = 0.0;
            this._seed = 0;
        }

        public init(constraintData: ConstraintData, armature: Armature): void {
            if (this._constraintData !== null) {
                return;
            }

            this._constraintData = constraintData;
            this._armature = armature;
            this._target = this._armature.getBone(constraintData.target.name) as any;
            this._root = this._target;
            this._bone = this._target;

            const physicsData = constraintData as PhysicsConstraintData;
            this._inertia = physicsData.inertia;
            this._strength = physicsData.strength;
            this._damping = physicsData.damping;
            this._mass = physicsData.mass;
            this._wind = physicsData.wind;
            this._windDisturbance = physicsData.windDisturbance;
            this._gravity = physicsData.gravity;
            this._weight = physicsData.weight;

            // Guards the 6.0.2 original lacked: fps <= 0 made _fpsTime
            // infinite/negative, mass <= 0 made _massInverse infinite and
            // poisoned offsets with NaN, damping outside [0, 1] made the
            // velocity multiplier negative or growing.
            this._fpsTime = physicsData.fps > 0.0 ? 1.0 / physicsData.fps : 1.0 / 60.0;
            this._massInverse = this._mass > 0.0 ? 1.0 / this._mass : 0.0;
            this._dump = 1.0 - Math.min(Math.max(this._damping, 0.0), 1.0);
            this._reset = true;
            this._sleeping = false;
            this._lastAppliedTime = -1.0;

            // Deterministic wind disturbance: 6.0.2 used Math.random().
            // A per-constraint LCG seeded from the constraint and bone
            // names gives the same sequence on every run. (No Math.imul:
            // the core lib target is ES5 for the legacy runtimes.)
            let seed = 2166136261;
            const seedText = constraintData.name + ":" + constraintData.target.name;
            for (let i = 0, l = seedText.length; i < l; ++i) {
                seed = ((seed ^ seedText.charCodeAt(i)) * 16777619) >>> 0;
            }

            this._seed = seed;

            if (this._root !== null) {
                this._root._hasConstraint = true;
                this._root._physicsConstraint = this;
            }
        }

        private _nextRandom(): number {
            // Numerical Recipes LCG; the product stays below 2^53, so the
            // >>> 0 reduction is exact.
            this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
            return this._seed / 4294967296;
        }

        private _isNumberEqual(a: number, b: number, acc: number = 0.001): boolean {
            return a + acc >= b && a - acc <= b;
        }

        /**
         * - Reset the simulation state on the next update.
         */
        public reset(): void {
            this._reset = true;
            this._sleeping = false;
        }

        public update(): void {
            const clock = this._armature.clock;
            if (clock === null || this._root === null) {
                // Physics integrates over clock time (6.0.2 semantics):
                // the armature must be driven by a WorldClock.
                return;
            }

            const bone = this._root;
            const boneDirty = bone._transformDirty ||
                (bone.parent !== null && bone.parent._childrenTransformDirty);
            if (this._sleeping && !boneDirty && !this._reset) {
                return;
            }

            if (!this._reset && clock.time === this._lastAppliedTime) {
                return; // Already solved for this clock time.
            }

            // Fresh unconstrained global transform first: recompute if the
            // bone moved, otherwise force it so last frame's physics
            // offset is not applied on top of itself.
            bone.updateByConstraint();
            if (!boneDirty) {
                bone.forceUpdateTransform();
            }

            const physicsData = this._constraintData as PhysicsConstraintData;
            const hasX = physicsData.x > 0.0;
            const hasY = physicsData.y > 0.0;
            const hasRotate = physicsData.rotate > 0.0 || physicsData.shearX > 0.0;
            const hasScaleX = physicsData.scaleX > 0.0;
            const boneLength = bone._boneData.length;
            const windDisturbance = this._windDisturbance !== 0.0 ?
                (this._nextRandom() * 2.0 - 1.0) * this._windDisturbance : 0.0;

            this._sleeping = true;
            if (this._reset) {
                this._resetState();
                this._reset = false;
                this._lastReset = true;
                this._sleeping = false;
            }
            else {
                // Clamp long frame gaps (tab switch, breakpoint): 6.0.2
                // accumulated them all and ran unbounded substeps.
                const delta = Math.min(Math.max(clock.time - this._lastTime, 0.0), 0.25);
                this._remaining += delta;
                this._lastTime = clock.time;
                if (this._remaining > this._fpsTime * 120.0) {
                    this._remaining = this._fpsTime * 120.0;
                }

                const bx = bone.global.x;
                const by = bone.global.y;

                if (this._lastReset) {
                    this._lastReset = false;
                    this._bx = bx;
                    this._by = by;
                    this._sleeping = false;
                }
                else {
                    // Reference scale from the 6.0.2 gravity fix: wind and
                    // gravity are authored against a 100-unit armature.
                    const armatureScale = 100.0;
                    const armatureYDown = DragonBones.yDown;
                    let remaining = this._remaining;
                    let damping = -1.0;
                    const qx = physicsData.limit * delta;
                    const qy = qx;

                    if (hasX || hasY) {
                        if (hasX) {
                            const u = (this._bx - bx) * this._inertia;
                            this._xOffset += u > qx ? qx : u < -qx ? -qx : u;
                            this._bx = bx;
                        }

                        if (hasY) {
                            const u = (this._by - by) * this._inertia;
                            this._yOffset += u > qy ? qy : u < -qy ? -qy : u;
                            this._by = by;
                        }

                        if (remaining >= this._fpsTime) {
                            damping = this._dump;
                            const w = (this._wind + windDisturbance) * armatureScale;
                            const g = this._gravity * armatureScale;
                            do {
                                if (hasX) {
                                    this._xVelocity += (w - this._xOffset * this._strength) * this._massInverse * this._fpsTime;
                                    this._xOffset += this._xVelocity * this._fpsTime;
                                    this._xVelocity *= damping;
                                }

                                if (hasY) {
                                    this._yVelocity += (g - this._yOffset * this._strength) * this._massInverse * this._fpsTime;
                                    this._yOffset += this._yVelocity * this._fpsTime;
                                    this._yVelocity *= damping;
                                }

                                remaining -= this._fpsTime;
                            } while (remaining >= this._fpsTime);
                        }

                        if (hasX) {
                            let offsetX = this._xOffset * this._weight * physicsData.x;
                            if (Math.abs(offsetX) > physicsData.limit) {
                                offsetX = offsetX > 0.0 ? physicsData.limit : -physicsData.limit;
                            }

                            bone.global.x += offsetX;
                            if (!this._isNumberEqual(offsetX, 0.0) || !this._isNumberEqual(this._xVelocity, 0.0)) {
                                this._sleeping = false;
                            }
                        }

                        if (hasY) {
                            let offsetY = this._yOffset * this._weight * physicsData.y;
                            if (Math.abs(offsetY) > physicsData.limit) {
                                offsetY = offsetY > 0.0 ? physicsData.limit : -physicsData.limit;
                            }

                            bone.global.y += offsetY;
                            if (!this._isNumberEqual(offsetY, 0.0) || !this._isNumberEqual(this._yVelocity, 0.0)) {
                                this._sleeping = false;
                            }
                        }
                    }

                    if (hasRotate || hasScaleX) {
                        const globalMatrix = bone.globalTransformMatrix;
                        const ca = Math.atan2(globalMatrix.c, globalMatrix.a);
                        let c = 0.0;
                        let s = 0.0;
                        let mr = 0.0;
                        let dx = this._cx - bone.global.x;
                        let dy = -this._cy + bone.global.y;
                        if (dx > qx) {
                            dx = qx;
                        }
                        else if (dx < -qx) {
                            dx = -qx;
                        }

                        if (dy > qy) {
                            dy = qy;
                        }
                        else if (dy < -qy) {
                            dy = -qy;
                        }

                        if (hasRotate) {
                            mr = (physicsData.rotate + physicsData.shearX) * this._weight;
                            let r = Math.atan2(dy + this._ty, dx + this._tx) - ca - this._rotateOffset * mr;
                            r = Transform.normalizeRadian(r);
                            const inertiaRotateOffset = r * this._inertia;
                            if (!this._isNumberEqual(inertiaRotateOffset, 0.0, 0.0001)) {
                                this._sleeping = false;
                            }

                            this._rotateOffset += inertiaRotateOffset;
                            r = this._rotateOffset * mr + ca;
                            c = Math.cos(r);
                            s = Math.sin(r);
                            if (hasScaleX) {
                                r = boneLength * bone.global.scaleX;
                                if (r > 0.0) {
                                    this._scaleOffset += (dx * c + dy * s) * this._inertia / r;
                                }
                            }
                        }
                        else {
                            c = Math.cos(ca);
                            s = Math.sin(ca);
                            const r = boneLength * bone.global.scaleX;
                            if (r > 0.0) {
                                this._scaleOffset += (dx * c + dy * s) * this._inertia / r;
                            }
                        }

                        remaining = this._remaining;
                        if (remaining >= this._fpsTime) {
                            if (damping === -1.0) {
                                damping = this._dump;
                            }

                            const mass = this._massInverse * this._fpsTime;
                            const strength = this._strength;
                            const wind = this._wind + windDisturbance;
                            const gravity = armatureYDown ? this._gravity : -this._gravity;
                            const boneLen = boneLength / armatureScale;
                            while (true) {
                                remaining -= this._fpsTime;
                                if (hasScaleX) {
                                    this._scaleVelocity += (wind * c - gravity * s - this._scaleOffset * strength) * mass;
                                    this._scaleOffset += this._scaleVelocity * this._fpsTime;
                                    this._scaleVelocity *= damping;
                                }

                                if (hasRotate) {
                                    this._rotateVelocity -= ((wind * s + gravity * c) * boneLen + this._rotateOffset * strength) * mass;
                                    this._rotateOffset += this._rotateVelocity * this._fpsTime;
                                    if (Math.abs(this._rotateOffset) > Transform.PI_D) {
                                        this._rotateOffset = this._rotateOffset > 0.0 ? Transform.PI_D : -Transform.PI_D;
                                    }

                                    if (!this._isNumberEqual(this._rotateVelocity, 0.0, 0.0001)) {
                                        this._sleeping = false;
                                    }

                                    this._rotateVelocity *= damping;
                                    if (remaining < this._fpsTime) {
                                        break;
                                    }

                                    const r = this._rotateOffset * mr + ca;
                                    c = Math.cos(r);
                                    s = Math.sin(r);
                                }
                                else if (remaining < this._fpsTime) {
                                    break;
                                }
                            }
                        }
                    }

                    this._remaining = remaining;
                    if (windDisturbance !== 0.0) {
                        this._sleeping = false;
                    }
                }

                this._cx = bone.global.x;
                this._cy = bone.global.y;
            }

            const globalMatrix = bone.globalTransformMatrix;
            if (hasRotate) {
                let o = this._rotateOffset * this._weight;
                let s = 0.0;
                let c = 0.0;
                let a = 0.0;
                if (physicsData.shearX > 0.0) {
                    let r = 0.0;
                    if (physicsData.rotate > 0.0) {
                        r = o * physicsData.rotate;
                        s = Math.sin(r);
                        c = Math.cos(r);
                        a = globalMatrix.b;
                        globalMatrix.b = c * a - s * globalMatrix.d;
                        globalMatrix.d = s * a + c * globalMatrix.d;
                    }

                    r += o * physicsData.shearX;
                    s = Math.sin(r);
                    c = Math.cos(r);
                    a = globalMatrix.a;
                    globalMatrix.a = c * a - s * globalMatrix.c;
                    globalMatrix.c = s * a + c * globalMatrix.c;
                }
                else {
                    o *= physicsData.rotate;
                    s = Math.sin(o);
                    c = Math.cos(o);
                    a = globalMatrix.a;
                    globalMatrix.a = c * a - s * globalMatrix.c;
                    globalMatrix.c = s * a + c * globalMatrix.c;
                    a = globalMatrix.b;
                    globalMatrix.b = c * a - s * globalMatrix.d;
                    globalMatrix.d = s * a + c * globalMatrix.d;
                }
            }

            if (hasScaleX) {
                const s = 1.0 + this._scaleOffset * this._weight * physicsData.scaleX;
                globalMatrix.a *= s;
                globalMatrix.c *= s;
            }

            this._tx = boneLength * globalMatrix.a;
            this._ty = boneLength * globalMatrix.c;
            globalMatrix.tx = bone.global.x;
            globalMatrix.ty = bone.global.y;

            const oldRotation = bone.global.rotation;
            const oldSkew = bone.global.skew;
            bone.global.fromMatrix(globalMatrix);
            if (!this._isNumberEqual(oldRotation, bone.global.rotation) ||
                !this._isNumberEqual(oldSkew, bone.global.skew)) {
                this._sleeping = false;
            }

            this._lastAppliedTime = clock.time;
        }

        private _resetState(): void {
            this._remaining = 0.0;
            this._lastTime = this._armature.clock !== null ? this._armature.clock.time : 0.0;
            this._xOffset = 0.0;
            this._xVelocity = 0.0;
            this._yOffset = 0.0;
            this._yVelocity = 0.0;
            this._rotateOffset = 0.0;
            this._rotateVelocity = 0.0;
            this._scaleOffset = 0.0;
            this._scaleVelocity = 0.0;
        }

        public invalidUpdate(): void {
            this._sleeping = false;
            if (this._root !== null) {
                this._root.invalidUpdate();
            }
        }
    }

    /**
     * @internal
     */
    export class PathConstraint extends Constraint {

        public dirty: boolean;
        public pathOffset: number;
        public position: number;
        public spacing: number;
        public rotateOffset: number;
        public rotateWeight: number;
        public xWeight: number;
        public yWeight: number;
        /**
         * - Legacy aliases kept for compatibility: rotateMix mirrors
         *   rotateWeight, translateMix mirrors xWeight.
         */
        public rotateMix: number;
        public translateMix: number;

        private _pathSlot: Slot;
        private _bones: Array<Bone> = [];

        private _spaces: Array<number> = [];
        private _positions: Array<number> = [];

        private _pathGlobalVertices: Array<number> = [];

        public static toString(): string {
            return "[class dragonBones.PathConstraint]";
        }

        protected _onClear(): void {
            super._onClear();

            this.dirty = false;
            this.pathOffset = 0;

            this.position = 0.0;
            this.spacing = 0.0;
            this.rotateOffset = 0.0;
            this.rotateWeight = 1.0;
            this.xWeight = 1.0;
            this.yWeight = 1.0;
            this.rotateMix = 1.0;
            this.translateMix = 1.0;

            this._pathSlot = null as any;
            this._bones.length = 0;

            this._spaces.length = 0;
            this._positions.length = 0;

            this._pathGlobalVertices.length = 0;
        }

        protected _updatePathVertices(verticesData: GeometryData, displayFrame: DisplayFrame | null): void {
            // Resolve the path bezier points into armature space. Each point
            // is a triple of vertices: in-control, anchor, out-control.
            const armature = this._armature;
            const dragonBonesData = armature.armatureData.parent;
            const scale = armature.armatureData.scale;
            const intArray = dragonBonesData.intArray;
            const floatArray = dragonBonesData.floatArray;

            const pathOffset = verticesData.offset;
            const pathVertexCount = intArray[pathOffset + BinaryOffset.GeometryVertexCount];
            const pathVertexOffset = intArray[pathOffset + BinaryOffset.GeometryFloatOffset];

            this._pathGlobalVertices.length = pathVertexCount * 2;

            const deformVertices = displayFrame !== null ? displayFrame.deformVertices : null;
            const weightData = verticesData.weight;
            if (weightData === null) {
                // Unskinned: points follow the path slot parent bone.
                const parentBone = this._pathSlot.parent;
                parentBone.updateByConstraint();

                const matrix = parentBone.globalTransformMatrix;
                // Deform values are already scaled by the timeline value
                // scale, so they must not be multiplied by scale again
                // (6.0.2 did, double-scaling path deform animation).
                const hasDeform = deformVertices !== null && deformVertices.length === pathVertexCount * 2;

                for (let i = 0, iV = pathVertexOffset; i < pathVertexCount * 2; i += 2) {
                    const vx = floatArray[iV++] * scale + (hasDeform ? (deformVertices as Array<number>)[i] : 0.0);
                    const vy = floatArray[iV++] * scale + (hasDeform ? (deformVertices as Array<number>)[i + 1] : 0.0);

                    this._pathGlobalVertices[i] = matrix.a * vx + matrix.c * vy + matrix.tx;
                    this._pathGlobalVertices[i + 1] = matrix.b * vx + matrix.d * vy + matrix.ty;
                }

                return;
            }

            // Bone-bound (skinned) path: points follow their rigging bones,
            // deform values are stored per bone influence.
            const bones = this._pathSlot._geometryBones;
            const weightBoneCount = weightData.bones.length;
            const hasDeform = deformVertices !== null && deformVertices.length === weightData.count * 2;

            const weightOffset = weightData.offset;
            const floatOffset = intArray[weightOffset + BinaryOffset.WeigthFloatOffset];

            let iV = floatOffset;
            let iB = weightOffset + BinaryOffset.WeigthBoneIndices + weightBoneCount;
            let iF = 0;

            for (let i = 0, iW = 0; i < pathVertexCount; i++) {
                const vertexBoneCount = intArray[iB++];

                let xG = 0.0, yG = 0.0;
                for (let ii = 0; ii < vertexBoneCount; ii++) {
                    const boneIndex = intArray[iB++];
                    const bone = bones[boneIndex];
                    const weight = floatArray[iV++];
                    let vx = floatArray[iV++] * scale;
                    let vy = floatArray[iV++] * scale;
                    if (hasDeform) {
                        vx += (deformVertices as Array<number>)[iF++];
                        vy += (deformVertices as Array<number>)[iF++];
                    }

                    if (bone === null || bone === undefined) {
                        continue;
                    }

                    const matrix = bone.globalTransformMatrix;
                    xG += (matrix.a * vx + matrix.c * vy + matrix.tx) * weight;
                    yG += (matrix.b * vx + matrix.d * vy + matrix.ty) * weight;
                }

                this._pathGlobalVertices[iW++] = xG;
                this._pathGlobalVertices[iW++] = yG;
            }
        }

        private _curveVertices(curve: number, pointCount: number, out: Array<number>): void {
            // Curve i: anchor i, out-control i, in-control i+1, anchor i+1.
            const vertices = this._pathGlobalVertices;
            const next = (curve + 1) % pointCount;
            const a = (curve * 3 + 1) * 2;
            const b = (curve * 3 + 2) * 2;
            const c = (next * 3) * 2;
            const d = (next * 3 + 1) * 2;
            out[0] = vertices[a];
            out[1] = vertices[a + 1];
            out[2] = vertices[b];
            out[3] = vertices[b + 1];
            out[4] = vertices[c];
            out[5] = vertices[c + 1];
            out[6] = vertices[d];
            out[7] = vertices[d + 1];
        }

        // _spaces holds one [absolute, percentOfPathLength] increment pair
        // per sampled point, so a sequence can mix fixed distances with
        // percent spacing (snap mode interleaves head and tail points).
        protected _computeBezierCurve(pathDisplayData: PathDisplayData, spaceCount: number, tangents: boolean, percentPosition: boolean): void {
            const armature = this._armature;
            const intArray = armature.armatureData.parent.intArray;
            const vertexCount = intArray[pathDisplayData.geometry.offset + BinaryOffset.GeometryVertexCount];
            const pointCount = Math.floor(vertexCount / 3);
            const positions = this._positions;
            const spaces = this._spaces;
            const isClosed = pathDisplayData.closed;

            positions.length = spaceCount * 3;
            if (pointCount < 2) {
                for (let i = 0; i < positions.length; i++) {
                    positions[i] = 0.0;
                }

                return;
            }

            const curveCount = isClosed ? pointCount : pointCount - 1;
            const curveVertices: Array<number> = [0, 0, 0, 0, 0, 0, 0, 0];

            // Measure the current global curve instead of trusting the
            // exported curveLengths. Those lengths do not reflect path
            // deformation or parent scale, and closed-path exports can
            // contain cumulative lengths that do not match the vertices
            // (version6 exports 1844.6 for a 2934.4-long path). Using them
            // makes a nominal bone-length interval jump several bone
            // lengths along the curve. constantSpeed maps distance through
            // the sampled arc-length table; otherwise t is linear inside
            // each curve, preserving the non-constant-speed behaviour.
            const segmentsPerCurve = 20;
            const segmentLengths: Array<number> = [];
            const lengths: Array<number> = [];
            let cumulative = 0.0;
            for (let curve = 0; curve < curveCount; curve++) {
                this._curveVertices(curve, pointCount, curveVertices);
                let prevX = curveVertices[0];
                let prevY = curveVertices[1];
                for (let segment = 1; segment <= segmentsPerCurve; segment++) {
                    const t = segment / segmentsPerCurve;
                    const mt = 1.0 - t;
                    const a = mt * mt * mt;
                    const b = mt * mt * t * 3.0;
                    const c = mt * t * t * 3.0;
                    const d = t * t * t;
                    const x = a * curveVertices[0] + b * curveVertices[2] + c * curveVertices[4] + d * curveVertices[6];
                    const y = a * curveVertices[1] + b * curveVertices[3] + c * curveVertices[5] + d * curveVertices[7];
                    const dx = x - prevX;
                    const dy = y - prevY;
                    cumulative += Math.sqrt(dx * dx + dy * dy);
                    segmentLengths.push(cumulative);
                    prevX = x;
                    prevY = y;
                }

                lengths.push(cumulative);
            }

            const pathLength = lengths[curveCount - 1];
            let position = percentPosition ? this.position * pathLength : this.position;

            for (let i = 0, o = 0; i < spaceCount; i++, o += 3) {
                position += spaces[i * 2] + spaces[i * 2 + 1] * pathLength;
                let distance = position;

                if (isClosed && pathLength > 0.0) {
                    distance %= pathLength;
                    if (distance < 0.0) {
                        distance += pathLength;
                    }
                }

                if (pathLength <= 0.0) {
                    this._curveVertices(0, pointCount, curveVertices);
                    positions[o] = curveVertices[0];
                    positions[o + 1] = curveVertices[1];
                    positions[o + 2] = 0.0;
                    continue;
                }

                if (!isClosed && distance < 0.0) {
                    // Before the start: extrapolate along the start tangent.
                    this._curveVertices(0, pointCount, curveVertices);
                    let dx = curveVertices[2] - curveVertices[0];
                    let dy = curveVertices[3] - curveVertices[1];
                    if (dx === 0.0 && dy === 0.0) {
                        dx = curveVertices[6] - curveVertices[0];
                        dy = curveVertices[7] - curveVertices[1];
                    }

                    const length = Math.sqrt(dx * dx + dy * dy);
                    const ux = length > 0.0 ? dx / length : 1.0;
                    const uy = length > 0.0 ? dy / length : 0.0;
                    positions[o] = curveVertices[0] + ux * distance;
                    positions[o + 1] = curveVertices[1] + uy * distance;
                    positions[o + 2] = tangents ? Math.atan2(uy, ux) : 0.0;
                    continue;
                }

                if (!isClosed && distance > pathLength) {
                    // Past the end: extrapolate along the end tangent.
                    // (6.0.2 computed this with the wrong sign and then fell
                    // through into the bezier evaluation, overwriting it.)
                    this._curveVertices(curveCount - 1, pointCount, curveVertices);
                    let dx = curveVertices[6] - curveVertices[4];
                    let dy = curveVertices[7] - curveVertices[5];
                    if (dx === 0.0 && dy === 0.0) {
                        dx = curveVertices[6] - curveVertices[0];
                        dy = curveVertices[7] - curveVertices[1];
                    }

                    const length = Math.sqrt(dx * dx + dy * dy);
                    const ux = length > 0.0 ? dx / length : 1.0;
                    const uy = length > 0.0 ? dy / length : 0.0;
                    const excess = distance - pathLength;
                    positions[o] = curveVertices[6] + ux * excess;
                    positions[o + 1] = curveVertices[7] + uy * excess;
                    positions[o + 2] = tangents ? Math.atan2(uy, ux) : 0.0;
                    continue;
                }

                let curve = 0;
                while (curve < curveCount - 1 && distance > lengths[curve]) {
                    curve++;
                }

                const prevLength = curve > 0 ? lengths[curve - 1] : 0.0;
                const curveLength = lengths[curve] - prevLength;
                const localDistance = distance - prevLength;
                let t = curveLength > 0.0 ? localDistance / curveLength : 0.0;

                if (pathDisplayData.constantSpeed && curveLength > 0.0) {
                    // Map arc length to t through the sampled table.
                    const base = curve * segmentsPerCurve;
                    let segment = 0;
                    while (segment < segmentsPerCurve - 1 && distance > segmentLengths[base + segment]) {
                        segment++;
                    }

                    const segmentPrev = segment > 0 ? segmentLengths[base + segment - 1] : prevLength;
                    const segmentLength = segmentLengths[base + segment] - segmentPrev;
                    const segmentT = segmentLength > 0.0 ? (distance - segmentPrev) / segmentLength : 0.0;
                    t = (segment + segmentT) / segmentsPerCurve;
                }

                if (t < 0.0) {
                    t = 0.0;
                }
                else if (t > 1.0) {
                    t = 1.0;
                }

                this._curveVertices(curve, pointCount, curveVertices);
                this.addCurvePosition(t, curveVertices[0], curveVertices[1], curveVertices[2], curveVertices[3], curveVertices[4], curveVertices[5], curveVertices[6], curveVertices[7], positions, o, tangents);
            }
        }

        // Calculates a point and tangent on a cubic bezier curve for t in [0, 1].
        private addCurvePosition(t: number, x1: number, y1: number, cx1: number, cy1: number, cx2: number, cy2: number, x2: number, y2: number, out: Array<number>, offset: number, tangents: boolean) {
            const mt = 1.0 - t;
            const mt2 = mt * mt;
            const t2 = t * t;
            const a = mt2 * mt;
            const b = mt2 * t * 3.0;
            const c = mt * t2 * 3.0;
            const d = t * t2;

            out[offset] = a * x1 + b * cx1 + c * cx2 + d * x2;
            out[offset + 1] = a * y1 + b * cy1 + c * cy2 + d * y2;
            if (tangents) {
                // Derivative of the bezier curve; correct at the endpoints
                // too (the original code returned a 0 tangent at t = 0 / 1).
                let dx = 3.0 * ((cx1 - x1) * mt2 + 2.0 * (cx2 - cx1) * mt * t + (x2 - cx2) * t2);
                let dy = 3.0 * ((cy1 - y1) * mt2 + 2.0 * (cy2 - cy1) * mt * t + (y2 - cy2) * t2);
                if (dx === 0.0 && dy === 0.0) {
                    dx = x2 - x1;
                    dy = y2 - y1;
                }

                out[offset + 2] = Math.atan2(dy, dx);
            }
            else {
                out[offset + 2] = 0.0;
            }
        }

        public init(constraintData: ConstraintData, armature: Armature): void {
            this._constraintData = constraintData;
            this._armature = armature;

            const data = constraintData as PathConstraintData;

            this.pathOffset = data.pathDisplayData.geometry.offset;

            this.position = data.position;
            this.spacing = data.spacing;
            this.rotateOffset = data.rotateOffset;
            this.rotateWeight = data.rotateWeight;
            this.xWeight = data.xWeight;
            this.yWeight = data.yWeight;
            this.rotateMix = data.rotateMix;
            this.translateMix = data.translateMix;

            this._root = this._armature.getBone(data.root.name) as Bone;
            this._target = this._armature.getBone(data.target.name) as Bone;
            this._pathSlot = this._armature.getSlot(data.pathSlot.name) as Slot;

            for (let i = 0, l = data.bones.length; i < l; i++) {
                const bone = this._armature.getBone(data.bones[i].name);
                if (bone !== null) {
                    this._bones.push(bone);
                }
            }

            this._root._hasConstraint = true;
        }

        public update(): void {
            const pathSlot = this._pathSlot;
            const displayFrame = pathSlot._displayFrame;

            if (
                pathSlot._geometryData === null ||
                pathSlot._geometryData.offset !== this.pathOffset ||
                displayFrame === null ||
                displayFrame.rawDisplayData === null ||
                displayFrame.rawDisplayData.type !== DisplayType.Path
            ) {
                return;
            }

            const constraintData = this._constraintData as PathConstraintData;

            const pathParent = pathSlot.parent;
            const isPathVerticesDirty = this.dirty ||
                this._root._childrenTransformDirty ||
                pathSlot._verticesDirty ||
                pathSlot._isBonesUpdate() ||
                (pathParent !== null && (pathParent._transformDirty || pathParent._childrenTransformDirty));

            if (!isPathVerticesDirty) {
                return;
            }

            this._updatePathVertices(pathSlot._geometryData, displayFrame);
            pathSlot._verticesDirty = false;

            const positionMode = constraintData.positionMode;
            const spacingMode = constraintData.spacingMode;
            const rotateMode = constraintData.rotateMode;

            const bones = this._bones;

            const isLengthMode = spacingMode === SpacingMode.Length;
            const isChainScaleMode = rotateMode === RotateMode.ChainScale;
            const isTangentMode = rotateMode === RotateMode.Tangent;
            // Snap (rotateMode 3): head and tail points both lie on the
            // curve, the tail one bone length of arc past the head. Only
            // rotation is constrained; bones are never scaled, and a
            // larger spacing simply separates consecutive bones.
            const isSnapMode = rotateMode === RotateMode.Snip;
            const boneCount = bones.length;
            const spacesCount = isSnapMode ? boneCount * 2 :
                isTangentMode ? boneCount : boneCount + 1;

            const spacing = this.spacing;
            const spaces = this._spaces;
            spaces.length = spacesCount * 2;
            for (let i = 0; i < spaces.length; i++) {
                spaces[i] = 0.0;
            }

            // Global bone lengths from the unconstrained pose, measured in
            // chain order. Measuring last frame's constrained matrix would
            // feed that result back into this frame's spacing.
            const boneLengths: Array<number> = [];
            const boneScales: Array<number> = [];
            if (isChainScaleMode || isLengthMode || isSnapMode) {
                for (let i = 0; i < boneCount; i++) {
                    const bone = bones[i];
                    bone.forceUpdateTransform();
                    bone.updateByConstraint();
                    const boneLength = bone._boneData.length;
                    const matrix = bone.globalTransformMatrix;
                    const x = boneLength * matrix.a;
                    const y = boneLength * matrix.b;

                    boneLengths[i] = Math.sqrt(x * x + y * y);
                    boneScales[i] = boneLength > 0.0 ? boneLengths[i] / boneLength : 1.0;
                }
            }

            // 6.0 data exports percent spacing as a percent number
            // (10 = 10% of the path length), older data as a fraction
            // (0.1). Values above 1 are read as percent numbers.
            const percentSpacing = spacing > 1.0 ? spacing * 0.01 : spacing;

            // The first bone sits at the constraint position in every mode;
            // spacing is the distance between consecutive bone heads.
            // Each space is an [absolute, percentOfPathLength] increment
            // from the previous sampled point.
            if (isSnapMode) {
                for (let i = 0; i < boneCount; i++) {
                    if (i > 0) {
                        // Head increment from the previous bone's tail point:
                        // head interval minus the previous bone length.
                        const headSpace = i * 4;
                        if (isLengthMode) {
                            spaces[headSpace] = spacing * boneScales[i - 1];
                        }
                        else if (spacingMode === SpacingMode.Percent) {
                            spaces[headSpace] = -boneLengths[i - 1];
                            spaces[headSpace + 1] = percentSpacing;
                        }
                        else { // SpacingMode.Fixed
                            spaces[headSpace] = spacing - boneLengths[i - 1];
                        }
                    }

                    // Tail point: one bone length of arc past the head.
                    spaces[i * 4 + 2] = boneLengths[i];
                }
            }
            else if (isChainScaleMode || isLengthMode) {
                for (let i = 0; i < boneCount; i++) {
                    spaces[(i + 1) * 2] = boneLengths[i] + spacing * boneScales[i];
                }
            }
            else if (spacingMode === SpacingMode.Percent) {
                for (let i = 1; i < spacesCount; i++) {
                    spaces[i * 2 + 1] = percentSpacing;
                }
            }
            else { // SpacingMode.Fixed
                for (let i = 1; i < spacesCount; i++) {
                    spaces[i * 2] = spacing;
                }
            }

            this._computeBezierCurve(displayFrame.rawDisplayData as PathDisplayData, spacesCount, isTangentMode, positionMode === PositionMode.Percent);

            const positions = this._positions;
            let rotateOffset = this.rotateOffset;
            let boneX = positions[0], boneY = positions[1];
            let tip: boolean;
            if (rotateOffset === 0) {
                tip = rotateMode === RotateMode.Chain;
            }
            else {
                tip = false;
                const bone = pathSlot.parent;
                if (bone !== null) {
                    const matrix = bone.globalTransformMatrix;
                    rotateOffset *= matrix.a * matrix.d - matrix.b * matrix.c > 0 ? Transform.DEG_RAD : - Transform.DEG_RAD;
                }
            }

            const rotateWeight = this.rotateWeight;
            const xWeight = this.xWeight;
            const yWeight = this.yWeight;
            for (let i = 0, p = 3; i < boneCount; i++, p += 3) {
                const bone = bones[i];
                if (isSnapMode) {
                    // Sampled points interleave head, tail, head, tail...
                    boneX = positions[i * 6];
                    boneY = positions[i * 6 + 1];
                }

                bone.forceUpdateTransform();
                bone.updateByConstraint();
                const matrix = bone.globalTransformMatrix;
                matrix.tx += (boneX - matrix.tx) * xWeight;
                matrix.ty += (boneY - matrix.ty) * yWeight;

                // In tangent mode there is no sampled point past the last
                // bone. In snap mode the target is this bone's tail point,
                // one bone length of arc past its head; rotation only.
                const x = isSnapMode ? positions[i * 6 + 3] :
                    p < positions.length ? positions[p] : boneX;
                const y = isSnapMode ? positions[i * 6 + 4] :
                    p + 1 < positions.length ? positions[p + 1] : boneY;
                const dx = x - boneX, dy = y - boneY;
                if (isChainScaleMode) {
                    // Measure after forceUpdateTransform(), when a child
                    // bone has already inherited its parent's fit scale.
                    // Using the pre-constraint length here multiplies the
                    // parent scale into every child again (version6 grew
                    // 2.4x -> 6.7x -> 16.5x -> ... down the chain).
                    const boneLength = bone._boneData.length;
                    const lengthX = boneLength * matrix.a;
                    const lengthY = boneLength * matrix.b;
                    const length = Math.sqrt(lengthX * lengthX + lengthY * lengthY);
                    if (length > 0.0) {
                        const s = (Math.sqrt(dx * dx + dy * dy) / length - 1.0) * rotateWeight + 1.0;
                        matrix.a *= s;
                        matrix.b *= s;
                    }
                }

                boneX = x;
                boneY = y;
                if (rotateWeight > 0) {
                    const a = matrix.a, b = matrix.b, c = matrix.c, d = matrix.d;
                    let r: number, cos: number, sin: number;
                    if (isTangentMode) {
                        r = positions[p - 1];
                    }
                    else {
                        r = Math.atan2(dy, dx);
                    }

                    r -= Math.atan2(b, a);

                    if (tip) {
                        cos = Math.cos(r);
                        sin = Math.sin(r);

                        const length = bone._boneData.length;
                        boneX += (length * (cos * a - sin * b) - dx) * rotateWeight;
                        boneY += (length * (sin * a + cos * b) - dy) * rotateWeight;
                    }
                    else {
                        r += rotateOffset;
                    }

                    r = Transform.normalizeRadian(r) * rotateWeight;

                    cos = Math.cos(r);
                    sin = Math.sin(r);

                    matrix.a = cos * a - sin * b;
                    matrix.b = sin * a + cos * b;
                    matrix.c = cos * c - sin * d;
                    matrix.d = sin * c + cos * d;
                }

                bone.global.fromMatrix(matrix);
            }

            this.dirty = false;
        }

        public invalidUpdate(): void {
            this.dirty = true;
            if (this._root !== null && this._root !== undefined) {
                this._root.invalidUpdate();
            }

            for (const bone of this._bones) {
                bone.invalidUpdate();
            }
        }
    }
}

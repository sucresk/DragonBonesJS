/**
 * ParticleDemo: skeletal animation + real-time particles.
 *
 * The mage is built entirely from Shape displays (top-level "shape"
 * library, no textures). Particle slots are attached to bones:
 *  - flame:  fire trail on the staff orb (world space, follows the bone,
 *            particles are not dragged after emission)
 *  - stars:  magic stars on the left hand (Shape appearance, baked)
 *  - burst:  one-shot explosion on the orb, triggered by click / button
 *  - dust:   ground dust at the feet
 *
 * Requires the full build (dragonBones.full.js); the standard build
 * plays the skeleton but does not render particles.
 * Data: resource/particle_demo_ske.json (see docs/PARTICLE_FORMAT.md).
 */
class ParticleDemo extends BaseDemo {
    private _armatureDisplay: dragonBones.PixiArmatureDisplay;
    private _intensity: number = 1.0;

    public constructor() {
        super();
        this._resources.push("resource/particle_demo_ske.json");
    }

    protected _onStart(): void {
        const factory = dragonBones.PixiFactory.factory;
        factory.parseDragonBonesData(this._pixiResources["resource/particle_demo_ske.json"]);

        this._armatureDisplay = factory.buildArmatureDisplay("mage", "particle_demo");
        this._armatureDisplay.animation.play("idle", 0);
        (this._armatureDisplay as any).y = 230.0;
        this.addChild(this._armatureDisplay);

        const title = this.createText("Bone + Particle Demo\nClick: attack + burst | Buttons: intensity / animation");
        title.y = -this.stageHeight * 0.5 + 46.0;

        this._createButton("Attack + Burst", -240, () => this._attack());
        this._createButton("Intensity: 100%", 0, (text) => {
            this._intensity = this._intensity >= 1.0 ? 0.35 : this._intensity > 0.0 ? 0.0 : 1.0;
            this._applyIntensity();
            text.text = "Intensity: " + Math.round(this._intensity * 100) + "%";
        });
        this._createButton("Idle / Attack loop", 240, () => {
            const name = this._armatureDisplay.animation.lastAnimationName === "attack" ? "idle" : "attack";
            this._armatureDisplay.animation.play(name, 0);
        });

        this.interactive = true;
        this.addListener("pointerdown", () => this._attack(), this);
    }

    private _attack(): void {
        this._armatureDisplay.animation.play("attack", 1);
        const burst = this._armatureDisplay.armature.getSlot("burst");
        if (burst) {
            burst.resetParticle();
        }
        // Return to idle after the swing (36 frames at 24 fps = 1.5 s).
        setTimeout(() => {
            if (this._armatureDisplay.animation.lastAnimationName === "attack") {
                this._armatureDisplay.animation.fadeIn("idle", 0.25, 0);
            }
        }, 1500);
    }

    private _applyIntensity(): void {
        for (const name of ["flame", "stars", "dust"]) {
            const slot = this._armatureDisplay.armature.getSlot(name);
            if (slot) {
                slot.particleIntensity = this._intensity;
            }
        }
    }

    private _createButton(label: string, x: number, onClick: (text: PIXI.Text) => void): void {
        const button = new PIXI.Container();
        const bg = new PIXI.Graphics();
        bg.roundRect(-105, -24, 210, 48, 10).fill(0x2e3540).stroke({ color: 0x8a94a6, width: 2 });
        const text = new PIXI.Text({ text: label, style: { fontSize: 19, fill: 0xffffff, fontFamily: "sans-serif" } });
        text.anchor.set(0.5, 0.5);
        button.addChild(bg);
        button.addChild(text);
        button.x = x;
        button.y = this.stageHeight * 0.5 - 46.0;
        button.eventMode = "static";
        button.cursor = "pointer";
        button.on("pointerdown", (event: any) => {
            event.stopPropagation();
            onClick(text);
        });
        this.armatureContainer.addChild(button);
    }
}

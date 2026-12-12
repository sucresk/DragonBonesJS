// Extends phaser declaration

// The runtime sources reference the bare `XHRSettingsObject` name,
// which newer Phaser typings only expose as
// `Phaser.Types.Loader.XHRSettingsObject`. Alias it globally so both
// the runtime and this file resolve.
type XHRSettingsObject = Phaser.Types.Loader.XHRSettingsObject;

declare namespace Phaser {
  // The DragonBones scene plugin is installed on every scene as
  // `scene.dragonbone` (see DragonBonesPlugin.ts).
  interface Scene {
    dragonbone: dragonBones.phaser.plugin.DragonBonesScenePlugin;
  }

  namespace Loader {
    interface LoaderPlugin {
      dragonbone: (dragonbonesName: string | object,
        textureURL?: string,
        atlasURL?: string,
        boneURL?: string,
        textureXhrSettings?: XHRSettingsObject,
        atlasXhrSettings?: XHRSettingsObject,
        boneXhrSettings?: XHRSettingsObject) => Phaser.Loader.LoaderPlugin;
    }
  }

  namespace GameObjects {
    interface GameObjectFactory {
      armature: (armature: string, dragonBones?: string, skinName?: string, atlasTextureName?: string)
        => dragonBones.phaser.display.ArmatureDisplay;
      dragonBones: (dragonBonesName: string, textureScale?: number) => dragonBones.DragonBonesData;
    }
  }
}

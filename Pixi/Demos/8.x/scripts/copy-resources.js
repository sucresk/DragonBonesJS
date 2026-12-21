const fs = require("fs");
const path = require("path");

// Demo skeleton/texture resources live in Egret/Demos/resource (the only
// complete copy in the repo). Copy them next to the Pixi demos so every
// demo can load resource/... without manual steps. Existing files such
// as particle_demo_ske.json are kept (copy does not delete).
const source = path.resolve(__dirname, "../../../../Egret/Demos/resource");
const target = path.resolve(__dirname, "../resource");

if (!fs.existsSync(source)) {
    console.error("Demo resource source not found:", source);
    process.exit(1);
}

fs.mkdirSync(target, { recursive: true });
fs.cpSync(source, target, { recursive: true, force: true });
console.log("Copied demo resources from", source, "to", target);

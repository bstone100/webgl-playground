// let's make a scene with multiple stick figures

import {SceneRoot} from "../scene-root.js";
import {importSceneAsNode} from "../helpers.js";
import {polarToCartesian} from "../math/utils.js";
import {Vec3} from "../math/vec3.js";
import {Mat4} from "../math/mat4.js";

export async function buildScene(gl, props) {
    const sceneRoot = new SceneRoot({}, gl);

    const radius = 1;
    const personCount = 8;

    const deltaAngle = 2 * Math.PI / personCount;

    for (let i = 0; i < personCount; i++) {
        const theta = i * deltaAngle;
        const pos = polarToCartesian({radius, theta});

        const personScene = await importSceneAsNode("./scenes/meshed-skeleton.js", gl);
        const person = personScene.children[0];
        person.name = "person " + i;
        person.setInitialTranslation(new Vec3({x: pos.x, y: 0, z: pos.y}));
        person.setInitialRotationMatrix(Mat4.rotate({
            angle: theta + Math.PI / 2,
            direction: "clockwise",
            axis: "Y"
        }));

        sceneRoot.addChild(person);
    }

    return sceneRoot;
}
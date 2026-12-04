import {SceneRoot} from "../scene-root.js";
import {Sphere} from "../meshes/sphere.js";
import {random} from "../math/utils.js";
import {Mat4} from "../math/mat4.js";
import {Color} from "../math/color.js";
import {Box} from "../meshes/box.js";
import {Vec3} from "../math/vec3.js";

export function buildScene(gl) {
    const sceneRoot = new SceneRoot({
        gridVisible: false,
        groundVisible: true
    }, gl);

    for (let i = 0; i < 10; i++) {
        // make a sphere at a random positive height, with a random radius
        // don't add any animation, we're going to apply gravity to them and make them bounce
        // spread them out on the xz plane
        const radius = random(0.1, 0.75);
        const yPos = random(radius, 5);
        const xPos = random(-5 + radius, 5 - radius);
        const zPos = random(-5 + radius, 5 - radius);

        // make each sphere start with a linear velocity
        let linearVelocity = Vec3.randomUnitVec.times(random(5, 10));

        new Sphere({
            radius,
            translationMatrix: Mat4.translate({x: xPos, y: yPos, z: zPos}),
            color: Color.random,
            isResponsiveToPhysics: true,
            linearVelocity,
            parent: sceneRoot
        }, gl);
    }

    return sceneRoot;
}
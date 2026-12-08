import {SceneRoot} from "../scene-root.js";
import {Sphere} from "../meshes/sphere.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";
import {Camera} from "../camera.js";

export function buildScene(gl) {
    const sceneRoot = new SceneRoot({
        gridVisible: false,
        groundVisible: true,
        wallsVisible: true
    }, gl);

    let cameraPos = new Vec3({x: 4, y: 12, z: 4});
    sceneRoot.addChild(new Camera({
        translationMatrix: Mat4.translate(cameraPos),
        rotationMatrix: new Mat4({lookAt: new Vec3, from: cameraPos})
    }));

    // shoot two spheres at each other

    sceneRoot.addChild(new Sphere({
        radius: 1,
        translationMatrix: Mat4.translate({x: 3, y: 5, z: 0}),
        isResponsiveToPhysics: true,
        linearVelocity: new Vec3({x: -10, y: 0, z: 0}),
    }, gl));

    sceneRoot.addChild(new Sphere({
        radius: 1,
        translationMatrix: Mat4.translate({x: -3, y: 5, z: 0}),
        isResponsiveToPhysics: true,
        linearVelocity: new Vec3({x: 10, y: 0, z: 0})
    }, gl));

    return sceneRoot;
}




















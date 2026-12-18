import {SceneRoot} from "../scene-root.js";
import {Sphere} from "../meshes/sphere.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";
import {Camera} from "../camera.js";
import {Axes} from "../composite-meshes/axes.js";

export function buildScene(gl) {
    let cameraPos = new Vec3({x: 4, y: 12, z: 4});
    const sceneRoot = new SceneRoot({
        gridVisible: false,
        groundVisible: true,
        wallsVisible: true,
        camera: new Camera({
            translationMatrix: Mat4.translate(cameraPos),
            rotationMatrix: new Mat4({lookAt: new Vec3, from: cameraPos})
        })
    }, gl);

    // shoot two spheres at each other

    sceneRoot.addChild(new Sphere({
        radius: 2,
        translationMatrix: Mat4.translate({x: 3.234523452345, y: 5, z: 0}),
        isResponsiveToPhysics: true,
        linearVelocity: new Vec3({x: -20, y: 0, z: 0}),
        mass: 0.5 // kg
    }, gl));

    sceneRoot.addChild(new Sphere({
        radius: 1,
        translationMatrix: Mat4.translate({x: -3, y: 5, z: 0}),
        isResponsiveToPhysics: true,
        linearVelocity: new Vec3({x: 20.26525234523453, y: 0, z: 0}),
        angularVelocity: new Vec3({y: 10 * Math.PI}),
        mass: 0.25, // kg
        // children: [
        //     new Axes({}, gl)
        // ]
    }, gl));

    return sceneRoot;
}




















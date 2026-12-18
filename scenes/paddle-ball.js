import {SceneRoot} from "../scene-root.js";
import {Vec3} from "../math/vec3.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";
import {Sphere} from "../meshes/sphere.js";
import {Color} from "../math/color.js";
import {Box} from "../meshes/box.js";

export function buildScene(gl) {

    // let's put eye at a realistic y value for human height
    // let's say height is 6 feet and eyes are 4 inches below height
    // eyes at 5 foot 8 inch, that's around 1.73 meters
    // let's just go with 1.75 meters
    const height = 1.75;
    const cameraPos = new Vec3({x: 5, y: height, z: 5});

    const sceneRoot = new SceneRoot({
        gridVisible: true,
        axesVisible: false,
        cameraMode: "first-person",
        camera: new Camera({
            translationMatrix: Mat4.translate(cameraPos),
            rotationMatrix: new Mat4({lookAt: new Vec3({x: 0, y: height, z: 0}), from: cameraPos})
        })
    }, gl);

    // make a ping pong ball
    sceneRoot.addChild(new Sphere({
        name: "Ping Pong Ball",
        radius: .02, // 40 mm diameter
        mass: .0027, // 2.7 g
        translationMatrix: Mat4.translate({y: 2}),
        color: Color.white,
        isResponsiveToPhysics: true,
    }, gl));

    // make a paddle
    // we'll start with a flat box on the xz plane
    // we need to flag this object as being an obstacle like the ground or walls, but it's not responsive to physics
    sceneRoot.addChild(new Box({
        name: "Paddle",
        width: .15, // 15 cm
        height: 0.016, // 16 mm
        depth: .25, // 25 cm
        color: Color.red,
        isObstacle: true
    }, gl));

    return sceneRoot;
}





































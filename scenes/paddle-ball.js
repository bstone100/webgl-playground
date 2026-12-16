import {SceneRoot} from "../scene-root.js";
import {Vec3} from "../math/vec3.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";
import {Sphere} from "../meshes/sphere.js";
import {Color} from "../math/color.js";
import {Box} from "../meshes/box.js";

export function buildScene(gl) {
    const sceneRoot = new SceneRoot({
        gridVisible: true,
        axesVisible: false,
        cameraMode: "first-person"
    }, gl);

    // we need to make a body for the player, or at least part of a skeleton
    // the camera will no longer be a top level scene node because we need it to move along with the body
    // we could start by drawing a stick figure of a body using lines

    // the body needs to be set up as a logical node tree, where for example, the hand line is a child of the forearm line, and the forearm line is a child of the upper arm line, which is a child of I guess the whole torso
    // we don't need a detailed human skeleton, just arms for now
    // we will eventually need more realistic legs but for now it could just be two lines


    // let's put eye at a realistic y value for human height
    // let's say height is 6 feet and eyes are 4 inches below height
    // eyes at 5 foot 8 inch, that's around 1.73 meters
    // let's just go with 1.75 meters
    const height = 1.75;
    const cameraPos = new Vec3({x: 5, y: height, z: 5});
    sceneRoot.addChild(new Camera({
        translationMatrix: Mat4.translate(cameraPos),
        rotationMatrix: new Mat4({lookAt: new Vec3({x: 0, y: height, z: 0}), from: cameraPos})
    }));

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





































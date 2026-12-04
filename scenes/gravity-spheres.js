import {SceneRoot} from "../scene-root.js";
import {Sphere} from "../meshes/sphere.js";
import {random} from "../math/utils.js";
import {Mat4} from "../math/mat4.js";
import {Color} from "../math/color.js";
import {Vec3} from "../math/vec3.js";
import {Axes} from "../composite-meshes/axes.js";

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
        const yPos = random(radius + 0.5, 5);
        const xPos = random(-5 + radius, 5 - radius);
        const zPos = random(-5 + radius, 5 - radius);

        // okay my logic works, let's now make linear and angular velo random

        // make each sphere start with a linear velocity
        let linearVelocity = Vec3.randomUnitVec.times(random(5, 10)); // linear speed in [5, 10] units/sec
        // let linearVelocity = new Vec3({x: 3, z: 3});

        // let's give the spheres some initial rotational velocity
        // these are in radians per second, per axis
        // let's do something simple to start with
        // counterclockwise (positive) rotation about the x axis would result in a ball rolling forward on the +z axis
        // a value of 2pi means 2pi radians per second, which is 1 rotation per second, which is 60 rpm
        // let's try 6pi
        // let angularVelocity = new Vec3({x: 6 * Math.PI, z: -6 * Math.PI});
        let angularVelocity = Vec3.randomUnitVec.times(random(2 * Math.PI, 10 * Math.PI)); // angular speed in [2pi, 10pi] radians/sec

        // I am going to give each sphere a cone child that will point in the direction of the sphere's +z axis
        // better yet let's use an axis or axes

        new Sphere({
            radius,
            translationMatrix: Mat4.translate({x: xPos, y: yPos, z: zPos}),
            color: Color.random,
            isResponsiveToPhysics: true,
            linearVelocity,
            angularVelocity,
            parent: sceneRoot,
            children: [
                new Axes({
                    isSelectable: false
                }, gl)
            ]
        }, gl);
    }

    return sceneRoot;
}




















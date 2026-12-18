import {SceneRoot} from "../scene-root.js";
import {Sphere} from "../meshes/sphere.js";
import {random} from "../math/utils.js";
import {Mat4} from "../math/mat4.js";
import {Color} from "../math/color.js";
import {Vec3} from "../math/vec3.js";
import {Axes} from "../composite-meshes/axes.js";
import {Camera} from "../camera.js";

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

    for (let i = 0; i < 10; i++) {
        // make a sphere at a random positive height, with a random radius
        // don't add any animation, we're going to apply gravity to them and make them bounce
        // spread them out on the xz plane
        const radius = random(0.1, 0.75);
        const yPos = random(radius + 2, 7);
        const xPos = random(-5 + radius, 5 - radius);
        const zPos = random(-5 + radius, 5 - radius);

        // okay my logic works, let's now make linear and angular velo random

        // make each sphere start with a linear velocity
        const linearVelocity = Vec3.randomUnitVec.times(random(10, 25)); // linear speed in [5, 10] units/sec
        // const linearVelocity = new Vec3({x: xPos, y: yPos, z: zPos}).negate();

        // let's give the spheres some initial rotational velocity
        // these are in radians per second, per axis
        const angularVelocity = Vec3.randomUnitVec.times(random(10 * Math.PI, 25 * Math.PI)); // angular speed in [2pi, 10pi] radians/sec

        // let's try a controlled linear and angular velo to see if the wall behavior is correct
        // if we spin the ball about the y axis counterclockwise and shoot it at the right wall, it should bounce right, given you were looking at the right wall from the world origin
        // yeah we have the correct behavior
        // okay there is a remaining bug which is that the sphere starts tweaking near a wall
        // more specifically it seems to be getting attracted to walls/the edge corner between a wall and the floor
        // I think I see what the problem is
        // I think the problem is that in real life a ball would lose some amount of rotational velo upon contact with a wall
        // I'm not sure if this depends on which way the surface normal is pointing
        // but anyways, right now since the ball isn't losing any rotational velo when making contact with the wall, it can end up in a state where it is still spinning towards a wall even when in real life it would have lost all rotational velo by then and been rolling away from the wall
        // on contact, we could try deducting some amount of rotational velo, or we could cause there to be more dampening afterward
        // I think the first option is more physically accurate
        // in addition, in real life, linear velocity can be stunted signficantly by contact, this depends on the properties of the ball
        // const linearVelocity = new Vec3({x: 15});
        // const angularVelocity = new Vec3({z: -15 * Math.PI});

        // texture bugs:
        // 1. the texture isn't rotating with the ball, it's staying upright (solved)
        // 2. it looks really bad: should probably switch to a better way of building a sphere
        // 3. the last texture to be created is getting applied to all objects (solved)

        new Sphere({
            radius,
            translationMatrix: Mat4.translate({x: xPos, y: yPos, z: zPos}),
            rotationMatrix: Mat4.randomRotation,
            color: Color.random,
            isResponsiveToPhysics: true,
            linearVelocity,
            angularVelocity,
            linearDampening: random(0.4, 0.5),
            angularDampening: random(0.6, 0.8),
            texture: Math.random() < 0.5 ? "basketball" : "tennis",
            parent: sceneRoot,
            // children: [
            //     new Axes({
            //         isSelectable: false
            //     }, gl)
            // ]
        }, gl);
    }

    return sceneRoot;
}




















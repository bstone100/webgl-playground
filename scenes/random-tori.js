// let's make a scene with javascript this time

import {Torus} from "../meshes/torus.js";
import {random, sphericalToCartesian} from "../math/utils.js";
import {Color} from "../math/color.js";
import {Mat4} from "../math/mat4.js";
import {SceneRoot} from "../scene-root.js";

export function buildScene(gl) {
    // spawn some tori in a unit circle

    const sceneRoot = new SceneRoot({}, gl);

    for (let i = 0; i < 100; i++) {
        new Torus({
            minorRadius: random(0.05, 0.25),
            majorRadius: random(0.25, 0.5),
            color: new Color({r: Math.random(), g: Math.random(), b: Math.random(), a: 1}),
            scaleMatrix: Mat4.scale({x: random(0.75, 1.25), y: random(0.75, 1.25), z: random(0.75, 1.25)}),
            // orbit the origin
            animation: {
                duration: 20,
                unit: "s",
                iterations: "infinite",
                path: "spherical",
                direction: "alternate",
                easing: "ease-in-out-cubic",
                keyframes: [
                    // orbit between 3 random points
                    {
                        t: 0,
                        translationMatrix: Mat4.translate(sphericalToCartesian({
                            radius: 5,
                            theta: random(0, 2 * Math.PI),
                            phi: random(0, 2 * Math.PI)
                        }))
                    },
                    {
                        t: 0.5,
                        translationMatrix: Mat4.translate(sphericalToCartesian({
                            radius: 5,
                            theta: random(0, 2 * Math.PI),
                            phi: random(0, 2 * Math.PI)
                        }))
                    },
                    {
                        t: 1,
                        translationMatrix: Mat4.translate(sphericalToCartesian({
                            radius: 5,
                            theta: random(0, 2 * Math.PI),
                            phi: random(0, 2 * Math.PI)
                        }))
                    }
                ]
            },
            parent: sceneRoot
        }, gl);
    }

    return sceneRoot;
}





















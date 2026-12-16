import {
    canvasPosToWorld,
    objectToClassInstance,
    resizeCanvasToDisplaySize,
    createShader,
    createProgram, loadTexture
} from "./helpers.js";
import {Vec3} from "./math/vec3.js";
import {Mat4} from "./math/mat4.js";
import {
    cartesianToSpherical,
    distance,
    isPointInRect,
    sphericalToCartesian
} from "./math/utils.js";
import {Ray} from "./math/ray.js";
import {Box} from "./meshes/box.js";
import {Color} from "./math/color.js";
import {classToClassName} from "./class-registry.js";

const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2");


// load in our shaders and textures

// shaders first

const shaderIndex = await fetch("./shader-index.json").then(res => res.json());
const shaderPrograms = new Map();

// load shaders into a map, map by name

for (const shader of shaderIndex) {
    // fetch the vertex and fragment shaders
    const vertexGLSL = await fetch(`./materials/${shader.vertexFile}`).then(res => res.text());
    const fragmentGLSL = await fetch(`./materials/${shader.fragmentFile}`).then(res => res.text());

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexGLSL);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentGLSL);
    const shaderProgram = createProgram(gl, vertexShader, fragmentShader);

    // map shader name to program
    shaderPrograms.set(shader.name, shaderProgram);
}


// now load textures

const textureIndex = await fetch("./texture-index.json").then(res => res.json());
const textures = new Map();

for (const textureItem of textureIndex) {
    // make an async function that returns a loaded texture
    const texture = await loadTexture(gl, `./textures/${textureItem.file}`);

    // map name to texture
    textures.set(textureItem.name, texture);
}

// now we need to give a scene access to these shaders and textures
// let's attach the maps right to the gl object
gl.shaderPrograms = shaderPrograms;
gl.textures = textures;


// fetch a list of scenes
const sceneIndex = await fetch("./scene-index.json").then(res => res.json());

// populate <select> with the scenes

const selectSceneElement = document.querySelector("#select-scene");

for (const scene of sceneIndex) {
    selectSceneElement.insertAdjacentHTML("beforeend", `<option value="${scene.file}">${scene.name}</option>`);
}

let activeScene = null;

async function handleSceneSelectionChange() {
    const fileName = selectSceneElement.value;

    localStorage.setItem("selectedScene", fileName);

    await loadScene(fileName);
}

async function loadScene(fileName) {
    let sceneRoot;
    if (fileName.endsWith(".json")) {
        const sceneObject = await fetch(`./scenes/${fileName}`).then(res => res.json());
        sceneRoot = objectToClassInstance(sceneObject, gl);
    } else if (fileName.endsWith(".js")) {
        const module = await import(`./scenes/${fileName}`);
        sceneRoot = module.buildScene(gl);
    }
    if (sceneRoot) {
        activeScene = sceneRoot;
        sceneRoot.activate();
    }
}

selectSceneElement.addEventListener("change", async () => {
    await handleSceneSelectionChange();
    updateButtonsEnabled();
});

// load the user's saved scene
const selectedScene = localStorage.getItem("selectedScene");

if (selectedScene) {
    selectSceneElement.value = selectedScene;
}

await handleSceneSelectionChange();

const homeButton = document.querySelector("#home-button");

homeButton.addEventListener("click", () => {
    // find camera
    const camera = activeScene.getActiveCamera();

    const homePos = new Vec3({x: 3, y: 3, z: 3});

    const distanceFromHome = distance(camera.getLocalTranslation(), homePos);

    const velocity = 20; // world units per second

    // calculate the duration of the animation given the distance of the animation and a velocity of motion
    // this means the shorter the distance, the faster the animation
    let duration = distanceFromHome / velocity;

    // cap duration to one second
    duration = Math.min(duration, 1);

    camera.doSingleAnimation({
        duration,
        unit: "s",
        easing: {type: "ease-in-cubic"},
        path: "spherical",
        keyframes: [
            {
                t: 1,
                translationMatrix: new Mat4({
                    position: homePos
                }),
                rotationMatrix: new Mat4({
                    lookAt: new Vec3({x: 0, y: 0, z: 0}),
                    from: homePos
                })
            }
        ]
    });
});


async function updatePointerLock() {
    // activate pointer lock on the canvas if the scene is set to fps mode
    if (activeScene.isStarted() && !activeScene.isPaused() && activeScene.getCameraMode() === "first-person" && document.pointerLockElement !== canvas) {
        // this can throw errors if done too frequently
        try {
            await canvas.requestPointerLock({unadjustedMovement: true});
        } catch (error) {
            console.log(error.message);
        }
    }
}

document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) {
        // notify scene that player has pressed escape
        // they probably want the game to be paused which will update the camera mode, let's do that
        handlePauseClicked();
    }
});

const startButton = document.querySelector("#start-button");
startButton.addEventListener("click", async () => {
    activeScene.start();
    updateButtonsEnabled();
    await updatePointerLock();
});

const pauseButton = document.querySelector("#pause-button");
function handlePauseClicked() {
    activeScene.pause();
    updateButtonsEnabled();
}
pauseButton.addEventListener("click", handlePauseClicked);

const resumeButton = document.querySelector("#resume-button");
resumeButton.addEventListener("click", async () => {
    activeScene.resume();
    updateButtonsEnabled();
    await updatePointerLock();
});

const resetButton = document.querySelector("#reset-button");
resetButton.addEventListener("click", () => {
    activeScene.reset();
    updateButtonsEnabled();
});

function disableElement(element) {
    element.setAttribute("disabled", "");
}

function enableElement(element) {
    element.removeAttribute("disabled");
}

function updateButtonsEnabled() {
    if (!activeScene.isStarted()) {
        enableElement(startButton);
        disableElement(pauseButton);
        disableElement(resumeButton);
        disableElement(resetButton);
    } else {
        disableElement(startButton);
        if (!activeScene.isPaused()) {
            enableElement(pauseButton);
            disableElement(resumeButton);
        } else {
            disableElement(pauseButton);
            enableElement(resumeButton);
        }
        enableElement(resetButton);
    }
}

updateButtonsEnabled();

// zoom the camera towards or away from the part of the scene under the cursor
// note: need to properly implement this for a touchpad
// on a touchpad, we shouldn't do an animation because it's already smooth
// and we should use pinch events instead of scroll events
canvas.addEventListener("wheel", event => {
    event.preventDefault(); // prevent the page from being scrolled

    if (activeScene.getCameraMode() !== "editor") return;

    if (event.deltaY === 0 || event.deltaMode !== event.DOM_DELTA_PIXEL) return;

    // console.log(event);

    // find the camera again
    // note: we need to make a camera even if there weren't any declared in the scene
    const camera = activeScene.getActiveCamera();

    // get the cursor position in world space
    const cursorPos_world = canvasPosToWorld({
        x: event.offsetX,
        y: event.offsetY,
        canvas,
        camera
    });

    // now form the ray from the camera to the cursor position
    let cameraPos = camera.getWorldTransform().getTranslation();

    const cameraToCursorRay = new Ray({
        origin: cameraPos,
        direction: cameraPos.minus(cursorPos_world).normalize()
    });

    // now walk the ray

    const delta_world = event.deltaY * 0.01;

    const newPos = cameraToCursorRay.at(delta_world);

    // no animation
    // camera.setLocalTranslation(newPos);

    // animate the camera to its new position
    camera.doSingleAnimation({
        duration: 100,
        unit: "ms",
        easing: "ease-in-out-cubic",
        path: "linear",
        keyframes: [
            {
                t: 1,
                translationMatrix: new Mat4({
                    position: newPos
                })
            }
        ]
    });
});

// block context menu so that we can use right mouse button to pan camera
canvas.addEventListener("contextmenu", event => {
    event.preventDefault();
})

let mouseButtonDown = -1;
let startMouseX = -1;
let startMouseY = -1;
let prevMouseX = -1;
let prevMouseY = -1;

// mouse down must occur within canvas
// check that it's mouse button 1
window.addEventListener("mousedown", event => {
    // console.log({type: event.type, button: event.button});

    if (mouseButtonDown === -1) {
        const canvasRect = canvas.getBoundingClientRect();

        if (isPointInRect(event.clientX, event.clientY, canvasRect)) {
            startMouseX = event.clientX;
            startMouseY = event.clientY;
            prevMouseX = event.clientX;
            prevMouseY = event.clientY;
            mouseButtonDown = event.button;
        }
    }
});

// for first person mode, how should we be handling the mouse move events?
// I don't think we can use cursor position at all because that will fail when the cursor gets to the edge of the screen
// meaning if the cursor is at the edge of the screen, we won't get useful deltas
// krunker has the correct behavior which is that its using some form of global mouse deltas, not connected to cursor position
// in a first person shooter, the gun itself becomes the pointer, meaning the -Z axis of the camera itself is the pointer, not the cursor position
// in pc games you toggle between fps mode and cursor mode, so in the menus the cursor is used, whereas in the game the global deltas are used
// let's figure out how to get global mouse deltas from the web api

// okay great it is called the pointer lock API and it looks pretty simple to use
// there is also the fullscreen API which we may want to use also later

// here is how to use the pointer lock API:
    // await canvas.requestPointerLock({unadjustedMovement: true});
    // that turns off mouse acceleration
    // document.pointerLockElement returns the canvas in this case
    // document.exitPointerLock() exits pointer lock
    // pointerlockchange event is dispatched to document when requestPointerLock or exitPointerLock is called or when the user presses escape on their keyboard
    // then listen to mousemove events on some element and look at the movementX and movementY property of the event, those are the global deltas
    // I'm not sure if it matters which element you listen to mousemove on, in the mdn example they listen to it on document, we could try that or see if it works on window or canvas

// how should we activate pointer lock?
// I think we should activate it when the game start button is pressed but only if the scene is set to first person camera mode. If the user presses escape during the game, pointer lock will be released automatically, then I think the user would need to click anywhere on the canvas to reactivate pointer lock. when the game ends we should release pointer lock, although it will be already released if the user pressed the reset button, but thinking for the future.

// okay now that we've got pointer lock, let's handle those deltas while in fps mode
// done

// okay now let's do AWSD
// we need to listen for keys
// we can do this on the window or the canvas, I'll try the window

// okay we should listen to the keydown event and then read the event.key, and the repeat behavior is that event will fire repeatedly when the button is held down
// we don't need to use that behavior if we don't want to, but I might to start with

// I think we're gonna end up having to do my favorite trick in the book to make awsd movement smooth

// okay this works but it is jank, we should redo properly now
// what is a better way to do this
// to get smooth motion, which isn't necessarily realistic, we should make awsd form a velocity vector that gets integrated every frame

// okay time to redo this
// what's the plan
// the plan is that in main.js we are simply going to track which of the keys are being held down
// I want to track which keys are being held down and what exact time they were first pressed down
// then my trick is that when opposite keys are pressed (a and d) we go in the direction of the key that was pressed most recently

// we need a simpler integration function for the camera, we don't want it fully responsive to physics, it just needs a velocity to compute positions, although we could accelerate and decelerate the camera when keys are released instead of sharp stops
// yeah we should probably do that
// okay this means right after a key is pressed down, we will accelerate until velocity reaches a threshold then we stop accelerating, when key is released we will decelerate until velocity reaches 0
// if a key is rapidly pressed and released, that means we probably don't meet the target velocity, so we would accelerate to like some portion of the target velo and decelerate
// this is heading towards full physics since a jump will need a force applied to make it go up

// if we were to represent forward and lateral motion using force, just for the camera, I think what we want in effect is that a force is applied to the camera during the acceleration period, and then once the target velocity is reached, the force is lifted, so the camera will move forward at a constant rate, there would be no drag force here from the ground
// yeah I think this makes sense, so it's like being pushed, a force is applied for a short period to get the body up to a speed, then it just moves in that direction at that speed after the force has been removed

// so basically we are applying some force over some period of time
// I'm pretty sure you're actually supposed to use impulse in these calculations
// maybe not, impulse is change in momentum, impulse is integral of force, I don't think we need impulse, just apply force for a period of time to accelerate camera, apply the opposite force to decelerate camera

// jerk is the derivate of acceleration, so if we wanted to smooth the application of force over time, we would be applying a jerk to the camera, rather than turning a force on and off
// we want a small jerk to give a steady acceleration, a large jerk means fast acceleration
// jerk is a vec3, and it means m/s^3, acceleration over time
// we should probably start by deciding what the target velocity is and how long we want to take to get there
// let's say the target walking speed is 1.5 m/s, and let's say we want to reach that in 1 second
// I calculated a jerk of 3 gets you to 1.5 m/s at t = 1, but we actually don't want that because if we cut jerk off at t = 1, there would still be acceleration at t = 1, which would make the camera reach a speed higher than 1.5 m/s. So we actually want a jerk that at t = 1 gives us a velocity of 1.5 m/s and an acceleration of 0, that means that velocity would actually peak higher than 1.5 m/s and then settle down at constant 1.5 m/s
// whatever I will just try different values for j and see what looks right
// wait no I made a mistake, if we just cut off the jerk then the object will maintain its current acceleration which is not what we want
// hmm... so what do we actually want here in terms of the acceleration curve of the object
// we want speed to increase linearly during a period and then stop increasing
// no actually we want speed to increase smoothly and then taper off to some asymptote
// this is more like a sine wave or upside down parabola
// if we just use some curve like a sine wave or parabola, we just need to adjust the curve parameters to put the peak of the curve where we want it. this peak means that velocity has flattened out and acceleration has approached 0
// tbh there are plenty of easing curves that serve this purpose
// we just need to put velocity on an easing curve, rather than position
// ease-in-out-cubic is fine

// alright let me rewrite this stuff
// I want to track for AWSD if the key is pressed, and the time when it went down and up
// we will be computing velocity, and then using that velocity to integrate, either in SceneRoot or SceneNode

// okay keys are now setup
// the next step is to update the linear velocity of the camera based on which buttons are pressed and when they were pressed
// then lastly we will need a special integration function for the camera that will update its position based on its current velocity and update its velocity using an easing curve, timed to when the keys were pressed
// we don't actually need two different functions, this is just one function, the special integration function

// const keys = {};

window.addEventListener("keyup", event => {
    const keys = activeScene.getKeyTracker();
    if (!keys[event.code]) keys[event.code] = {};
    keys[event.code].isPressed = false;
    keys[event.code].keyUpTime = Date.now();
    console.log(keys);
});

window.addEventListener("keydown", event => {
    // console.log(event.key);

    // okay instead of doing work here, we're just going to carefully track the keys being pressed

    // this will track all keys
    // we do not want repeat events
    const keys = activeScene.getKeyTracker();
    if (!keys[event.code]) keys[event.code] = {};
    if (!keys[event.code].isPressed) {
        keys[event.code].isPressed = true;
        keys[event.code].keyDownTime = Date.now();
        console.log(keys);
    }



    // if (activeScene.getCameraMode() !== "first-person") return;

    // we can already do shift for running, it's not hard to do
    // check event.shiftKey boolean

    // const key = event.key.toLowerCase();
    // const shift = event.shiftKey;


    // switch (key) {
    //     case "w":
    //     case "s": {
    //         // okay let's do w first
    //         // we're just going to move on the xz plane, so we'll be translating x and/or z, and not touching y
    //         // we will move forward, relative to where the camera is looking
    //         // the camera is looking at the -Z direction
    //         // I think we could also just take the Z basis vector with y set to 0 and normalize
    //         // then we need to move forward along this vector, or ray, let's just use a ray
    //
    //         const camera = activeScene.getActiveCamera();
    //         const cameraPos = camera.getLocalTranslation();
    //         const cameraDir = camera.getLocalRotationMatrix().getRotationZ().flip();
    //         const rayDir = new Vec3({...cameraDir, y: 0}).normalize();
    //
    //         const ray = new Ray({
    //             origin: cameraPos,
    //             direction: rayDir
    //         });
    //
    //         // then decide how far to move
    //         // this is human step length
    //         const distance = shift ? 1 : 0.75;
    //
    //         const delta = key === "w" ? distance : -distance;
    //
    //         const newPos = ray.at(delta);
    //
    //         // now apply the new pos directly
    //         // camera.setLocalTranslation(newPos);
    //
    //         // humans walk between 1.1 m/s (2.5 mph) and 1.65 m/s (3.7 mph)
    //         // let's try 1.5 m/s
    //         // humans jog around 7 mph, let's say 3 m/s
    //         // sprint around 15 mph, let's say 6 m/s
    //         // so walk, jog, sprint: 1.5, 3, 6
    //         // human step length is around 2.5 feet, stride (two steps) 5 feet
    //         // 2.5 feet is around .75 m
    //
    //         const velocity = shift ? 6 : 1.5; // m/s
    //         let duration = distance / velocity;
    //
    //         camera.doSingleAnimation({
    //             duration,
    //             unit: "s",
    //             easing: "linear",
    //             path: "linear",
    //             keyframes: [
    //                 {
    //                     t: 1,
    //                     translationMatrix: new Mat4({
    //                         position: newPos
    //                     })
    //                 }
    //             ]
    //         });
    //         break;
    //     }
    //     case "a":
    //     case "d": {
    //         // move left and right
    //         // use the camera X basis vector, move some distance left or right along it
    //         const camera = activeScene.getActiveCamera();
    //         const cameraPos = camera.getLocalTranslation();
    //         const cameraRotationX = camera.getLocalRotationMatrix().getRotationX();
    //         const rayDir = new Vec3({...cameraRotationX, y: 0}).normalize(); // just in case the camera is rolled on Z
    //
    //         const ray = new Ray({
    //             origin: cameraPos,
    //             direction: rayDir
    //         });
    //
    //         // distance.. you can't really run sideways
    //         const distance = 0.75;
    //         const delta = key === "d" ? distance : -distance;
    //         const newPos = ray.at(delta);
    //         const velocity = 1.5;
    //         const duration = distance / velocity;
    //
    //
    //         camera.doSingleAnimation({
    //             duration,
    //             unit: "s",
    //             easing: "linear",
    //             path: "linear",
    //             keyframes: [
    //                 {
    //                     t: 1,
    //                     translationMatrix: new Mat4({
    //                         position: newPos
    //                     })
    //                 }
    //             ]
    //         });
    //
    //
    //         break;
    //     }
    // }
});


window.addEventListener("mousemove", event => {
    // console.log(event);
    // let's see if we get the global deltas here during pointer lock
    // console.log(event.movementX, event.movementY);
    // yes we do, perfect

    switch (activeScene.getCameraMode()) {
        case "editor": {
            if (mouseButtonDown === -1) return;

            const deltaX_px = event.clientX - prevMouseX; // so moving cursor right is +delta, left is -delta
            const deltaY_px = event.clientY - prevMouseY; // moving cursor down is +delta, up is -delta

            prevMouseX = event.clientX;
            prevMouseY = event.clientY;

            if (deltaX_px === 0 && deltaY_px === 0) {
                return;
            }

            switch (mouseButtonDown) {
                // left mouse button
                case 0: {
                    // need to map delta from px to radians
                    const deltaX_angle = deltaX_px * Math.PI / canvas.width;
                    const deltaY_angle = deltaY_px * Math.PI / canvas.height;

                    const camera = activeScene.getActiveCamera();
                    const currentPos = camera.getLocalTranslation();

                    // we need to take spherical coordinates relative to the point of rotation

                    // first find the point of rotation
                    // build a ray and then find the intersection between the ray and the xz plane

                    // bug: this can totally mess up the camera position if the camera Z basis vector is close to parallel with the xz plane
                    // we need to adjust our strategy
                    // there isn't anything really special about the xz plane here compared the xy and zy planes, except that scenes are usually laid out on the xz plane, so the camera is usually looking at the xz plane, close to the origin

                    const rotationZ = camera.getLocalRotationMatrix().getRotationZ();

                    const ray = new Ray({
                        origin: currentPos,
                        direction: rotationZ
                    });

                    // find t of intersection given that y = 0 on the xz plane
                    const t = -ray.origin.y / ray.direction.y;

                    // now find the hit point
                    const hitPoint = ray.at(t);
                    // const hitPoint = new Vec3;

                    // now use the hitPoint as the origin of rotation
                    // that means we need to adjust currentPos by hitPoint before using the spherical functions
                    // and afterward do the reverse adjustment
                    // in general, what we are doing is defining a new local coordinate system with origin at hitPoint and default rotation
                    // we need to convert currentPos from world coordinates to the local system by doing localSystemTransform.inverse * currentPos
                    // then use spherical coordinates in local space, and when we're doing, convert back to world with localSystemTransform * currentPos

                    // doing this is a shortcut, we can skip doing an inverse matrix and matrix multiplication because we're not changing the rotation
                    const currentPosLocal = currentPos.minus(hitPoint);

                    const {
                        radius,
                        theta,
                        phi
                    } = cartesianToSpherical(currentPosLocal);

                    // now add deltas to theta and phi, then convert back to cartesian
                    // I'm subtracting the delta angles now because of the definitions of theta and phi that I'm using

                    const newPosLocal = sphericalToCartesian({
                        radius,
                        theta: theta - deltaY_angle,
                        phi: phi - deltaX_angle
                    });

                    // convert back to world space
                    const newPosWorld = newPosLocal.plus(hitPoint);

                    camera.setLocalTranslation(newPosWorld);


                    // we also need to update the rotation matrix so that the camera is still pointing at the origin
                    camera.setLocalRotationMatrix(new Mat4({
                        lookAt: hitPoint,
                        from: newPosWorld
                    }));
                    break;
                }
                // right mouse button
                case 2: {
                    // now map the deltas from px to world coordinates, similar to the mapping for zooming

                    // let's just start with something simple
                    const deltaX_world = -deltaX_px * 0.01;
                    const deltaY_world = deltaY_px * 0.01;

                    const camera = activeScene.getActiveCamera();
                    let currentPos = camera.getLocalTranslation();
                    const rotationX = camera.getLocalRotationMatrix().getRotationX();
                    const rotationY = camera.getLocalRotationMatrix().getRotationY();

                    // move along rotation x
                    currentPos = currentPos.plus(rotationX.times(deltaX_world));
                    // now move along rotation y
                    currentPos = currentPos.plus(rotationY.times(deltaY_world));

                    camera.setLocalTranslation(currentPos);
                    break;
                }
            }
            break;
        }
        case "first-person": {
            // we need to handle the event.movementX and event.movementY values
            // those are global mouse deltas

            // we're going to just be rotating the camera based on these deltas
            // so what are the steps for this

            // first we convert these linear deltas into a rotation

            // this means we're mapping from [0, canvas size] to [0, 180 degrees]
            // so dragging the cursor from one side of the canvas to the opposite side rotates the camera 180 spherically
            let deltaX_angle = event.movementX * Math.PI / canvas.width;
            let deltaY_angle = event.movementY * Math.PI / canvas.height;

            // now we need to add these delta angles to the angles of the camera
            // those angles are gotten by taking the -Z basis vector of the camera
            // then convert it to spherical coordinates
            // then add the deltas
            // then convert back
            // then get X and Y with cross product
            // then update camera rotation with new basis vectors

            const camera = activeScene.getActiveCamera();
            const cameraZ = camera.getLocalRotationMatrix().getRotationZ();

            const {
                theta,
                phi
            } = cartesianToSpherical(cameraZ);

            const newZ = sphericalToCartesian({
                radius: 1,
                theta: theta - deltaY_angle,
                phi: phi - deltaX_angle
            });

            const X = Vec3.up.cross(newZ).normalize();
            const Y = newZ.cross(X).normalize();

            // now update the camera's rotation matrix
            camera.setLocalRotationMatrix(new Mat4({X, Y, Z: newZ}));

            // that's all
            break;
        }
    }
});

let selectedObject = null;
let selectionWireframe = null;

const nameLabel = document.querySelector("#selected-object-name");
const typeLabel = document.querySelector("#selected-object-type");
const descriptionLabel = document.querySelector("#selected-object-description");
const positionLabel = document.querySelector("#selected-object-position");
const scaleLabel = document.querySelector("#selected-object-scale");
const rotationLabel = document.querySelector("#selected-object-rotation");
const colorLabel = document.querySelector("#selected-object-color");

window.addEventListener("mouseup", event => {
    // console.log({type: event.type, button: event.button});
    if (event.button === mouseButtonDown) {

        const totalDeltaX = event.clientX - startMouseX;
        const totalDeltaY = event.clientY - startMouseY;

        // we consider this to have been a click
        if (totalDeltaX === 0 && totalDeltaY === 0) {
            switch (activeScene.getCameraMode()) {
                case "editor": {
                    switch (mouseButtonDown) {
                        case 0: {
                            // let's now detect which object the user clicked

                            // we need to cast a ray into the scene and see what it hits
                            // we could use the bounding box of objects, or we could do something more accurate

                            // first build the ray

                            // find the camera again
                            const camera = activeScene.getActiveCamera();

                            // need pos in canvas space, then world space
                            const canvasRect = canvas.getBoundingClientRect();
                            const x_canvas = event.clientX - canvasRect.left;
                            const y_canvas = event.clientY - canvasRect.top;
                            const cursorPos_world = canvasPosToWorld({
                                x: x_canvas,
                                y: y_canvas,
                                canvas,
                                camera
                            });

                            // build the ray
                            const cameraPos = camera.getWorldTransform().getTranslation();
                            const ray = new Ray({
                                origin: cameraPos,
                                direction: cursorPos_world.minus(cameraPos).normalize()
                            });

                            // now we need to run a hit test on the whole scene
                            const hitResult = {
                                minT: Infinity,
                                closestObject: null
                            };
                            activeScene.hitTest(ray, hitResult);

                            console.log(hitResult);

                            const prevObj = selectedObject;
                            const currObj = hitResult.closestObject;

                            if (prevObj && prevObj !== currObj) {
                                prevObj.removeChild(selectionWireframe);
                            }
                            if (currObj && currObj !== prevObj) {
                                const aabb = currObj.getSubtreeAABB();
                                selectionWireframe = new Box({
                                    width: aabb.width,
                                    height: aabb.height,
                                    depth: aabb.depth,
                                    translationMatrix: Mat4.translate(aabb.center),
                                    material: "line",
                                    color: new Color({r: 0, g: 0, b: 0, a: 1}),
                                    isSelectable: false,
                                    parent: currObj
                                }, gl);
                            }

                            selectedObject = hitResult.closestObject;

                            if (selectedObject) {
                                nameLabel.textContent = selectedObject.name;
                                typeLabel.textContent = classToClassName.get(selectedObject.constructor);
                                descriptionLabel.textContent = selectedObject.description;
                                positionLabel.textContent = selectedObject.getLocalTranslation().toString();
                                scaleLabel.textContent = selectedObject.getLocalScale().toString();
                                rotationLabel.textContent = selectedObject.getLocalRotationMatrix().getRotationEuler().toString()
                                colorLabel.textContent = selectedObject.color.toString();
                            } else {
                                nameLabel.textContent = "";
                                typeLabel.textContent = "";
                                descriptionLabel.textContent = "";
                                positionLabel.textContent = "";
                                scaleLabel.textContent = "";
                                rotationLabel.textContent = "";
                                colorLabel.textContent = "";
                            }
                            break;
                        }
                    }
                    break;
                }
            }
        }

        mouseButtonDown = -1;
    }
});

let fpsElement = document.querySelector("#fps");
let deltaBuffer = [];
let bufferLength = 120;
let bufferSum = 0;
let prevTime = null;

// this function is called every frame
function draw() {
    resizeCanvasToDisplaySize(canvas);

    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.clearColor(1, 1, 1, 1);
    gl.clearDepth(1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // gl.enable(gl.CULL_FACE);

    // recursively draw the scene
    if (activeScene) {
        activeScene.resetFrameFlags();
        activeScene.updateSubtreeTransform();
        activeScene.detectSubtreeCollisions();
        activeScene.draw();
    }

    const currentTime = performance.now();
    if (prevTime !== null) {
        const deltaTime = currentTime - prevTime;
        if (deltaBuffer.length < bufferLength) {
            deltaBuffer.push(deltaTime);
            bufferSum += deltaTime;
        } else {
            bufferSum -= deltaBuffer[0];
            deltaBuffer.shift();
            deltaBuffer.push(deltaTime);
            bufferSum += deltaTime;
            let averageDelta = bufferSum / bufferLength;
            let fps = 1000 / averageDelta;
            fpsElement.textContent = fps.toFixed();
        }
    }
    prevTime = currentTime;

    requestAnimationFrame(draw);
}

draw();
































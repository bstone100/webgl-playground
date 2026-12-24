import {
    canvasPosToWorld,
    objectToClassInstance,
    resizeCanvasToDisplaySize,
    createShader,
    createProgram, loadTexture, makeClassInstanceTreeFromFile
} from "./helpers.js";
import {Vec3} from "./math/vec3.js";
import {Mat4} from "./math/mat4.js";
import {
    cartesianToSpherical, clamp, clampTheta, degreesToRadians,
    distance,
    isPointInRect, lerp, radiansToDegrees, slerp,
    sphericalToCartesian, toT
} from "./math/utils.js";
import {Ray} from "./math/ray.js";
import {Box} from "./meshes/box.js";
import {Color} from "./math/color.js";
import {classToClassName} from "./class-registry.js";
import {shaderIndex} from "./materials/shader-index.js";
import {textureIndex} from "./textures/texture-index.js";
import {sceneIndex} from "./scenes/scene-index.js";

const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2");


// load in our shaders and textures

// shaders first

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

// populate a <select> with a list of scenes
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
    const sceneRoot = await makeClassInstanceTreeFromFile(`./scenes/${fileName}`, gl);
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
    if (activeScene.isStarted() &&
        !activeScene.isPaused() &&
        (activeScene.getCameraMode() === "first-person" || activeScene.getCameraMode() === "first-person-embodied") &&
        document.pointerLockElement !== canvas) {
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

        if (activeScene.getCameraMode() === "editor" && isPointInRect(event.clientX, event.clientY, canvasRect)) {
            startMouseX = event.clientX;
            startMouseY = event.clientY;
            prevMouseX = event.clientX;
            prevMouseY = event.clientY;
            mouseButtonDown = event.button;
        } else if (activeScene.getCameraMode() === "first-person-embodied") {
            mouseButtonDown = event.button;
        }
    }
});

// track when keys are pressed and released, and forward that info to the active SceneRoot

window.addEventListener("keyup", event => {
    const keys = activeScene.getKeyTracker();
    if (!keys[event.code]) keys[event.code] = {};
    keys[event.code].isPressed = false;
    keys[event.code].keyUpTime = Date.now();
    // console.log(keys);
});

window.addEventListener("keydown", event => {
    // we do not want repeat events
    const keys = activeScene.getKeyTracker();
    if (!keys[event.code]) keys[event.code] = {};
    if (!keys[event.code].isPressed) {
        keys[event.code].isPressed = true;
        keys[event.code].keyDownTime = Date.now();
        // console.log(keys);
    }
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
                        // clamp theta to prevent glitching when looking straight up and down
                        theta: clamp(degreesToRadians(1), theta - deltaY_angle, degreesToRadians(179)),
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
            // convert linear mouse deltas into a rotation
            // this means we're mapping from [0, canvas size] to [0, 180 degrees]
            // so dragging the cursor from one side of the canvas to the opposite side rotates the camera 180 spherically

            let deltaX_angle = event.movementX * Math.PI / canvas.width;
            let deltaY_angle = event.movementY * Math.PI / canvas.height;

            activeScene.handleCameraRotation(deltaX_angle, deltaY_angle);

            break;
        }
        case "first-person-embodied": {
            switch (mouseButtonDown) {
                // no mouse button
                case -1: {
                    const deltaX_angle = event.movementX * Math.PI / canvas.width;
                    const deltaY_angle = event.movementY * Math.PI / canvas.height;

                    activeScene.handleCameraRotation(deltaX_angle, deltaY_angle);

                    break;
                }
                // left mouse button
                case 0: {
                    const deltaX_angle = event.movementX * Math.PI / canvas.width;
                    const deltaY_angle = event.movementY * Math.PI / canvas.height;

                    // this is the arm control mode
                    // I want to start by controlling the right shoulder only
                    // we will map pitch and yaw to pitch and yaw of the right shoulder joint

                    const rightShoulderJoint = activeScene.getRightShoulderJoint();

                    // now simply map pitch and yaw to the shoulder joint instead of the camera

                    const jointZ = rightShoulderJoint.getLocalRotationMatrix().getRotationZ();

                    const {
                        theta,
                        phi
                    } = cartesianToSpherical(jointZ);

                    // I want to enforce joint limits for pitch and yaw here
                    // remember limits are recorded in degrees and default theta is 90
                    const yawMin = degreesToRadians(rightShoulderJoint.yawMin);
                    const yawMax = degreesToRadians(rightShoulderJoint.yawMax);
                    const thetaMin = degreesToRadians(rightShoulderJoint.pitchMin + 90);
                    const thetaMax = degreesToRadians(rightShoulderJoint.pitchMax + 90);

                    const newYaw = clamp(yawMin, phi - deltaX_angle, yawMax);
                    const newTheta = clamp(thetaMin, theta + deltaY_angle, thetaMax)

                    const newZ = sphericalToCartesian({
                        radius: 1,
                        theta: clampTheta(newTheta),
                        phi: newYaw
                    });

                    let newRot = Mat4.fromZ(newZ);

                    // map shoulder roll to shoulder yaw
                    // when the shoulder is at minimum yaw, put it at maximum roll
                    // when the shoulder is at maximum yaw, put it at minimum roll

                    const rollMin = degreesToRadians(rightShoulderJoint.rollMin);
                    const rollMax = degreesToRadians(rightShoulderJoint.rollMax);
                    const newRoll = lerp(rollMin, rollMax, 1 - toT(yawMin, yawMax, newYaw));

                    // we should roll first, R = pitchYaw * roll
                    newRot = newRot.times(Mat4.fromEulerRadians({z: newRoll}));

                    // grab the world position of the wrist prior to rotating the shoulder
                    const rightWristJoint = activeScene.getRightWristJoint();
                    const beforeWristWorldPos = rightWristJoint.getWorldTranslation();

                    // now rotate the shoulder, which moves the wrist
                    rightShoulderJoint.setLocalRotationMatrix(newRot);

                    // grab the new world position of the wrist
                    const afterWristWorldPos = rightWristJoint.getWorldTranslation();

                    const camera = activeScene.getActiveCamera();
                    const cameraWorldPos = camera.getWorldTranslation();
                    const cameraWorldDir = camera.getWorldTransform().getRotationZ().flip();

                    const beforeCameraToWrist = beforeWristWorldPos.minus(cameraWorldPos).normalize();
                    const afterCameraToWrist = afterWristWorldPos.minus(cameraWorldPos).normalize();

                    // we need to compare the before and after angle of the wrist, relative to the camera, in order to decide if we should re-orient the camera at all

                    const beforeWristAngle = Math.acos(cameraWorldDir.dot(beforeCameraToWrist));
                    const afterWristAngle = Math.acos(cameraWorldDir.dot(afterCameraToWrist));
                    const deltaWristAngle = afterWristAngle - beforeWristAngle;

                    // we are testing whether the wrist is within the field of view cone (viewport)
                    const coneEdgeAngle = degreesToRadians(camera.fieldOfView / 2);

                    // we're handling only these two specific cases
                    // case 1: wrist was previously in the viewport and now it's outside of the viewport
                    // case 2: wrist was already outside of the viewport and now it's moving further away from the viewport
                    if ((beforeWristAngle < coneEdgeAngle && afterWristAngle >= coneEdgeAngle) ||
                        (beforeWristAngle >= coneEdgeAngle && afterWristAngle > beforeWristAngle)) {

                        // the following two lines mean: try to rotate the camera by exactly deltaWristAngle degrees, in the direction of the wrist

                        const slerpT = deltaWristAngle / afterWristAngle;
                        const newCameraWorldDir = slerp(cameraWorldDir, afterCameraToWrist, slerpT);

                        // we need to pass newCameraWorldDir to SceneRoot.handleCameraRotation as separate x and y delta angles

                        const {
                            theta: beforeTheta,
                            phi: beforePhi
                        } = cartesianToSpherical(cameraWorldDir);

                        const {
                            theta: afterTheta,
                            phi: afterPhi
                        } = cartesianToSpherical(newCameraWorldDir);

                        const cameraDeltaPhi = afterPhi - beforePhi;
                        const cameraDeltaTheta = afterTheta - beforeTheta;
                        activeScene.handleCameraRotation(-cameraDeltaPhi, cameraDeltaTheta); // just flipping values till it works
                    }

                    break;
                }
            }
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
































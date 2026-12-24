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
                theta: clamp(degreesToRadians(1), theta - deltaY_angle, degreesToRadians(179)),
                phi: phi - deltaX_angle
            });

            const X = Vec3.up.cross(newZ).normalize();
            const Y = newZ.cross(X).normalize();

            // now update the camera's rotation matrix
            camera.setLocalRotationMatrix(new Mat4({X, Y, Z: newZ}));

            // that's all
            break;
        }
        case "first-person-embodied": {



            switch (mouseButtonDown) {
                // no mouse button
                case -1: {
                    // we need to grab from the scene a separate pitch node and yaw node
                    // we're not directly changing the camera's local rotation in this case, instead we're rotating the head or the whole body, and that changes the world rotation of the camera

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
                    // we need a smart way to access it here
                    // I think a reference to it should be set directly to it on the scene root as we did above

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

                    // rightShoulderJoint.setLocalRotationMatrix(newRot);

                    // okay this actually feels pretty cool, it has a learning curve and it can be confusing sometimes, the arm or camera can get lost when you try to switch modes quickly, this aligns with what I was expecting
                    // now the question is whether this approach should be pursued or abandoned
                    // I'm pursuing because it's cool, it's a unique game mechanic, at least it's unique to the games I've played, I don't think I've ever played a game where you get independent control over the camera and the arms
                    // but we're going to need to much more optimization over the arm control

                    // let's start now by mapping shoulder roll to shoulder yaw
                    // note: I haven't started enforcing joint limits yet, but I should do that right here

                    // okay I said I wanted to map shoulder yaw 90 to roll 0 and yaw 0 to roll 45, let's do that

                    // mapping [0, 90] to [45, 0]
                    // mapping: roll = (1 - yaw/90) * 45, first clamping yaw into range, or maybe not clamping, we can try both ways, it might be a better effect not to clamp, as long as we observe joint limits for both axes
                    // remember newYaw is in radians

                    // we should clamp roll too, but since we're tying it to yaw, that's not necessary
                    // but let's update this mapping code to use joint limits
                    const rollMin = degreesToRadians(rightShoulderJoint.rollMin);
                    const rollMax = degreesToRadians(rightShoulderJoint.rollMax);
                    const newRoll = lerp(rollMin, rollMax, 1 - toT(yawMin, yawMax, newYaw));

                    // we should roll first, R = pitchYaw * roll
                    newRot = newRot.times(Mat4.fromEulerRadians({z: newRoll}));

                    // I want to grab the world position of the wrist prior to rotating the shoulder
                    const rightWristJoint = activeScene.getRightWristJoint();
                    const beforeWristWorldPos = rightWristJoint.getWorldTranslation();

                    // now rotate the shoulder, which moves the wrist
                    rightShoulderJoint.setLocalRotationMatrix(newRot);

                    // alright now what I want to do is to try to keep the right hand within the viewport by moving the camera when the hand gets near the edge of the viewport
                    // what are we really testing for
                    // I think we are testing to see if the hand within the viewing frustum
                    // or perhaps a cone
                    // I think a cone might be easier to test than a frustum
                    // the cone is relative to where the camera is pointing, with the camera -Z ray going straight through the middle of the cone
                    // that being said, a frustum that takes into account the aspect ratio of the canvas might be desirable
                    // anyways how do we know where the hand it relatively
                    // we just take a vector from the camera to the hand, some point on the hand, say either the wrist joint or the aabb center or whatever
                    // then find the angle between that vector and the camera direction, that's doable with the dot product
                    // that angle can be directly compared to the camera fov, I think
                    // the camera fov, it should be noted, in camera.js is being used to directly calculate the height of the viewport, whereas the viewport width is the height times the aspect ratio
                    // so the camera fov angle gives us a narrower cone than the viewport width
                    // that's not a big deal though

                    // so why don't we get started by finding the angle between the camera direction and the hand
                    // we will use a vector to the wrist joint for simplicity
                    // get the wrist joint
                    // note that we should compare these vectors in world space, or at least in the same coordinate space


                    const afterWristWorldPos = rightWristJoint.getWorldTranslation();
                    const camera = activeScene.getActiveCamera();
                    const cameraWorldPos = camera.getWorldTranslation();
                    const cameraWorldDir = camera.getWorldTransform().getRotationZ().flip();
                    const beforeCameraToWrist = beforeWristWorldPos.minus(cameraWorldPos).normalize();
                    const afterCameraToWrist = afterWristWorldPos.minus(cameraWorldPos).normalize();

                    // I want a before and after wristAngle

                    const beforeWristAngle = Math.acos(cameraWorldDir.dot(beforeCameraToWrist));
                    const afterWristAngle = Math.acos(cameraWorldDir.dot(afterCameraToWrist));
                    const deltaWristAngle = afterWristAngle - beforeWristAngle;


                    // let's find the difference between the before and after wrist position, that's the direction of motion, we don't really care about the magnitude
                    const wristMotionDirection = afterWristWorldPos.minus(beforeWristWorldPos).normalize();

                    // now we have a lot more information to work with
                    // we can compare both the before wrist angle and the after wrist angle to the edge angle

                    const coneEdgeAngle = degreesToRadians(camera.fieldOfView / 2);

                    // actually there are more cases
                    // either inside the frame or outside the frame
                    // if inside the frame and not near the edge, do nothing
                    // if inside the frame and near the edge and moving toward the edge, move the camera toward the edge too
                    // if outside the frame and moving away from the edge, move the camera toward the edge, chasing the arm
                    // if outside the frame and moving toward the edge, move the camera toward the edge, meeting the arm at the edge

                    console.log({
                        beforeWristAngle: radiansToDegrees(beforeWristAngle),
                        afterWristAngle: radiansToDegrees(afterWristAngle),
                        deltaWristAngle: radiansToDegrees(deltaWristAngle),
                        coneEdgeAngle: radiansToDegrees(coneEdgeAngle)
                    });

                    // let's go through each case carefully
                    if (beforeWristAngle < coneEdgeAngle && afterWristAngle < coneEdgeAngle) {
                        // do nothing
                        console.log("case 1");
                    } else if (beforeWristAngle < coneEdgeAngle && afterWristAngle >= coneEdgeAngle) {
                        console.log("case 2");

                        // we we're inside the cone and now we're outside of it
                        // move the camera to keep the wrist inside of the cone
                        // it's not enough to just move the camera with the same deltas
                        // can we calculate exactly where to point the camera so that afterWristWorldPos is inside the new cone?
                        // there isn't one answer, but there is I think one position that is the smallest amount of change from the previous camera position
                        // shit I don't know the answer to this, but I'm quite certain it can be solved analytically
                        // maybe we could make use of the vector from the camera to the new wrist pos, if we aligned camera -z with that vector, then that would place in the wrist in the center of the viewport
                        // we don't want to move camera -z all the way there because that would be a sharp jump
                        // we want to move camera -z the bare minimum
                        // but that means the correct answer is somewhere along the vec3 slerp path from current camera -z to new wrist dir
                        // so there is some t value which would give us the right camera -z
                        // how to get that t value
                        // what if we chose some vector that is a part of the starting cone which is the closest to the new wrist dir vector
                        // and we moved it to set it equal to the new wrist dir
                        // however much we had to move it to place it ther is how much we will move the camera -z
                        // I think this would work
                        // how do we find the vector on the starting cone that is closest to the new wrist dir vector
                        // okay I've remembered a few things
                        // first, one trick for firing a ray at a cone is to put the ray into cone space
                        // second, there is a way to calculate the shortest distance from a point to a plane
                        // we need the surface normal of the cone
                        // yeah I remember how to do this
                        // you need the surface normal of the side of the cone N, and you project P-C onto N using the dot product to give you the length of the projection
                        // then the projection length * N is the vector taking you from the surface to P, or the other way around which is what we want
                        // we need to go from P to the surfce, that's P + that vector flipped
                        // then once you have the point on the cone surface, we use a vector from it to the camera as our cone edge vector
                        // then we compare that vector to the new wrist direction vector and see how much we need to pitch and yaw to align those two vectors
                        // then we apply that pitch and yaw amount to the camera -z to finally get the new camera orientation

                        // alright this is a bit more complicated than I was hoping but whatever, it is important because we will need it for all of the cases

                        // one idea to ensure that we are chasing the wrist at the correct speed, we could move camera -Z by the same number of degrees as the difference between the before and after wrist angles
                        // so we are moving camera -z towards wrist dir along a spherical path
                        // we can directly call camera_-z = slerp(camera_-z, newWristDir, (afterWristAngle - beforeWristAngle) / afterWristAngle)
                        // I think that will work

                        // let's try this
                        // pretty sure this is right, could be totally wrong
                        // now, I think that what should happen is that applying this rotation to the camera will orient the camera such that the wrist angle is back to being the before wrist angle, that is the intended effect
                        // so we're basically trying to reverse the wrist angle delta and put the wrist back to where it was previously, relative to the camera
                        const slerpT = deltaWristAngle / afterWristAngle;
                        const newCameraWorldDir = slerp(cameraWorldDir, afterCameraToWrist, slerpT);

                        // let's calculate how many degrees slerp actually changed the camera direction vector
                        // I am trying to make this number be equal to deltaWristAngle
                        // I see what's going on
                        // it's actually fairly close to my surprise, but off by a pretty big margin anyways
                        // example: deltaWristAngle 0.0532, deltaCameraDirAngle: 0.0517
                        // example: deltaWristAngle: 0.0955, deltaCameraDirAngle: 0.0929
                        // that's off by between 0.0015 and 0.0026
                        // example: deltaWrist 3.291, deltaCamera 3.166
                        // that's off by more than 0.1
                        // hmm, not certain what to do, maybe I shouldn't have expected higher accuracy... hmm
                        // it's okay if this value is greater than the wrist delta

                        // let me try adding over estimating this value
                        // also, I'm not even certain that this strategy makes sense
                        // also I see nonsense values when not going in the top right
                        // all I had to do was flip theta again lol, no surprise, that fixed things
                        // and I have to say, this effect is really good so it was worth the effort, fortunately


                        const deltaCameraDirAngle = Math.acos(cameraWorldDir.dot(newCameraWorldDir));

                        // now we need to pass this as deltas to activeScene.handleCameraRotation
                        // that function would handle distributing the deltas to whichever joints it wants
                        // let's calculate camera deltas using the before and after camera world direction vectors
                        // convert both to spherical and take the differences between theta and phi
                        // that function will clamp to body joint limits
                        const {
                            theta: beforeTheta,
                            phi: beforePhi
                        } = cartesianToSpherical(cameraWorldDir);

                        const {
                            theta: afterTheta,
                            phi: afterPhi
                        } = cartesianToSpherical(newCameraWorldDir);

                        // this might work, who knows, let's try now
                        // this is bugged, I think it's taking us in the opposite direction
                        // I was moving the wrist towards the top right of the viewport
                        // I see cameraDeltaPhi -0.127, cameraDeltaTheta -0.084, slerpT 0.004
                        // beforeWristAngle was 34.86, afterWristAngle is 35.016
                        // in the next callback, beforeWristAngle is 35.078
                        // that means the camera must have moved toward the bottom left, I think, since the wrist angle had increased since the last callback
                        // I think those deltas seem correct
                        // I might just try flipping some delta values, could also print the vectors and check them
                        // it looks like I might need to just flip theta, actually no hold on
                        // newCameraWorldDir looks correct to me, at least it's in the correct direction, I don't know about the magnitude
                        // so why is the wrist becoming further away from the camera
                        // i'm gonna try flipping both deltas, that seemed to do the trick mostly, I don't know why

                        // okay with the values flipped my logic is working, however it's only staying in case 2 for a few successive events
                        // the beforeWristAngle is decreasing, but not enough
                        // the rotation is increasing the wrist with a delta of around 0.06
                        // and then in the next callback I see it around 0.04 less, let me log the single angular delta between the old and new camera vectors


                        const cameraDeltaPhi = afterPhi - beforePhi;
                        const cameraDeltaTheta = afterTheta - beforeTheta;
                        console.log({
                            cameraDeltaPhi: radiansToDegrees(cameraDeltaPhi),
                            cameraDeltaTheta: radiansToDegrees(cameraDeltaTheta),
                            slerpT,
                            cameraWorldDir,
                            newCameraWorldDir,
                            deltaCameraDirAngle: radiansToDegrees(deltaCameraDirAngle)
                        })
                        activeScene.handleCameraRotation(-cameraDeltaPhi, cameraDeltaTheta); // just flipping values till it works
                    } else if (beforeWristAngle >= coneEdgeAngle && afterWristAngle > beforeWristAngle) {
                        console.log("case 3");
                    } else if (beforeWristAngle >= coneEdgeAngle && afterWristAngle < beforeWristAngle && afterWristAngle >= coneEdgeAngle) {
                        console.log("case 4");
                    } else if (beforeWristAngle >= coneEdgeAngle && afterWristAngle < coneEdgeAngle) {
                        console.log("case 5");
                    }

                    // we need to handle the rest of the cases, otherwise we won't see the effect even if it's correct
                    // well hold on, that's not true, if the above case worked properly then it should be getting called repeatedly




                    // then we can check to see if the direction of motion is moving the wrist closer to or further from the camera
                    // but no maybe we don't care about the distance to the camera, we care about the distance to edge
                    // so actually what we need is the before and after wristAngle, which will tell us if the wrist has moved closer to or away from the center of the viewing frustum

                    // now compare against camera.fov / 2
                    if (afterWristAngle >= degreesToRadians(camera.fieldOfView / 2)) {
                        // out of range, we need to adjust the camera
                        // console.log("out of range");
                        // this code works
                        // now we need to figure out how to move the camera

                        // should we assume that the delta angle is a small amount or should we let it be anything
                        // I think we should assume its a very small amount, assuming every time it goes out of frame we move the camera
                        // so let's just shift the camera enough to get the wrist back into the frame
                        // we will need to both pitch and yaw the camera (neck joint)
                        // we should pitch and yaw in the direction of the wrist, but how much
                        // we already have the answer, it's the same amounts we moved the shoulder by
                        // so just apply the same delta angles to the neck joint as we did to the shoulder which put the wrist in this new position
                        // we should take the code from the no mouse button case and move it to a function in SceneRoot that we can call again right here

                        // let's see if this works
                        // it works and this is a pretty good effect, I can tell already
                        // but let's make the cone more narrow, I'm noticing that the hand can get stuck outside of the cone, and then you have to center the hand within the viewport to move it back
                        // actually wait no that is just a flaw in this implementation since right now you are able to move the camera such that the wrist is completely out of frame
                        // I do have an idea though, so the annoying case is when the wrist is out of frame and you are trying to pull it back into frame, but the camera is moving in the same direction as the wrist, so it doesn't come back into frame
                        // in that case, the wristAngle should be getting smaller every frame, or mousemove event, in that case we definitely don't want to move the camera in the same direction as the wrist moves
                        // we should either keep the camera still or we could even move the camera in the opposite direction
                        // I like the idea of doing the opposite direction because it will make the wrist come into frame twice as fast

                        // so how do we tell the difference between the two cases
                        // the first case is when the wrist is inside the frame and heading outwards to the edge
                        // the second case is when the wrist is outside of the frame and coming back inwards to the edge

                        // actually there are more cases
                        // either inside the frame or outside the frame
                        // if inside the frame and not near the edge, do nothing
                        // if inside the frame and near the edge and moving toward the edge, move the camera toward the edge too
                        // if outside the frame and moving away from the edge, move the camera toward the edge, chasing the arm
                        // if outside the frame and moving toward the edge, move the camera toward the edge, meeting the arm at the edge


                        // okay what I see above is that we are always going to be moving the camera toward the edge or doing nothing to it
                        // in one case, to do that we will need to flip the delta angles

                        // now, we will need to be careful near the edge so as not to cause jittering and weird behavior, which I think I was already seeing
                        // I think we can avoid jittering by determining which direction the wrist is moving
                        // also, I think we need to be more advanced than just moving in the same or opposite direction as the wrist
                        // I think we actually need to calculate a new direction for the camera that will bring it closest to the wrist
                        // yes it is lame to just go in the same direction
                        // whatever let's just start by handling the different cases better

                        // note: I think the right way to form a direction vector here is to take the wrist world position, before and after applying rotation to the shoulder
                        // let's try that


                        // activeScene.handleCameraRotation(deltaX_angle, deltaY_angle);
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
































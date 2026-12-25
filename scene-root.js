import {SceneNode} from "./scene-node.js";
import {Grid2} from "./meshes/grid2.js";
import {Color} from "./math/color.js";
import {Axes} from "./composite-meshes/axes.js";
import {Camera} from "./camera.js";
import {Mat4} from "./math/mat4.js";
import {Vec3} from "./math/vec3.js";
import {PointLight} from "./lights/point-light.js";
import {SpotLight} from "./lights/spot-light.js";
import {AmbientLight} from "./lights/ambient-light.js";
import {cartesianToSpherical, clamp, clampTheta, degreesToRadians, sphericalToCartesian} from "./math/utils.js";
import {Box} from "./meshes/box.js";
import {Walls} from "./composite-meshes/walls.js";
import {Sphere} from "./meshes/sphere.js";

export class SceneRoot extends SceneNode {
    #activeCamera = null;
    #grid = null;
    #axes = null;
    #ground = null;
    #walls = null;
    #startTime = null; // time at the start of the game
    #previousTime = null; // time of previous frame
    #currentTime = null; // time of current frame
    #isPaused = false;
    #isStarted = false;
    #activationTime = null; // time when this scene was loaded
    #deltaTime = 0; // time since previous frame
    #elapsedTime = 0; // total delta time since since start of game
    #currentCameraMode = "editor";
    #keyTracker = {};
    // for first-person-embodied mode
    #cameraPitchNode = null;
    #cameraYawNode = null;
    #cameraTranslationNode = null;
    #rightShoulderJoint = null;
    #rightWristJoint = null;
    #neckJoint = null;
    #torsoJoint = null;
    #bodyNode = null;

    constructor(props, gl) {
        super(props);

        const {
            gridVisible = true,
            axesVisible = true,
            groundVisible = false,
            wallsVisible = false,
            cameraMode = "editor", // options: editor, first-person, this is the in-game mode
            camera = null
        } = props;

        this.gridVisible = gridVisible;
        this.axesVisible = axesVisible;
        this.groundVisible = groundVisible;
        this.wallsVisible = wallsVisible;

        // what is camera mode?
        // camera mode is how the controls for the camera work
        // editor mode:
            // hold left mouse button and drag mouse to rotate camera around sphere
            // hold right mouse button and drag mouse to pan camera on local Y and X axis
            // scroll mouse wheel to zoom camera on local Z axis
        // first person mode:
            // drag mouse to change orientation of camera, don't translate camera
            // click AWS, or D to move some small amount forward, backward, left, or right on the xz plane or ground, relative to the camera's orientation
                // that means if the camera is at (1,1,1) with Z basis vector (1,1,1), then camera is looking at (0,0,0), so W will move forward on the xz plane diagonally to a new translation like (.9,1,.9), S would move back to (1,1,1), A and D will move the camera along its local X axis. W and S move the camera along a vector that you could obtain by taking the cross product of the local X axis and the world up vector.
            // hold AWS, or D to move continuously in some direction
                // we need to test if the key event listener fires repeatedly while held down, or if we need to track ourselves how long the key has been held down
            // AWSD movement could be done using single shot animations or by applying impulses to the camera
                // animation is easier, I think we should start with that, and then revisit this if/when we add jumping
            // the camera/player should be responsive to physics, including gravity, but for now let's not make it responsive to physics
            // the player should be able to walk on non flat surfaces, like uneven terrain, but we'll get to that later
            // we could move camera code here, but we don't want to make duplicate event listeners on the canvas and window, so let's leave the event listener setup at least in main.js, we could move the logic here though
            // mouse wheel scroll does nothing in this mode, holding mouse button does nothing yet in this mode

        // we may want to treat this as a desired camera mode but have a separate "active" camera mode private property, meaning for example that before the game starts, we may want the scene to be in editor camera mode, but during the game it's fps mode, but maybe when menus are pulled up its back to editor mode, or at least cursor mode.

        this.cameraMode = cameraMode;

        // if a scene is going to declare a camera, it should pass it directly
        this.#activeCamera = camera;
        if (this.#activeCamera) {
            this.addChild(this.#activeCamera);
        }

        this.gl = gl;

        if (this.gridVisible) {
            this.showGrid();
        }
        if (this.axesVisible) {
            this.showAxes();
        }
        if (this.groundVisible) {
            this.showGround();
        }
        if (this.wallsVisible) {
            this.showWalls();
        }
    }

    isSceneRoot() {
        return true;
    }

    isStarted() {
        return this.#isStarted;
    }

    isPaused() {
        return this.#isPaused;
    }

    getCurrentTime() {
        return this.#currentTime;
    }

    getStartTime() {
        return this.#startTime;
    }

    getActivationTime() {
        return this.#activationTime;
    }

    getDeltaTime() {
        return this.#deltaTime;
    }

    getElapsedTime() {
        return this.#elapsedTime;
    }

    getCameraMode() {
        return this.#currentCameraMode;
    }

    getKeyTracker() {
        return this.#keyTracker;
    }

    // this is called when this scene is set to be the active scene
    activate() {
        this.#activationTime = performance.now();
    }

    // this function means that the user was previously in edit mode, and now they are starting the game/simulation at t = 0
    // but it doesn't mean that this is the first render, the scene was already being rendered
    start() {
        if (!this.#isStarted) {
            this.#startTime = performance.now();
            this.#elapsedTime = 0;
            this.#isStarted = true;
            this.#isPaused = false;
            this.#currentCameraMode = this.cameraMode;
        }
    }

    // this means that we are in play mode, and the user wants to freeze the scene in place
    pause() {
        if (this.#isStarted && !this.#isPaused) {
            this.#isPaused = true;
            this.#currentCameraMode = "editor";
        }
    }

    resume() {
        if (this.#isStarted && this.#isPaused) {
            this.#isPaused = false;
            this.#currentCameraMode = this.cameraMode;
        }
    }

    // should probably reload the scene
    // meaning go through scene graph and make each node reset its transform and velocity back to the initial value
    reset() {
        this.#startTime = null;
        this.#isPaused = false;
        this.#isStarted = false;
        this.#currentCameraMode = "editor";

        this.resetMotionVariables();
    }

    // update time, then recursively integrate and animate scene graph
    // this is where we need to handle being started and paused
    // don't advance animations or integrate forward if not started or paused
    // except for the active camera, which so conveniently we have access to right here
    // camera doesn't need delta time or elapsed time
    updateSubtreeTransform() {
        this.#currentTime = performance.now();

        // advance game time forward
        if (this.#isStarted && !this.#isPaused) {
            if (this.#previousTime !== null) {
                this.#deltaTime = this.#currentTime - this.#previousTime;
                this.#elapsedTime += this.#deltaTime;
            }
        }

        this.#previousTime = this.#currentTime;

        if (this.#isStarted && !this.#isPaused) {
            // recurse down the scene graph, updating animations and integrating physics
            super.updateSubtreeTransform();
            // handle awsd movement
            if (this.#currentCameraMode === "first-person" || this.#currentCameraMode === "first-person-embodied") {
                this.updateCameraPos();
            }
        } else {
            // just update the camera
            this.getActiveCamera().updateSubtreeTransform();
        }
    }

    // this function moves the camera at a constant velocity in a direction given by which AWSD keys are currently pressed
    // we need to update this function to handle first-person-embodied mode, in addition to first-person mode
    // in first-person mode we directly translate this.#activeCamera
    // in first-person-embodied mode we translate this.#cameraTranslationNode
    // and I think we should move in the direction of this.#cameraYawNode, but ignore the direction of this.#cameraPitchNode
    // but we can still access camera dir using the camera node itself, that doesn't change
    // however we need to look at the camera node's world rotation matrix, not its local matrix
    updateCameraPos() {

        const keys = this.#keyTracker;

        const shiftDown = keys["ShiftLeft"]?.isPressed || keys["ShiftRight"]?.isPressed;

        // handle forward motion
        // check KeyW and KeyS, see which was pressed most recently
        const wDown = keys["KeyW"]?.isPressed;
        const sDown = keys["KeyS"]?.isPressed;
        const wDownTime = wDown ? keys["KeyW"].keyDownTime : -1;
        const sDownTime = sDown ? keys["KeyS"].keyDownTime : -1;

        let forwardDir = new Vec3;
        if (wDown || sDown) {
            // either are pressed so we will be moving forward or backward

            // we're going to be walking some amount along the Z axis
            const cameraDir = this.getActiveCamera().getWorldTransform().getRotationZ().flip();
            // but we're walking flat on the xz plane
            let walkDir = new Vec3({...cameraDir, y: 0}).normalize();

            if (sDown && sDownTime > wDownTime) {
                walkDir = walkDir.flip();
            }
            forwardDir = walkDir;
        }

        // similar logic for A and D
        const aDown = keys["KeyA"]?.isPressed;
        const dDown = keys["KeyD"]?.isPressed;
        const aDownTime = aDown ? keys["KeyA"].keyDownTime : -1;
        const dDownTime = dDown ? keys["KeyD"].keyDownTime : -1;

        let horizontalDir = new Vec3;
        if (aDown || dDown) {
            // moving left or right

            // moving along the X axis
            const rotX = this.getActiveCamera().getWorldTransform().getRotationX();
            // flatten it just in case camera is rolled
            let walkDir = new Vec3({...rotX, y: 0}).normalize();

            if (aDown && aDownTime > dDownTime) {
                walkDir = walkDir.flip();
            }
            horizontalDir = walkDir;
        }

        // add the two directions together to get the actual direction
        const walkDir = forwardDir.plus(horizontalDir).normalize();

        // walk speed and run speed, I'm just trying values to see what feels right
        // these should be parameters of the scene
        const speed = shiftDown ? 7 : 2.5; // m/s
        const distance = speed * this.#deltaTime / 1000; // deltaTime is in ms

        // we're either going to be translating the camera itself or some ancestor node of it
        let translationTarget = this.getActiveCamera();
        if (this.cameraMode === "first-person-embodied" && this.#cameraTranslationNode) {
            translationTarget = this.#cameraTranslationNode;
        }

        // move distance meters in the walkDir direction
        let currentPos = translationTarget.getLocalTranslation();
        currentPos = currentPos.plus(walkDir.times(distance));
        translationTarget.setLocalTranslation(currentPos);
    }

    // for now this only applies to the first-person-embodied camera mode
    // we can also handle first-person mode here
    handleCameraRotation(deltaX_angle, deltaY_angle) {
        if (this.cameraMode === "first-person") {
            const camera = this.getActiveCamera();
            const cameraZ = camera.getLocalRotationMatrix().getRotationZ();

            const {
                theta,
                phi
            } = cartesianToSpherical(cameraZ);

            const newZ = sphericalToCartesian({
                radius: 1,
                theta: clampTheta(theta - deltaY_angle),
                phi: phi - deltaX_angle
            });

            // now update the camera's rotation matrix
            camera.setLocalRotationMatrix(Mat4.fromZ(newZ));

        } else if (this.cameraMode === "first-person-embodied") {
            // note: we could make a rotation matrix and multiply the current matrix by it
            // but I think it is more efficient to just manipulate the Z basis vector
            // this is valid since we're not rolling the camera

            // we need to update this function to rotate the different joints of the body appropriately
            // we'll start with yaw
            // we'll give the neck joint a yaw range of [-30, 30] degrees in which it can yaw, and then beyond that, a lower joint will take over
            // we need to measure neck joint yaw

            const pitchNode = this.#cameraPitchNode;

            const {
                theta: pitchTheta,
                phi: pitchPhi
            } = cartesianToSpherical(pitchNode.getLocalRotationMatrix().getRotationZ());

            // clamp theta to the joint's pitch min and max
            const newTheta = clamp(degreesToRadians(pitchNode.pitchMin + 90), pitchTheta + deltaY_angle, degreesToRadians(pitchNode.pitchMax + 90));

            const newPitchZ = sphericalToCartesian({
                radius: 1,
                theta: clampTheta(newTheta),
                phi: pitchPhi
            });

            // apply
            pitchNode.setLocalRotationMatrix(Mat4.fromZ(newPitchZ));




            // now do yaw

            // we need to check the yaw of the neck joint specifically
            // so should have direct references here to the neck joint and the hip joint
            // in general we will probably need references to the whole body in embodied mode, evidently
            // note: we may ditch the pitchNode and yawNode variables

            // okay first check yaw of neck joint
            // take local rotation matrix Z, convert to spherical, take phi
            const neckJointZ = this.#neckJoint.getLocalRotationMatrix().getRotationZ();
            const {
                theta: currentNeckJointTheta,
                phi: currentNeckJointYaw
            } = cartesianToSpherical(neckJointZ);

            // we're assuming for now that the initial value is 0, but it could be something else

            // now we need to see if this yaw value goes past a 30, -30 joint limit range
            // this is narrower than the max and min of this joint
            // in real life the joints can extend further than what is comfortable
            // in a game, this could be simulated using the angular velocity or acceleration of the joint
            // but we're gonna keep things simple for now
            // I have written in stick-figure.js a yaw min and max for the neck of 90 and -90
            // we could divide these values by 3, but it's probably better to be explicit and add more joint properties stating 30 and -30
            // these properties could be like comfortableYawMin, comfortableYawMax, that's a silly name, how about "preferred"

            // okay now compare currentNeckJointYaw with neckJoint.preferredYawMin and neckJoint.preferredYawMax
            // three cases, it's within range, and it's out of range on either side, let's handle them explicitly

            const preferredNeckYawMax = degreesToRadians(this.#neckJoint.preferredYawMax);
            const preferredNeckYawMin = degreesToRadians(this.#neckJoint.preferredYawMin);

            if ((currentNeckJointYaw < preferredNeckYawMax && currentNeckJointYaw > preferredNeckYawMin) ||
                (currentNeckJointYaw >= preferredNeckYawMax && deltaX_angle >= 0) ||
                (currentNeckJointYaw <= preferredNeckYawMin && deltaX_angle <= 0)) {

                console.log("case 1");

                // within range case, handle by yawing the neck

                // clamp phi to the joint's yaw min and max
                // we don't need to clamp yaw in this case, we already know it's within range
                // it may be the case that once the whole body is connected to camera rotation, we won't need to check the absolute joint limits
                // const newPhi = clamp(degreesToRadians(yawNode.yawMin), yawPhi - deltaX_angle, degreesToRadians(yawNode.yawMax));
                const newPhi = currentNeckJointYaw - deltaX_angle;

                const newYawZ = sphericalToCartesian({
                    radius: 1,
                    theta: currentNeckJointTheta,
                    phi: newPhi
                });

                this.#neckJoint.setLocalRotationMatrix(Mat4.fromZ(newYawZ));
            } else if ((currentNeckJointYaw >= preferredNeckYawMax && deltaX_angle < 0) ||
                       (currentNeckJointYaw <= preferredNeckYawMin && deltaX_angle > 0)) {


                // okay this code works in the case when we're moving to the left, but it is not doing what we want when we start moving to the right again
                // that situation should fall under case 1, but it's coming here because the check is insufficient
                // we need to also look at the delta yaw to see which direction we're yawing

                // out of range case, handle by yawing the torso instead

                const torsoJointZ = this.#torsoJoint.getLocalRotationMatrix().getRotationZ();
                const {
                    theta: currentTorsoJointTheta,
                    phi: currentTorsoJointYaw
                } = cartesianToSpherical(torsoJointZ);



                // now as a subset of this case, we need to control what happens when the torso joint reaches its preferred yaw limits
                // note that this chain of if statements can and should be made into a loop that starts at the eyes and traverses the joints in the tree down to the base
                // for now we'll keep this explicitly written

                // we have the current torso yaw, let's run the same check on it that we do above for the neck yaw

                const preferredTorsoYawMax = degreesToRadians(this.#torsoJoint.preferredYawMax);
                const preferredTorsoYawMin = degreesToRadians(this.#torsoJoint.preferredYawMin);

                if ((currentTorsoJointYaw < preferredTorsoYawMax && currentTorsoJointYaw > preferredTorsoYawMin) ||
                    (currentTorsoJointYaw >= preferredTorsoYawMax && deltaX_angle >= 0) ||
                    (currentTorsoJointYaw <= preferredTorsoYawMin && deltaX_angle <= 0)) {
                    console.log("case 2");
                    // within range case, rotate the torso

                    const newPhi = currentTorsoJointYaw - deltaX_angle;

                    const newTorsoZ = sphericalToCartesian({
                        radius: 1,
                        theta: currentTorsoJointTheta,
                        phi: newPhi
                    });

                    this.#torsoJoint.setLocalRotationMatrix(Mat4.fromZ(newTorsoZ));

                } else if ((currentTorsoJointYaw >= preferredTorsoYawMax && deltaX_angle < 0) ||
                           (currentTorsoJointYaw <= preferredTorsoYawMin && deltaX_angle > 0)) {
                    console.log("case 3");
                    // out of range case, rotate the base of the body

                    const bodyZ = this.#bodyNode.getLocalRotationMatrix().getRotationZ();
                    const {
                        theta: currentBodyTheta,
                        phi: currentBodyYaw
                    } = cartesianToSpherical(bodyZ);

                    const newPhi = currentBodyYaw - deltaX_angle;

                    const newBodyZ = sphericalToCartesian({
                        radius: 1,
                        theta: currentBodyTheta,
                        phi: newPhi
                    });

                    this.#bodyNode.setLocalRotationMatrix(Mat4.fromZ(newBodyZ));
                }
            }
        }
    }

    detectSubtreeCollisions() {
        if (this.#isStarted && !this.#isPaused) {
            super.detectSubtreeCollisions();
        }
    }

    // let's set the uniforms that are global for this scene here
    // namely the lights and cameras
    // this is called every frame
    // set global uniforms for all shaders
    draw() {
        // start with the phong shader
        // you need to bind a program before you can set uniforms on it
        const phongShader = this.gl.shaderPrograms.get("phong");
        this.gl.useProgram(phongShader);

        const pointLights = this.getPointLights();
        const spotLights = this.getSpotLights();

        // the fragment shader declares a max number of lights and makes that the array length
        const maxSpotLights = phongShader.uniforms.u_spotLights.length;
        const maxPointLights = phongShader.uniforms.u_pointLights.length;

        // calculate how many lights we're actually passing to the shader
        const spotLightCount = Math.min(spotLights.length, maxSpotLights);
        const pointLightCount = Math.min(pointLights.length, maxPointLights);

        this.gl.uniform1i(phongShader.uniforms.u_spotLightCount, spotLightCount);

        // to fill a uniform that is an array of a struct we need to do it one property at a time
        for (let i = 0; i < spotLightCount; i++) {
            const spotLight = spotLights[i];
            const uniform = phongShader.uniforms.u_spotLights[i];
            this.gl.uniformMatrix4fv(uniform.worldTransform, false, spotLight.getWorldTransform().toArray());
            this.gl.uniform4fv(uniform.color, spotLight.color.toArray());
            this.gl.uniform1f(uniform.innerCutoffAngle, spotLight.innerCutoffAngleDegrees);
            this.gl.uniform1f(uniform.outerCutoffAngle, spotLight.outerCutoffAngleDegrees);
        }

        // now pack the point lights

        this.gl.uniform1i(phongShader.uniforms.u_pointLightCount, pointLightCount);

        for (let i = 0; i < pointLightCount; i++) {
            const pointLight = pointLights[i];
            const uniform = phongShader.uniforms.u_pointLights[i];
            this.gl.uniformMatrix4fv(uniform.worldTransform, false, pointLight.getWorldTransform().toArray());
            this.gl.uniform4fv(uniform.color, pointLight.color.toArray());
        }

        // pass an ambient light color (just handling one for now)
        const ambientLightColor = this.getAmbientLights()[0].color;
        this.gl.uniform4fv(phongShader.uniforms.u_ambientLightColor, ambientLightColor.toArray());

        // let's now pass the view matrix in as a uniform
        // the view matrix is the inverse of the camera's transform matrix
        const camera = this.getActiveCamera();
        const cameraWorldTransform = camera.getWorldTransform();
        const view = cameraWorldTransform.toInverse().toArray();

        this.gl.uniformMatrix4fv(phongShader.uniforms.u_viewMatrix, false, view);

        // also pass in the projection matrix
        const aspectRatio = this.gl.canvas.width / this.gl.canvas.height;
        const perspective = camera.getPerspective(aspectRatio).toArray();

        this.gl.uniformMatrix4fv(phongShader.uniforms.u_projectionMatrix, false, perspective);

        // phong shader needs camera's transform to calculate specular
        this.gl.uniformMatrix4fv(phongShader.uniforms.u_cameraWorldTransform, false, cameraWorldTransform.toArray());


        // bind line shader uniforms here
        const lineShader = this.gl.shaderPrograms.get("line");
        this.gl.useProgram(lineShader);

        // line shader only needs view and perspective uniforms
        this.gl.uniformMatrix4fv(lineShader.uniforms.u_viewMatrix, false, view);
        this.gl.uniformMatrix4fv(lineShader.uniforms.u_projectionMatrix, false, perspective);

        this.gl.useProgram(null);


        // draw children
        super.draw();
    }

    // the most important purpose of this function is to be called above in SceneRoot.draw for construction of the view matrix and perspective projection matrix
    // we can modify the details however we want, as long as a Camera instance is returned
    getActiveCamera() {
        if (this.#activeCamera) return this.#activeCamera;
        const cameras = [];
        this.getSubtreeObjectsOfType(Camera, cameras);
        if (cameras.length > 0) {
            this.#activeCamera = cameras[0];
            return this.#activeCamera;
        }
        this.#activeCamera = new Camera({
            translationMatrix: Mat4.translate({x: 2, y: 1, z: 10}),
            rotationMatrix: new Mat4({lookAt: new Vec3(), from: new Vec3({x: 2, y: 1, z: 10})}),
            parent: this
        });
        return this.#activeCamera;
    }

    setActiveCamera(camera) {
        this.#activeCamera = camera;
    }

    // the following three functions are to be used for handling user input while in first-person-embodied mode
    // there may be instances in the future where we want to switch between the perspective of different people within a scene, but we don't need to handle that case yet

    setCameraPitchNode(sceneNode) {
        this.#cameraPitchNode = sceneNode;
    }

    getCameraPitchNode() {
        return this.#cameraPitchNode;
    }

    setCameraYawNode(sceneNode) {
        this.#cameraYawNode = sceneNode
    }

    getCameraYawNode() {
        return this.#cameraYawNode;
    }

    setCameraTranslationNode(sceneNode) {
        this.#cameraTranslationNode = sceneNode;
    }

    setRightShoulderJoint(joint) {
        this.#rightShoulderJoint = joint;
    }

    getRightShoulderJoint() {
        return this.#rightShoulderJoint;
    }

    setRightWristJoint(joint) {
        this.#rightWristJoint = joint;
    }

    getRightWristJoint(joint) {
        return this.#rightWristJoint;
    }

    setNeckJoint(joint) {
        this.#neckJoint = joint;
    }

    setTorsoJoint(joint) {
        this.#torsoJoint = joint;
    }

    setBodyNode(node) {
        this.#bodyNode = node;
    }

    // note: the following three functions are inefficient, we should not need to traverse the whole scene graph every frame to identify lights
    // we should at all times have an up to date list of lights
    // that means we need to be tracking when lights are added to and removed from the scene
    // we could do that in SceneNode.addChild
    // perhaps any time addChild is called, a message should be relayed to the SceneRoot
    // and maybe not just the SceneRoot, perhaps all SceneNodes should be maintaining lists of the cameras and lights present in their whole subtree
    // and then when a tree is merged into another tree, the root can merge in the lists from the previous root

    getPointLights() {
        const pointLights = [];
        this.getSubtreeObjectsOfType(PointLight, pointLights);
        if (pointLights.length > 0) return pointLights;
        const pointLight = new PointLight({
            translationMatrix: Mat4.translate({y: 5}),
            parent: this
        })
        pointLights.push(pointLight);
        return pointLights;
    }

    getSpotLights() {
        const spotLights = [];
        this.getSubtreeObjectsOfType(SpotLight, spotLights);
        return spotLights;
    }

    getAmbientLights() {
        const ambientLights = [];
        this.getSubtreeObjectsOfType(AmbientLight, ambientLights);
        if (ambientLights.length > 0) return ambientLights;
        const ambientLight = new AmbientLight({
            parent: this
        });
        ambientLights.push(ambientLight);
        return ambientLights;
    }

    // temporary solution, we can do better
    getSpheres() {
        const spheres = [];
        this.getSubtreeObjectsOfType(Sphere, spheres);
        return spheres;
    }

    // I need to come up with some efficient ways of making queries like this
    // it may be that we should just be caching the result of this function and invalidating the cache as needed
    // but that's still not the most efficient
    // the most efficient thing we can do is to be maintaining these lists from the beginning and adding to them or removing from them any time a node's property value changes or a node is created or deleted
    getObstacles() {
        const obstacles = [];

        function pushIfObstacle(sceneNode) {
            // we don't want to put container nodes into this list
            if (sceneNode.isObstacle && sceneNode.isSceneObject()) {
                obstacles.push(sceneNode);
            }
            for (const child of sceneNode.children) {
                pushIfObstacle(child);
            }
        }

        pushIfObstacle(this);

        return obstacles;
    }

    showGrid() {
        if (!this.#grid) {
            this.#grid = new Grid2({
                color: new Color({r: 0, g: 0, b: 0, a: 0.5}),
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#grid.show();
        this.gridVisible = true;
    }

    hideGrid() {
        if (!this.#grid) return;
        this.#grid.hide();
        this.gridVisible = false;
    }

    showAxes() {
        if (!this.#axes) {
            this.#axes = new Axes({
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#axes.show();
        this.axesVisible = true;
    }

    hideAxes() {
        if (!this.#axes) return;
        this.#axes.hide();
        this.axesVisibles = false;
    }

    // this is a default, optional ground
    // we will need the option to provide our own ground for a scene
    showGround() {
        if (!this.#ground) {
            const height = 0.1;
            const yPos = -height / 2;
            const size = 10;
            this.#ground = new Box({
                width: size,
                depth: size,
                height,
                translationMatrix: Mat4.translate({y: yPos}),
                isSelectable: false,
                isObstacle: true,
                color: Color.white,
                parent: this
            }, this.gl);
        }
        this.#ground.show();
        this.groundVisible = true;
    }

    hideGround() {
        if (!this.#ground) return;
        this.#ground.hide();
        this.groundVisible = false;
    }

    getGround() {
        return this.#ground;
    }

    showWalls() {
        if (!this.#walls) {
            const size = 10;
            this.#walls = new Walls({
                wallThickness: 0.1,
                roomWidth: size,
                roomHeight: size,
                roomDepth: size,
                translationMatrix: Mat4.translate({y: size / 2}),
                color: Color.white,
                isSelectable: false,
                isObstacle: true,
                parent: this
            }, this.gl);
        }
        this.#walls.show();
        this.wallsVisible = true;
    }

    hideWalls() {
        if (!this.#walls) return;
        this.#walls.hide();
        this.wallsVisible = false;
    }

    getWalls() {
        return this.#walls;
    }
}























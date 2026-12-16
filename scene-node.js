import {Mat4} from "./math/mat4.js";
import {clamp, cubicBezier, easingFunction, lerp, lerpTransform, maxPoint, minPoint, slerp} from "./math/utils.js";
import {Color} from "./math/color.js";
import {Point3} from "./math/point3.js";
import {AABB} from "./math/aabb.js";
import {Ray} from "./math/ray.js";
import {Vec3} from "./math/vec3.js";

// a SceneNode has a transform but no geometry
export class SceneNode {
    #singleShotAnimation = null;
    #currentTranslationMatrix = null;
    #currentRotationMatrix = null;
    #currentScaleMatrix = null;
    #currentLinearVelocity = null;
    #currentAngularVelocity = null;
    #currentLinearDampening = null;
    #currentAngularDampening = null;
    #collisionDetectionRan = false;

    constructor(props = {}) {
        const {
            name = "",
            description = "",
            notes = "",
            translationMatrix = new Mat4,
            rotationMatrix = new Mat4,
            scaleMatrix = new Mat4,
            linearVelocity = new Vec3,
            angularVelocity = new Vec3,
            linearDampening = 0.5,
            angularDampening = 0.6,
            mass = 0.5, // kg
            animation = null,
            isVisible = true,
            color = new Color({r: 1, g: 0, b: 0, a: 1}),
            isSelectable = true,
            isResponsiveToPhysics = false,
            isObstacle = false,
            children = [],
            parent = null
        } = props;

        this.name = name;
        this.description = description;
        this.notes = notes;

        // these will be the initial transform, these will be serialized
        this.translationMatrix = translationMatrix;
        this.rotationMatrix = rotationMatrix;
        this.scaleMatrix = scaleMatrix;
        // these represent the current transform, we can manipulate them however we want during the game
        this.#currentTranslationMatrix = Mat4.copy(translationMatrix);
        this.#currentRotationMatrix = Mat4.copy(rotationMatrix);
        this.#currentScaleMatrix = Mat4.copy(scaleMatrix);

        this.linearVelocity = linearVelocity;
        this.#currentLinearVelocity = new Vec3(linearVelocity);

        this.angularVelocity = angularVelocity;
        this.#currentAngularVelocity = new Vec3(angularVelocity);

        this.linearDampening = linearDampening;
        this.#currentLinearDampening = linearDampening;

        this.angularDampening = angularDampening;
        this.#currentAngularDampening = angularDampening;

        this.mass = mass;

        this.animation = animation;

        // let's sort the animation keyframes by t
        this.animation?.keyframes?.sort((a, b) => a.t - b.t);

        this.isVisible = isVisible;
        this.color = color;
        this.isSelectable = isSelectable;
        this.isResponsiveToPhysics = isResponsiveToPhysics;
        this.isObstacle = isObstacle;

        this.children = [];
        for (const child of children) {
            this.addChild(child);
        }

        this.parent = parent;
        if (parent) {
            parent.addChild(this);
        }
    }

    // set current transform and velocity to the initial values
    // recurse to children
    resetMotionVariables() {
        // don't reset the camera
        if (this === this.getSceneRoot().getActiveCamera()) return;

        this.#currentTranslationMatrix = Mat4.copy(this.translationMatrix);
        this.#currentRotationMatrix = Mat4.copy(this.rotationMatrix);
        this.#currentScaleMatrix = Mat4.copy(this.scaleMatrix);
        this.#currentLinearVelocity = new Vec3(this.linearVelocity);
        this.#currentAngularVelocity = new Vec3(this.angularVelocity);
        this.#currentLinearDampening = this.linearDampening;
        this.#currentAngularDampening = this.angularDampening;

        for (const child of this.children) {
            child.resetMotionVariables();
        }
    }

    // these flags are needed fresh every frame
    // recursive
    resetFrameFlags() {
        this.#collisionDetectionRan = false;

        for (const child of this.children) {
            child.resetFrameFlags();
        }
    }

    addChild(child) {
        if (!child) return;
        if (child.parent) {
            child.parent.removeChild(child);
        }
        child.parent = this;
        if (!this.children.includes(child)) {
            this.children.push(child);
        }
    }

    removeChild(child) {
        if (!child || child.parent !== this) return;
        child.parent = null;
        this.children = this.children.filter(c => c !== child);
    }

    setParent(parent) {
        if (this.parent) {
            this.parent.removeChild(this);
        }
        if (parent) {
            parent.addChild(this);
        }
    }

    // the following functions are helpers that will be overrided by the subclasses to help us prevent circular import dependendcies
    // these classes are special, this isn't necessary for all subclasses
    isSceneObject() {return false;}
    isSceneRoot() {return false;}

    // walk the tree to the root
    // this value could be cached and just updated when it changes
    getSceneRoot() {
        let sceneNode = this;
        while (sceneNode.parent) {
            sceneNode = sceneNode.parent;
        }
        return sceneNode;
    }

    // let's make this support constructor or string lookup using our table
    getSubtreeObjectsOfType(constructor, container) {
        if (this.constructor === constructor) {
            container.push(this);
        }
        for (const child of this.children) {
            child.getSubtreeObjectsOfType(constructor, container);
        }
    }

    // recursively set color to this node's subtree
    setColor(color) {
        this.color = new Color(color);
        for (const child of this.children) {
            child.setColor(color);
        }
    }

    setObstacle(isObstacle) {
        this.isObstacle = isObstacle;
        for (const child of this.children) {
            child.setObstacle(isObstacle);
        }
    }

    // recursive
    setVisible(isVisible) {
        this.isVisible = isVisible;
        for (const child of this.children) {
            child.setVisible(isVisible);
        }
    }

    show() {
        this.setVisible(true);
    }

    hide() {
        this.setVisible(false);
    }

    getLocalAABB() {
        return null;
    }

    getWorldAABB() {
        return null;
    }

    intersectGround() {
        return null;
    }

    intersectPlane() {
        return null;
    }

    intersectSphere() {
        return null;
    }

    getSubtreeAABB() {
        // find min and max of this object's aabb and the bounding aabb of each child

        let min = Point3.infinity;
        let max = Point3.negativeInfinity;
        let isNull = true;

        // let's not allow non selectable objects to contribute (we could make a new flag too)
        if (!this.isSelectable) return null;

        if (this.isSceneObject()) {
            const aabb = this.getLocalAABB();
            min = minPoint(min, aabb.min);
            max = maxPoint(max, aabb.max);
            isNull = false;
        }

        for (const child of this.children) {
            const aabb = child.getSubtreeAABB();
            if (!aabb) continue;

            // we need to transform all 8 vertices of the child's bounding box into parent space
            const childToParent = child.getLocalTransform();
            for (let vertex of aabb.getVertices()) {
                vertex = childToParent.times(vertex);
                min = minPoint(min, vertex);
                max = maxPoint(max, vertex);
            }
            isNull = false;
        }

        if (isNull) return null;
        return new AABB({min, max});
    }

    hitTest(ray, hitResult) {
        // we're only going test the top level objects because we're using their whole subtree's bounding volume
        // there will be cases when we want this behavior and cases where we want to test every object's bounding volume
        // that could be a parameter for this function
        if (this.isSceneRoot()) {
            for (const child of this.children) {
                child.hitTest(ray, hitResult);
            }
        } else {
            if (!this.isSelectable) return;
            const aabb = this.getSubtreeAABB();
            if (!aabb) return;

            const worldToObject = this.getWorldTransform().toInverse();
            const rayLocal = new Ray({
                origin: worldToObject.times(ray.origin),
                direction: worldToObject.times(ray.direction)
            });

            const {
                hit,
                minT
            } = aabb.hitTest(rayLocal);

            if (hit && minT < hitResult.minT) {
                hitResult.minT = minT;
                hitResult.closestObject = this;
            }
        }
    }

    // I am thinking we should integrate every object forward before detecting collisions
    updateSubtreeTransform() {
        this.integrateForward();
        this.animateForward();

        for (const child of this.children) {
            child.updateSubtreeTransform();
        }
    }

    detectSubtreeCollisions() {
        this.detectCollisions();

        for (const child of this.children) {
            child.detectSubtreeCollisions();
        }
    }

    draw() {
        for (const child of this.children) {
            child.draw();
        }
    }

    // let's figure out how to apply gravity
    // do we want to actually change the default transform of this object, or should the default transform be considered the t = 0 transform,
    // and we calculate the current position as a function of the start position and time
    // I think the second option is better because we can scrub through time

    // so if position is a function of time and start position, and then we add gravity, that calculation can go in getLocalTransform
    // that's the same idea as making position a function of keyframes and time
    // the

    get initialLocalTransform() {
        return this.translationMatrix.times(this.rotationMatrix).times(this.scaleMatrix);
    }

    get currentLocalTransform() {
        return this.#currentTranslationMatrix.times(this.#currentRotationMatrix).times(this.#currentScaleMatrix);
    }

    // note: could return a Promise that fulfills when the animation finishes
    doSingleAnimation(animation) {
        if (!animation) return;
        animation?.keyframes.sort((a, b) => a.t - b.t);

        this.#singleShotAnimation = {
            ...animation,
            iterations: 1,
            startTime: performance.now()
        };
    }

    // we need this to be called once per frame, before or during the draw() call
    // probably we should integrate all nodes before drawing any of them
    // likewise we should move forward in the animation for all nodes before drawing
    // void function, update current transform or don't
    integrateForward() {
        // we need to calculate this object's acceleration given the forces acting on it and its mass

        if (!this.isResponsiveToPhysics) return;

        const deltaTimeMs = this.getSceneRoot().getDeltaTime();

        // if the stopped bouncing flag is true, then we need to set acceleration to 0 since the upward force from the ground cancels out gravity

        let p = this.#currentTranslationMatrix.getTranslation();
        let v = this.#currentLinearVelocity;
        const a = new Vec3({x: 0, y: -10, z: 0}); // in world units per second
        const t = deltaTimeMs / 1000; // seconds

        // update p first: p' = p + vt + at^2
        p = p.plus(v.times(t)).plus(a.times(t * t));

        // then update v: v' = vd^t + at
        // const linearDampening = 0.55;
        v = v.times(Math.pow(this.#currentLinearDampening, t)).plus(a.times(t));

        this.#currentLinearVelocity = v;
        this.#currentTranslationMatrix.setTranslation(p);

        // update the rotation of this object using its angular velocity

        let rot = this.#currentRotationMatrix;
        let rotVelo = this.#currentAngularVelocity;
        let deltaRotVelo = rotVelo.times(t);

        if (rotVelo.x !== 0) {
            const Rx = Mat4.rotate({angle: deltaRotVelo.x, axis: "X"});
            rot = Rx.times(rot);
        }
        if (rotVelo.y !== 0) {
            const Ry = Mat4.rotate({angle: deltaRotVelo.y, axis: "Y"});
            rot = Ry.times(rot);
        }
        if (rotVelo.z !== 0) {
            const Rz = Mat4.rotate({angle: deltaRotVelo.z, axis: "Z"});
            rot = Rz.times(rot);
        }

        // new rotation is Rz * Ry * Rx * R
        this.#currentRotationMatrix = rot;

        // let's apply some dampening to angular velocity here
        // need to reduce rotVelo by d
        // v' = vd^t
        // const angularDampening = 0.9;
        rotVelo = rotVelo.times(Math.pow(this.#currentAngularDampening, t));
        this.#currentAngularVelocity = rotVelo;
    }

    // special function for the camera, I will move this elsewhere but I want it here for now
    integrateCamera() {
        // alright what are we doing here
        // this object is the camera, we can access the keys map through the scene root
        // I think this function might be a hybrid of animation and integration
        // position will be integrated but velocity will be eased on a curve
        // so new position will be a function of current position, current velocity, and delta time since last frame
        // we won't know acceleration directly, but we could calculate it with the change in velocity from the last frame if needed, but I don't think we need it, although the position equation does ask for acceleration
        // velocity will be a function of time since key down, relative to the starting velocity and the target velocity
        // meaning that the full easing curve will only be applied if the starting speed was 0
        // we could start with a velocity somewhere in the middle

        // maybe we are overthinking this and should just start with a constant velocity and see how that looks
        // let's say walking velocity is 1.5 m/s and running velocity is 5 m/s

        // integrating that with delta time tells us how far we should move along some vector this frame

        const deltaTime = this.getSceneRoot().getDeltaTime();
        const keys = this.getSceneRoot().getKeyTracker();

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

            // we're going to be walking some amount along the local Z axis
            const cameraDir = this.#currentRotationMatrix.getRotationZ().flip();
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

            // moving along the local X axis
            const rotX = this.#currentRotationMatrix.getRotationX();
            // flatten it just in case camera is rolled
            let walkDir = new Vec3({...rotX, y: 0}).normalize();

            if (aDown && aDownTime > dDownTime) {
                walkDir = walkDir.flip();
            }
            horizontalDir = walkDir;
        }

        // add the two directions together to get the actual direction
        const walkDir = forwardDir.plus(horizontalDir).normalize();

        // now decide the speed
        // the direction could be in 3 configurations: forward/backward, horizontal, or diagonal
        // forward: either walk at 1.5 m/s or run at 5 m/s
        // horizontal: either walk at 1 m/s or run at 2 m/s
        // diagonal: either walk at 1.3 m/s or run at 3.5 m/s

        // note: with a joystick we would be getting an exact movement direction, and in that case we would probably want to set the speed using something more precise
        // we could take the dot product between the walk direction and the forward vector so that moving forward gives a 1 multiplier and sideways gives a 0 multiplier
        // also note that you can't run backwards as fast as you can run forwards so that should be penalized as well
        // I can move backwards and sideways pretty fast if I want to, but not as fast as I can sprint

        // let's just be simple for now and say walk speed is 1.5 in any direction and run speed is 5 in any direction

        const speed = shiftDown ? 5 : 1.5;
        const distance = speed * deltaTime / 1000; // deltaTime is in ms

        let currentPos = this.#currentTranslationMatrix.getTranslation();
        currentPos = currentPos.plus(walkDir.times(distance));
        this.#currentTranslationMatrix.setTranslation(currentPos);

        // okay that should do it

        // we need access to certain info here, also we need to call this function
        // we need sceneRoot.getKeys() and we need sceneRoot to call this function for the camera
    }

    detectCollisions() {
        if (this.#collisionDetectionRan) return;
        this.#collisionDetectionRan = true;

        if (!this.isResponsiveToPhysics) return;

        // okay now I want to add sphere-sphere collision
        // alright i've implemented intersectSphere, for spheres

        // now the question is should we be running this test against every other sphere in the scene or is that a bad idea
        // it's a bad idea but I think it's worth starting like this
        // the basic intersection test is very cheap
        // so let's start by testing against all other spheres in the scene

        // I'm going to ensure for now that there is only one intersection per frame
        let intersected = false;

        const spheres = this.getSceneRoot().getSpheres();
        for (const sphere of spheres) {
            if (sphere === this) continue;

            const {
                intersects,
                newLinearVelocity,
                newPos
            } = this.intersectSphere(sphere);

            if (intersects) {
                intersected = true;

                // if we apply the translation right now then when the other sphere runs this code, it might not intersect with this sphere
                // but we want both objects to feel the collision
                // I'm going to run the other sphere's collision detection right now
                // we have a flag that will prevent infinite recursion
                sphere.detectCollisions();

                this.#currentLinearVelocity = newLinearVelocity;
                this.#currentTranslationMatrix.setTranslation(newPos);

                this.#currentAngularVelocity = this.#currentAngularVelocity.times(0.95);
                this.#currentLinearVelocity = this.#currentLinearVelocity.times(0.95);
                this.#currentLinearDampening = this.#currentLinearDampening * 0.95;
                this.#currentAngularDampening = this.#currentAngularDampening * 0.95;

                break;
            }
        }

        if (!intersected) {
            // let's query the scene for obstacles and then filter the obstacles for "planes"
            // let's assume for now that all obstacles are planes
            const planes = this.getSceneRoot().getObstacles();

            for (const plane of planes) {
                const {
                    intersects,
                    newLinearVelocity,
                    newPos
                } = this.intersectPlane(plane);

                if (intersects) {
                    // set velo and pos, they are in local space
                    this.#currentLinearVelocity = newLinearVelocity;
                    this.#currentTranslationMatrix.setTranslation(newPos);

                    // apply a penalty to this object's velocity and increase the rate of dampening
                    this.#currentAngularVelocity = this.#currentAngularVelocity.times(0.95);
                    this.#currentLinearVelocity = this.#currentLinearVelocity.times(0.95);
                    this.#currentLinearDampening = this.#currentLinearDampening * 0.95;
                    this.#currentAngularDampening = this.#currentAngularDampening * 0.95;

                    // gonna break the loop for now if we intersect, this may not be the right behavior
                    break;
                }
            }
        }
    }

    // can we perform keyframe animation given just a delta time?
    // no we can't because we need to know the total elapsed time since the start of the animation in order to slerp properly
    // but that's okay we can use elapsed time for keyframe animation and delta time for physics integration

    // let's slerp and apply the slerped transform to this.#current
    // no physics here
    // void function
    animateForward() {
        const animation = this.#singleShotAnimation ?? this.animation;

        if (!animation) return;

        // give defaults to unset properties
        const {
            delay = 0,
            duration = 3000,
            unit = "ms",
            iterations = 1,
            easing = {type: "linear"},
            keyframes = [],
            direction = "forward",
            path = "linear"
        } = animation;

        // no keyframes return early
        if (keyframes.length === 0) return;

        const delayMs = unit === "ms" ? delay : delay * 1000;

        let timeElapsedMs;
        if (this.getSceneRoot().getActiveCamera() === this) {
            // special case, let it animate freely
            if (animation === this.#singleShotAnimation) {
                timeElapsedMs = this.getSceneRoot().getCurrentTime() - animation.startTime;
            } else {
                timeElapsedMs = this.getSceneRoot().getCurrentTime() - this.getSceneRoot().getActivationTime();
            }
        } else {
            // getElapsedTime() is the special "t" value that can be paused and scrubbed
            if (animation === this.#singleShotAnimation) {
                timeElapsedMs = this.getSceneRoot().getElapsedTime() - (animation.startTime - this.getSceneRoot().getStartTime());
            } else {
                timeElapsedMs = this.getSceneRoot().getElapsedTime();
            }
        }

        timeElapsedMs -= delayMs;

        // we're in the delay period, return early
        if (timeElapsedMs < 0) return;

        const durationMs = unit === "ms" ? duration : duration * 1000;

        const iteration = Math.floor(timeElapsedMs / durationMs);

        // animation has already finished
        if (iteration >= iterations && iterations !== "infinite") {
            // if this was a single shot animation we should remove the reference
            if (animation === this.#singleShotAnimation) {
                this.#singleShotAnimation = null;
            }
            return;
        }

        // beyond this point we will be doing an animation

        // insert a keyframe at t = 0 if there isn't one already
        // this way the object will animate from its start position to the one keyframe
        if (keyframes[0].t !== 0) {
            keyframes.unshift({
                t: 0
            });
        }

        // if there is only one keyframe and it's at t = 0, then add a duplicate of it at t = 1
        // the object will do the one keyframe's pose the whole time
        if (keyframes.length === 1 && keyframes[0].t === 0) {
            keyframes.push({
                ...keyframes[0],
                t: 1,
            });
        }

        // this is a value in [0, 1] that says how far we are through the current iteration
        let tIteration = (timeElapsedMs % durationMs) / durationMs;

        if (direction === "reverse") {
            tIteration = 1 - tIteration;
        } else if (direction === "alternate") {
            // just check if this is an odd iteration and reverse
            if (iteration % 2 === 1) {
                tIteration = 1 - tIteration;
            }
        }

        tIteration = clamp(0, tIteration, 1);

        let kf1Index;
        let kf2Index;
        if (tIteration === 1) {
            // this is an edge case where due to floating point error (elapsed % duration) / duration gives 1
            kf1Index = keyframes.length - 2;
            kf2Index = keyframes.length - 1;
        } else {
            // use tIteration as an index into the keyframes array
            kf1Index = Math.floor(tIteration * (keyframes.length - 1));
            kf2Index = kf1Index + 1;
        }

        // at this point we can finally grab our two keyframes and interpolate between them

        const kf1 = keyframes[kf1Index];
        const kf2 = keyframes[kf2Index];

        const {
            translationMatrix: T1 = this.#currentTranslationMatrix,
            rotationMatrix: R1 = this.#currentRotationMatrix,
            scaleMatrix: S1 = this.#currentScaleMatrix
        } = kf1;

        const {
            translationMatrix: T2 = this.#currentTranslationMatrix,
            rotationMatrix: R2 = this.#currentRotationMatrix,
            scaleMatrix: S2 = this.#currentScaleMatrix
        } = kf2;

        const kf1Transform = T1.times(R1).times(S1);
        const kf2Transform = T2.times(R2).times(S2);

        // this is a value in [0, 1] that says how far we are in between the two keyframes
        let tKeyframe = (tIteration - kf1.t) / (kf2.t - kf1.t);

        // apply the easing function
        if (easing.type === "cubic-bezier") {
            tKeyframe = cubicBezier(...easing.values, tKeyframe);
        } else {
            tKeyframe = easingFunction(easing.type, tKeyframe);
        }

        // now we are ready to do interpolation between the two keyframes
        const currentTransform = lerpTransform(kf1Transform, kf2Transform, tKeyframe, path);
        this.#currentTranslationMatrix = currentTransform.getTranslationMatrix();
        this.#currentRotationMatrix = currentTransform.getRotationMatrix();
        this.#currentScaleMatrix = currentTransform.getScaleMatrix();
    }

    // this function determines where this node is in 3D space given the current time
    // this is just an interpolation function, don't make any changes to the object's transform or keyframes here
    getLocalTransform() {
        return this.currentLocalTransform;
    }

    getWorldTransform() {
        if (this.parent) {
            return this.parent.getWorldTransform().times(this.getLocalTransform());
        } else {
            return this.getLocalTransform();
        }
    }

    getLocalTranslation() {
        return this.#currentTranslationMatrix.getTranslation();
    }

    setLocalTranslation(vec3) {
        this.#currentTranslationMatrix.setTranslation(vec3);
    }

    getLocalRotationMatrix() {
        return this.#currentRotationMatrix;
    }

    setLocalRotationMatrix(mat4) {
        this.#currentRotationMatrix = mat4;
    }

    getLocalScale() {
        return this.#currentScaleMatrix.getScale();
    }

    // this should only be called during the set up of a scene
    setInitialTranslation(vec3) {
        this.translationMatrix.setTranslation(vec3);
        this.#currentTranslationMatrix.setTranslation(vec3);
    }

    setInitialRotationMatrix(mat4) {
        this.rotationMatrix = mat4;
        this.#currentRotationMatrix = Mat4.copy(mat4);
    }

    getLinearVelocity() {
        return this.#currentLinearVelocity;
    }

    getAngularVelocity() {
        return this.#currentAngularVelocity;
    }

    setLinearVelocity(vec3) {
        this.#currentLinearVelocity = vec3;
    }
}































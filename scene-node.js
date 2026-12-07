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
    #previousContactSpeed = null;
    #stoppedBouncing = false; // this could be a public property if you wanted an object to start at rest
    #currentAngularVelocity = null;
    #previousAngularSpeed = null;
    #stoppedRolling = false;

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
            animation = null,
            isVisible = true,
            color = new Color({r: 1, g: 0, b: 0, a: 1}),
            isSelectable = true,
            isResponsiveToPhysics = false,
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

        this.animation = animation;

        // let's sort the animation keyframes by t
        this.animation?.keyframes?.sort((a, b) => a.t - b.t);

        this.isVisible = isVisible;
        this.color = color;
        this.isSelectable = isSelectable;
        this.isResponsiveToPhysics = isResponsiveToPhysics;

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
        this.#previousContactSpeed = null;
        this.#stoppedBouncing = false;
        this.#currentAngularVelocity = new Vec3(this.angularVelocity);
        this.#previousAngularSpeed = null;
        this.#stoppedRolling = false;

        for (const child of this.children) {
            child.resetMotionVariables();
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

    updateTransform() {
        this.integrateForward();
        this.animateForward();
        this.detectCollisions();

        for (const child of this.children) {
            child.updateTransform();
        }
    }

    // this is called every frame
    // let's assume that the scene has already been updated before draw is called
    draw() {
        for (const child of this.children) {
            // SceneRoot.draw increments time, this happens once per scene per frame
            // SceneObject.draw passes uniforms to shader and tells webgl to render, this happens once per object per frame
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
        // okay we need to calculate this object's acceleration given the forces acting on it and its mass

        // then update this object's current position and velocity
        // position is stored in this.#currentTranslationMatrix
        // velocity is a vec3 that we need to store in this node in addition to an initial velocity
        // there is also rotation and rotational velocity, which is probably radians per second per axis, so another vec3
        // rotation stored in this.#currentRotationMatrix
        // although it seems like if there is an angular velocity vec3, then it would be easier to update rotation using a quaternion
        // consider making a quaternion class and storing rotation as a quaternion
        // should there be a scale velocity, maybe for like a balloon or explosion, but we don't need that yet

        // let's first calculate acceleration
        // well there is just gravity for now so we know it
        // is there such thing as rotational acceleration? maybe that's torque

        if (!this.isResponsiveToPhysics) return;

        // if (this.#stoppedBouncing) return;

        const deltaTimeMs = this.getSceneRoot().getDeltaTime();

        // if the stopped bouncing flag is true, then we need to set acceleration to 0 since the upward force from the ground cancels out gravity

        let p = this.#currentTranslationMatrix.getTranslation();
        let v = this.#currentLinearVelocity;
        // const a = new Vec3({x: 0, y: -10, z: 0}); // in world units per second
        const a = new Vec3({x: 0, y: this.#stoppedBouncing ? 0 : -10, z: 0});
        const t = deltaTimeMs / 1000; // seconds

        // I think there should be a separate dampening constant for linear and angular velocity
        // I think dampening is supposed to represent both air resistance and surface friction
        // linear velocity is affected I think more by air resistance than surface friction
        // whereas I think rotational velocity is more affected by surface friction than air resistance
        // but I think dampening itself is a just a poor approximation of real physics
        // let d = 0.5; // proportion of velocity retained per second

        // update p first: p' = p + vt + at^2
        p = p.plus(v.times(t)).plus(a.times(t * t));

        // then update v: v' = vd^t + at
        v = v.times(Math.pow(.55, t)).plus(a.times(t));

        this.#currentLinearVelocity = v;
        this.#currentTranslationMatrix.setTranslation(p);

        // we need to also update the rotation of this object based on its angular velocity
        // we also need to update the angular velocity based on the forces (torque?) being applied to the object right now
        // I know that a ball rolling on a surface will come to a stop eventually because of friction from the ground
        // this is a force, I guess it must be acting as a torque in this manner

        // now let's update the current rotation of this object
        // without a quaternion, we need to do a matrix multiplication for each axes
        // we are treating a rotation matrix R as being made from rotation matrices Z * Y * X
        // so the new rotation would be delta Z * delta Y * delta X * R

        // what is delta z?
        // well angular velocity is stored as radians / second, delta time is a fraction of a second, so delta angle is angular z * delta time
        // R = R + vt, where R is rotation and v is a vec3 of angular velocity

        // we can skip this for axes with 0 rotational velo

        // I want to also apply dampening to rotational velocity so it slows down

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
        rotVelo = rotVelo.times(Math.pow(.9, t));
        this.#currentAngularVelocity = rotVelo;

        const currentAngularSpeed = rotVelo.length();

        // when the change in angular velocity gets below a threshold, let's flag that this object has stopped rolling
        if (this.#previousAngularSpeed !== null) {
            let deltaAngularSpeed = Math.abs(currentAngularSpeed - this.#previousAngularSpeed);
            if (deltaAngularSpeed < .0005) {
                this.#stoppedRolling = true;
                this.#currentAngularVelocity = new Vec3;
                if (this.#stoppedBouncing) {
                    this.#currentLinearVelocity = new Vec3;
                }
            }
        }

        this.#previousAngularSpeed = currentAngularSpeed;
    }

    detectCollisions() {
        if (!this.isResponsiveToPhysics) return;

        if (this.#stoppedBouncing && this.#stoppedRolling) return;

        // I am going to generalize the following code for any flat surface by first transforming the projectile into the surface's coordinate system
        // in which we can assume that the surface normal is 0, 1, 0
        // what are the various inputs to the function we are going to make?
        // we need to reflect the projectile's linear velocity about the surface normal
        // that means we will need to map the linear velocity to surface space
        // and we also need to map the angular velocity to surface space which might be more confusing, I'm not sure if that's a straightforward mapping
        // I think it's a straightforward mapping, just treat it as a vector
        // okay this shouldn't be too hard
        // now where to put that code
        // let's just do it right here

        // now we need to check collision against the ground and 4 walls
        // don't try to optimize this yet
        // get the logic right then optimize, should be easy to optimize with an easy geographic test

        // okay call intersectPlane for the 4 walls and the ground
        // what do we do if this object intersects multiple planes?
        // I don't know yet, let's wait until we see that in action

        // okay let's see if this works
        // haha okay total failure
        // balls start tweaking when they hit a wall
        // linear velo going way too fast
        // it looks like objects are all flying back to the origin really fast
        // let's use 1 ball and slow it down

        for (const plane of [...this.getSceneRoot().getWalls().walls(), this.getSceneRoot().getGround()]) {
            const {
                intersects,
                newLinearVelocity,
                newPos
            } = this.intersectPlane(plane);

            if (intersects) {

                // const contactSpeed = this.#currentLinearVelocity.length();
                //
                // // prevent an infinite vibration by detecting that the object's speed curve has flattened
                // if (this.#previousContactSpeed !== null) {
                //     if (contactSpeed > this.#previousContactSpeed) {
                //         // declare that this object is at rest
                //         // let's be more precise here
                //         // let's have the flag say be "stopped bouncing", and only set the linear velocity y part to 0
                //         this.#stoppedBouncing = true;
                //         this.#currentLinearVelocity.y = 0;
                //     }
                // }
                //
                // this.#previousContactSpeed = contactSpeed;


                // set velo and pos, they are in local space
                this.#currentLinearVelocity = newLinearVelocity;
                this.#currentTranslationMatrix.setTranslation(newPos);


                // I'm going to deduct some rotational velocity from our ball when it hits something because I think that's what happens in real life
                // one problem with this strategy is that this dampening accelerates near the end because the bounce frequency increases at the end
                // we could apply some curve to this dampening to prevent that, based on the speed or height
                this.#currentAngularVelocity = this.#currentAngularVelocity.times(0.75);
                // let's also deduct a bit from linear velo
                this.#currentLinearVelocity = this.#currentLinearVelocity.times(0.95);


                // gonna break the loop for now if we intersect, this may not be the right behavior
                break;
            }
        }


        // const ground = this.getSceneRoot().getGround();
        // if there is no ground, objects will fall forever
        // if (ground) {
        //     const {
        //         intersects,
        //         yPos
        //     } = this.intersectGround(ground);
        //
        //     if (intersects) {
        //
        //         const contactSpeed = this.#currentLinearVelocity.length();
        //
        //         // prevent an infinite vibration by detecting that the object's speed curve has flattened
        //         if (this.#previousContactSpeed !== null) {
        //             if (contactSpeed > this.#previousContactSpeed) {
        //                 // declare that this object is at rest
        //                 // let's be more precise here
        //                 // let's have the flag say be "stopped bouncing", and only set the linear velocity y part to 0
        //                 this.#stoppedBouncing = true;
        //                 this.#currentLinearVelocity.y = 0;
        //             }
        //         }
        //
        //         this.#previousContactSpeed = contactSpeed;
        //
        //         // reflect about the surface normal, which for now is just pointing up since the ground has no rotation
        //         this.#currentLinearVelocity = Vec3.reflect(this.#currentLinearVelocity, Vec3.up);
        //
        //         // we could say that +2pi rad/sec about x axis (1 rotation/sec) adds +1 world unit / sec to linear velocity z
        //         let xRotToZLinear = this.#currentAngularVelocity.x / (2 * Math.PI);
        //         let zRotToXLinear = -this.#currentAngularVelocity.z / (2 * Math.PI);
        //
        //         this.#currentLinearVelocity.x += zRotToXLinear;
        //         this.#currentLinearVelocity.z += xRotToZLinear;
        //
        //         this.#currentTranslationMatrix.setTranslation({y: yPos});
        //     }
        // }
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
}































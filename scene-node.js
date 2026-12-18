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

    // variables for caching matrices
    // I think we need to separate variables for the local transform cache
    // one is for this.getLocalTransform() and the other is for this.getWorldTransform()
    // let's namespace these variables to be explicit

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
        this.setLocalTranslationMatrix(Mat4.copy(translationMatrix));
        this.setLocalRotationMatrix(Mat4.copy(rotationMatrix));
        this.setLocalScaleMatrix(Mat4.copy(scaleMatrix));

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

        this.setLocalTranslationMatrix(Mat4.copy(this.translationMatrix));
        this.setLocalRotationMatrix(Mat4.copy(this.rotationMatrix));
        this.setLocalScaleMatrix(Mat4.copy(this.scaleMatrix));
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
    isJoint() {return false;}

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
        this.setLocalTranslation(p);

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
        this.setLocalRotationMatrix(rot);

        // let's apply some dampening to angular velocity here
        // need to reduce rotVelo by d
        // v' = vd^t
        // const angularDampening = 0.9;
        rotVelo = rotVelo.times(Math.pow(this.#currentAngularDampening, t));
        this.#currentAngularVelocity = rotVelo;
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
                this.setLocalTranslation(newPos);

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
                    this.setLocalTranslation(newPos);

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
        this.setLocalTranslationMatrix(currentTransform.getTranslationMatrix());
        this.setLocalRotationMatrix(currentTransform.getRotationMatrix());
        this.setLocalScaleMatrix(currentTransform.getScaleMatrix());
    }

    // let's think about optimizing the following two functions
    // the goal is to reduce the number of matrix multiplications per frame
    // we could cache the result of getLocalTransform, adding a boolean flag that we set when this.#currentTranslationMatrix, this.#currentRotationMatrix, or this.#currentScaleMatrix changes
    // if the function is called and all the flags are unset, we return the cached matrix from the previous call
    // furthermore, we don't need the two multiplications to be done in one line
    // if only the translation was changing every frame, the rotation and scale matrices could be premultiplied and that value cached from frame to frame
    // likewise if only scale is changing, the translation and rotation matrices could be premultiplied and cached

    // and then looking at these multiplications, I don't think it's necessary to do full multiplication if we're keeping the matrices separate
    // for example, multiplying a translation matrix by a rotation matrix simply builds a matrix with the rotation from the rotation matrix and the translation from the translation matrix, nothing about the numbers actually changes, the values are just taken from both matrices
    // and we know how a scale matrix works, it multiplies the basis vectors
    // so doing rotation matrix times scale matrix just scales the basis vectors
    // and so if you first did rotation * scale then did translation * (rot * scale), there is really no crazy work going on, the translation values just get stuck into the translation column of the final matrix, they are not affected by the rotation and scale which together make up the basis vector columns
    // so we don't need to be doing matrix multiplication at all here, it does a lot of extra work for nothing
    // we can just return a matrix made from the three matrices
    // the only real work happening is the multiplications when scaling the basis vectors, that is 9 multiplications
    // that can be avoided as I said by caching the previous rotation and scale and seeing if either changed
    // and that can be done on a per axis basis
    // the translation isn't being multiplied so it doesn't as much matter if we cache it
    // caching translation would be an improvement if we avoid allocating new memory in this function, which we could do

    // that is another point of discussion, we are allocating a lot of memory that doesn't need to be allocated every time we make a new Vec3 or Mat4
    // getLocalTransform doesn't need to allocate any memory at all, it can be done in place on one Mat4 that carries over from the previous frame
    // another thing: in Mat4 we store the matrix cells as an array of arrays and then SceneObject.draw calls Mat4.toArray which allocates a Float32Array
    // this is not needed, we could just allocate one Float32Array in column major order and update it
    // many of the operations in Mat4 can be optimized by not allocating and memory and doing ops in place

    // let's start by updating getLocalTransform to not do full matrix multiplication and then profile and see how much of a difference that makes
    // wow that made a huge difference, more than I was expecting
    // fps now averaging 78 from 28 before

    // these two variables are only to be used as a cache for this.getLocalTransform()
    #glt_cache = {
        localTransformChanged: true,
        localTransform: null,
    };
    #invalidate_glt_cache() {
        this.#glt_cache.localTransformChanged = true;
    }

    // this function is now immutable, meaning that if the result of this function is going to be different than the last time it was called, we must return a new object refrence, rather than modifying the previous object reference in place
    getLocalTransform() {
        // let's make use of a cache
        // we have this.#localTransformChanged and this.#cachedLocalTransform to work with

        if (!this.#glt_cache.localTransformChanged && this.#glt_cache.localTransform) {
            return this.#glt_cache.localTransform;
        } else {
            const t = this.#currentTranslationMatrix.m;
            const r = this.#currentRotationMatrix.m;
            const s = this.#currentScaleMatrix.m;

            // recalculate local transform and cache the result
            this.#glt_cache.localTransform = new Mat4({m: [
                [r[0][0] * s[0][0], r[0][1] * s[1][1], r[0][2] * s[2][2], t[0][3]],
                [r[1][0] * s[0][0], r[1][1] * s[1][1], r[1][2] * s[2][2], t[1][3]],
                [r[2][0] * s[0][0], r[2][1] * s[1][1], r[2][2] * s[2][2], t[2][3]],
                [0, 0, 0, 1]
            ]});

            // warning: maybe don't set this to false here as we need to check it in getWorldTransform
            this.#glt_cache.localTransformChanged = false;

            return this.#glt_cache.localTransform;
        }
    }

    // caching the above transform is important, but what is more important I think is caching the below transform
    // the reason is because each child node needs the parent's world transform to calculate its world transform
    // so if there is a node A with 10 children and we weren't doing any caching, then node A's world transform matrix will end up getting calculated 11+ times, completely redundantly, once for itself and once for each child, and in fact once for each entity in the node's entire subtree, per frame, so way way too much work is happening here
    // and the work itself is multiplying the ancestor world transforms, which themselves should be cached
    // so all in all I think the current implementation of this function is highly inefficient and leads to an explosion of matrix multiplication the deeper and broader the scene graph tree is
    // so we absolutely need to cache the matrix resulting from this function
    // which leads to the question of how and when do we break the cache to trigger a recalculation
    // well there are two operands to the below function, the parent world transform and this node's local transform
    // if either one is modified then the cache should be broken and this function recalculated
    // a parent world transform is defined recursively meaning that any ancestor node whose local translation changes should cause its world transform cache to be invalidated, which will cause the world transform cache of all children to be invalidated, cascading down its subtree
    // this means that it is more expensive to transform nodes closer to the root than to leaves, which makes sense

    // we should probably centralize where the local transform can be modified to facilitate setting a flag invalidating the cache
    // there aren't many places where the local transform is updated, but we should make sure it happens through the same function

    // okay now we have a flag, this.#localTransformChanged
    // let's make use of it in getLocalTransform() and see what impact that makes on performance
    // I expect a very modest impact, we won't see major gains until we cache world transform
    // I see no difference, to be expected, the profile results showed all the work happening in getWorldTransform not getLocalTransform

    // now we need to figure out how to cache the world transform
    // the goal is to prevent doing a matrix multiplication
    // we need to know basically ahead of time if doing the multiplication is going to give us the same result as the last time we did it

    // these three variables are only to be used as a cache for this.getWorldTransform()
    // let's namespace this to be explicit
    #gwt_cache = {
        parentWorldTransform: null,
        localTransform: null,
        worldTransform: null
    };

    // I think this should work now, let's test it out and profile it
    // there should be a massive performance gain since we aren't doing any motion in the stick figure scene which we've been profiling
    // awesome, just as I expected this fixed everything, back to 144 fps

    // this function is also now immutable, meaning that if result it's going to compute is different from the previous time it was called, this function will return a new object reference rather than mutating the previous object in place
    getWorldTransform() {
        // okay I have an idea and it's simpler and actually makes more sense
        // all we have to do is cache a reference to the previous this.parent.getWorldTransform(), then call it again and check that the reference didn't change
        // this is a real recursive algorithm and it only relies on getLocalTransform() being an immutable function, meaning that it if its value changes it will return a new Mat4 reference, and if it doesn't change it will return the same Mat4 reference as the last time it was accessed.
        // we need to do this for both parent.getWorldTransform and this.getLocalTransform because either one changing means we need to remultiply
        // and then if we remultiply, that will automatically break the cache of any child node because the child node will be comparing its cached parent world Mat4 with the new one it will receive that we just calculated

        const currentParentWorldTransform = this.parent ? this.parent.getWorldTransform() : null;
        const currentLocalTransform = this.getLocalTransform();

        // compare current and cached parent world and local matrices by reference
        // if either reference changed, then we need to do matrix multiplication and update the cache
        if (this.#gwt_cache.parentWorldTransform === currentParentWorldTransform &&
            this.#gwt_cache.localTransform === currentLocalTransform &&
            this.#gwt_cache.worldTransform) {
            return this.#gwt_cache.worldTransform;
        } else {
            this.#gwt_cache.parentWorldTransform = currentParentWorldTransform;
            this.#gwt_cache.localTransform = currentLocalTransform;
            this.#gwt_cache.worldTransform = this.parent ? currentParentWorldTransform.times(currentLocalTransform) : currentLocalTransform;
            return this.#gwt_cache.worldTransform;
        }
    }

    getLocalTranslation() {
        return this.#currentTranslationMatrix.getTranslation();
    }

    // funnel all updates to this.#currentTranslationMatrix through the following two functions so we can invalidate cache

    setLocalTranslation(vec3) {
        this.#invalidate_glt_cache();
        this.#currentTranslationMatrix.setTranslation(vec3);
    }

    setLocalTranslationMatrix(mat4) {
        this.#invalidate_glt_cache();
        this.#currentTranslationMatrix = mat4;
    }

    getLocalRotationMatrix() {
        return this.#currentRotationMatrix;
    }

    // funnel all updates to this.#currentRotationMatrix through here so we can invalidate cache
    setLocalRotationMatrix(mat4) {
        this.#invalidate_glt_cache();
        this.#currentRotationMatrix = mat4;
    }

    getLocalScale() {
        return this.#currentScaleMatrix.getScale();
    }

    // funnel all local scale changes through here
    setLocalScaleMatrix(mat4) {
        this.#invalidate_glt_cache();
        this.#currentScaleMatrix = mat4;
    }

    // this should only be called during the set up of a scene
    setInitialTranslation(vec3) {
        this.translationMatrix.setTranslation(vec3);
        this.setLocalTranslation(vec3);
    }

    setInitialRotationMatrix(mat4) {
        this.rotationMatrix = mat4;
        this.setLocalRotationMatrix(Mat4.copy(mat4));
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































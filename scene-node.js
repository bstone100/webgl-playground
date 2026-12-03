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
    #parent = null;

    constructor(props = {}) {
        const {
            name = "",
            description = "",
            notes = "",
            translationMatrix = new Mat4,
            rotationMatrix = new Mat4,
            scaleMatrix = new Mat4,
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

        this.translationMatrix = translationMatrix;
        this.rotationMatrix = rotationMatrix;
        this.scaleMatrix = scaleMatrix;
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

    getSubtreeAABB() {
        // find min and max of this object's aabb and the bounding aabb of each child

        let min = Point3.infinity;
        let max = Point3.negativeInfinity;
        let isNull = true;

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

    // this is called every frame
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


    get defaultLocalTransform() {
        return this.translationMatrix.times(this.rotationMatrix).times(this.scaleMatrix);
    }

    // note: could return a Promise that fulfills when the animation finishes
    doSingleAnimation(animation) {
        if (!animation) return;
        animation?.keyframes.sort((a, b) => a.t - b.t);

        // if we were in the middle of a single shot animation we need to end it right now and apply the retain policy
        if (this.#singleShotAnimation && this.#singleShotAnimation.retain) {
            const localTransform = this.getLocalTransform();

            this.translationMatrix = localTransform.getTranslationMatrix();
            this.rotationMatrix = localTransform.getRotationMatrix();
            this.scaleMatrix = localTransform.getScaleMatrix();
        }

        // now we can just swap the reference to point to the new single shot animation
        // in effect, we're changing the target of the previous animation mid flight and adding more time

        this.#singleShotAnimation = {
            ...animation,
            iterations: 1,
            startTime: performance.now()
        };
    }

    // this function determines where this node is in 3D space given the current time
    // this is just an interpolation function, don't make any changes to the object's transform or keyframes here
    getLocalTransform(settings = {}) {
        const {
            checkCollision = false
        } = settings;

        // pick between this.animation and this.#singleShotAnimation

        // now that we're introducing physics, this function is going to get more complicated and it could be split into multiple functions
        // but for now I'm just going to add to this function

        // for now, an object can either have an animation, or it can be responsive to physics
        // and for now, the only force in our simulation will be gravity
        // if there is an animation, we'll give that precedence over physics

        const animation = this.#singleShotAnimation ?? this.animation;

        if (!animation && !this.isResponsiveToPhysics) {
            return this.defaultLocalTransform;
        }

        if (!animation && this.isResponsiveToPhysics) {
            if (!this.getSceneRoot().isStarted()) {
                return this.defaultLocalTransform;
            }

            // handle physics here

            // okay let's implement gravity

            // for now, gravity is the only force acting on our objects
            // f = m * g, g = 10 m/s^2, f = m * a, a = g = 10
            // acceleration is constant: it's vec3(0, -10, 0)

            // since we're keeping track of elapsed time, and we know acceleration is constant the whole time,
            // we can calculate position at any elapsed time using the start position and velocity (0)

            // p = p0 + v0 * t + 1/2 * a * t^2

            // alright let's list what we have and what we still need
            // our spheres fall due to gravity and they stop when they come into contact with the ground
            // now we need the spheres to bounce back up
            // I'm not certain of the physics so I'm going to just do my best to simulate it
            // I want to keep position as a function of time
            // okay so what happens when the ball hits the ground
            // there is a short period of time where the ball compresses down like a spring
            // during this time the y position is known, let's just say 0, but the velocity doesn't gradually change
            // the velocity flips directions as soon as the ball is done compressing
            // so if the contact was at t = 4, then let's say that starting at t = 4, p0 is 0, v0 is the opposite of what it was at contact, and a is still gravity

            // during the initial drop: p = p0 + 0.5*-10*t*t, v = -10t
            // find the time when the first contact occurs: contact yPos = p0 + -5*t*t
            // use that time to find what the velocity is at that time
            // then when time is after the first contact, we use a new equation where p0 = contact yPos, and v0 is the initial contact velocity flipped

            // okay let's code that all up
            // so we need to know in advance what the contact pos is
            // let's calculate that here


            if (checkCollision) {
                const ground = this.getSceneRoot().getGround();
                // if there is no ground, objects will fall forever
                if (ground) {
                    // check intersection
                    const {
                        intersects,
                        yPos
                    } = this.intersectGround(ground);

                    // I'm starting to see that this is a bad approach to use elapsed time instead of integrating time
                    // you know what I'm going to make a branch here, ditch keyframe animation, and just use physics

                    if (intersects) {
                        const position = this.translationMatrix.getTranslation();
                        position.y = yPos;
                        const T = Mat4.translate(position);

                        return T.times(this.rotationMatrix).times(this.scaleMatrix);
                    }
                }
            }

            const p0 = this.translationMatrix.getTranslation();
            const a = new Vec3({x: 0, y: -10, z: 0});
            const t = this.getSceneRoot().getTimeElapsed() / 1000; // convert from ms to s

            const position = p0.plus(a.times(0.5 * t * t));

            const T = Mat4.translate(position);

            return T.times(this.rotationMatrix).times(this.scaleMatrix);
        }

        // give defaults to unset properties
        const {
            delay = 0,
            duration = 3000,
            unit = "ms",
            iterations = 1,
            retain = true,
            easing = {type: "linear"},
            keyframes = [],
            direction = "forward",
            path = "linear"
        } = animation;

        // no keyframes return early
        if (keyframes.length === 0) {
            return this.defaultLocalTransform;
        }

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
            // now for all other objects, we need to respect the scene's state
            if (!this.getSceneRoot().isStarted()) {
                return this.defaultLocalTransform;
            }
            // getTimeElapsed() is the special "t" value that can be paused and scrubbed
            if (animation === this.#singleShotAnimation) {
                timeElapsedMs = this.getSceneRoot().getTimeElapsed() - (animation.startTime - this.getSceneRoot().getStartTime());
            } else {
                timeElapsedMs = this.getSceneRoot().getTimeElapsed();
            }
        }

        timeElapsedMs -= delayMs;

        // we're in the delay period, return early
        if (timeElapsedMs < 0) {
            return this.defaultLocalTransform;
        }

        const durationMs = unit === "ms" ? duration : duration * 1000;

        const iteration = Math.floor(timeElapsedMs / durationMs);

        // animation has just finished, apply the retain policy
        if (iteration >= iterations && iterations !== "infinite") {

            // set the object's transform to the last keyframe that played
            if (retain) {
                let kf;
                if (direction === "forward") kf = keyframes.at(-1);
                if (direction === "reverse") kf = keyframes[0];
                if (direction === "alternate" && iterations % 2 === 1) kf = keyframes.at(-1);
                if (direction === "alternate" && iterations % 2 === 0) kf = keyframes[0];

                if (kf.translationMatrix) this.translationMatrix = kf.translationMatrix;
                if (kf.rotationMatrix) this.rotationMatrix = kf.rotationMatrix;
                if (kf.scaleMatrix) this.scaleMatrix = kf.scaleMatrix;
            }

            // if this was a single shot animation we should remove the reference
            // the flag is only needed for this.animation because we want to retain the property after it is finished

            if (animation === this.#singleShotAnimation) {
                this.#singleShotAnimation = null;
            }

            return this.defaultLocalTransform;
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
            translationMatrix: T1 = this.translationMatrix,
            rotationMatrix: R1 = this.rotationMatrix,
            scaleMatrix: S1 = this.scaleMatrix
        } = kf1;

        const {
            translationMatrix: T2 = this.translationMatrix,
            rotationMatrix: R2 = this.rotationMatrix,
            scaleMatrix: S2 = this.scaleMatrix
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
        return lerpTransform(kf1Transform, kf2Transform, tKeyframe, path);
    }

    getWorldTransform(settings) {
        if (this.parent) {
            return this.parent.getWorldTransform(settings).times(this.getLocalTransform(settings));
        } else {
            return this.getLocalTransform(settings);
        }
    }
}































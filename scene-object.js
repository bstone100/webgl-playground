import {SceneNode} from "./scene-node.js";
import {Color} from "./math/color.js";
import {Point3} from "./math/point3.js";
import {AABB} from "./math/aabb.js";
import {maxPoint, minPoint} from "./math/utils.js";

const phongVertexGLSL = await fetch("./materials/phong.vert.glsl").then(res => res.text());
const phongFragmentGLSL = await fetch("./materials/phong.frag.glsl").then(res => res.text());
const lineVertexGLSL = await fetch("./materials/line.vert.glsl").then(res => res.text());
const lineFragmentGLSL = await fetch("./materials/line.frag.glsl").then(res => res.text());

// a SceneObject has geometry
export class SceneObject extends SceneNode {
    #vertexBuffer;
    #normalBuffer;
    #indexBuffer;
    #shaderProgram;

    constructor(props, gl) {
        super(props);

        const {
            material = "phong", // or "line" (for now),
        } = props;

        this.gl = gl; // store reference because it's needed for drawing
        this.material = material;
    }

    isSceneObject() {
        return true;
    }

    setUp() {
        const vertexGLSL = this.material === "line" ? lineVertexGLSL : phongVertexGLSL;
        const fragmentGLSL = this.material === "line" ? lineFragmentGLSL : phongFragmentGLSL;

        // make vertex shader
        const vertexShader = this.gl.createShader(this.gl.VERTEX_SHADER);
        this.gl.shaderSource(vertexShader, vertexGLSL);
        this.gl.compileShader(vertexShader);

        if (!this.gl.getShaderParameter(vertexShader, this.gl.COMPILE_STATUS)) {
            alert("vertex shader compilation error: " + this.gl.getShaderInfoLog(vertexShader));
        }

        // make fragment shader
        const fragmentShader = this.gl.createShader(this.gl.FRAGMENT_SHADER);
        this.gl.shaderSource(fragmentShader, fragmentGLSL);
        this.gl.compileShader(fragmentShader);

        if (!this.gl.getShaderParameter(fragmentShader, this.gl.COMPILE_STATUS)) {
            alert("fragment shader compilation error: " + this.gl.getShaderInfoLog(fragmentShader));
        }

        // make program
        this.#shaderProgram = this.gl.createProgram();
        this.gl.attachShader(this.#shaderProgram, vertexShader);
        this.gl.attachShader(this.#shaderProgram, fragmentShader);
        this.gl.linkProgram(this.#shaderProgram);

        if (!this.gl.getProgramParameter(this.#shaderProgram, this.gl.LINK_STATUS)) {
            alert("shader linking error: " + this.gl.getProgramInfoLog(this.#shaderProgram));
        }

        // the following are buffers in GPU memory

        this.#vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.#vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.vertices), this.gl.STATIC_DRAW);

        if (this.material === "phong") {
            this.#normalBuffer = this.gl.createBuffer();
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.#normalBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.normals), this.gl.STATIC_DRAW);
        }

        this.#indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.#indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.indices), this.gl.STATIC_DRAW);
    }

    draw() {
        if (!this.isVisible) return;

        // bind attributes here

        // this code links the vertex buffer on the GPU to the correct attribute in the vertex shader
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.#vertexBuffer);
        const posAttribLocation = this.gl.getAttribLocation(this.#shaderProgram, "a_position");
        this.gl.vertexAttribPointer(posAttribLocation, 3, this.gl.FLOAT, false, 0, 0);
        this.gl.enableVertexAttribArray(posAttribLocation);

        // also link the normal buffer to an attribute
        if (this.material === "phong") {
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.#normalBuffer);
            const normalAttribLocation = this.gl.getAttribLocation(this.#shaderProgram, "a_normal");
            this.gl.vertexAttribPointer(normalAttribLocation, 3, this.gl.FLOAT, false, 0, 0);
            this.gl.enableVertexAttribArray(normalAttribLocation);
        }

        // this tells the gpu to pull indices from our index buffer
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.#indexBuffer);

        this.gl.useProgram(this.#shaderProgram);

        // set uniforms here

        // lights only need to be passed for phong shading

        if (this.material === "phong") {
            const pointLights = this.getSceneRoot().getPointLights();
            const spotLights = this.getSceneRoot().getSpotLights();

            const maxLights = 10;
            // just grab the first 10
            const spotLightCount = Math.min(spotLights.length, maxLights);
            const pointLightCount = Math.min(pointLights.length, maxLights);

            this.gl.uniform1i(
                this.gl.getUniformLocation(this.#shaderProgram, "u_spotLightCount"),
                spotLightCount
            );

            // to fill a uniform that is an array of a struct we need to do it one property at a time
            for (let i = 0; i < spotLightCount; i++) {
                const spotLight = spotLights[i];
                this.gl.uniformMatrix4fv(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_spotLights[${i}].worldTransform`),
                    false,
                    spotLight.getWorldTransform().toArray()
                );
                this.gl.uniform4fv(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_spotLights[${i}].color`),
                    spotLight.color.toArray()
                );
                this.gl.uniform1f(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_spotLights[${i}].innerCutoffAngle`),
                    spotLight.innerCutoffAngleDegrees
                );
                this.gl.uniform1f(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_spotLights[${i}].outerCutoffAngle`),
                    spotLight.outerCutoffAngleDegrees
                );
            }

            // now pack the point lights

            this.gl.uniform1i(
                this.gl.getUniformLocation(this.#shaderProgram, "u_pointLightCount"),
                pointLightCount
            );

            for (let i = 0; i < pointLightCount; i++) {
                const pointLight = pointLights[i];
                this.gl.uniformMatrix4fv(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_pointLights[${i}].worldTransform`),
                    false,
                    pointLight.getWorldTransform().toArray()
                );
                this.gl.uniform4fv(
                    this.gl.getUniformLocation(this.#shaderProgram, `u_pointLights[${i}].color`),
                    pointLight.color.toArray()
                );
            }

            // pass an ambient light color (just handling one for now)
            const ambientLightColor = this.getSceneRoot().getAmbientLights()[0].color;
            this.gl.uniform4fv(
                this.gl.getUniformLocation(this.#shaderProgram, "u_ambientLightColor"),
                ambientLightColor.toArray()
            );
        }

        // let's now pass the view matrix in as a uniform
        // the view matrix is the inverse of the camera's transform matrix
        // let's assume the scene has a camera
        // there might be multiple cameras but one of them will be considered active
        // there might also be no cameras in which case we'll need to make one
        const camera = this.getSceneRoot().getActiveCamera();
        const cameraWorldTransform = camera.getWorldTransform();
        const viewMatrix = cameraWorldTransform.toInverse();

        this.gl.uniformMatrix4fv(
            this.gl.getUniformLocation(this.#shaderProgram, "u_viewMatrix"),
            false,
            viewMatrix.toArray()
        );

        // we also should pass the camera's transform since it's needed to calculate the specular
        if (this.material === "phong") {
            this.gl.uniformMatrix4fv(
                this.gl.getUniformLocation(this.#shaderProgram, "u_cameraWorldTransform"),
                false,
                cameraWorldTransform.toArray()
            );
        }

        // also pass in the projection matrix
        const aspectRatio = this.gl.canvas.width / this.gl.canvas.height;
        this.gl.uniformMatrix4fv(
            this.gl.getUniformLocation(this.#shaderProgram, "u_projectionMatrix"),
            false,
            camera.getPerspective(aspectRatio).toArray()
        );

        // let's pass an object color uniform

        const colorUniformLocation = this.gl.getUniformLocation(this.#shaderProgram, "u_objectColor");
        this.gl.uniform4fv(colorUniformLocation, this.color.toArray());

        // let's pass this object's transform matrix
        // this is the one place where we will pass the collision test flag
        this.gl.uniformMatrix4fv(
            this.gl.getUniformLocation(this.#shaderProgram, "u_objectWorldTransform"),
            false,
            this.getWorldTransform({checkCollision: true}).toArray()
        );

        // now finally draw
        // the count is the number of indices, unsigned short is the type of the indices (Uint16)
        // this varies by shape, needs to come from the sub class

        if (this.material === "phong") {
            this.gl.drawElements(this.gl.TRIANGLES, this.indicesCount, this.gl.UNSIGNED_SHORT, 0);
        } else if (this.material  === "line") {
            this.gl.drawElements(this.gl.LINES, this.indicesCount, this.gl.UNSIGNED_SHORT, 0);
        }

        // draw children
        super.draw();
    }

    // note: this should be cached and only recomputed if the vertices change
    // also can be overloaded and simplified for primitives
    getLocalAABB() {
        return AABB.from(this.vertices);
    }

    getWorldAABB() {
        // WARNING: we cannot call getWorldAABB from within getLocalTransform
        // the problem is that we need to use world aabbs to perform collision detection
        // to be specific, this is the circlular issue:
        // if we are going to make getLocalTransform use an elapsed time t value instead of a delta, then
        // blah blah blah
        // I think we will have to have it be a flag passed to getLocalTransform specifying if we want to perform a collision check or not
        // if we are doing a collision check at some time t, we will need to know where the object would be at time t had we not done a collision check
        // so I think the default of getWorldTransform and getLocalTransform is to not check for collision
        // and so we will need to specifically call it with the flag once per frame, in SceneObject.draw
        // this raises the question, if for the collision of object A with object B, we use the position of A had there been no collision check, we would also need to use in the check the position of B had there been no collision check, but I think adding a collision flag solves this issue
        // because during a collision check, when we query the world aabb of both objects, it will be the aabb had the objects both been allowed to advance forward

        let aabb = this.getLocalAABB();
        let localToWorld = this.getWorldTransform();

        // need to get all 8 vertices of local aabb into world space, then pass the 8 transformed vertices to AABB.from

        const worldVertices = [];
        for (const vertex of aabb.getVertices()) {
            worldVertices.push(localToWorld.times(vertex));
        }

        return AABB.from(worldVertices);
    }

    // compare the world AABBs of the two objects
    // this is of course not a great intersection test, but it is a starting point
    // we could return useful information from this function so that it doesn't need to be recalculated
    // namely at what world y position does the intersection occur, and where does that place the
    // I'm changing this function to make it specific to ground, which means we're less stringent for Y intersection
    intersectGround(ground) {
        const thisAABB = this.getWorldAABB();
        const groundAABB = ground.getWorldAABB();

        // do we need to only apply the translation part to the center?
        // yes I think so because the aabb center is not equal to the object center, so applying rotation and scale will incorrectly move the aabb center
        // okay no this was wrong, the world aabb centers are already in the correct position
        // const thisAABBCenterWorld = thisAABB.center.plus(this.getWorldTransform().getTranslation());
        // const otherAABBCenterWorld = otherAABB.center.plus(otherObject.getWorldTransform().getTranslation());

        // find the vector between the two centers
        const distance = thisAABB.center.minus(groundAABB.center);

        // now check for overlap on each axis
        // there needs to be overlap on all 3 axes for this to be true

        const xIntersects = Math.abs(distance.x) < thisAABB.width / 2 + groundAABB.width / 2;
        // const yIntersects = Math.abs(distance.y) < thisAABB.height / 2 + groundAABB.height / 2;
        const yIntersects = thisAABB.bottom <= groundAABB.top;
        const zIntersects = Math.abs(distance.z) < thisAABB.depth / 2 + groundAABB.depth / 2;

        // return xIntersects && yIntersects && zIntersects;

        // while we're here I want to also calculate where we should place this object, assuming this object is falling on top of the other object

        // that would be otherAABB.top + thisAABB.height / 2
        // I'm doing this so that these world AABBs don't need to be recalculated

        let ret = {
            intersects: xIntersects && yIntersects && zIntersects,
            yPos: groundAABB.top + thisAABB.height / 2
        }

        if (ret.intersects) {
            console.log(ret)
        }

        if (yIntersects && (!xIntersects || !zIntersects)) {
            console.log(ret);
        }

        return {
            intersects: xIntersects && yIntersects && zIntersects,
            yPos: groundAABB.top + thisAABB.height / 2
        }
    }
}


















import {SceneNode} from "./scene-node.js";
import {Color} from "./math/color.js";
import {Point3} from "./math/point3.js";
import {AABB} from "./math/aabb.js";
import {maxPoint, minPoint} from "./math/utils.js";

const phongVertexGLSL = await fetch("./materials/phong.vert.glsl").then(res => res.text());
const phongFragmentGLSL = await fetch("./materials/phong.frag.glsl").then(res => res.text());
const lineVertexGLSL = await fetch("./materials/line.vert.glsl").then(res => res.text());
const lineFragmentGLSL = await fetch("./materials/line.frag.glsl").then(res => res.text());

let maxTime = 0;

// a SceneObject has geometry
export class SceneObject extends SceneNode {
    #vertexBuffer;
    #normalBuffer;
    #indexBuffer;
    #shaderProgram;
    #texture;

    constructor(props, gl) {
        super(props);

        const {
            material = "phong", // or "line" (for now),
            texture = "",
        } = props;

        this.gl = gl; // store reference because it's needed for drawing
        this.material = material;
        this.texture = texture;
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

        // we need to load our textures elsewhere
        // so I think the idea is that textures and shader programs should be built just once and then maybe set as active during the draw call
        if (this.texture !== "") {
            const image = document.getElementById(this.texture);
            this.#texture = this.gl.createTexture();
            this.gl.bindTexture(this.gl.TEXTURE_2D, this.#texture);
            this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, image);
            this.gl.generateMipmap(this.gl.TEXTURE_2D);
        }
    }

    draw() {
        if (!this.isVisible) return;

        const then = performance.now();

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

        // I think perhaps we should bind our texture here as well
        // yup that did the trick
        this.gl.bindTexture(this.gl.TEXTURE_2D, this.#texture);

        this.gl.useProgram(this.#shaderProgram);

        // set uniforms here

        // insert a flag saying if a texture was passed
        this.gl.uniform1i(
            this.gl.getUniformLocation(this.#shaderProgram, "u_useTexture"),
            this.texture === "" ? 0 : 1
        );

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
        this.gl.uniformMatrix4fv(
            this.gl.getUniformLocation(this.#shaderProgram, "u_objectWorldTransform"),
            false,
            this.getWorldTransform().toArray()
        );

        // now finally draw
        // the count is the number of indices, unsigned short is the type of the indices (Uint16)
        // this varies by shape, needs to come from the sub class

        if (this.material === "phong") {
            this.gl.drawElements(this.gl.TRIANGLES, this.indicesCount, this.gl.UNSIGNED_SHORT, 0);
        } else if (this.material  === "line") {
            this.gl.drawElements(this.gl.LINES, this.indicesCount, this.gl.UNSIGNED_SHORT, 0);
        }

        const now = performance.now();
        const delta = now - then;
        if (delta > maxTime) {
            maxTime = delta;
            // console.log(maxTime);
        }

        // draw children
        super.draw();
    }

    // note: this should be cached and only recomputed if the vertices change
    // also can be overloaded and simplified for primitives
    getLocalAABB() {
        return AABB.from(this.vertices);
    }

    // note: this box contains the world-transformed local aabb
    // but this is actually not the smallest aabb that can fit around the world tranformed object
    // there is a smaller box which you would get by first putting every mesh vertex in world space and then taking the aabb
    // I wonder if there is a way to have the vertex shader compute the world vertices in parallel and then get that data back into the cpu
    // yes you can, see: https://developer.mozilla.org/en-US/docs/Web/API/WebGLTransformFeedback
    // but anyways we don't need to do that for primitive shapes
    // let me make another function that properly gets the world aabb
    // no actually that doesn't make any sense I was right the first time
    // the sphere is a special case where for intersection we want to use the local AABB translated with no rotation
    getWorldAABB() {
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
    intersectGround(ground) {
        const thisAABB = this.getWorldAABB();
        const groundAABB = ground.getWorldAABB();

        // find the vector between the two centers
        const distance = thisAABB.center.minus(groundAABB.center);

        // now check for overlap on each axis

        const xIntersects = Math.abs(distance.x) < thisAABB.width / 2 + groundAABB.width / 2;
        // const yIntersects = Math.abs(distance.y) < thisAABB.height / 2 + groundAABB.height / 2;
        const yIntersects = thisAABB.bottom < groundAABB.top;
        const zIntersects = Math.abs(distance.z) < thisAABB.depth / 2 + groundAABB.depth / 2;

        // while we're here let's also calculate where we should place this object
        // I'm doing this so that these world AABBs don't need to be recalculated
        return {
            intersects: xIntersects && yIntersects && zIntersects,
            yPos: groundAABB.top + thisAABB.height / 2
        }
    }
}


















import {SceneNode} from "./scene-node.js";
import {AABB} from "./math/aabb.js";

// a SceneObject has geometry
export class SceneObject extends SceneNode {
    #vertexArrayObject;
    #indexBuffer;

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
        // lets make a VAO
        // we need access to the shader program here
        // this node may not have a valid scene root
        // we should instead get shaders and textures through the gl object

        const shader = this.gl.shaderPrograms.get(this.material);

        // we need our VAO to wrap the gl.vertexAttribPointer calls
        this.#vertexArrayObject = this.gl.createVertexArray();
        this.gl.bindVertexArray(this.#vertexArrayObject);

        // the following are buffers in GPU memory
        const vertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, vertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.vertices), this.gl.STATIC_DRAW);
        this.gl.vertexAttribPointer(shader.attributes.a_position, 3, this.gl.FLOAT, false, 0, 0);

        if (this.material === "phong") {
            const normalBuffer = this.gl.createBuffer();
            this.gl.bindBuffer(this.gl.ARRAY_BUFFER, normalBuffer);
            this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(this.normals), this.gl.STATIC_DRAW);
            this.gl.vertexAttribPointer(shader.attributes.a_normal, 3, this.gl.FLOAT, false, 0, 0);
        }
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);

        this.gl.bindVertexArray(null);

        this.#indexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.#indexBuffer);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(this.indices), this.gl.STATIC_DRAW);
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, null);
    }

    draw() {
        if (!this.isVisible) return;

        // bind all attributes by binding the VAO
        this.gl.bindVertexArray(this.#vertexArrayObject);

        // bind our indices which are instructions for how to pull attributes from our VAO
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.#indexBuffer);

        // bind the shader program we're using
        // program has to be bound before uniforms can be set
        const shaderProgram = this.gl.shaderPrograms.get(this.material);
        this.gl.useProgram(shaderProgram);

        // if we have a texture, bind it and set a flag telling the fragment shader to use the texture
        if (this.material === "phong") {
            const texture = this.gl.textures.get(this.texture);
            if (texture) {
                this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
                this.gl.uniform1i(shaderProgram.uniforms.u_useTexture, 1);
            } else {
                this.gl.bindTexture(this.gl.TEXTURE_2D, null);
                this.gl.uniform1i(shaderProgram.uniforms.u_useTexture, 0);
            }
        }

        // let's pass an object color uniform
        this.gl.uniform4fv(shaderProgram.uniforms.u_objectColor, this.color.toArray());

        // let's pass this object's transform matrix
        this.gl.uniformMatrix4fv(shaderProgram.uniforms.u_objectWorldTransform, false, this.getWorldTransform().toArray());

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


















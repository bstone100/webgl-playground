import {SceneObject} from "../scene-object.js";

export class Grid2 extends SceneObject {
    constructor(props = {}, gl) {
        super(props, gl);

        const {
            xLength = 10,
            zLength = 10,
            zSectors = 10,
            xSectors = 10
        } = props;

        this.xLength = xLength;
        this.zLength = zLength;
        this.zSectors = zSectors;
        this.xSectors = xSectors;

        this.material = "line";

        this.buildMesh();

        this.setUp();
    }

    #vertices = [];
    #indices = [];

    get vertices() {return this.#vertices;}
    get indices() {return this.#indices;}
    get indicesCount() {return this.#indices.length;}

    // building mesh on the xz plane
    buildMesh() {
        // do vertical lines first (lines parallel to z axis)

        const left = -this.xLength / 2;
        const deltaX = this.xLength / this.xSectors;
        const top = -this.zLength / 2;
        const bottom = this.zLength / 2;
        for (let i = 0; i <= this.xSectors; i++) {
            const xPos = left + i * deltaX;

            // make top vertex
            this.#vertices.push(xPos, 0, top);
            // bottom
            this.#vertices.push(xPos, 0, bottom);

            // now add the indices of these two vertices to connect them

            const indexOfTopVertex = i * 2;
            const indexOfBottomVertex = indexOfTopVertex + 1;

            this.#indices.push(indexOfTopVertex, indexOfBottomVertex);
        }

        const indexOfFirstHorizontal = this.#indices.at(-1) + 1;

        // now do horizontal lines
        const deltaY = this.zLength / this.zSectors;
        const right = this.xLength / 2;
        for (let i = 0; i <= this.zSectors; i++) {
            const yPos = top + i * deltaY;

            this.#vertices.push(left, 0, yPos); // left vertex
            this.#vertices.push(right, 0, yPos); // right vertex

            const indexOfLeftVertex = indexOfFirstHorizontal + i * 2;
            const indexOfRightVertex = indexOfLeftVertex + 1;

            this.#indices.push(indexOfLeftVertex, indexOfRightVertex);
        }
    }
}

































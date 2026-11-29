import {SceneObject} from "../scene-object.js";
import {Point3} from "../math/point3.js";

export class Line extends SceneObject {
    constructor(props = {}, gl) {
        super(props, gl);

        const {
            p1,
            p2
        } = props;

        this.p1 = new Point3(p1);
        this.p2 = new Point3(p2);

        this.material = "line";

        this.buildMesh();

        this.setUp();
    }

    #vertices = [];
    #indices = [];

    get vertices() {
        return this.#vertices;
    }

    get indices() {
        return this.#indices;
    }

    get indicesCount() {
        return 2;
    }

    buildMesh() {
        this.#vertices.push(this.p1.x, this.p1.y, this.p1.z);
        this.#vertices.push(this.p2.x, this.p2.y, this.p2.z);

        this.#indices.push(0, 1);
    }
}
























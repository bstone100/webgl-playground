import {Vec3} from "./vec3.js";

export class Point3 extends Vec3 {
    constructor(props = {}) {
        super(props);

        this.w = 1;
    }

    static get infinity() {
        return new Point3({x: Infinity, y: Infinity, z: Infinity});
    }
    static get negativeInfinity() {
        return new Point3({x: -Infinity, y: -Infinity, z: -Infinity});
    }
}
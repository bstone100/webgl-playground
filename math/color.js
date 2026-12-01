import {Vec4} from "./vec4.js";

export class Color extends Vec4 {
    constructor(props = {}) {
        super(props);
    }

    static get random() {
        return new Color({r: Math.random(), g: Math.random(), b: Math.random(), a: 1});
    }
}
import {Vec4} from "./vec4.js";

export class Color extends Vec4 {
    constructor(props = {}) {
        super(props);
    }

    static get random() {
        return new Color({r: Math.random(), g: Math.random(), b: Math.random(), a: 1});
    }

    static get white() {
        return new Color({r: 1, g: 1, b: 1, a: 1});
    }

    static get black() {
        return new Color({r: 0, g: 0, b: 0, a: 1});
    }

    static get red() {
        return new Color({r: 1, g: 0, b: 0, a: 1});
    }

    static get green() {
        return new Color({r: 0, g: 1, b: 0, a: 1});
    }

    static get blue() {
        return new Color({r: 0, g: 0, b: 1, a: 1});
    }

    static get yellow() {
        return new Color({r: 1, g: 1, b: 0, a: 1});
    }
}
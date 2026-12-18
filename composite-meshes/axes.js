import {SceneNode} from "../scene-node.js";
import {Axis} from "./axis.js";

export class Axes extends SceneNode {
    #X; #Y; #Z;
    constructor(props = {}, gl) {
        super(props);

        const {
            resolution = 25
        } = props;

        this.resolution = resolution;

        this.#X = new Axis({
            axis: "X",
            resolution,
            parent: this,
        }, gl);
        this.#Y = new Axis({
            axis: "Y",
            resolution,
            parent: this
        }, gl);
        this.#Z = new Axis({
            axis: "Z",
            resolution,
            parent: this
        }, gl);
    }
}
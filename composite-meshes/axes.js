import {SceneNode} from "../scene-node.js";
import {Axis} from "./axis.js";

export class Axes extends SceneNode {
    #X; #Y; #Z;
    constructor(props = {}, gl) {
        super(props);

        const {
            resolution,
            cylinderHeight,
            cylinderRadius,
            coneHeight,
            coneRadius
        } = props;

        this.cylinderHeight = cylinderHeight;
        this.cylinderRadius = cylinderRadius;
        this.coneHeight = coneHeight;
        this.coneRadius = coneRadius;

        this.#X = new Axis({
            axis: "X",
            resolution,
            cylinderHeight,
            cylinderRadius,
            coneHeight,
            coneRadius,
            parent: this,
        }, gl);
        this.#Y = new Axis({
            axis: "Y",
            resolution,
            cylinderHeight,
            cylinderRadius,
            coneHeight,
            coneRadius,
            parent: this
        }, gl);
        this.#Z = new Axis({
            axis: "Z",
            resolution,
            cylinderHeight,
            cylinderRadius,
            coneHeight,
            coneRadius,
            parent: this
        }, gl);
    }
}
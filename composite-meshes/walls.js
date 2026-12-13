// let's make 4 walls, each is a box

import {SceneNode} from "../scene-node.js";
import {Box} from "../meshes/box.js";
import {Mat4} from "../math/mat4.js";

export class Walls extends SceneNode {
    #front;
    #back;
    #left;
    #right;
    constructor(props, gl) {
        super(props);

        const {
            wallThickness = 0.3,
            roomWidth = 10,
            roomHeight = 10,
            roomDepth = 10,
            color,
            isObstacle,
        } = props;

        this.wallThickness = wallThickness;
        this.roomWidth = roomWidth;
        this.roomHeight = roomHeight;
        this.roomDepth = roomDepth;

        // note these boxes could be built with or without rotation, I think it's better to use rotation
        // rotate the boxes such that the top of the OBB faces the interior of the room
        this.#front = new Box({
            width: this.roomWidth,
            height: this.wallThickness,
            depth: this.roomHeight,
            rotationMatrix: Mat4.rotate({
                angle: 90,
                unit: "degrees",
                axis: "X",
                direction: "clockwise"
            }),
            translationMatrix: Mat4.translate({z: this.roomDepth / 2 + this.wallThickness / 2}),
            parent: this
        }, gl);

        this.#back = new Box({
            width: this.roomWidth,
            height: this.wallThickness,
            depth: this.roomHeight,
            rotationMatrix: Mat4.rotate({
                angle: 90,
                unit: "degrees",
                axis: "X",
                direction: "counterclockwise"
            }),
            translationMatrix: Mat4.translate({z: -this.roomDepth / 2 - this.wallThickness / 2}),
            parent: this
        }, gl);

        this.#right = new Box({
            width: this.roomHeight,
            height: this.wallThickness,
            depth: this.roomDepth,
            rotationMatrix: Mat4.rotate({
                angle: 90,
                unit: "degrees",
                axis: "Z",
                direction: "counterclockwise"
            }),
            translationMatrix: Mat4.translate({x: this.roomWidth / 2 + this.wallThickness / 2}),
            parent: this
        }, gl);

        this.#left = new Box({
            width: this.roomHeight,
            height: this.wallThickness,
            depth: this.roomDepth,
            rotationMatrix: Mat4.rotate({
                angle: 90,
                unit: "degrees",
                axis: "Z",
                direction: "clockwise"
            }),
            translationMatrix: Mat4.translate({x: -this.roomWidth / 2 - this.wallThickness / 2}),
            parent: this
        }, gl);

        // set these properties recursively
        this.setColor(color);
        this.setObstacle(isObstacle);
    }

    walls() {
        return [this.#front, this.#back, this.#right, this.#left];
    }
}




































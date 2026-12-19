import {Cylinder} from "../meshes/cylinder.js";
import {Cone} from "../meshes/cone.js";
import {SceneNode} from "../scene-node.js";
import {Color} from "../math/color.js";
import {Vec3} from "../math/vec3.js";
import {Mat4} from "../math/mat4.js";

export class Axis extends SceneNode {
    #cylinder;
    #cone

    constructor(props = {}, gl) {
        super(props);

        const {
            axis = "Y",
            resolution = 25,
            cylinderHeight = 1,
            cylinderRadius = 0.02,
            coneHeight = 0.1,
            coneRadius = 0.04
        } = props;

        this.axis = axis.toUpperCase();
        this.resolution = resolution;
        this.cylinderHeight = cylinderHeight;
        this.cylinderRadius = cylinderRadius;
        this.coneHeight = coneHeight;
        this.coneRadius = coneRadius;

        this.#cylinder = new Cylinder({
            radius: cylinderRadius,
            height: cylinderHeight,
            resolution,
            parent: this
        }, gl);
        this.#cone = new Cone({
            radius: coneRadius,
            height: coneHeight,
            resolution,
            parent: this
        }, gl);

        // set transform and color
        switch (this.axis) {
            case "Y": {
                // translate cylinder up by its height / 2
                this.#cylinder.setInitialTranslation(new Vec3({y: this.#cylinder.height / 2}));

                // translate cone up by cylinder height plus cone height / 2
                this.#cone.setInitialTranslation(new Vec3({y: this.#cylinder.height + this.#cone.height / 2}));

                this.setColor(new Color({r: 0, g: 1, b: 0, a: 1}));
                break;
            }
            case "X": {
                this.#cylinder.setInitialRotationMatrix(Mat4.rotate({
                    angle: 90,
                    unit: "degrees",
                    direction: "clockwise",
                    axis: "Z"
                }));
                this.#cone.setInitialRotationMatrix(Mat4.rotate({
                    angle: 90,
                    unit: "degrees",
                    direction: "clockwise",
                    axis: "Z"
                }));

                // now translate along x axis
                this.#cylinder.setInitialTranslation(new Vec3({x: this.#cylinder.height / 2}));
                this.#cone.setInitialTranslation(new Vec3({x: this.#cylinder.height + this.#cone.height / 2}));

                this.setColor(new Color({r: 1, g: 0, b: 0, a: 1}));
                break;
            }
            case "Z": {
                // rotate 90 degrees counterclockwise about x axis
                this.#cylinder.setInitialRotationMatrix(Mat4.rotate({
                    angle: 90,
                    unit: "degrees",
                    direction: "counterclockwise",
                    axis: "X"
                }));
                this.#cone.setInitialRotationMatrix(Mat4.rotate({
                    angle: 90,
                    unit: "degrees",
                    direction: "counterclockwise",
                    axis: "X"
                }));

                // translate on z
                this.#cylinder.setInitialTranslation(new Vec3({z: this.#cylinder.height / 2}));
                this.#cone.setInitialTranslation(new Vec3({z: this.#cylinder.height + this.#cone.height / 2}));

                this.setColor(new Color({r: 0, g: 0, b: 1, a: 1}));
                break;
            }
        }
    }
}






















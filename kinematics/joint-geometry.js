// same idea as skeleton.js

import {SceneNode} from "../scene-node.js";
import {Sphere} from "../meshes/sphere.js";
import {Axes} from "../composite-meshes/axes.js";

export class JointGeometry extends SceneNode {
    #spheres = [];

    constructor(props, gl) {
        super(props);

        const {
            jointAxesVisible = true
        } = props;

        this.jointAxesVisible = jointAxesVisible;

        this.gl = gl;

        this.buildSpheres(this.parent);
    }

    buildSpheres(parentJoint) {
        for (const childJoint of parentJoint.children) {
            if (childJoint.isJoint()) {
                // make sphere at location of child joint
                this.#spheres.push(new Sphere({
                    radius: 0.005,
                    color: this.color,
                    parent: childJoint,
                    children: this.jointAxesVisible ? [
                        new Axes({
                            isSelectable: false,
                            resolution: 25,
                            // I tuned these params to make the axes clearly visible
                            cylinderHeight: 1 / 100,
                            cylinderRadius: 0.02 / 100 * 2 * 2 * 2,
                            coneHeight: 0.1 / 100 * 2 * 2 * 2,
                            coneRadius: 0.04 / 100 * 2 * 2 * 2
                        }, this.gl)
                    ] : []
                }, this.gl));

                // recurse
                this.buildSpheres(childJoint);
            }
        }
    }

    setVisible(isVisible) {
        for (const sphere of this.#spheres) {
            sphere.setVisible(isVisible);
        }
    }

    setColor(color) {
        for (const sphere of this.#spheres) {
            sphere.setColor(color);
        }
    }
}











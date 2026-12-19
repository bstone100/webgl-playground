import {SceneNode} from "../scene-node.js";
import {Line} from "../meshes/line.js";
import {Point3} from "../math/point3.js";
import {Sphere} from "../meshes/sphere.js";
import {Axes} from "../composite-meshes/axes.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";

export class Skeleton extends SceneNode {
    #lines = [];
    #spheres = [];

    constructor(props, gl) {
        super(props);

        this.gl = gl;

        // note: we don't have to use Lines, the logic is the same if we wanted to use cylinders or cones

        // we need to walk the tree and make Lines
        // for a hand, the root will have 5 joints for the CNC joints
        // we will need to make 5 lines, each starting at the root and going to one of those 5 joints
        // this class must be initialized with a parent, so this.parent should be valid here, and it should be a JointTreeRoot
        this.buildLines(this.parent);

        // let's also make a sphere to represent each joint
        this.buildSpheres(this.parent);
    }

    buildLines(parentJoint) {
        let hasChildJoint = false;
        for (const childJoint of parentJoint.children) {
            if (childJoint.isJoint()) {
                hasChildJoint = true;

                // make a line from parentJoint to childJoint
                this.#lines.push(new Line({
                    p1: new Point3,
                    p2: childJoint.translationMatrix.getTranslation(),
                    color: this.color,
                    parent: parentJoint
                }, this.gl));

                // recurse
                this.buildLines(childJoint);
            }
        }

        // make one more line if we've reached a leaf joint and it has distanceToTip set
        // we can detect if parentJoint is a leaf joint, it's a leaf joint if it has no Joint children
        if (!hasChildJoint && parentJoint.distanceToTip !== undefined) {
            // parentJoint is a leaf joint, we need to draw a line to the tip
            // (example): parentJoint is a finger tip joint, we need to draw the finger tip bone
            this.#lines.push(new Line({
                p1: new Point3,
                p2: new Point3({z: parentJoint.distanceToTip}),
                color: this.color,
                parent: parentJoint
            }, this.gl));
        }
    }

    // same strategy as above
    buildSpheres(parentJoint) {
        for (const childJoint of parentJoint.children) {
            if (childJoint.isJoint()) {
                // make sphere at location of child joint
                this.#spheres.push(new Sphere({
                    radius: 0.005,
                    color: this.color,
                    parent: childJoint,
                    children: [
                        new Axes({
                            isSelectable: false,
                            resolution: 25,
                            // I tuned these params to make the axes clearly visible
                            cylinderHeight: 1 / 100,
                            cylinderRadius: 0.02 / 100 * 2 * 2 * 2,
                            coneHeight: 0.1 / 100 * 2 * 2 * 2,
                            coneRadius: 0.04 / 100 * 2 * 2 * 2
                        }, this.gl)
                    ]
                }, this.gl));

                // recurse
                this.buildSpheres(childJoint);
            }
        }
    }

    // we need to override certain functions to make sure they apply to this skeleton's lines

    setVisible(isVisible) {
        for (const line of this.#lines) {
            line.setVisible(isVisible);
        }
        for (const sphere of this.#spheres) {
            sphere.setVisible(isVisible);
        }
    }

    setColor(color) {
        for (const line of this.#lines) {
            line.setColor(color)
        }
        for (const sphere of this.#spheres) {
            sphere.setColor(color);
        }
    }
}





















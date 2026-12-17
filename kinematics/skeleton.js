import {SceneNode} from "../scene-node.js";
import {Line} from "../meshes/line.js";
import {Point3} from "../math/point3.js";

export class Skeleton extends SceneNode {
    #lines = [];

    constructor(props, gl) {
        super(props);

        // this class must be initialized with a parent, so this.parent should be valid here, and it should be a JointTreeRoot
        // I don't think we need any specific properties of JointTreeRoot, which is good because it would be a circular dependency if we needed to access them here
        // we will need to traverse the joint tree, identify Joints, and make Lines based on the Joints, and insert the Lines into the joint tree properly
        // I don't like saying joint tree, k tree sounds better, for kinematic, whatever

        // alright let's build the actual skeleton now I'm bored of doing setup


        this.gl = gl;

        // we need to walk the tree and make Lines
        // for a hand, the root will have 5 joints for the CNC joints
        // we will need to make 5 lines, each starting at the root and going to one of those 5 joints
        this.buildLines(this.parent);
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

    // we need to override certain functions to make sure they apply to this skeleton's lines

    setVisible(isVisible) {
        for (const line of this.#lines) {
            line.setVisible(isVisible);
        }
    }

    setColor(color) {
        for (const line of this.#lines) {
            line.setColor(color)
        }
    }
}





















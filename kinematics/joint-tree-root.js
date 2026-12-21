// this is the root of a kinematic tree, it isn't itself a joint
// maybe we'll call it something else

import {SceneNode} from "../scene-node.js";
import {Skeleton} from "./skeleton.js";
import {Color} from "../math/color.js";
import {JointGeometry} from "./joint-geometry.js";

// I'm not sure what this class will do yet, but we should use it to be explicit
// a joint tree root extends SceneNode because it can be placed anywhere in a scene graph, including within another joint tree
export class JointTreeRoot extends SceneNode {
    #skeleton = null;
    #jointGeometry = null;

    constructor(props, gl) {
        super(props)

        const {
            skeletonVisible = true,
            jointsVisible = true,
            jointAxesVisible = true
        } = props;

        this.skeletonVisible = skeletonVisible;
        this.jointsVisible = jointsVisible;
        this.jointAxesVisible = jointAxesVisible;

        this.gl = gl;

        if (this.skeletonVisible) {
            this.showSkeleton();
        }

        if (this.jointsVisible) {
            this.showJoints();
        }
    }

    showSkeleton() {
        if (!this.#skeleton) {
            this.#skeleton = new Skeleton({
                color: Color.black,
                parent: this
            }, this.gl);
        }
        this.#skeleton.show();
    }

    hideSkeleton() {
        if (!this.#skeleton) return;
        this.#skeleton.hide();
    }

    showJoints() {
        if (!this.#jointGeometry) {
            this.#jointGeometry = new JointGeometry({
                color: Color.black,
                jointAxesVisible: this.jointAxesVisible,
                parent: this
            }, this.gl);
        }
        this.#jointGeometry.show();
    }

    hideJoints() {
        if (!this.#jointGeometry) return;
        this.#jointGeometry.hide();
    }
}





















































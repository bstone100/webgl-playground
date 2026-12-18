// this is the root of a kinematic tree, it isn't itself a joint
// maybe we'll call it something else

import {SceneNode} from "../scene-node.js";
import {Skeleton} from "./skeleton.js";
import {Color} from "../math/color.js";

// I'm not sure what this class will do yet, but we should use it to be explicit
// a joint tree root extends SceneNode because it can be placed anywhere in a scene graph, including within another joint tree
export class JointTreeRoot extends SceneNode {
    #skeleton = null;

    constructor(props, gl) {
        super(props)

        const {
            skeletonVisible = false
        } = props;

        this.skeletonVisible = skeletonVisible;

        this.gl = gl;

        if (this.skeletonVisible) {
            this.showSkeleton();
        }
    }

    showSkeleton() {
        if (!this.#skeleton) {
            this.#skeleton = new Skeleton({
                color: new Color({r: 0, g: 0, b: 0, a: 1}),
                parent: this
            }, this.gl);
        }
        this.#skeleton.show();
    }

    hideSkeleton() {
        if (!this.#skeleton) return;
        this.#skeleton.hide();
    }
}





















































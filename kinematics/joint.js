import {SceneNode} from "../scene-node.js";
import {Vec3} from "../math/vec3.js";

export class Joint extends SceneNode {
    constructor(props) {
        super(props);

        const {
            yawEnabled = false,
            pitchEnabled = false,
            rollEnabled = false,
            yawMax = 45,
            yawMin = -45,
            preferredYawMax = 45,
            preferredYawMin = -45,
            pitchMax = 45,
            pitchMin = -45,
            preferredPitchMax = 45,
            preferredPitchMin = -45,
            rollMax = 45,
            rollMin = -45,
            preferredRollMax = 45,
            preferredRollMin = -45,
            distanceFromParentJoint,
            distanceToTip
        } = props;

        this.yawEnabled = yawEnabled;
        this.pitchEnabled = pitchEnabled;
        this.rollEnabled = rollEnabled;
        this.yawMax = yawMax;
        this.yawMin = yawMin;
        this.preferredYawMax = preferredYawMax;
        this.preferredYawMin = preferredYawMin;
        this.pitchMax = pitchMax;
        this.pitchMin = pitchMin;
        this.preferredPitchMax = preferredPitchMax;
        this.preferredPitchMin = preferredPitchMin;
        this.rollMax = rollMax;
        this.rollMin = rollMin;
        this.preferredRollMax = preferredRollMax;
        this.preferredRollMin = preferredRollMin;
        this.distanceFromParentJoint = distanceFromParentJoint;
        this.distanceToTip = distanceToTip;

        // there may have been a rotation matrix and translation matrix passed, I think we should let those go up to the constructor, however that means that they would need to be specified as local rotations, as of now I've written world rotations, it wouldn't be a hard change

        // now, in most cases a translation matrix won't be set and we will need to calculate translation based on distanceFromParentJoint
        // distanceToTip will be important for inverse kinematics, and it should only be set on a leaf node joint of an ik tree, like the last joint in a finger before the finger tip

        // let's handle distanceFromParentJoint to calculate this joint's translation matrix
        // we can't do that in the constructor because the parent property is probably not set on this object yet
        // we could instead override the local translation accessor
        // in the JointTreeRoot constructor, its children would be constructed already, so we could call some recursive setup function from there which would cause this object to calculate its translation matrix

        // for deciding how to translate, we should extend outward from the parent's Z basis vector
        // that actually means we don't need to know where the parent is
        // we will just translate on the local Z axis, which puts us where we want to be in parent space

        if (this.distanceFromParentJoint !== undefined) {
            this.setInitialTranslation(new Vec3({z: this.distanceFromParentJoint}));
        }

        // we need to rewrite the rotation matrices in hand.json to be local rotations, there is no need for them to be world rotations
        // okay I've done that
        // should we update joint limits to be relative to parent Z or keep it how it is which is relative to the starting position
        // the benefit of having them relative to the starting position is that if we are incrementing the joint angles using degrees or radians, we can keep track of a total delta change relative to the starting position and then clamp it to the joint limits, but I guess that applies to the other strategy as well, with the other strategy you could also track a delta, so whatever, we'll get to this later

    }

    isJoint() {
        return true;
    }
}






























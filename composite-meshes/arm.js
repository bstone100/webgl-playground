import {SceneNode} from "../scene-node.js";

export class Arm extends SceneNode {
    #upperArmLink;
    #forearmLink;
    #handLink;

    #shoulderJoint;
    #elbowJoint;
    #wristJoint;

    constructor(props, gl) {
        super(props);

        // okay let's talk about arms
        // when we want to move the forearm, we can only do that by rotating the elbow joint, or rotating some joint higher in the hierarchy
        // so moving the forearm does not involve either translating or rotating the forearm link
        // nor does it involve translating or rotating the upper arm link
        // instead, the forearm's parent node needs to be the elbow joint, which is a single point at the end of the upper arm link
        // and then that point, which is a node, needs to be rotated about one of its axes, that will move the forearm link
        // this applies to all links, each link needs its parent to be a joint node which is located at the end of the previous link

        // so I'm thinking that each link is a Line, which extends SceneObject, and each joint is a SceneNode with no geometry

        // now what should the parameters for this class be
        // link length, that's very important
        // let's build the arm fully extended, this will be the zero position, this will be a T pose
        // so each link needs a length
        // and each joint needs some properties
        // for each joint we need to know which of its local axes it can rotate about, and what are the joint limits for each axis
        // for example, a shoulder joint can rotate about local X, Y, and Z with around 180 degrees of rotation for each
        // whereas an elbow joint can only rotate about 1 axis, let's say the Y axis, 180 degrees
        // here's a question, should we specify if an axis can be rotated about or just set the range of motion to 0 for that axis
        // also, how should we specify joint limits, especially given a joint that can rotate about multiple axes
        // what I'm thinking is that for each axis of each joint, we give it a range, so a min and max angle
        // those angles would be relative to the zero position, in which it would be implied that all three axes are at 0
        // we could think about this in terms of euler angles, meaning that the min and max angle for each axis are in euler notation, so to test if the joint is in range, you would need to convert the rotation matrix to euler angles
        // there are other strategies we could take

        // note: I think a spherical coordinate (theta, phi) cannot be used to completely describe rotation because it doesn't describe roll

        // I think a limb should be pointing in the same direction as the Z basis vector of its parent joint's rotation matrix

        // idk, I can come back to this later, I think for now we will use a basic min and max for each axis and enforce it with a euler angle check
        // and let's just be explicit and say which axes each joint can rotate about

        // well that is pretty much all, so the specs for an arm are the limb lengths and joint specs
        // we should probably make a joint class to hold that info

        // you know what, I think a shoulder can actually only rotate about 2 axes, Y and Z, it's only the wrist that can rotate about all 3
        // that would explain why the shoulder let's you point the arm, but you can't twist it using the shoulder, although I think if you are double jointed you can rotate your shoulder a bit about its X axis

        // so I'm reversing something I wrote down previously, I said previously a mouse can represent a rotation but it can't fully represent rotation because it can't represent roll, just pitch and yaw. I am curious how flight simulators do roll, you probably have to press a button to roll left and a different button to roll right, and it's probably similar to AWSD, in the sense that by pressing the button down you are saying you want to integrate in that direction for as long as you are holding the button down, so we could do this easily by adding two additional buttons like Q and E, we could make those in general the buttons for rolling both the camera and any joint that can roll.
        // but anyways this is only relevant for the wrist since neither the shoulder nor the elbow need 3 degrees of freedom

        // alright time to make some limbs and joints
        // wait should we make a class for a link, maybe not I think that info can live here
        // in fact the joint info should be part of this contructor

        // note: we could make a generalized iktree class, but let's not do that yet
        // we could however make a json shape to describe an ik tree

        // I think we should do that, also I think that json shape needs to describe the zero position
        // meaning maybe we shouldn't use link lengths and instead use a 2d or 3d position for each joint
        // so it's basically a joint tree
        // a hand for example would have 14 joints, 2 for the thumb, 3 for the other 4 fingers
        // the finger joints rotate about 1 axis, the thumb major joint rotates about 2 axes

        // there are actually more joints than this lol, I didn't realize the 4 other fingers had CMC joints that were immobile, but it makes sense, so there actually 19 joints in the hand

        // for assigning X, Y, Z axes to joints, we should pick a consistent and logical method
        // let's describe things relative to the T pose, and then say that roll = the Z axis, and is the thing that I think only the wrist can do

        // for describing the zero position of a joint, we need to specify the starting orientation of each joint
        // there are multiple ways we could describe an ik tree
        // it is a simplified method to flatten the tree, we don't necessarily need to do that, I'm trying to think if there are situations where that isn't a good idea, in general I feel like when we're describing 3d objects its better to use 3d coordinates rather than trying to flatten it

        // so temporarily ignoring orientation, we could lay out each joint just with a 3d translation and a hierarchy
        // in some cases the relative position of the child joint would be enough to identify the orientation of a joint, however in situations where there are multiple child joints like the wrist joint I don't think we could use the child joint positions to identify where the wrist is pointing, or we could but it would be silly, better to just describe the wrist orientation
        // we should use a full rotation matrix to describe these, not a direction vector
        // if we do this, then we don't actually need to specify link lengths
        // link length is implied from the joint locations
        // we could still have a hand class that builds a hand given link lengths, but it's not needed for the underlying joints

        // link length is quite convenient, let's let that be an option

        // I'm going to use yaw pitch roll instead of xyz for rotation to be more clear
        // the joint limits will be relative to the starting orientation
        // and the joint limits are describing rotation about local axes

        // we may want to use euler angles to describe the starting position rather than a rotation matrix, although maybe not, it's better to be more explicit

        // I realize I've actually been describing world rotation matrices, fyi

    }
}

























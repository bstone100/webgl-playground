import {SceneRoot} from "../scene-root.js";
import {findNodeByName, importSceneAsNode} from "../helpers.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";

export async function buildScene(gl, props) {

    const sceneRoot = new SceneRoot({
        cameraMode: "first-person-embodied",
        ...props
    }, gl);

    // we need to pass the following references directly to the scene root:
    // camera, neck joint, body

    // let's start by importing the meshed skeleton and then grabbing the neck joint

    const personScene = await importSceneAsNode("./scenes/meshed-skeleton.js", gl);
    const person = personScene.children[0]; // this is the "body" SceneNode from stick-figure.js

    // now get the neck joint
    const neckJoint = findNodeByName("neck joint", person);

    // now where to place the camera
    // technically it should be attached to the eyeballs, but we'll get to that later
    // when I say we'll get to that later I mean that as the simulation gets more realistic, eventually moving the camera around will involve the whole body as it does in real life
    // but that needs inverse kinematics because you are trying to optimize the body to use as little motion as possible, while also twisting the body as little as possible, and being as comfortable as possible
    // but anyways for now we should just attach the camera to the neck joint and position it in the middle of the eyeballs

    const camera = new Camera({
        translationMatrix: Mat4.translate({y: 0.14, z: 0.08}),
        // camera should be flipped around so that -Z is facing forward
        rotationMatrix: Mat4.rotate({
            angle: 180,
            unit: "degrees",
            axis: "Y"
        }),
        fieldOfView: 70,
        near: 0.03
    });

    neckJoint.addChild(camera);

    // okay now the camera is at the correct spot in the tree hierarchy

    // we need to now register particular nodes with the scene root so that it will know which nodes to rotate and translate when mouse and keyboard input come through
    // we already have a function for setting the active camera, setActiveCamera
    // we could add setCameraPitchNode, setCameraYawNode, setCameraTranslationNode, and we will keep setActiveCamera because it's needed for rendering
    // the Camera class instance itself doesn't do much, we just need its position and orientation in order to shade everything else, and we need its properties to build the perspective projection matrix

    // we could keep first-person mode and make first-person-embodied an additional mode
    // I think one additional mode that we might want in the future is an independent camera mode, where the user isn't controlling the camera at all, and the camera is either stationary or flying in some path
    // this would be for like an instant replay or loading into the world animation
    // so in a game, the scene might switch multiple times between first person embodied mode and independent camera mode, and there could of course also be a third person mode at some point, but I want to do first person first

    // so if the scene root is storing references to a pitch node, yaw node, and translation node, it will only make use of those nodes while in first person embodied mode

    // alright I've modified the main.js code to make the mouse movement rotate the designated pitch and yaw nodes of the body
    // we need to set those properties

    sceneRoot.setCameraPitchNode(neckJoint);
    // sceneRoot.setCameraYawNode(person);
    sceneRoot.setCameraYawNode(neckJoint);
    sceneRoot.setCameraTranslationNode(person);
    sceneRoot.setActiveCamera(camera); // we need to properly handle the case where this scene is imported by another scene

    // what else do we need to do before this will work
    // idk maybe it will work already, let's try
    // this works
    // now let's disable the animations from stick-figure.js and add our own animations here

    // now let's stick our arms out in front of us and put them into a neutral position
    // we need the shoulders and elbows

    const rightArm = findNodeByName("right arm base", person);
    const rightShoulderJoint = findNodeByName("shoulder joint", rightArm);
    const rightElbowJoint = findNodeByName("elbow joint", rightArm);
    const rightWristJoint = findNodeByName("wrist joint", rightArm);

    const leftArm = findNodeByName("left arm base", person);
    const leftShoulderJoint = findNodeByName("shoulder joint", leftArm);
    const leftElbowJoint = findNodeByName("elbow joint", leftArm);


    const rightShoulderRotation = Mat4.fromEulerDegrees({x: 15, y: 55});
    rightShoulderJoint.setInitialRotationMatrix(rightShoulderRotation);

    const rightElbowRotation = Mat4.fromEulerDegrees({y: 60});
    rightElbowJoint.setInitialRotationMatrix(rightElbowRotation);

    const leftShoulderRotation = Mat4.fromEulerDegrees({x: 15, y: -55});
    leftShoulderJoint.setInitialRotationMatrix(leftShoulderRotation);

    const leftElbowRotation = Mat4.fromEulerDegrees({y: -60});
    leftElbowJoint.setInitialRotationMatrix(leftElbowRotation);

    // okay there are a few different angles we can take now
    // we could start making the arm control mode where you hold left mouse to be able to move the arm around
    // or we could implement a proper walking/running animation for the legs/body

    // both of these paths involve interfacing with the scene root
    // I want to take the first path since that will take us closer to entering the game loop

    // okay we need first implement toggling control modes
    // this is a subset of the first-person-embodied camera mode
    // it's like if we're in first-person-embodied mode and left mouse is being held down, then let's start by doing nothing

    const torsoJoint = findNodeByName("lower torso joint", person);

    sceneRoot.setRightShoulderJoint(rightShoulderJoint);
    sceneRoot.setRightWristJoint(rightWristJoint);
    sceneRoot.setNeckJoint(neckJoint)
    sceneRoot.setTorsoJoint(torsoJoint);

    // after the torso, I think we should just rotate the whole body, rather than the node that owns the legs, which I guess doesn't really need to exist
    sceneRoot.setBodyNode(person);


    sceneRoot.addChild(person);


    return sceneRoot;
}
















import {SceneRoot} from "../scene-root.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";
import {importSceneAsNode} from "../helpers.js";
import {Sphere} from "../meshes/sphere.js";
import {Color} from "../math/color.js";
import {Cylinder} from "../meshes/cylinder.js";
import {Cone} from "../meshes/cone.js";
import {Box} from "../meshes/box.js";

export async function buildScene(gl, props) {
    const sceneRoot = new SceneRoot({
        camera: new Camera({
            translationMatrix: Mat4.translate({x: -.5, y: 2, z: .75}),
            rotationMatrix: new Mat4({lookAt: new Vec3({y: 1}), from: new Vec3({x: -.5, y: 2, z: .75})})
        }),
        ...props
    }, gl);


    const personScene = await importSceneAsNode("./scenes/stick-figure.js", gl);
    const person = personScene.children[0];


    // okay let's find the nodes we want and then insert primitive shapes to represent body parts
    // do the head first
    // the head will be stuck onto the neck joint, so let's find the neck joint
    // we need a helper function to find nodes by name

    const neckJoint = findNodeByName("neck joint", person);

    const skinColor = new Color({r: 255 / 255, g: 231 / 255, b: 189 / 255}) // rgb(255, 231, 189)

    // put measurements here
    const neckHeight = 0.08;
    const headRadius = 0.08;
    const neckRadius = 0.06;
    const torsoRadius = 0.16;
    const hipYPos = 0.91;
    const shoulderYPos = hipYPos + 0.4;
    const neckJointYPos = shoulderYPos + 0.1;

    // shoulder pos for the top of the torso should actually be higher, needs to be raised by bicep radius or shoulder radius
    // we could model shoulders as spheres centered at the shoulder joint

    const headSphere = new Sphere({
        radius: headRadius,
        color: skinColor,
        scaleMatrix: Mat4.scale({y: 1.2})
    }, gl);

    neckJoint.addChild(headSphere);

    // place the sphere above the neck
    // let's say the neck is 8cm long and the neck joint is in the middle of the neck
    // we will render a cylinder for the neck next

    headSphere.setInitialTranslation({y: neckHeight / 2 + headRadius});

    // eyeballs

    const leftEyeball = new Sphere({
        radius: 0.015,
        color: Color.white
    }, gl);

    const leftEyeballJoint = findNodeByName("left eyeball", person);
    leftEyeballJoint.addChild(leftEyeball);

    const rightEyeball = new Sphere({
        radius: 0.015,
        color: Color.white
    }, gl);

    const rightEyeballJoint = findNodeByName("right eyeball", person);
    rightEyeballJoint.addChild(rightEyeball);

    // nose

    const noseCone = new Cone({
        radius: 0.015,
        height: 0.015,
        color: skinColor,
        rotationMatrix: Mat4.rotate({
            angle: 90,
            unit: "degrees",
            axis: "X"
        }),
        translationMatrix: Mat4.translate({z: headRadius + 0.0075}),
        scaleMatrix: Mat4.scale({x: 0.5})
    }, gl);

    headSphere.addChild(noseCone);


    // you know I think in real life there isn't a single neck joint, I guess that's obvious, but it feels like you can roll your head separately from rolling your neck, but what it actually feels like is you are bending the top part of your spine left or right, rather than rotating about a joint
    // this of course makes sense, and a more accurate simulation would actually implement a spine

    // but we're not at that level yet
    // I am actually going to make the neck a child of the neck joint because I think for our purposes it will look more realstic to have the neck move with the head, I will see what looks better

    // let's add one big cylinder for the torso
    // we will then add supporting shapes to make the total shape better

    const torsoCylinder = new Cylinder({
        radius: torsoRadius,
        // height from the lower torso joint to the shoulder height
        height: shoulderYPos - hipYPos,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: 0.6})
    }, gl);

    // let's attach this guy to the torso hip joint
    // I may get rid of the upper torso joint
    // that will be quite hard to render with primitives
    // meaning that in real life rotation about that axis is perceived as the upper body twisting, which means like the shirt texture would need to be twisted somehow
    // and in real life there is the whole spine anyways

    const lowerTorsoJoint = findNodeByName("lower torso joint", person);

    lowerTorsoJoint.addChild(torsoCylinder);

    torsoCylinder.setInitialTranslation({y: torsoCylinder.height / 2});

    const upperTorsoSphere = new Sphere({
        radius: torsoRadius,
        color: skinColor,
        translationMatrix: Mat4.translate({y: 0.4}),
        scaleMatrix: Mat4.scale({z: 0.6, y: 0.5})
    }, gl);

    lowerTorsoJoint.addChild(upperTorsoSphere);

    const leftShoulderSphere = new Sphere({
        radius: 0.06,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: 1.7})
    }, gl);

    // get left shoulder joint
    const leftArmBase = findNodeByName("left arm base", person);
    const leftShoulderJoint = findNodeByName("shoulder joint", leftArmBase);
    leftShoulderJoint.addChild(leftShoulderSphere);

    const leftElbowSphere = new Sphere({
        radius: 0.03,
        color: skinColor
    }, gl);

    const leftElbowJoint = findNodeByName("elbow joint", leftArmBase);
    leftElbowJoint.addChild(leftElbowSphere);

    const leftUpperArmCylinder = new Cylinder({
        radius: 0.05,
        height: leftElbowJoint.getLocalTranslation().z,
        color: skinColor,
        translationMatrix: Mat4.translate({z: leftElbowJoint.getLocalTranslation().z / 2}),
        rotationMatrix: Mat4.rotate({
            angle: 90,
            unit: "degrees",
            axis: "X"
        })
    }, gl);

    leftShoulderJoint.addChild(leftUpperArmCylinder);

    const leftWristJoint = findNodeByName("wrist joint", leftArmBase);

    const leftForearmCylinder = new Cylinder({
        radius: 0.025,
        height: leftWristJoint.getLocalTranslation().z,
        translationMatrix: Mat4.translate({z: leftWristJoint.getLocalTranslation().z / 2}),
        rotationMatrix: Mat4.rotate({
            angle: 90,
            unit: "degrees",
            axis: "X"
        }),
        color: skinColor
    }, gl);

    leftElbowJoint.addChild(leftForearmCylinder);

    const leftHandBox = new Box({
        height: 0.02,
        width: 0.08,
        depth: 0.08,
        color: skinColor,
        translationMatrix: Mat4.translate({z: 0.04})
    }, gl);

    leftWristJoint.addChild(leftHandBox);

    const rightArmBase = findNodeByName("right arm base", person);
    const rightShoulderJoint = findNodeByName("shoulder joint", rightArmBase);

    const rightShoulderSphere = new Sphere({
        radius: 0.06,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: 1.7, y: 0.7})
    }, gl);

    rightShoulderJoint.addChild(rightShoulderSphere);

    const rightElbowJoint = findNodeByName("elbow joint", rightArmBase);
    const rightElbowDistance = rightElbowJoint.getLocalTranslation().z;

    const rightUpperArmSphere = new Sphere({
        radius: 0.05,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: rightElbowDistance / 0.1, y: 0.7}),
        translationMatrix: Mat4.translate({z: rightElbowDistance / 2})
    }, gl);

    rightShoulderJoint.addChild(rightUpperArmSphere);

    const rightElbowSphere = new Sphere({
        radius: 0.025,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: 1.5,})
    }, gl);

    rightElbowJoint.addChild(rightElbowSphere);

    const rightWristJoint = findNodeByName("wrist joint", rightArmBase);
    const rightWristDistance = rightWristJoint.getLocalTranslation().z;

    const rightForearmSphere = new Sphere({
        radius: 0.025,
        color: skinColor,
        scaleMatrix: Mat4.scale({z: 6.5, x: 1.3}),
        translationMatrix: Mat4.translate({z: rightWristDistance / 2})
    }, gl);

    rightElbowJoint.addChild(rightForearmSphere);

    const rightHandCone = new Cone({
        radius: 0.04,
        height: 0.15,
        scaleMatrix: Mat4.scale({z: 0.3}),
        translationMatrix: Mat4.translate({z: 0.0}),
        rotationMatrix: Mat4.rotate({
            angle: -90,
            unit: "degrees",
            axis: "X"
        }),
        color: skinColor
    }, gl);

    rightWristJoint.addChild(rightHandCone);

    // let's make the right pointer finger, I think I'll use scaled spheres, they look more natural than cylinders

    const rightPointerJoint1 = findNodeByName("pointer MCP joint (knuckle)", rightArmBase);
    const rightPointerJoint2 = findNodeByName("pointer PIP joint", rightArmBase);
    const rightPointerJoint3 = findNodeByName("pointer DIP joint", rightArmBase);

    const rightPointerLink1 = new Sphere({
        radius: 0.008,
        color: skinColor,
        translationMatrix: Mat4.translate({z: rightPointerJoint2.distanceFromParentJoint / 2}),
        scaleMatrix: Mat4.scale({z: 2})
    }, gl);

    rightPointerJoint1.addChild(rightPointerLink1);

    const rightPointerLink2 = new Sphere({
        radius: 0.007,
        color: skinColor,
        translationMatrix: Mat4.translate({z: rightPointerJoint3.distanceFromParentJoint / 2}),
        scaleMatrix: Mat4.scale({z: 2})
    }, gl);

    rightPointerJoint2.addChild(rightPointerLink2);

    const rightPointerLink3 = new Sphere({
        radius: 0.006,
        color: skinColor,
        translationMatrix: Mat4.translate({z: rightPointerJoint3.distanceToTip / 2})
    }, gl);

    rightPointerJoint3.addChild(rightPointerLink3);

    // we'll do the rest of the fingers later
    // let's do the legs now
    // I've been liking scaled spheres

    const rightHipJoint = findNodeByName("right leg hip joint", person);
    const rightKneeJoint = findNodeByName("right knee joint", person);
    const rightAnkleJoint = findNodeByName("right ankle joint", person);

    const rightUpperLeg = new Sphere({
        radius: 0.075,
        color: skinColor,
        translationMatrix: Mat4.translate({y: rightKneeJoint.getLocalTranslation().y / 2 + 0.05}),
        scaleMatrix: Mat4.scale({y: 3.5})
    }, gl);

    rightHipJoint.addChild(rightUpperLeg);

    const rightKnee = new Sphere({
        radius: 0.06,
        color: skinColor,
        scaleMatrix: Mat4.scale({x: 0.8, z: 0.8})
    }, gl);

    rightKneeJoint.addChild(rightKnee);

    const rightLowerLeg = new Sphere({
        radius: 0.04,
        color: skinColor,
        translationMatrix: Mat4.translate({y: rightAnkleJoint.getLocalTranslation().y / 2 + 0.02}),
        scaleMatrix: Mat4.scale({y: 6})
    }, gl);

    rightKneeJoint.addChild(rightLowerLeg);

    const rightAnkle = new Sphere({
        radius: 0.025,
        color: skinColor
    }, gl);

    rightAnkleJoint.addChild(rightAnkle);

    // do the same thing for the left leg

    const leftHipJoint = findNodeByName("left leg hip joint", person);
    const leftKneeJoint = findNodeByName("left knee joint", person);
    const leftAnkleJoint = findNodeByName("left ankle joint", person);

    const leftUpperLeg = new Sphere({
        radius: 0.075,
        color: skinColor,
        translationMatrix: Mat4.translate({y: leftKneeJoint.getLocalTranslation().y / 2 + 0.05}),
        scaleMatrix: Mat4.scale({y: 3.5})
    }, gl);

    leftHipJoint.addChild(leftUpperLeg);

    const leftKnee = new Sphere({
        radius: 0.06,
        color: skinColor,
        scaleMatrix: Mat4.scale({x: 0.8, z: 0.8})
    }, gl);

    leftKneeJoint.addChild(leftKnee);

    const leftLowerLeg = new Sphere({
        radius: 0.04,
        color: skinColor,
        translationMatrix: Mat4.translate({y: leftAnkleJoint.getLocalTranslation().y / 2 + 0.02}),
        scaleMatrix: Mat4.scale({y: 6})
    }, gl);

    leftKneeJoint.addChild(leftLowerLeg);

    const leftAnkle = new Sphere({
        radius: 0.025,
        color: skinColor
    }, gl);

    leftAnkleJoint.addChild(leftAnkle);

    sceneRoot.addChild(person);

    return sceneRoot;
}

function findNodeByName(name, node) {
    if (node.name === name) {
        return node;
    }

    for (const child of node.children) {
        const found = findNodeByName(name, child);
        if (found) {
            return found;
        }
    }

    return null;
}



















import {SceneRoot} from "../scene-root.js";
import {Vec3} from "../math/vec3.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";
import {makeClassInstanceTreeFromFile} from "../helpers.js";

export async function buildScene(gl, props) {

    const height = 1.75;
    const cameraPos = new Vec3({x: 5, y: height, z: 5});

    const sceneRoot = new SceneRoot({
        cameraMode: "first-person",
        camera: new Camera({
            translationMatrix: Mat4.translate(cameraPos),
            rotationMatrix: new Mat4({lookAt: new Vec3({x: 0, y: height, z: 0}), from: cameraPos})
        }),
        // spread props into the SceneRoot
        // this means that the props we're declaring above are to be used when this scene is loaded directly into the editor
        // but when this scene is being imported into another scene, those props can be overriden by the caller
        ...props
    }, gl);

    // let's make an arm, and then stick a hand onto the end of it

    // arm and hand are declared in json files, we need to be able to import them right here
    // need to call makeClassInstanceTreeFromFile
    // that function is async, so we need to make buildScene async, then we need to await it
    // makeClassInstanceTreeFromFile itself is the only caller of buildScene, and it is already async so it has no problem with us returning a promise from here

    const armBase = await makeClassInstanceTreeFromFile("./joint-trees/arm.json", gl, {skeletonVisible: true});
    const handBase = await makeClassInstanceTreeFromFile("./joint-trees/hand.json", gl, {skeletonVisible: true});

    // now attach the hand to the arm
    // find the wrist joint in the arm tree
    // just grab it directly we don't need to do any tricks
    //                         shoulder    elbow       wrist
    const wristJoint = armBase.children[0].children[0].children[0];

    // now stick the hand onto the wrist
    wristJoint.addChild(handBase);

    // add the arm to the scene
    sceneRoot.addChild(armBase);

    return sceneRoot;
}
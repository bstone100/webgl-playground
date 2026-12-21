import {SceneRoot} from "../scene-root.js";
import {Camera} from "../camera.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";
import {importSceneAsNode} from "../helpers.js";
import {Sphere} from "../meshes/sphere.js";
import {Color} from "../math/color.js";
import {Cylinder} from "../meshes/cylinder.js";
import {Cone} from "../meshes/cone.js";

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
        color: skinColor
    }, gl);

    neckJoint.addChild(headSphere);

    // place the sphere above the neck
    // let's say the neck is 8cm long and the neck joint is in the middle of the neck
    // we will render a cylinder for the neck next

    headSphere.setInitialTranslation({y: neckHeight / 2 + headRadius});

    // now the neck geometry itself will not be a child of the neck joint
    // it will be a child of the upper torso joint

    const upperTorsoJoint = findNodeByName("upper torso joint", person);

    const neckCylinder = new Cylinder({
        radius: neckRadius,
        height: neckHeight, // I'm making it longer to merge with the head sphere
        color: skinColor
    }, gl);

    // upperTorsoJoint.addChild(neckCylinder);
    neckJoint.addChild(neckCylinder);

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
        color: skinColor
    }, gl);

    // let's attach this guy to the torso hip joint
    // I may get rid of the upper torso joint
    // that will be quite hard to render with primitives
    // meaning that in real life rotation about that axis is perceived as the upper body twisting, which means like the shirt texture would need to be twisted somehow
    // and in real life there is the whole spine anyways

    const lowerTorsoJoint = findNodeByName("lower torso joint", person);

    lowerTorsoJoint.addChild(torsoCylinder);

    torsoCylinder.setInitialTranslation({y: torsoCylinder.height / 2});

    // let's put a cone on top of this cylinder with the same radius and have its apex be right at the neck joint

    const shoulderCone = new Cone({
        radius: torsoRadius,
        // height is pos of neck joint - shoulder pos
        height: neckJointYPos - shoulderYPos,
        color: skinColor
    }, gl);

    // translate above the cylinder
    shoulderCone.setInitialTranslation({y: torsoCylinder.height + shoulderCone.height / 2});
    lowerTorsoJoint.addChild(shoulderCone);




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



















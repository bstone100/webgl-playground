import {SceneRoot} from "../scene-root.js";
import {importSceneAsNode, makeClassInstanceTreeFromFile} from "../helpers.js";
import {Line} from "../meshes/line.js";
import {Point3} from "../math/point3.js";
import {Mat4} from "../math/mat4.js";
import {Vec3} from "../math/vec3.js";
import {SceneNode} from "../scene-node.js";
import {Color} from "../math/color.js";
import {Camera} from "../camera.js";
import {JointTreeRoot} from "../kinematics/joint-tree-root.js";
import {Joint} from "../kinematics/joint.js";

export async function buildScene(gl, props) {
    const sceneRoot = new SceneRoot({
        // cameraMode: "first-person",
        camera: new Camera({
            translationMatrix: Mat4.translate({x: -.5, y: 2, z: .75}),
            rotationMatrix: new Mat4({lookAt: new Vec3, from: new Vec3({x: -.5, y: 2, z: .75})})
        }),
        ...props
    }, gl);


    // let's make two hands plus arms
    // then the rest of the body we'll just use lines, like a stick figure
    // one line per leg and one for the torso and one for the head, or we could do a sphere or circle for the head lol


    // we should try importing the arm-plus-hand.js scene here twice
    // what should we call that when we are importing a scene into another scene
    // if we were to directly import another scene, we would end up with a SceneRoot which we don't want
    // we would either want a blank SceneNode at the import root, or we would just import the SceneRoot's children directly
    // but we would have to make sure that doesn't include the default children of a SceneRoot like axes, grid, camera
    // that isn't difficult, just take the children array of the SceneRoot and filter to remove those objects

    // so should we do that or should we make a separate directory for "objects" or "models" that aren't scenes by themselves but are meant to be imported into scenes
    // I'm thinking we don't want to have a separate directory for objects since then you wouldn't necessarily be able to open them in the editor, and if you were able to open them in the editor then you are basically opening a scene, so might as well have it be a scene, so I think yes you should be able to directly import a scene into other scenes
    // we could write a function that makes this easier by stripping the default tings, let's do that
    // or we can move all those default things to be props for a scene root so we can override them all here turning them off
    // everything except camera already is a prop, so we need to make the camera a prop
    // there is still the scenario where for some reason a camera is embedded in the tree, but we'll get to that later, we can assume for now that we are only making cameras as direct children of a SceneRoot, in the future there might be a purpose to have cameras anywhere in the tree so that you can switch between different views of the same scene, or we could render the same scene from different angles in different canvases or framebuffers
    // but for now let's move the camera to be a prop of a scene

    const rightArmScene = await importSceneAsNode("./scenes/arm-plus-hand.js", gl);
    const rightArmBase = rightArmScene.children[0];
    rightArmBase.name = "right arm base";

    const leftArmScene = await importSceneAsNode("./scenes/arm-plus-hand.js", gl);
    const leftArmBase = leftArmScene.children[0];
    leftArmBase.name = "left arm base";

    leftArmBase.setInitialRotationMatrix(Mat4.rotate({
        angle: 90,
        direction: "counterclockwise",
        unit: "degrees",
        axis: "Y"
    }));

    rightArmBase.setInitialRotationMatrix(Mat4.rotate({
        angle: 90,
        direction: "clockwise",
        unit: "degrees",
        axis: "Y"
    }));

    // we've got to move the shoulders away from the spine on the x axis
    leftArmBase.setInitialTranslation(new Vec3({x: 0.22, y: 0.1, z: 0}));
    rightArmBase.setInitialTranslation(new Vec3({x: -0.22, y: 0.1, z: 0}));

    const animationProps = {
        duration: 0.5,
        unit: "s",
        iterations: "infinite",
        direction: "alternate",
        easing: "ease-in-out-cubic",
    };

    // I'm gonna have the man facing the +Z axis
    // const leftLeg = new Line({
    //     name: "left leg",
    //     p1: new Point3({x: 0.5, y: 0, z: 0}),
    //     p2: new Point3({x: 0, y: 0.7, z: 0}),
    //     color: Color.black
    // }, gl);

    // let's make the left leg properly as a joint tree
    // the first joint is the hip, then the knee, then the ankle

    // I measured right leg joint limits
    // for left leg, yaw values swap min a max
    // pitch is the same
    // roll swap values

    const leftLegBase = new JointTreeRoot({
        name: "left leg base",
        children: [
            new Joint({
                name: "left leg hip joint",
                yawEnabled: true,
                pitchEnabled: true,
                rollEnabled: true,
                yawMax: 45,
                yawMin: -10,
                pitchMax: 60,
                pitchMin: -100,
                rollMax: -10,
                rollMin: 90,
                children: [
                    new Joint({
                        name: "left knee joint",
                        yawEnabled: false,
                        pitchEnabled: true,
                        rollEnabled: false,
                        pitchMax: 100,
                        pitchMin: 0,
                        // 43 cm
                        // let's build this leg vertically, so translate the knee joint down
                        translationMatrix: Mat4.translate({y: -0.43}),
                        children: [
                            new Joint({
                                name: "left ankle joint",
                                yawEnabled: true,
                                pitchEnabled: true,
                                rollEnabled: false, // I don't think the ankle is supposed to roll
                                yawMax: -45,
                                yawMin: 30,
                                pitchMax: 45,
                                pitchMin: -15,
                                translationMatrix: Mat4.translate({y: -0.4})
                            })
                        ]
                    })
                ]
            })
        ]
    }, gl);

    // what should the hierarchy be
    // I think that the torso should be a child of the legs combined
    // meaning we don't want it to be a child of either leg, but of both of them
    // and then I guess when we connect the camera to the body for first person mode, we will connect yawing the camera to rotating the parent of the two legs

    // so let's position the legs relative to a common parent located where the torso base is
    // so just move the leg bases left or right
    leftLegBase.setInitialTranslation({x: 0.12});

    const leftHipJoint = leftLegBase.children[0];
    const leftKneeJoint = leftLegBase.children[0].children[0];

    leftHipJoint.animation = {
        // ...animationProps,
        duration: 2.0,
        unit: "s",
        iterations: "infinite",
        // direction: "alternate",
        // easing: "ease-in-out-cubic",
        // first half of animation t = 0 to t = .5, bring knee up then down
        // second half of animation, keep foot down on ground

        // okay I'm seeing totally wacked out motion here, I'm going to debug
        // the expected behavior is this joint animates from xrot 0 to xrot -90 from t = 0 to t = 0.25, and from xrot -90 to xrot 0 from t = 0.25 to t = 0.5
        // I mean this is most likely our lerpTransform being wrong
        // but I'm curious
        // it is actually seeming like an issue with animationForward
        // yes found the bug it was pulling the wrong keyframes

        keyframes: [
            {
                t: 0,
                rotationMatrix: new Mat4
            },
            {
                t: 0.25,
                rotationMatrix: Mat4.rotate({
                    angle: -90,
                    unit: "degrees",
                    axis: "X"
                })
            },
            {
                t: 0.5,
                rotationMatrix: new Mat4
            },
            {
                t: 1,
                rotationMatrix: new Mat4
            }
        ]
    };

    leftKneeJoint.animation = {
        // ...animationProps,
        duration: 2.0,
        unit: "s",
        iterations: "infinite",
        // direction: "alternate",
        // easing: "ease-in-out-cubic",
        keyframes: [
            {
                t: 0,
                rotationMatrix: new Mat4
            },
            {
                t: 0.25,
                rotationMatrix: Mat4.rotate({
                    angle: 89,
                    unit: "degrees",
                    axis: "X"
                })
            },
            {
                t: 0.5,
                rotationMatrix: new Mat4
            },
            {
                t: 1,
                rotationMatrix: new Mat4
            }
        ]
    };

    // now make the right leg
    // it's funny I said I was making the left leg but I was actually measuring my right leg
    // so let's double check the left leg joint angles to make sure they're correct

    const rightLegBase = new JointTreeRoot({
        name: "right leg base",
        children: [
            new Joint({
                name: "right leg hip joint",
                yawEnabled: true,
                pitchEnabled: true,
                rollEnabled: true,
                yawMax: 10,
                yawMin: -45,
                pitchMax: 60,
                pitchMin: -100,
                rollMax: 10,
                rollMin: -90,
                children: [
                    new Joint({
                        name: "right knee joint",
                        yawEnabled: false,
                        pitchEnabled: true,
                        rollEnabled: false,
                        pitchMax: 100,
                        pitchMin: 0,
                        // 43 cm
                        // let's build this leg vertically, so translate the knee joint down
                        translationMatrix: Mat4.translate({y: -0.43}),
                        children: [
                            new Joint({
                                name: "right ankle joint",
                                yawEnabled: true,
                                pitchEnabled: true,
                                rollEnabled: false, // I don't think the ankle is supposed to roll
                                yawMax: 45,
                                yawMin: -30,
                                pitchMax: 45,
                                pitchMin: -15,
                                translationMatrix: Mat4.translate({y: -0.4})
                            })
                        ]
                    })
                ]
            })
        ]
    }, gl);

    rightLegBase.setInitialTranslation({x: -0.12});

    const rightHipJoint = rightLegBase.children[0];
    const rightKneeJoint = rightLegBase.children[0].children[0];

    // rightHipJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: -90,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // };
    //
    // rightKneeJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: 90,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // };


    // now put both legs in a parent node
    // the parent node isn't really a joint in any way

    const legsBase = new SceneNode({
        name: "legs base",
        children: [
            leftLegBase,
            rightLegBase
        ]
    });

    // now let's move the legs base up to hip height
    legsBase.setInitialTranslation({y: 0.91});


    // const rightLeg = new Line({
    //     name: "right leg",
    //     p1: new Point3({x: -0.5, y: 0, z: 0}),
    //     p2: new Point3({x: 0, y: 0.7, z: 0}),
    //     color: Color.black
    // }, gl);

    // let's replace the torso line with a joint tree containing two joints, this represents the spine/torso
    // the first joint represents the hip axis, it's just a point of rotation, it doesn't exactly correspond to any muscle, I think
    // I think there is a large number of muscles that contribut to rotation about this joint
    // and then the second joint is a point of rotation for the upper torso, again this doesn't correspond to a physical joint in the same way that the limbs have joints
    // I will do the legs and feet next

    // again I want Z pointing forward

    const torsoBase = new JointTreeRoot({
        children: [
            new Joint({
                name: "torso hip point of rotation",
                yawEnabled: true,
                pitchEnabled: true,
                rollEnabled: true,
                yawMax: 60,
                yawMin: -60,
                pitchMax: 60,
                pitchMin: -30,
                rollMax: 30,
                rollMin: -30,
                children: [
                    new Joint({
                        name: "upper torso point of rotation",
                        yawEnabled: true,
                        pitchEnabled: true,
                        rollEnabled: true,
                        yawMax: 10,
                        yawMin: -10,
                        pitchMax: 5,
                        pitchMin: -5,
                        rollMax: 15,
                        rollMin: -15,
                        translationMatrix: Mat4.translate({y: 0.3}),
                    })
                ]
            })
        ]
    }, gl);


    const torsoHipJoint = torsoBase.children[0];
    // torsoHipJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 0,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: -10,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         },
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: 45,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // };




    // let's be a bit smarter
    // there is no reason why the neck joint shouldn't be oriented in the way I want it to by default, which has the Z axis pointing forward and Y axis pointing up, which is logical
    // right now it's not like that because I wanted to use distanceToTip for the upper spine, that's not necessary
    // we shouldn't have to rotate headBase, just translate it up

    // I want to render joints separately from skeleton

    const headBase = new JointTreeRoot({
        children: [
            new Joint({
                name: "neck joint",
                yawEnabled: true,
                pitchEnabled: true,
                rollEnabled: true,
                yawMax: 90,
                yawMin: -90,
                pitchMax: 90,
                pitchMin: -90,
                rollMax: 80,
                rollMin: -80,
                children: [
                    // eyeballs
                    new Joint({
                        name: "left eyeball",
                        yawEnabled: true,
                        pitchEnabled: true,
                        rollEnabled: false, // fun fact, eyeballs actually have muscles for rolling but they can't be controlled
                        yawMax: 45,
                        yawMin: -45,
                        pitchMax: 45,
                        pitchMin: -45,
                        // translate eyeball relative to the neck joint
                        // x means horizontal distance from nose
                        // y is vertical distance from adam's apple
                        // z is distance away from spine, depth of face
                        translationMatrix: Mat4.translate({x: 0.025, y: 0.14, z: 0.08})
                    }),
                    new Joint({
                        name: "right eyeball",
                        yawEnabled: true,
                        pitchEnabled: true,
                        rollEnabled: false,
                        yawMax: 45,
                        yawMin: -45,
                        pitchMax: 45,
                        pitchMin: -45,
                        translationMatrix: Mat4.translate({x: -0.025, y: 0.14, z: 0.08})
                    })
                ]
            })
        ],
        skeletonVisible: false
    }, gl);

    // this is now a child of the upper torso joint, so we need to adjust the y value accordingly
    // y is distance from upper torso joint to neck joint
    headBase.setInitialTranslation({y: 0.2});


    // now let's make the neck joint animate
    const neckJoint = headBase.children[0];
    // neckJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: 90,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // };

    // let's add two eyeballs
    // these should be part of the head joint tree




    // I want to try rotating some joints
    // let's bend the elbows to point forward

    // grab the elbow joint
    const rightElbowJoint = rightArmBase.children[0].children[0];

    // now rotate it 90 degrees about the y axis
    const deltaRotationRight = Mat4.rotate({
        angle: 90,
        unit: "degrees",
        axis: "Y"
    });



    // rightElbowJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: deltaRotationRight
    //         }
    //     ]
    // };

    const rightShoulderJoint = rightArmBase.children[0];
    // rightShoulderJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: -30,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // }

    const rightWristJoint = rightArmBase.children[0].children[0].children[0];
    // rightWristJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: -90,
    //                 unit: "degrees",
    //                 axis: "Z"
    //             })
    //         }
    //     ]
    // };

    // now do the left arm
    const leftElbowJoint = leftArmBase.children[0].children[0];
    const deltaRotationLeft = Mat4.rotate({
        angle: -90,
        unit: "degrees",
        axis: "Y"
    });
    leftElbowJoint.setInitialRotationMatrix(deltaRotationLeft);


    // okay so the right elbow is animating, let's now make the left shoulder animate simultaneously
    const leftShoulderJoint = leftArmBase.children[0];
    const leftShoulderRotation = Mat4.rotate({
        angle: -90,
        unit: "degrees",
        axis: "Z"
    });

    // leftShoulderJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 1,
    //             rotationMatrix: leftShoulderRotation
    //         }
    //     ]
    // };

    const leftWristJoint = leftArmBase.children[0].children[0].children[0];
    // leftWristJoint.animation = {
    //     ...animationProps,
    //     keyframes: [
    //         {
    //             t: 0,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: -90,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         },
    //         {
    //             t: 1,
    //             rotationMatrix: Mat4.rotate({
    //                 angle: 90,
    //                 unit: "degrees",
    //                 axis: "X"
    //             })
    //         }
    //     ]
    // };

    // we need to place the head and both arms onto the torso
    // get the last joint of the torso
    const torsoUpperJoint = torsoBase.children[0].children[0];
    console.log(torsoUpperJoint);

    torsoUpperJoint.addChild(leftArmBase);
    torsoUpperJoint.addChild(rightArmBase);
    torsoUpperJoint.addChild(headBase);

    // place the torso on top of the legs
    legsBase.addChild(torsoBase);

    const body = new SceneNode({
        name: "body",
        children: [
            legsBase
        ]
    });

    sceneRoot.addChild(body);

    // now let's make legs, torso, head
    // we can build the other parts with Lines

    // sceneRoot.addChild(rightArmBase);
    // sceneRoot.addChild(leftArmBase);

    // both of the arms are by default laid out straight on the Z axis
    // we should make the stick figure T posing such that it is standing on the Y axis
    // its torso and head are aligned with the Y axis, its feet are on the X axis
    // its arms are aligned with the X axis
    // its face is either facing +Z or -Z
    // it doesn't really matter
    // then the camera needs to be placed at its eye

    // okay let's make the legs first
    // but before we do that let's decide on the body hierarchy
    // remember, when the camera moves, we want the arms to move too, such that they don't appear to move at all relative to the camera
    // if when we rotate the camera we update its rotation matrix directly, then we could make the arms children of the camera, that would make the arms rotate with the camera
    // we also want the head to rotate with the camera
    // we do not want the legs and torso to rotate with the camera, most of the time
    // this actually depends on how much the camera is rotating
    // meaning that in real life you can rotate your head 90 degrees in either direction, you do this without moving your torso or legs, but if you want to rotate your "camera" in world rotation further than 90 degrees, you have to rotate your torso, and if you want to be comfortable and not twisting your torso, you would then want to rotate your legs too
    // so in real life the camera direction is a function of a chain of rotations
    // camera direction in real life is a function of eye rotation, neck rotation, torso rotation, and hip rotation
    // I think think we could simulate that quite nicely if we wanted to
    // to simulate that, we would need to place some joints in the body
    // so the eyes (combined into one) is a joint that can rotate on 2 axes
    // the neck is a joint that can rotate on 3 axes
    // the torso is a joint that can I think rotate on 3 axes
    // the hips (combined into one) is a joint that can rotate on 3 axes
    // then in real life when we want to look at something, I think it equates to an optimization problem, where we have multiple goals, one goal being to conserve energy and use as little motion as possible, and two being to align our body with the target, which maximizes comfort and minimizes twisting
    // for example, I think there is a narrow cone, a subset of our field of view cone, for which we prefer to just rotate our eyeballs to track targets, for example a phone screen, beyond that cone, there is a much larger cone where we prefer to rotate our eyeballs and neck simultaneously, this is for something like a computer screen or watching a sporting event from the front row, and then beyond that cone there is another cone where it becomes most preferrable to rotate the eyeballs, neck, and torso, and then another cone where it's best to rotate all 4 joints, and this applies for both pitch and yaw.
    // and in real life there is no algorithm for this, it is mostly subconscious and partly conscious decisions guiding how we rotate
    // in real life we are weighing many many constraints, for example our joints all have variable joint limits, that means that the range of motion of our joints depends on the physical position of our limbs and the position of other objects and surfaces touching us
    // that means the volume of your own body parts constrains the range of motion of each of your joints
    // and it means if you are for example sitting down in a chair, the chair constrains how much your hips and torso can yaw and pitch
    // those joints can't pitch back at all, and the neck may or may not be able to pitch back, depending on how high the back of the seat is and how tall the person is
    // these variable joint limits can all be calculated in real time, but you need more and more information about the world to make the simulation accurate
    // for example you need an accurate model of a human body, with correctly shaped parts, and you need to know how squishy the body parts are, and you need to have accurate models of objects in the world and how squishy or movable they are

    // but back to where we're at in the present moment, we need to decide how much of a body to build and how many joints to place inside of it, and how the camera interacts with it
    // we could start with a simplified model in which we tie pitching the camera to pitching the neck joint, and we tie yawing the camera to yawing the whole body, yes this makes sense, and then over time we will make this simulation more accurate
    // in this model we don't actually rotate the camera at all, the camera is placed within the body hierarchy
    // we will need to adjust the camera code to handle this fact
    // so AWSD will move the whole body, yawing the camera will yaw the whole body, pitching the camera will pitch the neck joint
    // we could consider this to be part of first-person mode, or we could make this another mode like first-person-embodied, or something like that, or make it a flag on the scene to render a body when in first person mode and in that case to place the camera in the correct spot within the body hierarchy



    return sceneRoot;
}






















import {classNameToClass, classToClassName} from "./class-registry.js";
import {SceneObject} from "./scene-object.js";
import {SceneNode} from "./scene-node.js";
import {Point3} from "./math/point3.js";
import {Ray} from "./math/ray.js";
import {SceneRoot} from "./scene-root.js";

export function resizeCanvasToDisplaySize(canvas) {
    const dpr = window.devicePixelRatio;
    const displayWidth = canvas.clientWidth * dpr;
    const displayHeight = canvas.clientHeight * dpr;

    const needResize = canvas.width !== displayWidth || canvas.height !== displayHeight;

    if (needResize) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
    }

    return needResize;
}

export function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const success = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (success) {
        return shader;
    }

    console.log(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
}

export function createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    const success = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (success) {
        return program;
    }

    console.log(gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
}

// convert JSON scene graph to class instance scene graph
export function objectToClassInstance(object, gl) {
    // this handles the children array of SceneNodes, it turns each entry into a SceneNode
    if (object instanceof Array) {
        for (let i = 0; i < object.length; i++) {
            object[i] = objectToClassInstance(object[i], gl);
        }
    } else if (object instanceof Object) {
        for (const prop in object) {
            object[prop] = objectToClassInstance(object[prop], gl);
        }
    }
    const constructor = classNameToClass[object.type];
    if (constructor) {
        // now finally if this object is supposed to be a class then call the constructor with object as the props object
        return new constructor(object, gl);
    } else {
        return object;
    }
}

// we draw SceneObjects not SceneNodes
// but SceneNodes can have child SceneObjects
export function drawSceneObject(sceneObject) {
    if (!sceneObject) return;

    if (sceneObject instanceof SceneObject) {
        sceneObject.draw();
    }

    if (sceneObject instanceof SceneNode) {
        for (const childNode of sceneObject.children) {
            drawSceneObject(childNode);
        }
    }
}

export function canvasPosToWorld({x, y, canvas, camera, sceneInfo}) {
    const aspectRatio = canvas.width / canvas.height;
    const viewport = camera.getViewport(aspectRatio);

    // convert position from canvas space to camera space
    // this is a point somewhere on the viewport, which is the near face of the viewing frustum
    const pos_cameraSpace = new Point3({
        x: x / canvas.clientWidth * (viewport.right - viewport.left) + viewport.left,
        y: (1 - y / canvas.clientHeight) * (viewport.top - viewport.bottom) + viewport.bottom,
        z: -camera.near
    });

    // now convert to world space
    return camera.getWorldTransform(sceneInfo).times(pos_cameraSpace);
}

export function hitTest(sceneNode, ray, hitResult) {

    if (!sceneNode) return;

    // get bounding aabb

    if (sceneNode instanceof SceneRoot) {
        for (const child of sceneNode.children) {
            hitTest(child, ray, hitResult);
        }
    } else {
        const aabb = sceneNode.getBoundingAABB();
        if (!aabb) return;

        const worldToObject = sceneNode.getWorldTransform().toInverse();
        const rayLocal = new Ray({
            origin: worldToObject.times(ray.origin),
            direction: worldToObject.times(ray.direction)
        });

        const {
            hit,
            minT
        } = aabb.hitTest(rayLocal);

        if (hit && minT < hitResult.minT) {
            hitResult.minT = minT;
            hitResult.closestObject = sceneNode;
        }
    }

    // if (!sceneObject) return;
    //
    // if (sceneObject instanceof SceneObject) {
    //     const aabb = sceneObject.getAABB();
    //
    //     // convert ray to object space
    //     // that's object.transform.inverse * ray.origin, and direction
    //
    //     const worldToObject = sceneObject.getWorldTransform(sceneInfo).toInverse();
    //
    //     const rayLocal = new Ray({
    //         origin: worldToObject.times(ray.origin),
    //         direction: worldToObject.times(ray.direction)
    //     });
    //
    //     const {
    //         hit,
    //         minT
    //     } = aabb.hitTest(rayLocal);
    //
    //     if (hit && minT < hitResult.minT) {
    //         hitResult.minT = minT;
    //         hitResult.closestObject = sceneObject;
    //     }
    // }
    //
    // if (sceneObject instanceof SceneNode) {
    //     for (const childNode of sceneObject.children) {
    //         hitTest(childNode, ray, hitResult, sceneInfo);
    //     }
    // }
}





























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

// note: we need to make a function here that converts a scene graph class instances tree to a json tree
// note: we need to make sure that there aren't public properties which form circular references
// we can have circular references, but use a private variable so it doesn't get serialized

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

export function canvasPosToWorld({x, y, canvas, camera}) {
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
    return camera.getWorldTransform().times(pos_cameraSpace);
}





























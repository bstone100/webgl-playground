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

    // console.log(gl.getShaderInfoLog(shader));
    alert("vertex shader compilation error: " + gl.getShaderInfoLog(shader));

    gl.deleteShader(shader);
}

export function createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    const success = gl.getProgramParameter(program, gl.LINK_STATUS);

    if (success) {
        // let's get the locations of all attributes and uniforms from the program and attach them to some object
        // don't use the program object, make a new class, actually that's overkill, we're just storing the locations nothing else

        // see: https://github.com/songho/webgl/blob/master/files/js/webglUtils.js#L257
        program.attributes = {};
        program.uniforms = {};

        // let's do the attributes first, they will be simpler since there shouldn't be structs or arrays
        const attributeCount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
        for (let i = 0; i < attributeCount; i++) {
            const attributeInfo = gl.getActiveAttrib(program, i);
            // use the name to get the attribute location, then save the location
            const name = attributeInfo.name;
            const attributeLocation = gl.getAttribLocation(program, name);
            // enable the attribute
            gl.enableVertexAttribArray(attributeLocation);
            program.attributes[name] = attributeLocation;
            // then access with: program.attributes.name
        }

        // now do uniforms, these could be arrays or structs or neither
        const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < uniformCount; i++) {
            const uniformInfo = gl.getActiveUniform(program, i);
            // contains size (array length), type, name

            // there won't be a uniform for an array or struct, we will just see uniforms for each child of the array or member of the struct

            // note: we need to handle arrays of struct instances
            // name format: lights[0].color
            // so for this case we need there to be an array at program.uniforms.lights
            // each element of program.uniforms.lights needs to be an object mapping property name to uniform location like: program.uniforms.lights[i].color

            // I guess there could also be a struct of arrays like program.uniforms.scene.lights[i].color

            // can we do random indexing into an array in js?
            // I think that the uniforms should appear in array order, in fact there is no reason why they wouldn't
            // so we can probably just do array.push

            // when we encounter a "." or "[" we need to then loop through the string to find further instances of "." or "["
            // we could also just put each name through a loop, in fact let's do that

            // okay these are the actual rules from the docs:
            // and this is about what appears in the gl.getActiveUniform list

            // single basic type: one entry with the name of the uniform
            // array of basic type: one entry with the name of the uniform suffixed with [0]
                // this means an array of a basic type will only show up once in a loop of gl.getActiveUniform
                // we have to loop through the other members of the array and get the uniform location using the name, so the uniform location exists for these other members but they aren't considered an "active uniform"
            // struct: one entry for each member of the struct
            // array of struct or array: one entry for each member of the array

            // these rules mean that uniform.type will always be one of the basic types, we will never get an entry here representing an array or struct itself

            // okay so those are the cases that we need to handle
            // how to identify each case

            // also I think to summarize the rules: every uniform outlet with a basic type gets a uniform location (gl.getUniformLocation), container objects like structs and arrays may or may not get a uniform location, but it doesn't matter because we can only set the value of basic types, only uniform outlets with a basic type are consided an active uniform (gl.getActiveUniform), only the first entry of a basic array is considered an active uniform
            // so the set from gl.getActiveUniform is a subset of gl.getUniformLocation, which only has outlets

            // alright that's enough info to make this work

            // now let's design this algorithm
            // uniformInfo.name, type, and size will be needed in every iteration
            // I think we just need to look at the end of the name to figure out what this is
            // I think the end of a name will either be a property string or [0]
            // so we can identify that case by checking that the name ends in [0]

            // I think in all other cases we can just walk the path and make the objects or arrays as needed
            // there could be nested arrays
            // we could walk the path by splitting the whole string by "."
            // then, the path subitems are guarenteed to be an object or array
            // if a path subitem contains "[" then the subitem can be further broken down into an array and its children
            // that's the whole algo
            // let's code


            // split into main parts
            const dotParts = uniformInfo.name.split(".");
            // now walk the path, building all directories along the way
            // don't handle internal arrays yet, assume just structs for now

            // we could do all the parts before the end, then handle the last part specially

            let prevObj = program.uniforms;
            for (let dotPartIndex = 0; dotPartIndex < dotParts.length - 1; dotPartIndex++) {
                const dotPart = dotParts[dotPartIndex];
                // let's handle the case where part is an array entry
                // there is the possibility where part indexes into multiple arrays like:
                // arr[0][0][0]
                // in that case we would do prevObj["arr"] = []

                // we could do another for loop inside of here, first splitting part into more parts via "["
                // we know the first item is an array and the following parts are indexes into a series of subarrays
                // we also know the last part is an object
                const bracketParts = dotPart.split("[");

                if (bracketParts.length === 1) {
                    // normal case
                    // first check if object already exists
                    if (!prevObj[dotPart]) {
                        prevObj[dotPart] = {};
                    }
                    prevObj = prevObj[dotPart];
                } else {
                    // ["arr", "0]", "0]", "0]"]
                    // handle the first part specially
                    const firstBracketPart = bracketParts[0];
                    if (!prevObj[firstBracketPart]) {
                        prevObj[firstBracketPart] = [];
                    }
                    prevObj = prevObj[firstBracketPart];
                    // now loop through the parts before the last part
                    // this only runs when bracketParts.length >= 3
                    for (let i = 1; i < bracketParts.length - 1; i++) {
                        const bracketPart = bracketParts[i];
                        // there is an "]" at the end bracketPart, remove it
                        const arrIndex = bracketPart.slice(0, -1); // cut off last character
                        // we don't need to convert this to a number, we can index into an array using a number string

                        // reach into prevObj which is an array using arrIndex
                        if (!prevObj[arrIndex]) {
                            prevObj[arrIndex] = []; // this is another array
                        }
                        prevObj = prevObj[arrIndex];
                    }

                    // handle the last part specially
                    // make the last part an object
                    const lastBracketPart = bracketParts.at(-1);
                    const arrIndex = lastBracketPart.slice(0, -1); // remove "]"
                    if (!prevObj[arrIndex]) {
                        prevObj[arrIndex] = {};
                    }
                    prevObj = prevObj[arrIndex];

                }
            }

            // now we have one last part, it's either a simple property or it ends with [0] so its the start of an array
            // we can just check if it ends with [0]
            const lastDotPart = dotParts.at(-1);
            if (lastDotPart.endsWith("[0]")) {
                // this could be another stupid case with arr[][][][]
                // we should handle this above
            } else {
                prevObj[lastDotPart] = gl.getUniformLocation(program, uniformInfo.name);
            }

            // now we're at the end of the parts, prevObj is a reference to an empty object
            // we'll set it to the result of gl.getUniformLocation
            prevObj = gl.getUniformLocation(program, uniformInfo.name);


        }

        return program;
    }

    // console.log(gl.getProgramInfoLog(program));
    alert("shader linking error: " + gl.getProgramInfoLog(program));

    gl.deleteProgram(program);
}

export async function loadTexture(gl, url) {
    return new Promise(resolve => {
        const texture = gl.createTexture();

        const image = new Image();
        image.src = url;
        image.addEventListener("load", () => {
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.bindTexture(gl.TEXTURE_2D, null); // unbind
            resolve(texture);
        });
    });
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





























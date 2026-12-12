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

        parseAttributeLocations(gl, program);
        parseUniformLocations(gl, program);

        // at this point, all of the attributes have been enabled
        // and all of the attribute and uniform locations have been stored in program.attributes and program.uniforms

        return program;
    }

    // console.log(gl.getProgramInfoLog(program));
    alert("shader linking error: " + gl.getProgramInfoLog(program));

    gl.deleteProgram(program);
}

export function parseAttributeLocations(gl, program) {
    const attributeCount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < attributeCount; i++) {
        const attributeInfo = gl.getActiveAttrib(program, i);
        // use the name to get the attribute location, then save the location
        const name = attributeInfo.name;
        const attributeLocation = gl.getAttribLocation(program, name);
        // enable the attribute
        // warning: VAO requires you to re-enable this during setup of the VAO
        gl.enableVertexAttribArray(attributeLocation);
        program.attributes[name] = attributeLocation;
    }
}

// this could be done in a cleaner way
// recursively would be cleaner
export function parseUniformLocations(gl, program) {
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
        const uniformInfo = gl.getActiveUniform(program, i);
        // contains size (array length), type, name
        // uniformInfo.name could be something like scene.things[3][4].colors[0][4][4].blue.red
        // or scene.red[0]
        // but probably it will be something like u_cameraPos
        // but it could be u_spotLights[5].worldTransform
        // I am trying to handle all cases here

        // start by splitting everything with a dot as the delimeter
        // then we're going to walk the name from start to end like a path, creating directories along the way as needed
        const dotParts = uniformInfo.name.split(".");

        // keep a reference to the previous directory in the chain
        let prevObj = program.uniforms;

        // iterate through each dot part
        for (let dotPartIndex = 0; dotPartIndex < dotParts.length; dotPartIndex++) {
            // a dot part could look like: thing
            // or it could look like: thing[3][4][0]
            const dotPart = dotParts[dotPartIndex];

            // split the dot part into bracket parts, using "[" as the delimeter
            // this will make something like: ["thing", "3]", "4]", "0]"]
            const bracketParts = dotPart.split("[");

            if (bracketParts.length === 1) {
                // if there is only one bracket part, that means there were no brackets

                // if this was the last dot part, we're at the end of the name
                // the whole name is used to look up the uniform location
                if (dotPartIndex === dotParts.length - 1) {
                    // bug: this does not do what we want it to do
                    // prevObj = gl.getUniformLocation(program, uniformInfo.name);
                    prevObj[dotPart] = gl.getUniformLocation(program, uniformInfo.name);
                } else {
                    if (!prevObj[dotPart]) {
                        // declare that this dot part is a property of the previous object
                        prevObj[dotPart] = {};
                    }
                    prevObj = prevObj[dotPart];
                }
            } else {
                // if there are multiple bracket parts, we will be making at least one array
                // handle the first part specially, this is like "thing", make it an array
                const firstBracketPart = bracketParts[0];
                if (!prevObj[firstBracketPart]) {
                    prevObj[firstBracketPart] = [];
                }
                prevObj = prevObj[firstBracketPart];

                // now loop through the parts prior the last part
                for (let i = 1; i < bracketParts.length - 1; i++) {
                    // this is like "3]"
                    const bracketPart = bracketParts[i];
                    // chop off the "]" to make "3"
                    const arrIndex = bracketPart.slice(0, -1);
                    // index into the previous array
                    if (!prevObj[arrIndex]) {
                        prevObj[arrIndex] = [];
                    }
                    prevObj = prevObj[arrIndex];
                }

                // now handle the last bracket part
                if (dotPartIndex === dotParts.length - 1) {
                    // we're at the end of bracketParts and the end of dotParts
                    // that means we've reached a basic array
                    // this last bracket part must be equal to "0]"

                    // uniformInfo.size tells us how long this array is
                    // loop through, grabbing the uniform location
                    for (let indexIntoBasicArray = 0; indexIntoBasicArray < uniformInfo.size; indexIntoBasicArray++) {
                        // this will be like:
                        // scene.thing.red.blue[0]
                        // scene.thing.red.blue[1]
                        // scene.thing.red.blue[2]
                        // ...
                        const name = `${uniformInfo.name.slice(0, -3)}[${indexIntoBasicArray}]`;
                        prevObj[indexIntoBasicArray] = gl.getUniformLocation(program, name);
                    }
                } else {
                    // we're at the end of bracketParts but not the end of dotParts
                    const lastBracketPart = bracketParts.at(-1);
                    const arrIndex = lastBracketPart.slice(0, -1); // remove "]"
                    // index into the previous array, just setting this to an empty object
                    if (!prevObj[arrIndex]) {
                        prevObj[arrIndex] = {};
                    }
                    prevObj = prevObj[arrIndex];
                }
            }
        }
    }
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





























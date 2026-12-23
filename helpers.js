import {classNameToClass, classToClassName} from "./class-registry.js";
import {Point3} from "./math/point3.js";
import {SceneNode} from "./scene-node.js";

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

// let's cache file contents here
// for a json file that's a json object
// for a js file that's the buildScene function
// we're not actually caching file contents, we're just storing a reference to something that will produce instances of that file
// for json its an Object reference, every time we need an instance, we call objectToClassInstance on the Object
// for js its a Function reference, when we need an instance, we call the function directly
// we can use one Map for this

// what do we call this pattern, this might be the factory pattern, I'm not sure
// but I don't like that term, so I'm not going to use it
// we could call these scene graph files since they all represent part of a scene graph even if they aren't a full scene

// we can't cache the json root obj since we're modifying it in objectToClassInstance
// cache the json string instead

const sceneGraphImportMap = new Map;

// load json or js
export async function loadSceneGraphFile(path) {
    if (path.endsWith(".json")) {
        const jsonString = await fetch(path).then(res => res.text());
        sceneGraphImportMap.set(path, jsonString);
    } else if (path.endsWith(".js")) {
        const { buildScene } = await import(path);
        sceneGraphImportMap.set(path, buildScene);
    }
}

export async function makeClassInstanceTreeFromFile(path, gl, props = {}) {
    if (!sceneGraphImportMap.has(path)) {
        await loadSceneGraphFile(path);
    }
    if (path.endsWith(".json")) {
        const rootObj = JSON.parse(sceneGraphImportMap.get(path));
        return objectToClassInstance(rootObj, gl, props);
    } else if (path.endsWith(".js")) {
        const buildScene = sceneGraphImportMap.get(path);
        return buildScene(gl, props);
    }
    return null;
}

// import a SceneRoot as a SceneNode so it can be placed into another scene
export async function importSceneAsNode(path, gl) {
    // load the scene with all the default nodes it can create turned off
    const sceneRoot = await makeClassInstanceTreeFromFile(path, gl, {
        gridVisible: false,
        axesVisible: false,
        groundVisible: false,
        wallsVisible: false,
        camera: null
    });
    // now swap the children into a SceneNode
    // we could just spread the SceneRoot into a SceneNode, the SceneNode will pick up any SceneNode properties like children and name that were set on the SceneRoot
    // const sceneNode = new SceneNode(sceneRoot);
    return new SceneNode(sceneRoot);
}

// this function takes a tree of generic javascript objects and turns it into a tree of class instances
// we need this because there is no built in way to properly serialize and deserialize class instances
// this function is now async because it can cause other files to load
export async function objectToClassInstance(object, gl, props = {}) {
    // object could be any type
    // if it's an array, recursively convert its members to class instances if possible
    // if it's an object, recursively convert its properties to class instances if possible
    if (object instanceof Array) {
        for (let i = 0; i < object.length; i++) {
            object[i] = await objectToClassInstance(object[i], gl);
        }
    } else if (object instanceof Object) {
        for (const prop in object) {
            object[prop] = await objectToClassInstance(object[prop], gl);
        }
    }

    const constructor = classNameToClass[object.type];

    // object is supposed to be an instance of one of our registered classes
    if (constructor) {
        // call the class constructor with the object as props
        // also pass in extra props that may have come from elsewhere
        return new constructor({...object, ...props}, gl);
    }

    const fileName = object.fromFile;

    // object is pointing to another file
    // we need to convert that file into a class instance tree, and then insert that tree into this tree that we've been building
    if (fileName) {
        // pass this object as additional props for the root node of the file
        // warning: this will cause "fromFile" to be set as a property on the resulting object, just keep that in mind
        return makeClassInstanceTreeFromFile(fileName, gl, object);
    }

    // otherwise just return object with no changes
    return object;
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

export function findNodeByName(name, node) {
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



























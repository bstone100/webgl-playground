import {SceneNode} from "./scene-node.js";
import {Grid2} from "./meshes/grid2.js";
import {Color} from "./math/color.js";
import {Axes} from "./composite-meshes/axes.js";
import {Camera} from "./camera.js";
import {Mat4} from "./math/mat4.js";
import {Vec3} from "./math/vec3.js";
import {PointLight} from "./lights/point-light.js";
import {SpotLight} from "./lights/spot-light.js";
import {AmbientLight} from "./lights/ambient-light.js";
import {clamp} from "./math/utils.js";
import {Box} from "./meshes/box.js";
import {Walls} from "./composite-meshes/walls.js";
import {Sphere} from "./meshes/sphere.js";

export class SceneRoot extends SceneNode {
    #activeCamera = null;
    #grid = null;
    #axes = null;
    #ground = null;
    #walls = null;
    #startTime = null; // time at the start of the game
    #previousTime = null; // time of previous frame
    #currentTime = null; // time of current frame
    #isPaused = false;
    #isStarted = false;
    #activationTime = null; // time when this scene was loaded
    #deltaTime = 0; // time since previous frame
    #elapsedTime = 0; // total delta time since since start of game
    #shaderPrograms = null;
    #textures = null;

    constructor(props, gl) {
        super(props);

        const {
            gridVisible = true,
            axesVisible = true,
            groundVisible = false,
            wallsVisible = false
        } = props;

        this.gridVisible = gridVisible;
        this.axesVisible = axesVisible;
        this.groundVisible = groundVisible;
        this.wallsVisible = wallsVisible;

        this.gl = gl;

        if (this.gridVisible) {
            this.showGrid();
        }
        if (this.axesVisible) {
            this.showAxes();
        }
        if (this.groundVisible) {
            this.showGround();
        }
        if (this.wallsVisible) {
            this.showWalls();
        }
    }

    isSceneRoot() {
        return true;
    }

    isStarted() {
        return this.#isStarted;
    }

    getCurrentTime() {
        return this.#currentTime;
    }

    getStartTime() {
        return this.#startTime;
    }

    getActivationTime() {
        return this.#activationTime;
    }

    getDeltaTime() {
        return this.#deltaTime;
    }

    getElapsedTime() {
        return this.#elapsedTime;
    }

    setShaderPrograms(shaderPrograms) {
        this.#shaderPrograms = shaderPrograms;
    }

    setTextures(textures) {
        this.#textures = textures;
    }

    getShader(name) {
        return this.#shaderPrograms.get(name);
    }

    getTexture(name) {
        return this.#textures.get(name);
    }

    // this is called when this scene is set to be the active scene
    activate() {
        this.#activationTime = performance.now();
    }

    // this function means that the user was previously in edit mode, and now they are starting the game/simulation at t = 0
    // but it doesn't mean that this is the first render, the scene was already being rendered
    start() {
        if (!this.#isStarted) {
            this.#startTime = performance.now();
            this.#elapsedTime = 0;
            this.#isStarted = true;
            this.#isPaused = false;
        }
    }

    // this means that we are in play mode, and the user wants to freeze the scene in place
    pause() {
        if (this.#isStarted && !this.#isPaused) {
            this.#isPaused = true;
        }
    }

    resume() {
        if (this.#isStarted && this.#isPaused) {
            this.#isPaused = false;
        }
    }

    // should probably reload the scene
    // meaning go through scene graph and make each node reset its transform and velocity back to the initial value
    reset() {
        this.#startTime = null;
        this.#isPaused = false;
        this.#isStarted = false;

        this.resetMotionVariables();
    }

    // update time, then recursively integrate and animate scene graph
    // this is where we need to handle being started and paused
    // don't advance animations or integrate forward if not started or paused
    // except for the active camera, which so conveniently we have access to right here
    // camera doesn't need delta time or elapsed time
    updateSubtreeTransform() {
        this.#currentTime = performance.now();

        // advance game time forward
        if (this.#isStarted && !this.#isPaused) {
            if (this.#previousTime !== null) {
                this.#deltaTime = this.#currentTime - this.#previousTime;
                this.#elapsedTime += this.#deltaTime;
            }
        }

        this.#previousTime = this.#currentTime;

        if (this.#isStarted && !this.#isPaused) {
            // recurse down the scene graph, updating animations and integrating physics
            super.updateSubtreeTransform();
        } else {
            // just update the camera
            this.getActiveCamera().updateSubtreeTransform();
        }
    }

    getActiveCamera() {
        if (this.#activeCamera) return this.#activeCamera;
        const cameras = [];
        this.getSubtreeObjectsOfType(Camera, cameras);
        if (cameras.length > 0) {
            this.#activeCamera = cameras[0];
            return this.#activeCamera;
        }
        this.#activeCamera = new Camera({
            translationMatrix: Mat4.translate({x: 2, y: 1, z: 10}),
            rotationMatrix: new Mat4({lookAt: new Vec3(), from: new Vec3({x: 2, y: 1, z: 10})}),
            parent: this
        });
        return this.#activeCamera;
    }

    setActiveCamera(camera) {
        this.#activeCamera = camera;
    }

    getPointLights() {
        const pointLights = [];
        this.getSubtreeObjectsOfType(PointLight, pointLights);
        if (pointLights.length > 0) return pointLights;
        const pointLight = new PointLight({
            translationMatrix: Mat4.translate({y: 1}),
            parent: this
        })
        pointLights.push(pointLight);
        return pointLights;
    }

    getSpotLights() {
        const spotLights = [];
        this.getSubtreeObjectsOfType(SpotLight, spotLights);
        return spotLights;
    }

    getAmbientLights() {
        const ambientLights = [];
        this.getSubtreeObjectsOfType(AmbientLight, ambientLights);
        if (ambientLights.length > 0) return ambientLights;
        const ambientLight = new AmbientLight({
            parent: this
        });
        ambientLights.push(ambientLight);
        return ambientLights;
    }

    // temporary solution, we can do better
    getSpheres() {
        const spheres = [];
        this.getSubtreeObjectsOfType(Sphere, spheres);
        return spheres;
    }

    showGrid() {
        if (!this.#grid) {
            this.#grid = new Grid2({
                color: new Color({r: 0, g: 0, b: 0, a: 0.5}),
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#grid.show();
        this.gridVisible = true;
    }

    hideGrid() {
        if (!this.#grid) return;
        this.#grid.hide();
        this.gridVisible = false;
    }

    showAxes() {
        if (!this.#axes) {
            this.#axes = new Axes({
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#axes.show();
        this.axesVisible = true;
    }

    hideAxes() {
        if (!this.#axes) return;
        this.#axes.hide();
        this.axesVisibles = false;
    }

    // this is a default, optional ground
    // we will need the option to provide our own ground for a scene
    showGround() {
        if (!this.#ground) {
            const height = 0.1;
            const yPos = -height / 2;
            const size = 10;
            this.#ground = new Box({
                width: size,
                depth: size,
                height,
                translationMatrix: Mat4.translate({y: yPos}),
                isSelectable: false,
                color: Color.white,
                parent: this
            }, this.gl);
        }
        this.#ground.show();
        this.groundVisible = true;
    }

    hideGround() {
        if (!this.#ground) return;
        this.#ground.hide();
        this.groundVisible = false;
    }

    getGround() {
        return this.#ground;
    }

    showWalls() {
        if (!this.#walls) {
            const size = 10;
            this.#walls = new Walls({
                wallThickness: 0.1,
                roomWidth: size,
                roomHeight: size,
                roomDepth: size,
                translationMatrix: Mat4.translate({y: size / 2}),
                color: Color.white,
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#walls.show();
        this.wallsVisible = true;
    }

    hideWalls() {
        if (!this.#walls) return;
        this.#walls.hide();
        this.wallsVisible = false;
    }

    getWalls() {
        return this.#walls;
    }
}























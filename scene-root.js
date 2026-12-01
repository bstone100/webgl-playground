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

export class SceneRoot extends SceneNode {
    #activeCamera = null;
    #grid = null;
    #axes = null;
    // we're going to track t directly here
    #startTime = null;
    #timeElapsed = 0;
    #previousTime = null;
    #currentTime = null;
    #isPaused = false;
    #isStarted = false;
    #activationTime = null;
    #timeElapsedAtPause = null;

    constructor(props, gl) {
        super(props);

        const {
            gridVisible = true,
            axesVisible = true,
        } = props;

        this.gridVisible = gridVisible;
        this.axesVisible = axesVisible;

        this.gl = gl;

        if (this.gridVisible) {
            this.showGrid();
        }
        if (this.axesVisible) {
            this.showAxes();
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

    getTimeElapsed() {
        return this.#timeElapsed;
    }

    getStartTime() {
        return this.#startTime;
    }

    getActivationTime() {
        return this.#activationTime;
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
            this.#timeElapsed = 0;
            this.#isStarted = true;
            this.#isPaused = false;
            this.#previousTime = null;
        }
    }

    // this means that we are in play mode, and the user wants to freeze the scene in place
    pause() {
        if (this.#isStarted && !this.#isPaused) {
            this.#isPaused = true;
            if (this.#timeElapsedAtPause === null) {
                this.#timeElapsedAtPause = this.#timeElapsed;
            } else {
                this.#timeElapsedAtPause = Math.max(this.#timeElapsed, this.#timeElapsedAtPause);
            }
        }
    }

    resume() {
        if (this.#isStarted && this.#isPaused) {
            this.#isPaused = false;
        }
    }

    reset() {
        this.#startTime = null;
        this.#previousTime = null;
        this.#isPaused = false;
        this.#timeElapsed = 0;
        this.#isStarted = false;
        this.#timeElapsedAtPause = null;
    }

    setTimeline(val) {
        // val in [0, 100]
        // I think you should have to pause the sim before you can scrub through time
        // and then if you have scrubbed backward and then resume time, then the slider needs to be notified and have its value update
        // the slider head should basically move forward until it reaches the end, then it will stay at the end
        // so we will need to convert time elapsed back into a val like:
        // val = timeElapsed / timeElapsedAtPause * 100
        // so we shouldn't clear timeElapsedAtPause after resuming

        // now how should we notify the slider


        // map the value from [0, 100] to [0, this.#timeElapsedAtPause]
        if (this.#isStarted && this.#isPaused) {
            // now do we actually change timeElapsed?
            // I think we do have to, but then that would mean we can't map using timeElapsed
            // we should instead record the paused time and map using that

            // wait no I think we need to record the elapsed time at the pause rather than the global time

            // maybe we shouldn't modify #timeElapsedAtPause until #timeElapsed surpasses it
            // meaning don't change #timeElapsedAtPause to a smaller value

            this.#timeElapsed = val / 100 * this.#timeElapsedAtPause;
        }
    }

    getTimelineVal() {
        if (this.#timeElapsedAtPause !== null) {
            return clamp(0, this.#timeElapsed / this.#timeElapsedAtPause * 100, 100);
        }
        return null;
    }

    // this gets called every frame
    // we need to track the time of the previous frame and get the delta from the previous frame to now
    draw() {
        // decide what t is here

        this.#currentTime = performance.now();

        if (this.#isStarted && !this.#isPaused) {
            if (this.#previousTime !== null) {
                const deltaTime = this.#currentTime - this.#previousTime;
                this.#timeElapsed += deltaTime;
            }
        }

        this.#previousTime = this.#currentTime;


        super.draw();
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

    showGrid() {
        if (!this.#grid) {
            this.#grid = new Grid2({
                color: new Color({r: 0, g: 0, b: 0, a: 0.5}),
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#grid.show();
    }

    hideGrid() {
        if (!this.#grid) return;
        this.#grid.hide();
    }

    showAxes() {
        if (!this.axes) {
            this.#axes = new Axes({
                isSelectable: false,
                parent: this
            }, this.gl);
        }
        this.#axes.show();
    }

    hideAxes() {
        if (!this.#axes) return;
        this.#axes.hide();
    }
}























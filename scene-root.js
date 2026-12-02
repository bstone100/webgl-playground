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

export class SceneRoot extends SceneNode {
    #activeCamera = null;
    #grid = null;
    #axes = null;
    #ground = null;
    // we're going to track t directly here
    #startTime = null;
    #timeElapsed = 0;
    #previousTime = null;
    #currentTime = null;
    #isPaused = false;
    #isStarted = false;
    #activationTime = null;
    #endOfTimelineTime = 5000;

    constructor(props, gl) {
        super(props);

        const {
            gridVisible = true,
            axesVisible = true,
            groundVisible = false,
        } = props;

        this.gridVisible = gridVisible;
        this.axesVisible = axesVisible;
        this.groundVisible = groundVisible;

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
            this.#endOfTimelineTime = Math.max(this.#timeElapsed, this.#endOfTimelineTime);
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
        this.#endOfTimelineTime = 5000;
    }

    setTimeline(val) {
        // map the value from [0, 100] to [0, this.#timeElapsedAtPause]
        if (this.#isStarted && this.#isPaused) {
            this.#timeElapsed = val / 100 * this.#endOfTimelineTime;
        }
    }

    getTimelineVal() {
        return clamp(0, this.#timeElapsed / this.#endOfTimelineTime * 100, 100);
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
        if (!this.#axes) {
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

    // this is a default, optional ground
    // we will need the option to provide our own ground for a scene
    showGround() {
        if (!this.#ground) {
            const height = 0.1;
            const yPos = -height / 2;
            this.#ground = new Box({
                width: 10,
                depth: 10,
                height,
                translationMatrix: Mat4.translate({y: yPos}),
                isSelectable: false,
                color: Color.white,
                parent: this
            }, this.gl);
        }
        this.#ground.show();
    }

    hideGround() {
        this.#ground.hide();
    }

    getGround() {
        return this.#ground;
    }
}























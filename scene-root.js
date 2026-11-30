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

export class SceneRoot extends SceneNode {
    #activeCamera = null;
    #grid = null;
    #axes = null;
    #startTime = null;
    #currentTime = null;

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

    get startTime() {
        return this.#startTime;
    }

    set startTime(startTime) {
        this.#startTime = startTime;
    }

    get currentTime() {
        return this.#currentTime;
    }

    set currentTime(currentTime) {
        this.#currentTime = currentTime;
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























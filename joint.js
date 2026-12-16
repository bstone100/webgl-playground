import {SceneNode} from "./scene-node.js";

export class Joint extends SceneNode {
    constructor(props) {
        super(props);

        // a joint will have no geometry, it's just storing some math properties

        const {
            xEnabled = true,
            yEnabled = true,
            zEnabled = true,
            // let's specify limits in degrees, and these are euler angles
            // I think min should be the lower value and max the higher value
            xMin = -90,
            xMax = 90,
            yMin = -90,
            yMax = 90,
            zMin = -90,
            zMax = 90
        } = props;

        this.xEnabled = xEnabled;
        this.yEnabled = yEnabled;
        this.zEnabled = zEnabled;

        this.xMin = xMin;
        this.xMax = xMax;
        this.yMin = yMin;
        this.yMax = yMax;
        this.zMin = zMin;
        this.zMax = zMax;
    }
}
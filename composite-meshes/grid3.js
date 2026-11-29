import {SceneNode} from "../scene-node.js";
import {Grid2} from "../meshes/grid2.js";
import {Mat4} from "../math/mat4.js";

export class Grid3 extends SceneNode {
    constructor(props, gl) {
        super(props);

        const {
            xLength = 10,
            yLength = 10,
            zLength = 10,
            // need to be 3 dimensions of rows/cols equivalent
            xSectors = 10,
            ySectors = 10,
            zSectors = 10,
            color
        } = props;

        this.xLength = xLength;
        this.yLength = yLength;
        this.zLength = zLength;
        this.xSectors = xSectors;
        this.ySectors = ySectors;
        this.zSectors = zSectors;

        // now let's build a whole bunch of Grid2s
        // we need to make ySectors amount of Grid2s on top of each other, let's do that first

        const bottom = -this.yLength / 2;
        const left = -this.xLength / 2;

        const deltaX = this.xLength / this.xSectors;
        const deltaY = this.yLength / this.ySectors;

        // we can go in any order it doesn't matter
        // there will be 2 groups of Grid2s, giving the appearance of a 3D grid

        // make the vertically stacked Grid2s first

        for (let i = 0; i <= this.ySectors; i++) {
            const yPos = bottom + i * deltaY; // set the grid to have this translation

            // need to pass xLength, zLength, xSectors, zSectors correctly
            const grid = new Grid2({
                xLength: this.xLength,
                zLength: this.zLength,
                xSectors: this.xSectors,
                zSectors: this.zSectors,
                translationMatrix: Mat4.translate({y: yPos}),
                parent: this
            }, gl);
        }

        // now make a second set of Grid2s, I think these could be rotated about their x or z axis, it doesn't matter

        for (let i = 0; i <= this.xSectors; i++) {
            const xPos = left + i * deltaX;

            // need to be careful with the grid lines here since this grid will be rotated to be vertical
            const grid = new Grid2({
                // this.yLength should be the xLength of the 2d grid
                // this.zLength for zLength
                xLength: this.yLength,
                zLength: this.zLength,
                xSectors: this.ySectors,
                zSectors: this.zSectors,
                rotationMatrix: Mat4.rotate({
                    angle: 90,
                    unit: "degrees",
                    direction: "clockwise",
                    axis: "Z"
                }),
                translationMatrix: Mat4.translate({x: xPos}),
                parent: this
            }, gl);
        }

        if (color) {
            this.setColor(color);
        }
    }
}
































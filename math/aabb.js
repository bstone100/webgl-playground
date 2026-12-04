import {Point3} from "./point3.js";
import {maxPoint, minPoint} from "./utils.js";

export class AABB {
    constructor(props = {}) {
        const {
            min = Point3.infinity,
            max = Point3.negativeInfinity
        } = props;

        this.min = new Point3(min);
        this.max = new Point3(max);
    }

    get right() {
        return this.max.x
    }

    get left() {
        return this.min.x;
    }

    get top() {
        return this.max.y;
    }

    get bottom() {
        return this.min.y;
    }

    get front() {
        return this.max.z;
    }

    get back() {
        return this.min.z;
    }

    get width() {
        return this.right - this.left;
    }

    get height() {
        return this.top - this.bottom;
    }

    get depth() {
        return this.front - this.back;
    }

    // this a value in local object space, and it's not necessarily at the object's local origin
    get center() {
        return new Point3({
            x: this.left + this.width / 2,
            y: this.bottom + this.height / 2,
            z: this.back + this.depth / 2
        });
    }

    get bottomMiddle() {
        return new Point3({
            x: this.left + this.width / 2,
            y: this.bottom,
            z: this.back + this.depth / 2
        });
    }

    getVertices() {
        return [
            // top face
            new Point3({x: this.right, y: this.top, z: this.front}),
            new Point3({x: this.right, y: this.top, z: this.back}),
            new Point3({x: this.left, y: this.top, z: this.back}),
            new Point3({x: this.left, y: this.top, z: this.front}),
            // bottom face
            new Point3({x: this.right, y: this.bottom, z: this.front}),
            new Point3({x: this.right, y: this.bottom, z: this.back}),
            new Point3({x: this.left, y: this.bottom, z: this.back}),
            new Point3({x: this.left, y: this.bottom, z: this.front})
        ];
    }

    // return a t value
    intersectPlane(ray, plane) {
        switch (plane) {
            case "right": return (this.right - ray.origin.x) / ray.direction.x;
            case "left": return (this.left - ray.origin.x) / ray.direction.x;
            case "top": return (this.top - ray.origin.y) / ray.direction.y;
            case "bottom": return (this.bottom - ray.origin.y) / ray.direction.y;
            case "front": return (this.front - ray.origin.z) / ray.direction.z;
            case "back": return (this.back - ray.origin.z) / ray.direction.z;
        }
    }

    testPlaneIntersection(p, face) {
        switch (face) {
            case "right":
            case "left": return p.y > this.bottom && p.y < this.top && p.z > this.back && p.z < this.front;
            case "top":
            case "bottom": return p.x > this.left && p.x < this.right && p.z > this.back && p.z < this.front;
            case "front":
            case "back": return p.x > this.left && p.x < this.right && p.y > this.bottom && p.y < this.top;
        }
    }

    // check all faces, return useful info
    hitTest(ray) {
        let minT = Infinity;
        let hit = false;
        for (const face of ["right", "left", "top", "bottom", "front", "back"]) {
            const t = this.intersectPlane(ray, face);
            if (t < 0) continue;
            const p = ray.at(t);
            const valid = this.testPlaneIntersection(p, face);
            if (valid) {
                hit = true;
                minT = Math.min(minT, t);
            }
        }
        return {
            hit,
            minT
        };
    }

    static from(vertices) {
        // allow both an array of values (gpu buffer format) or an array of Point3

        const aabb = new AABB;

        if (vertices[0] instanceof Point3) {
            for (const vertex of vertices) {
                aabb.min = minPoint(aabb.min, vertex);
                aabb.max = maxPoint(aabb.max, vertex);
            }
        } else if (typeof vertices[0] === "number") {
            for (let i = 0; i < vertices.length; i += 3) {
                const vertex = new Point3({
                    x: vertices[i],
                    y: vertices[i + 1],
                    z: vertices[i + 2]
                });
                aabb.min = minPoint(aabb.min, vertex);
                aabb.max = maxPoint(aabb.max, vertex);
            }
        }

        return aabb;
    }
}

























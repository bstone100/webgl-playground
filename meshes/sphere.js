import {SceneObject} from "../scene-object.js";
import {sphericalToCartesian} from "../math/utils.js";
import {Point3} from "../math/point3.js";
import {Vec3} from "../math/vec3.js";

export class Sphere extends SceneObject {
    constructor(props = {}, gl) {
        super(props, gl);

        const {
            radius = 0.25,
            resolution = 25
        } = props;

        this.radius = radius;
        this.resolution = Math.max(resolution, 4);

        this.setUp();
    }

    get vertices() {
        let vertices = [];

        // i loop is around the xz plane
        // j loop is around the xy plane
        const deltaAngle = 2 * Math.PI / this.resolution;
        for (let i = 0; i < this.resolution; i++) {
            const phi = i * deltaAngle;
            for (let j = 0; j < this.resolution; j++) {
                const theta = j * deltaAngle;

                const pos = sphericalToCartesian({
                    radius: this.radius,
                    theta,
                    phi
                });

                vertices.push(pos.x, pos.y, pos.z);
            }
        }

        return vertices;
    }

    // normals for sphere vertices are simple, just normalize the vertex
    // we don't even really need to provide normals, but I'll do it anyways
    get normals() {
        let normals = [];

        const deltaAngle = 2 * Math.PI / this.resolution;
        for (let i = 0; i < this.resolution; i++) {
            const phi = i * deltaAngle;
            for (let j = 0; j < this.resolution; j++) {
                const theta = j * deltaAngle;

                const normal = sphericalToCartesian({
                    radius: this.radius,
                    theta,
                    phi
                }).normalize();

                normals.push(normal.x, normal.y, normal.z);
            }
        }

        return normals;
    }

    // each set of 4 vertices on the surface forms a face, each face has 2 triangles, each triangle needs 3 indices
    get indices() {
        let indices = [];

        // let's go around the sphere like we did for the vertices and try to form triangles
        for (let i = 0; i < this.resolution; i++) { // around xz plane
            for (let j = 0; j < this.resolution; j++) { // around xy plane
                // let's describe the face
                // face is 4 vertices
                const bottomLeft = this.rotationsToIndex(i, j);
                const topLeft = this.rotationsToIndex(i, j + 1);
                const bottomRight = this.rotationsToIndex(i + 1, j);
                const topRight = this.rotationsToIndex(i + 1, j + 1);

                // now form two triangles from this face
                indices.push(topLeft, bottomLeft, bottomRight); // bottom left triangle
                indices.push(topLeft, bottomRight, topRight); // top right triangle
            }
        }

        return indices;
    }

    get indicesCount() {
        return this.resolution * this.resolution * 6;
    }

    rotationsToIndex(xzRotations, xyRotations) {
        xzRotations = xzRotations % this.resolution;
        xyRotations = xyRotations % this.resolution;
        return xzRotations * this.resolution + xyRotations;
    }

    // overload because we don't want to use the world aabb of the sphere
    // take the aabb, take the bottom middle vertex, then translate it using world space translation, then compare with ground
    intersectGround(ground) {
        const thisAABB = this.getLocalAABB();
        const bottomMiddleWorld = this.getWorldTransform().getTranslation().plus(thisAABB.bottomMiddle);

        const groundAABB = ground.getWorldAABB();

        if (bottomMiddleWorld.y < groundAABB.top) {
            return {
                intersects: true,
                yPos: groundAABB.top + this.radius
            }
        } else {
            return {
                intersects: false
            }
        }
    }

    intersectPlane(plane) {
        // okay plane can be any object, but we're going to use the top of its bounding box as the plane
        // in this function we're going to put this object's properties into the plane's space so that we can assume the surface normal is pointing up

        // first determine if there is an intersection
        // for a flat plane, the y value is the same for the whole plane, so we can just compare the sphere center y value to the plane

        // okay first put this sphere into plane space
        // we just need the sphere center, which is just the translation

        const sphereCenterWorld = this.getWorldTransform().getTranslation();
        const worldToPlane = plane.getWorldTransform().toInverse();

        let spherePos = worldToPlane.times(new Point3(sphereCenterWorld));
        const planeTop = plane.getLocalAABB().top;

        const intersects = spherePos.y - this.radius < planeTop;
        if (!intersects) {
            return {intersects};
        }

        let linearVelocity = worldToPlane.times(this.getLinearVelocity());
        const angularVelocity = worldToPlane.times(this.getAngularVelocity());

        // now reflect linear velo about surface normal
        linearVelocity = Vec3.reflect(linearVelocity, Vec3.up);

        // now add the contributions from the angular velo to the linear
        // we are saying that +2pi rad/sec about x axis (1 rotation/sec) adds +1 world unit / sec to linear velocity z
        // I think there may be some mistakes here
        // it's likely that just linearly adding the angular velo is wrong
        // it seems like the addition should be a function of the linear speed
        // so the higher the linear speed, the more the angular speed contributes
        // the lower the linear speed, the less the angular speed contributes to it
        // now how do we program that?
        // I don't know
        // we could map linear speed from like [0, 10] to [0, 1] or something like that and multiply the contribution by that
        // no that doesn't help
        // maybe we are making a mistake to assume that this always applies

        linearVelocity.x -= angularVelocity.z / (2 * Math.PI);
        linearVelocity.z += angularVelocity.x / (2 * Math.PI);


        // also find the point of intersection, or at least where the sphere should be
        // spherePos.y should be at planeTop + this.radius
        spherePos.y = planeTop + this.radius;

        // now need to put these values back into world or sphere local space
        // namely linear velocity and position, those are the only values that get changed potentially
        // note: it's not accurate to put our objects back into world space, we need to actually put them into parent space, but this works for now since this object is at the top level
        const planeToWorld = plane.getWorldTransform();
        linearVelocity = planeToWorld.times(linearVelocity);
        spherePos = planeToWorld.times(spherePos);

        // now return our results, let the caller apply the values
        return {
            intersects,
            newLinearVelocity: linearVelocity,
            newPos: spherePos
        }
    }
}
























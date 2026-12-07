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
        // only proceed if intersects is true

        // okay we know it intersects, now let's reflect the sphere's linear velocity about the surface normal
        // need to put the linear velocity into plane space
        // I didn't think about what space the linear velo that I declared was in, but it was definitely local space
        // so we would presumably need to first put linear velo into world space before we can put it into plane space
        // linear velo is a vector where magnitude and direction matter
        // I guess it makes sense that scale would affect velo, but we should probably make that a setting
        // put both linear and angular velocity into plane space

        // I see I made an error, the linear velocity we declared is relative to world space not local space
        // so it is detrimental to multiply it by this object's rotation
        // we still need to multiply it by the inverse of the plane's rotation
        // note: I'm confident its not in local space, but it could be in parent space not world space

        // now let's think about if the above applies to angular velocity as well
        //

        let linearVelocity = this.getLinearVelocity();
        linearVelocity = worldToPlane.times(linearVelocity);
        // let linearVelocity = worldToPlane.times(this.getLinearVelocityWorld());
        // this is the last question mark
        // it may be totally wrong to do raw matrix math on angles
        // yeah I'm pretty sure this is causing nonsense in some scenarios
        // but let's think
        // so I think the behavior is correct on the first bounce
        // why would this be right on the first bounce but cause undue acceleration on other bounces
        // first of all: there is no issue with doing matrix math on a vector of angles
        // rotating the vector won't change the magnitude (speed) of the rotation, unless there was a scale in the matrix
        // it just redistributes the same speed to different axes of rotation
        // now, is it correct to pre multiply by this sphere's transform?
        // when we integrate, angular speed should only decrease, right now
        // so I don't see a reason why it would speed up
        // okay I don't think angular velo is speeding up, it's that linear velo is speeding up when it hits a wall for some reason
        // let's test using angular velo local instead, see if that fixes it
        // yeah that did the trick, okay, we learned something
        // no that didn't fix everything, objects are still getting pulled to the walls near the end for some reason
        // const angularVelocity = worldToPlane.times(this.getAngularVelocityWorld());
        const angularVelocity = worldToPlane.times(this.getAngularVelocity());

        // now reflect linear velo about surface normal
        linearVelocity = Vec3.reflect(linearVelocity, Vec3.up);

        // now add the contributions from the angular velo to the linear
        // we are saying that +2pi rad/sec about x axis (1 rotation/sec) adds +1 world unit / sec to linear velocity z
        linearVelocity.x -= angularVelocity.z / (2 * Math.PI);
        linearVelocity.z += angularVelocity.x / (2 * Math.PI);

        // also find the point of intersection, or at least where the sphere should be
        // spherePos.y should be at planeTop + this.radius
        spherePos.y = planeTop + this.radius;

        // now need to put these values back into world or sphere local space
        // namely linear velocity and position, those are the only values that get changed potentially
        // let's put these back to local space: pointSphere = sphereWorldMat.inverse * planeWorldMat * pointPlane
        const worldToSphere = this.getWorldTransform().toInverse();
        const planeToWorld = plane.getWorldTransform();
        const planeToSphere = worldToSphere.times(planeToWorld);
        // linearVelocity = planeToSphere.times(linearVelocity);
        linearVelocity = planeToWorld.times(linearVelocity);
        // spherePos = planeToSphere.times(spherePos);
        // let's think more logically about what spherePos really is
        // we really never need to apply rotation to it since its in the center of the sphere
        // let's put it back to world space
        spherePos = planeToWorld.times(spherePos);
        // now can we simply translate spherePos to put it back to local space, and then finally set the local space translation?
        // let's try
        // hold on, what do we mean by local space, I think we're confusing local space and parent space
        // if this object's parent is the scene root, then world space = what I've been meaning when I say local space
        // and this object's parent is the scene root, so yeah
        // so it's really parent space that we're talking about
        // we had to specifically use plane space, but we haven't been using sphere space, we've been using sphere parent space

        // now return our results, let the caller apply the values
        return {
            intersects,
            newLinearVelocity: linearVelocity,
            newPos: spherePos
        }
    }
}
























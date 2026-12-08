import {SceneObject} from "../scene-object.js";
import {cartesianToSpherical, distance, sphericalToCartesian} from "../math/utils.js";
import {Point3} from "../math/point3.js";
import {Vec3} from "../math/vec3.js";
import {Ray} from "../math/ray.js";
import {Mat4} from "../math/mat4.js";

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
        // first see if this sphere intersects the plane
        // strategy: put this sphere into plane space and then compare the y value of this sphere to the top of the plane's aabb

        const sphereCenterWorld = this.getWorldTransform().getTranslation();
        const worldToPlane = plane.getWorldTransform().toInverse();

        let spherePos = worldToPlane.times(new Point3(sphereCenterWorld));
        const planeTop = plane.getLocalAABB().top;

        const intersects = spherePos.y - this.radius < planeTop;
        if (!intersects) {
            return {intersects};
        }

        // put the velocities into plane space
        let linearVelocity = worldToPlane.times(this.getLinearVelocity());
        const angularVelocity = worldToPlane.times(this.getAngularVelocity());

        // now reflect linear velo about surface normal
        linearVelocity = Vec3.reflect(linearVelocity, Vec3.up);

        // now add a contribution from the angular velocity to the linear velocity
        // meaning: make this sphere bounce in the direction it was spinning
        // we are saying that +2pi rad/sec about x axis (1 rotation/sec) adds +1 world unit / sec to linear velocity z
        // note: I just made this up, I don't know if it's accurate

        linearVelocity.x -= angularVelocity.z / (2 * Math.PI);
        linearVelocity.z += angularVelocity.x / (2 * Math.PI);

        // find where the sphere should be given that we don't want it to be inside of the plane
        spherePos.y = planeTop + this.radius;

        // now need to put linear velo and position back into world space before returning
        // note: we actually want to be putting them into parent space, not world space
        const planeToWorld = plane.getWorldTransform();
        linearVelocity = planeToWorld.times(linearVelocity);
        spherePos = planeToWorld.times(spherePos);

        return {
            intersects,
            newLinearVelocity: linearVelocity,
            newPos: spherePos
        }
    }

    // I need to figure out how the conservation of momentum equation fits into this
    // right now what we are doing is picking a new linear velocity by reflecting around the surface normal (bouncing)
    // and making the ball bounce in the direction it was spinning
    // this has a number of inaccuracies
    // for example, if both balls are moving in the same direction, but one has a higher speed and collides with the slower one, they are are both going to keep moving in the same direction, except some of the speed will be transferred from one ball to the other
    // in that case, it's incorrect to reflect linear velocity about the surface normal
    // I think the elastic collision equation replaces this reflection
    // and then in addition to the mass, we need to account for the elasticity of both spheres
    // in an inelastic collision, both objects have the same velocity after the collision
    // I think I'm gonna come back to this some other time and do something else now like shadows

    intersectSphere(other) {
        // let's start by testing intersection
        const thisPos = this.getWorldTransform().getTranslation();
        const otherPos = other.getWorldTransform().getTranslation();

        const d = distance(thisPos, otherPos);

        if (d > this.radius + other.radius) {
            return {intersects: false}
        }

        // find the point on the surface of this sphere that the ray between the two spheres goes through
        const ray = new Ray({
            origin: thisPos,
            direction: otherPos.minus(thisPos)
        });
        const t = this.radius / ray.direction.length();
        const hitPoint = ray.at(t);

        // the surface normal of the other sphere at the point of contact
        const surfaceNormal = hitPoint.minus(otherPos).normalize();

        let linearVelocity = this.getLinearVelocity();
        // reflect about the surface normal
        linearVelocity = Vec3.reflect(linearVelocity, surfaceNormal);

        // strategy for applying the angular contribution to linear velocity:
        // put both velocities into a coordinate system where the surface normal is pointing straight up

        // 1. put velos into other sphere space

        const otherSphereToWorld = other.getWorldTransform();
        const worldToOtherSphere = otherSphereToWorld.toInverse();
        linearVelocity = worldToOtherSphere.times(linearVelocity);
        let angularVelocity = worldToOtherSphere.times(this.getAngularVelocity());

        // 2. build a coordinate system where the surface normal is pointing up

        const surfaceNormalLocal = worldToOtherSphere.times(new Vec3(surfaceNormal));
        const {theta, phi} = cartesianToSpherical(surfaceNormalLocal);

        const rot1 = Mat4.rotate({
            angle: -phi,
            axis: "Y"
        });

        const rot2 = Mat4.rotate({
            angle: -theta,
            axis: "X"
        });

        // this matrix brings you from the coordinate system of the other sphere to a coordinate system where the surface normal at the point of contact is the y axis
        const rot = rot2.times(rot1); // premultiply

        linearVelocity = rot.times(linearVelocity);
        angularVelocity = rot.times(angularVelocity);

        // 3. add our angular contribution to the linear velocity

        linearVelocity.x -= angularVelocity.z / (2 * Math.PI);
        linearVelocity.z += angularVelocity.x / (2 * Math.PI);

        // 4. go back to world space

        linearVelocity = rot.toInverse().times(linearVelocity);
        linearVelocity = otherSphereToWorld.times(linearVelocity);

        // now find the position where this sphere should be at, such that it isn't inside of the other sphere

        const ray2 = new Ray({
            origin: otherPos,
            direction: thisPos.minus(otherPos)
        });
        const t2 = other.radius / ray2.direction.length();
        const hitPoint2 = ray2.at(t2); // the point on the other sphere's surface where the ray intersects

        const newPos = thisPos.plus(hitPoint2.minus(hitPoint));

        return {
            intersects: true,
            newLinearVelocity: linearVelocity,
            newPos
        }
    }
}
























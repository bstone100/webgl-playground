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

    intersectSphere(other) {
        // okay I want to test intersection with another sphere here
        // we need to see if the two spheres intersect with each other
        // this is the easiest collision check we're going to get to write
        // we just need to find the world position of both spheres and then get the distance from the center of one to the other
        // if the distance is less than the sum of their radii then we know there is an intersection
        // and then the following question is how do the spheres bounce off of each other
        // well I think the same rules as a plane apply
        // if we know where the hit point is, we can find where on each sphere this occurred
        // then we can find the surface normal at that point, that will be used for reflection
        // for the angular contribution, does this change at all?
        // I don't think so, since at least above it's only a function of the own object's rotation
        // however, I do suspect that a spinning ball impacting another spinning ball would be affected by the spin of the other ball
        // for example, if one ball is not spinning at all, and the other one is spinning fast, I suspect that the one that's not spinning would begin spinning after coming into contact with the spinning one

        // okay let's start by testing intersection
        const thisPos = this.getWorldTransform().getTranslation();
        const otherPos = other.getWorldTransform().getTranslation();

        const d = distance(thisPos, otherPos);

        if (d > this.radius + other.radius) {
            return {intersects: false}
        }

        // okay we know that these two spheres intersect now
        // we need to find the point in world space where they intersect
        // and we need to find where on each sphere that is
        // note: we are only going to calculate how this sphere is impacted, not the other one
        // I think to be accurate we need to look up the momentum equations because I think this object takes a contribution to its speed depending on the mass and the velocity of the other object

        // but first just find the point where they intersect
        // we can make a ray from one sphere center to the other and walk it and find t that is inside both spheres
        // but first what is the equation for a sphere surface
        // it is |P - C| = r, meaning the distance from a point to the center is the radius
        // so if two spheres are touching that means there is a point P that satisfies the equation for both spheres

        // okay my idea is that since we know the spheres intersect, we can make a ray from sphere center to sphere center
        // and then find the value t that is both on the ray and the surface of this sphere
        // you plug the ray equation into the sphere equation to find t
        // t = sqrt(r^2/d•d) where r is the radius of this sphere, and d is C2 - C1, where C2 is the other sphere's center and C1 is this sphere's center
        // this actually simplifies to t = r / |d|
        // yeah that makes sense if you think about it
        // then plug the t value into the ray equation to get the point on the ray which is a point on the sphere

        // then we can find the surface normal on the other sphere using that point

        const ray = new Ray({
            origin: thisPos,
            direction: otherPos.minus(thisPos)
        });
        const t = this.radius / ray.direction.length();
        const hitPoint = ray.at(t);

        // so hitPoint is a point on this sphere as well as the other sphere
        // note this assumes that we've caught the intersection right after it happened, the spheres aren't embedded deep into each other

        // okay what do we do then
        // we need to reflect the linear velocity of this sphere about the surface normal of the other sphere at the hit point
        // find that surface normal
        // it's hitPoint - otherPos normalized

        const surfaceNormal = hitPoint.minus(otherPos).normalize();

        let linearVelocity = this.getLinearVelocity();
        // reflect about the surface normal
        linearVelocity = Vec3.reflect(linearVelocity, surfaceNormal);

        // now in order to apply the angular contribution to the linear velocity, we could try the same approach we used for a plane
        // that means we need to get the linear and angular velocity into sphere space
        // but it isn't just in sphere space, we need a coordinate system where the surface normal is the up vector
        // so we would need to first transform using the inverse of the other sphere's transform
        // and then we would need to apply a temporary transform to both the other sphere and this sphere's velocities such that the other sphere's surface normal is pointing up
        // how do we find that rotation?
        // I have some ideas
        // we could put the surface normal vector into spherical coordinates to get theta and phi
        // and then we could apply the reverse of theta and phi to put the surface normal pointing up
        // okay let's try that

        // first get the inverse transform of the other sphere
        const otherSphereToWorld = other.getWorldTransform();
        const worldToOtherSphere = otherSphereToWorld.toInverse();
        // now put the linear and angular velo into other sphere space
        linearVelocity = worldToOtherSphere.times(linearVelocity);
        let angularVelocity = worldToOtherSphere.times(this.getAngularVelocity());

        // okay now the velos are relative to the other sphere's coordinate system
        // but to do my simple mapping from angular velo to a linear velo contribution, we need to be in a coordinate system where the surface normal is pointing up (0, 1, 0)

        // okay as I said let's make a matrix that causes the surface normal to point upward
        // to do cartesian to spherical, we need the surface normal to be in the other sphere's coordinate system, but right now it is in world space
        // we need surface normal as a vector not a point
        const surfaceNormalLocal = worldToOtherSphere.times(new Vec3(surfaceNormal));
        const {theta, phi} = cartesianToSpherical(surfaceNormalLocal);
        // now let's make a matrix that reverses theta and phi
        // phi is rotation about the y axis
        // if we first rotate by -phi about the y axis then we will be pointing on the +z axis
        // but warning: when I say y axis I mean the world y axis not the local y axis which could be pointing anywhere
        // rotating about a world axis I think you do worldRotation * currentRotation
        // rotating about a local axis I think you do currentRotation * localRotation
        // so I think we're good
        // so after rotating by -phi about world y, then we can rotate by -theta about world x
        // need to verify the specifics of this

        // rotate -phi about y axis, yeah that's right
        const rot1 = Mat4.rotate({
            angle: -phi,
            axis: "Y"
        });

        const rot2 = Mat4.rotate({
            angle: -theta,
            axis: "X"
        });

        // so I think we would need to apply rot1 first then rot2 to point a surface normal up
        // now, we don't actually need to apply this to the surface normal, we're going to make an assumption that its already been applied

        // we need to apply the rotations to both linear and angular velo
        // first apply rot1 then apply rot2: v = rot2 * rot1 * v
        const rot = rot2.times(rot1); // premultiply
        linearVelocity = rot.times(linearVelocity);
        angularVelocity = rot.times(angularVelocity);

        // okay now finally we can assume that the surface normal is pointing up and we can do our simplified angular contribution to the linear velocity
        // same code as the plane intersection
        linearVelocity.x -= angularVelocity.z / (2 * Math.PI);
        linearVelocity.z += angularVelocity.x / (2 * Math.PI);

        // okay now what do we do
        // we need to put the linear velocity back into world space
        // so we need to reverse those two rotations and the transform
        // reverse rot
        linearVelocity = rot.toInverse().times(linearVelocity);
        // then bring back to world space
        linearVelocity = otherSphereToWorld.times(linearVelocity);

        // now we can return this linear velocity as the new linear velocity

        // we also need to calculate where this sphere should be, given that we don't want it to be inside of the other sphere
        // we need to move backward by some amount along the ray between this sphere and the other sphere
        // by how much
        // well we don't have that information yet
        // I think we need to find the delta between where the ray intersects the surface of this sphere and where the ray intersects the surface of the other sphere
        // we already have a hit point which defines a point on the surface of this sphere, but also need to find out where on the surface of the other sphere does the ray intersect
        // I'm just going to do this logically even though it could be more optimal

        // make a ray from the center of the other sphere to the center of this sphere
        const ray2 = new Ray({
            origin: otherPos,
            direction: thisPos.minus(otherPos)
        });
        const t2 = other.radius / ray2.direction.length();
        const hitPoint2 = ray2.at(t2);

        // now find the delta
        // const delta = distance(hitPoint, hitPoint2);
        // actually we don't need a delta, we need a vector pointing on the ray
        // we know that ray and ray2 are the same ray just pointing in opposite directions
        // so hitPoint and hitPoint2 are on the same ray, we can subtract one from the other
        // we are going to want to do this.translation += hitPoint2 - hitPoint

        const newPos = thisPos.plus(hitPoint2.minus(hitPoint));

        // we know that hitPoint2 is closer to the center of this sphere than hitPoint1
        // we need to walk the ray backwards by delta
        // that means the new world center of this sphere will be

        // okay that's everything we can return now
        // I wonder if this works, let's find out

        return {
            intersects: true,
            newLinearVelocity: linearVelocity,
            newPos
        }


    }
}
























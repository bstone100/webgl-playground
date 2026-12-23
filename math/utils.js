// I'm going to put class neutral functions here
import {Vec2} from "./vec2.js";
import {Vec3} from "./vec3.js";
import {Mat4} from "./mat4.js";
import {Vec4} from "./vec4.js";
import {Point2} from "./point2.js";
import {Point3} from "./point3.js";

// take a value in range [min, max] and return a value in range [0, 1]
export function toT(min, max, val) {
    return (val - min) / (max - min);
}

export function lerp(a, b, t) {
    if (typeof a === "number") {
        return a + t * (b - a);
    } else if (a instanceof Vec2) {
        return new Vec2({
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t)
        });
    } else if (a instanceof Vec3 || a instanceof Vec4) {
        return new Vec3({
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            z: lerp(a.z, b.z, t)
        });
    }
}

// angles need to be handled specially because we could go either clockwise or counterclockwise to travel from one angle to another
// we need to pick the shorter path, and we can do this by converting the larger angle to a negative angle
export function lerpAngle(a, b, t) {
    if (Math.abs(a - b) <= Math.PI) {
        return lerp(a, b, t);
    } else {
        if (a >= b) {
            // switch a to a negative angle
            return lerp(-(2 * Math.PI - a), b, t);
        } else {
            // switch b to a negative angle
            return lerp(a, -(2 * Math.PI - b), t);
        }
    }
}

export function slerp(a, b, t) {
    if (a instanceof Vec2) {
        // let's convert to polar coordinates, lerp radius and angle, then convert back

        const aPolar = cartesianToPolar(a);
        const bPolar = cartesianToPolar(b);

        const cPolar = {
            radius: lerp(aPolar.radius, bPolar.radius, t),
            theta: lerpAngle(aPolar.theta, bPolar.theta, t)
        };

        return polarToCartesian(cPolar);
    } else if (a instanceof Vec3 || a instanceof Vec4) {
        // convert both vectors to spherical coordinates, lerp all 3 properties, then convert back to cartesian

        const aSpherical = cartesianToSpherical(a);
        const bSpherical = cartesianToSpherical(b);

        const cSpherical = {
            radius: lerp(aSpherical.radius, bSpherical.radius, t),
            theta: lerpAngle(aSpherical.theta, bSpherical.theta, t),
            phi: lerpAngle(aSpherical.phi, bSpherical.phi, t)
        };

        return sphericalToCartesian(cSpherical);
    }
}

export function lerpTransform(a, b, t, path) {
    // handle scale, rotation, translation separately

    const cTranslation = path === "spherical" ? slerp(a.getTranslation(), b.getTranslation(), t) : lerp(a.getTranslation(), b.getTranslation(), t);

    const cScale = lerp(a.getScale(), b.getScale(), t);

    // my strategy for rotation
    // note: part 1 of my strategy may not have any benefit over getting the euler angles using a simpler formula
    // note: part 3 of my strategy I think is more efficient than multiplying together three rotation matrices

    // 1. split a and b rotation into yaw, pitch, and roll

    const aZ = a.getRotationZ();
    const aY = a.getRotationY();
    const aRight = Vec3.up.cross(aZ).normalize();
    const aUp = aZ.cross(aRight).normalize();

    // first take yaw and pitch
    const {
        theta: aPitch,
        phi: aYaw
    } = cartesianToSpherical(aZ);

    // now find the angle between aY and aUp, that should give roll
    // clamp dot product value since it can return values outside of Math.acos's range
    let aRoll = Math.acos(clamp(-1, aY.dot(aUp), 1));

    // acos always returns positive angle
    // we need to test if it should be negated
    // take cross product of aY and aUp
    // then take the dot product of that vector and aZ
    // the dot product will be positive when the cross product faces the same direction as aZ
    // and it will be negative when the the cross product faces the opposite direction

    aRoll *= Math.sign(aZ.dot(aUp.cross(aY)));

    // now do b
    const bZ = b.getRotationZ();
    const bY = b.getRotationY();
    const bRight = Vec3.up.cross(bZ).normalize();
    const bUp = bZ.cross(bRight).normalize();

    const {
        theta: bPitch,
        phi: bYaw
    } = cartesianToSpherical(bZ);

    let bRoll = Math.acos(clamp(-1, bY.dot(bUp), 1));

    bRoll *= Math.sign(bZ.dot(bUp.cross(bY)));

    // 2. interpolate yaw, pitch, roll

    const cPitch = lerpAngle(aPitch, bPitch, t);
    const cYaw = lerpAngle(aYaw, bYaw, t);
    const cRoll = lerpAngle(aRoll, bRoll, t);

    // 3. build c rotation matrix from its yaw, pitch, and roll

    // we can get the new Z from the new pitch and yaw
    const cZ = sphericalToCartesian({
        radius: 1,
        theta: cPitch,
        phi: cYaw
    });

    const cX = Vec3.up.cross(cZ).normalize();
    const cY = cZ.cross(cX).normalize();

    // cZ, cX, and cY together form a rotation matrix containing pitch and yaw
    const cPitchYawMat = new Mat4({X: cX, Y: cY, Z: cZ});

    // separately form a rotation matrix containing roll
    const cRollMat = Mat4.rotate({
        angle: cRoll,
        axis: "Z"
    });

    // combine the two rotation matrices into one, doing the roll operation first
    const cRot = cPitchYawMat.times(cRollMat);

    return Mat4.merge(Mat4.translate(cTranslation), cRot, Mat4.scale(cScale));
}

export function degreesToRadians(degrees) {
    return degrees / 180 * Math.PI;
}

export function radiansToDegrees(radians) {
    return radians / Math.PI * 180;
}

// see: https://easings.net/
export function easingFunction(f, x) {
    switch (f) {
        case "linear": return x;
        case "ease-in-cubic": return x * x * x;
        case "ease-out-cubic": return 1 - Math.pow(1 - x, 3);
        case "ease-in-out-cubic": return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }
    return x;
}

// okay this is totally wrong even though it looks right
// the problem is that t is the wrong t
// t represents x on the graph of the bezier curve
// what I implemented below finds a point P on the curve given a value s
// but that value s is unknown and needs to be computed from x which is the input to this function
// once s is solved, then y can be computed from s
export function cubicBezier(x1, y1, x2, y2, x) {
    // x(s) = (1-s)^3 * p0.x + 3(1-s)^2 * s * p1.x + 3(1-s)s^2 * p2.x + s^3 * p3.x

    // p0.x = 0, p3.x = 1

    // we know all the x values in the equation, and x(s) = t = x
    // 0 = (1-s)^3 * p0.x + 3(1-s)^2 * s * p1.x + 3(1-s)s^2 * p2.x + s^3 * p3.x - t

    // so we need to find the s value that makes that equation equal to 0
    // s is in [0,1]

    // I'm going to start with an aggressive method
    // try 100 samples of s and pick the one closest to 0
    // or leave t on the left side of the equation and try to find s that makes the right side equal to t

    // find s!!!

    let closestS = x;
    let smallestDelta = Infinity;

    // this is crappy but I want to use it for now
    for (let s = 0; s < 1; s += 0.001) {
        // compute right side of equation

        const rightSide = 3 * Math.pow((1 - s), 2) * s * x1 + 3 * (1 - s) * Math.pow(s, 2) * x2 + Math.pow(s, 3);

        const delta = Math.abs(x - rightSide);

        if (delta < smallestDelta) {
            smallestDelta = delta;
            closestS = s;
        }
        if (delta < 0.001) {
            break;
        }
    }

    // okay now we have s
    // need to compute y

    return 3 * Math.pow((1 - closestS), 2) * closestS * y1 + 3 * (1 - closestS) * Math.pow(closestS, 2) * y2 + Math.pow(closestS, 3);
}

export function clamp(min, val, max) {
    return Math.min(Math.max(val, min), max);
}

export function cartesianToSpherical(vec3) {
    const radius = vec3.length();
    const normalized = vec3.normalize();

    return {
        radius,
        theta: Math.atan2(Math.sqrt(1 - Math.pow(normalized.y, 2)), normalized.y),
        phi: Math.atan2(normalized.x, normalized.z)
    };
}

export function sphericalToCartesian(spherical) {
    return new Vec3({
        x: Math.sin(spherical.theta) * Math.sin(spherical.phi),
        y: Math.cos(spherical.theta),
        z: Math.sin(spherical.theta) * Math.cos(spherical.phi)
    }).times(spherical.radius);
}

export function cartesianToPolar(vec2) {
    const radius = vec2.length();

    return {
        radius,
        theta: Math.atan2(vec2.y, vec2.x)
    };
}

const degree_1 = degreesToRadians(1);
const degree_179 = degreesToRadians(179);

export function clampTheta(theta) {
    return clamp(degree_1, theta, degree_179);
}

export function polarToCartesian(polar) {
    return new Vec2({
        x: Math.cos(polar.theta),
        y: Math.sin(polar.theta)
    }).times(polar.radius);
}

export function isPointInRect(x, y, rect) {
    return x > rect.left && x < rect.right && y > rect.top && y < rect.bottom;
}

export function distance(a, b) {
    return a.minus(b).length();
}

export function random(min, max) {
    return lerp(min, max, Math.random());
}

export function minPoint(a, b) {
    return new Point3({
        x: Math.min(a.x, b.x),
        y: Math.min(a.y, b.y),
        z: Math.min(a.z, b.z)
    });
}

export function maxPoint(a, b) {
    return new Point3({
        x: Math.max(a.x, b.x),
        y: Math.max(a.y, b.y),
        z: Math.max(a.z, b.z)
    });
}





























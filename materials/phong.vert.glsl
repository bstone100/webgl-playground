attribute vec3 a_position;
attribute vec3 a_normal;

uniform mat4 u_objectWorldTransform;
uniform mat4 u_viewMatrix;
uniform mat4 u_projectionMatrix;

varying vec4 v_localPos;
varying vec4 v_worldPos;
varying vec4 v_worldNormal;

void main() {
    v_localPos = vec4(a_position, 1.0);
    v_worldPos = u_objectWorldTransform * vec4(a_position, 1.0);
    v_worldNormal = u_objectWorldTransform * vec4(a_normal, 0.0);

    gl_Position = u_projectionMatrix * u_viewMatrix * v_worldPos;
}





























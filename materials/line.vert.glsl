attribute vec3 a_position;

uniform mat4 u_objectWorldTransform;
uniform mat4 u_viewMatrix;
uniform mat4 u_projectionMatrix;

void main() {
    gl_Position = u_projectionMatrix * u_viewMatrix * u_objectWorldTransform * vec4(a_position, 1.0);
}
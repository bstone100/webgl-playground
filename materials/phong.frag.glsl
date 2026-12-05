precision mediump float;

varying vec4 v_localPos;
varying vec4 v_worldPos;
varying vec4 v_worldNormal;

uniform highp mat4 u_objectWorldTransform;

uniform vec4 u_objectColor;

uniform sampler2D u_texture;
uniform int u_useTexture; // 1 true 0 false

struct PointLight {
    mat4 worldTransform;
    vec4 color;
};

struct SpotLight {
    mat4 worldTransform;
    vec4 color;
    float innerCutoffAngle;
    float outerCutoffAngle;
};

#define MAX_POINT_LIGHTS 10
#define MAX_SPOT_LIGHTS 10

uniform int u_spotLightCount;
uniform SpotLight u_spotLights[MAX_SPOT_LIGHTS];

uniform int u_pointLightCount;
uniform PointLight u_pointLights[MAX_POINT_LIGHTS];

uniform vec4 u_ambientLightColor;

uniform mat4 u_cameraWorldTransform;

struct Spherical {
    float radius;
    float theta;
    float phi;
};

Spherical cartesianToSpherical(vec3 cartesian) {
    Spherical spherical;
    spherical.radius = length(cartesian);
    vec3 normalized = normalize(cartesian);
    spherical.theta = atan(sqrt(1.0 - pow(normalized.y, 2.0)), normalized.y);
    spherical.phi = atan(normalized.x, normalized.z);
    return spherical;
}

vec3 sphericalToCartesian(Spherical spherical) {
    vec3 cartesian;
    cartesian.x = sin(spherical.theta) * sin(spherical.phi);
    cartesian.y = cos(spherical.theta);
    cartesian.z = sin(spherical.theta) * cos(spherical.phi);
    return cartesian;
}

#define PI 3.14159

void main() {

    // phong shading

    // get a color out of a texture
    // for a sphere, we take the world normal, convert it to spherical coordinates, then map phi and theta to u and v
    // don't actually use the normal, use the world position, but we probably have to shift it back to the origin

    // reverse the translation but keep the rotation
    // hmm... that didn't have any affect
    // maybe this approach doesn't make any sense any we need to pass uv coordinates

    // this approach may be completely flawed in the sense that the texture is getting mapped to a position instead of a vertex
    // I'm going to try passing a_texcoord instead

    // the trick is to use local space normal rather than world space
    Spherical spherical = cartesianToSpherical(v_localPos.xyz);
    vec2 uv = vec2(spherical.phi, spherical.theta) / (2.0 * PI);
    vec4 texColor = texture2D(u_texture, uv);

    vec3 baseColor = u_useTexture == 1 ? texColor.rgb : u_objectColor.rgb;

    vec3 totalAmbient = baseColor * u_ambientLightColor.rgb;

    vec3 totalDiffuse = vec3(0.0);
    vec3 totalSpecular = vec3(0.0);

    vec3 fragPos = v_worldPos.xyz;
    vec3 surfaceNormal = normalize(v_worldNormal.xyz);

    vec3 cameraPos = u_cameraWorldTransform[3].xyz;
    vec3 fragToCamera = normalize(cameraPos - fragPos);

    for (int i = 0; i < MAX_POINT_LIGHTS; i++) {
        if (i >= u_pointLightCount) break;

        PointLight pointLight = u_pointLights[i];
        // we just need the translation
        vec3 lightPos = pointLight.worldTransform[3].xyz;
        vec3 fragToLight = normalize(lightPos - fragPos);
        // we need to compare the light vector with the surface normal
        // okay we have the surface normal

        // we need to reduce the light contribution the further away the light is
        // attenuation = 1.0 / (kc + kl * distance + kq * distance^2)
        float kc = 1.0;
        float kl = 0.0;
        float kq = 0.1;
        float dist = distance(lightPos, fragPos);
        float attenuation = 1.0 / (kc + kl * dist + kq * dist * dist);

        float diffuseFactor = max(dot(surfaceNormal, fragToLight), 0.0);

        vec3 diffuse = baseColor * pointLight.color.rgb * diffuseFactor * attenuation;
        totalDiffuse += diffuse;

        // now compute specular using halfway vector (blinn shading)
        // compare surface normal with halfway vector which is light vector + view vector
        // camera is aligned with the reflection if halfway vector is aligned with surface normal
        float specularFactor = max(dot(surfaceNormal, normalize(fragToLight + fragToCamera)), 0.0);

        // specular intensity says how much of the light is reflected
        // right now we're saying all of it is reflected, but this could be a value from a specular map
        vec3 specularIntensity = vec3(1.0);
        // this value dictates the shape of the bright spot
        // a low value means it's wide and soft, a high value means it's small and sharp, this depends on the material
        float shininess = 1.0;
        vec3 specular = specularIntensity * pointLight.color.rgb * pow(specularFactor, shininess) * attenuation;
        totalSpecular += specular;
    }

    // now calculate for the spot lights
    // it's the same color calculation as for a point light, but at the end you cut off light that's out of range
    for (int i = 0; i < MAX_SPOT_LIGHTS; i++) {
        if (i >= u_spotLightCount) break;

        SpotLight spotLight = u_spotLights[i];

        vec3 lightPos = spotLight.worldTransform[3].xyz;
        vec3 fragToLight = normalize(lightPos - fragPos);

        float kc = 1.0;
        float kl = 0.0;
        float kq = 0.1;
        float dist = distance(lightPos, fragPos);
        float attenuation = 1.0 / (kc + kl * dist + kq * dist * dist);

        float diffuseFactor = max(dot(surfaceNormal, fragToLight), 0.0);

        // we need to calculate to what degree the fragment is within range of the light cone
        // first find the angle between lightDir and lightToFrag
        // lightDir is the forward basis vector of the light's transform
        vec3 lightDir = normalize(spotLight.worldTransform[2].xyz);
        float lightToFragAngle = acos(dot(lightDir, -fragToLight)) / 3.14159 * 180.0;

        // this just means we want 1 if lightToFragAngle is less than innerCutoffAngle, 0 if its greater than outerCutoffAngle
        // and if its in between give us a smooth value between 1 and 0
        float spotLightFactor = 1.0 - smoothstep(spotLight.innerCutoffAngle, spotLight.outerCutoffAngle, lightToFragAngle);

        vec3 diffuse = baseColor * spotLight.color.rgb * diffuseFactor * attenuation * spotLightFactor;
        totalDiffuse += diffuse;

        float specularFactor = max(dot(surfaceNormal, normalize(fragToLight + fragToCamera)), 0.0);

        vec3 specularIntensity = vec3(1.0);
        float shininess = 1.0;
        vec3 specular = specularIntensity * spotLight.color.rgb * specularFactor * attenuation * spotLightFactor;
        totalSpecular += specular;
    }


    vec3 finalColor = totalAmbient + totalDiffuse + totalSpecular;


    gl_FragColor = vec4(finalColor, 1.0);
}






























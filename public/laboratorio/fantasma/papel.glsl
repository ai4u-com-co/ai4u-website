#version 300 es
// Lo escribe preparar.py a partir de proyectos/12-fantasma-de-tinta/papel.glsl: no editar aquí.
precision highp float;
precision highp sampler2D;
in vec2 vUV;
uniform sampler2D sTD2DInputs[2];
// Último paso: papel blanco, humo detrás y el fantasma encima. Entradas: 0 cuerpo, 1 humo.
uniform vec4 uCal;       // punto de calibración: x, y (desde arriba), encendido, avance
uniform vec4 uPapel;     // proporción, -, -, -
out vec4 fragColor;

void main() {
    float h = texture(sTD2DInputs[1], vUV).r;
    h = h * h / (h + .05);                                                          // lo muy tenue desaparece: el papel queda blanco
    vec3 c = 1. - vec3(.80, .66, .42) * min(h * 1.25, .85);
    vec4 f = texture(sTD2DInputs[0], vUV);
    c = f.rgb + c * (1. - f.a);
    if (uCal.z > .01) {
        float d = length((vec2(vUV.x, 1. - vUV.y) - uCal.xy) * vec2(uPapel.x, 1.)) * 720.;
        c = mix(c, vec3(1.), .80 * uCal.z);
        float a = mix(34., 11., uCal.w);
        c = mix(c, vec3(.08, .10, .17), uCal.z * max(1. - smoothstep(5., 7., d), 1. - smoothstep(1.5, 3., abs(d - a))));
    }
    fragColor = (vec4(clamp(c, 0., 1.), 1.));
}

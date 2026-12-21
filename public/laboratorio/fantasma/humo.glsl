#version 300 es
// Lo escribe preparar.py a partir de proyectos/12-fantasma-de-tinta/humo.glsl: no editar aquí.
precision highp float;
precision highp sampler2D;
in vec2 vUV;
uniform sampler2D sTD2DInputs[2];
// Segundo paso: humo de verdad. Guarda la tinta que flota; en cada cuadro la lleva la corriente,
// se extiende, se borra despacio y el cuerpo suelta más. Entradas: 0 el cuadro anterior, 1 el cuerpo.
uniform vec4 uHumo;      // segundos, paso (s), soltura (0 a 1), proporción
uniform vec4 uVientoI, uVientoD;   // cada mano: dónde está (en altos de pantalla, y hacia arriba) y su velocidad
out vec4 fragColor;
const float DIFUMINA = .09;      // medido el 20-dic: con este valor el humo queda igual de nítido a 20, 30 y 60 cuadros por segundo (menos de 2 % de diferencia)

// ruido de gradiente, con cada octava girada: el de valores dejaba esquinas rectas en el humo
float azar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 lado(vec2 i) { float a = 6.2832 * azar(i); return vec2(cos(a), sin(a)); }
float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), o = vec2(1., 0.);
    return .5 + .7 * mix(mix(dot(lado(i), f), dot(lado(i + o), f - o), u.x), mix(dot(lado(i + o.yx), f - o.yx), dot(lado(i + 1.), f - 1.), u.x), u.y);
}
const mat2 G = mat2(.80, .60, -.60, .80);
float corriente(vec2 p) {
    return ruido(p * 3.1 + vec2(0., -uHumo.x * .20)) + .42 * ruido(G * p * 7.3 + vec2(uHumo.x * .15, -uHumo.x * .4)) + .16 * ruido(G * G * p * 16. + vec2(3., -uHumo.x * .8));
}

void main() {
    vec2 p = vUV * vec2(uHumo.w, 1.), e = vec2(.003, 0.);
    // el giro de un campo no junta ni separa tinta: solo la arremolina
    float c0 = corriente(p);
    vec2 vel = vec2(corriente(p + e.yx) - c0, -(corriente(p + e.xy) - c0)) / e.x;
    vel = vel * .034 + vec2(0., .070);                                            // alturas de pantalla por segundo; sube
    // las manos empujan el humo: lo que tienen cerca se va con ellas
    float mi = exp(-dot(p - uVientoI.xy, p - uVientoI.xy) / .011), md = exp(-dot(p - uVientoD.xy, p - uVientoD.xy) / .011);
    vel += .75 * (uVientoI.zw * mi + uVientoD.zw * md);
    vec2 de = vUV - vel * uHumo.y / vec2(uHumo.w, 1.);
    vec2 px = 1. / vec2(textureSize(sTD2DInputs[0], 0));
    // Cada vez que el humo se mueve se difumina un poco (se vuelve a leer entre píxeles), y a 60 cuadros se mueve el
    // doble de veces que a 30. Para que se vea igual vaya a lo que vaya, a menos cuadros se extiende más en cada uno.
    float w = clamp(.00875 + DIFUMINA * (uHumo.y * 60. - 1.), 0., .2);
    float antes = texture(sTD2DInputs[0], de).r * (1. - 4. * w) + w * (texture(sTD2DInputs[0], de + vec2(px.x, 0.)).r + texture(sTD2DInputs[0], de - vec2(px.x, 0.)).r
                + texture(sTD2DInputs[0], de + vec2(0., px.y)).r + texture(sTD2DInputs[0], de - vec2(0., px.y)).r);
    vec4 cuerpo = texture(sTD2DInputs[1], vUV);
    float tinta = max(cuerpo.a - dot(cuerpo.rgb, vec3(.34)), 0.);
    // no suelta parejo: por unos puntos sale mucha tinta y por otros nada, y de ahí nacen los hilos
    float poro = smoothstep(.50, .78, ruido(G * p * 26. + vec2(0., -uHumo.x * .7)) * .6 + ruido(p * 9. + uHumo.x * .12) * .5);
    float suelta = tinta * poro * mix(1.5, 4.5, uHumo.z) * uHumo.y;
    // una mano rápida deja estela
    suelta += (mi * min(length(uVientoI.zw), 2.) + md * min(length(uVientoD.zw), 2.)) * .55 * poro * uHumo.y;
    float d = antes * exp(-uHumo.y * mix(1.15, .65, uHumo.z)) + suelta;
    fragColor = vec4(min(d, 1.2), 0., 0., 1.);
}

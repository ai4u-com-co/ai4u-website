#version 300 es
// Lo escribe preparar.py a partir de proyectos/12-fantasma-de-tinta/fantasma.glsl: no editar aquí.
precision highp float;
precision highp sampler2D;
in vec2 vUV;
uniform sampler2D sTD2DInputs[11];
// Fantasma de tinta, primer paso: el cuerpo. Cinco partes pintadas por separado, cada una con su raíz,
// su profundidad y su inercia. Sale el color multiplicado por la transparencia, para que el humo y el
// papel se pongan después (humo.glsl y papel.glsl).
// Entradas: 0 orejas, 1 cuerpo, 2 manos (ocho posturas, cuatro por fila), 3 cabeza, 4 párpados, 5 manga (un tramo recto de humo),
//           6 bocas (seis, 3 x 2), 7 cabeza en tres cuartos, 8 sus párpados, 9 cuerpo agachado, 10 cuerpo estirado.
// Las medidas son píxeles de original.png (1024 de lado, y hacia abajo).
uniform vec4 uTiempo;    // segundos, proporción de la pantalla, escala, aire (respiración, -1 a 1)
uniform vec4 uOjos;      // gx, gy, luz, contacto
uniform vec4 uParpados;  // ojo izquierdo y derecho (de la pantalla), enojo, pena
uniform vec4 uBoca;      // sonrisa (-1 a 1), abierta, redonda, -
uniform vec4 uCabeza;    // giro, cabeceo, inclinación, presencia
uniform vec4 uRaiz;      // x, y del cuerpo; x, y de la cabeza
uniform vec4 uOrejas;    // izquierda, derecha (giro desde la raíz), puntas izquierda y derecha
uniform vec4 uCola;      // cola, rizo, mecha, -
uniform vec4 uBrazoI, uBrazoD;  // codo x, y y muñeca x, y, medidos desde el hombro
uniform vec4 uManoI, uManoD;    // abierta, puño, señala (lo que falta hasta 1 es relajada) y hacia dónde apunta (0 = arriba)
uniform vec4 uManoI2, uManoD2;  // paz, «te quiero», pulgar arriba, garra
uniform vec4 uPostura;   // agachado, estirado (de 0 a 1), -, -
uniform vec4 uCara;      // qué cara muestra cada mano: palma (+1) o dorso (-1); izquierda y derecha de la pantalla
out vec4 fragColor;

const vec3 Z_OREJAS = vec3(86., 60., 850.), Z_CUERPO = vec3(120., 340., 790.), Z_CABEZA = vec3(194., -30., 630.), Z_POSTURA = vec3(40., 280., 960.);
const vec2 OJO[2] = vec2[2](vec2(428., 386.), vec2(583., 386.));
const vec2 BOCA = vec2(507., 462.), CUELLO = vec2(508., 505.), CRANEO = vec2(506., 376.);
const float R = 58.;
// la cabeza en tres cuartos (mirando a la derecha de la pantalla), medida por capas.py en capa_puntos.json:
// cada cuenca es una elipse (centro y radios) y la boca se corrió hacia donde mira
const vec4 OJO34[2] = vec4[2](vec4(493.4, 378.6, 78.0, 61.2), vec4(640.1, 378.2, 29.1, 51.5));
const vec2 BOCA34 = vec2(599.2, 461.5);
const float GIRO34 = 1.5;     // cuánto giro es esa pintura, en unidades de uCabeza.x
const float BOCA_LADO = 96.;  // lo que cubre cada cuadro de la hoja de bocas
// las otras posturas del cuerpo, medidas desde el cuello (ancho, alto) respecto del cuerpo de siempre
const vec2 CUELLO_C = vec2(508., 467.), AGACHADO = vec2(.74, .63), ESTIRADO = vec2(1.06, 1.38);
const vec3 ORO = vec3(1.0, .77, .43);

float azar(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return .62 * ruido(p) + .38 * ruido(p * 2.03 + 7.1); }
mat2 giro(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec2 gira(vec2 p, vec2 eje, float a) { return giro(-a) * (p - eje) + eje; }      // de la pantalla a la pintura
vec2 q01(vec2 p, vec3 z) { vec2 q = (p - z.xy) / z.z; return vec2(q.x, 1. - q.y); }
float orilla(vec2 q) { vec2 b = smoothstep(vec2(0.), vec2(.01), q) * smoothstep(vec2(0.), vec2(.01), 1. - q); return b.x * b.y; }
vec4 encima(vec4 abajo, vec4 a) { return a + abajo * (1. - a.a); }
const vec2 HOMBRO[2] = vec2[2](vec2(438., 548.), vec2(578., 548.));

// El tramo de manga de un hueso: a lo largo (desde el hombro) y de través.
vec3 hueso(vec2 b, vec2 a, vec2 c, float desde) {
    vec2 d = c - a; float l = max(length(d), 1.), u = clamp(dot(b - a, d) / (l * l), 0., 1.);
    vec2 cerca = a + d * u, n = vec2(-d.y, d.x) / l;
    return vec3(desde + u * l, dot(b - cerca, n), length(b - cerca));
}

// La tinta de la manga en un punto: «h» es lo que mide hueso() y «largo» el brazo entero.
vec4 tramo(vec3 h, float largo, float lado, float t) {
    float r = mix(30., 17., sqrt(clamp(h.x / largo, 0., 1.)));
    vec2 q = vec2(.5 + h.y / r * .075 * lado, 1. - (80. + h.x * 6.2) / 1024.);
    vec4 m = texture(sTD2DInputs[5], q) * smoothstep(r * 1.8, r * 1.1, h.z) * .8;
    // el cuerpo de la manga: tinta con fibras suaves a lo largo, más densa en el centro
    float fibra = .6 * fbm(vec2(h.x * .045 - t * .25, h.y * .16)) + .4 * fbm(vec2(h.x * .09 + 5., h.y * .30 - t * .4));
    float borde = r * (1.0 + .35 * (ruido(vec2(h.x * .06, t * .5 + lado * 7.)) - .5));
    float tinta = smoothstep(borde, borde * .15, h.z) * (.50 + .55 * fibra);
    m = encima(vec4(vec3(.13, .16, .25) * mix(.7, 1.35, fibra), 1.) * clamp(tinta, 0., .95), m);
    return m * smoothstep(0., 26., h.x);                                          // nace del cuerpo; la punta la tapa la mano
}

// Un brazo: manga que sale del hombro, se dobla en el codo y termina en la mano, en su postura.
vec4 brazo(vec2 b, vec2 hombro, vec4 hue, vec4 mano, vec4 mano2, float lado, float cara, float t) {
    vec2 codo = hombro + hue.xy, muneca = hombro + hue.zw;
    vec3 a = hueso(b, hombro, codo, 0.), c = hueso(b, codo, muneca, length(hue.xy));
    float largo = length(hue.xy) + length(hue.zw - hue.xy);
    // lejos de la manga y de la mano no hay nada que pintar (así casi toda la pantalla no paga por los brazos)
    if (min(a.z, c.z) > 60. && dot(b - muneca, b - muneca) > 195. * 195.) return vec4(0.);
    // en el codo los dos tramos se funden: sin costura
    vec4 m = mix(tramo(c, largo, lado, t), tramo(a, largo, lado, t), smoothstep(-8., 8., c.z - a.z));
    // la mano: postura y dirección
    float g = mano.w;
    vec2 v = b - muneca, arriba = vec2(sin(g), -cos(g)), derecha = vec2(cos(g), sin(g));
    vec2 k = vec2(dot(v, derecha) * 2.0, 292. - dot(v, arriba) * 2.0);
    // ocho posturas que se funden: relajada, abierta, puño, señala / paz, «te quiero», pulgar arriba, garra
    float total = mano.x + mano.y + mano.z + mano2.x + mano2.y + mano2.z + mano2.w;
    float w[8] = float[8](max(0., 1. - total), mano.x, mano.y, mano.z, mano2.x, mano2.y, mano2.z, mano2.w);
    float norma = 1. / max(1., total);
    vec4 tinta = vec4(0.);
    // todas las pintadas son manos derechas; frente a nosotros, la del fantasma a la izquierda de la pantalla es su
    // derecha: va tal cual, y la otra, volteada. Así ningún brazo lleva nunca la mano contraria.
    // Filas 0 y 1: vistas por la palma (pulgar hacia el centro del cuerpo); 2 y 3: por el dorso (pulgar hacia afuera).
    float palma = smoothstep(-.6, .6, cara);
    float x = 256. - lado * k.x;
    if (k.y > 2. && k.y < 510. && abs(k.x) < 254.) {
        for (int i = 0; i < 8; i++) {
            if (w[i] < .01) continue;
            vec2 o = vec2(float(i % 4) * 512. + x, float(i / 4) * 512. + k.y);
            if (palma > .01)
                tinta += w[i] * norma * palma * texture(sTD2DInputs[2], vec2(o.x / 2048., 1. - o.y / 2048.));
            if (palma < .99)
                tinta += w[i] * norma * (1. - palma) * texture(sTD2DInputs[2], vec2(o.x / 2048., 1. - (o.y + 1024.) / 2048.));
        }
    }
    return encima(m, tinta);
}

// Una de las seis bocas pintadas; «v» la aplasta de arriba abajo (así se abre desde una línea, sin fundir dos bocas).
vec4 boca1(int i, vec2 b, float v) {
    vec2 q = vec2(b.x, b.y / v) / BOCA_LADO + .5;
    if (any(lessThan(q, vec2(.002))) || any(greaterThan(q, vec2(.998)))) return vec4(0.);
    vec2 uv = (vec2(float(i % 3), float(i / 3)) + q) / vec2(3., 2.);
    return texture(sTD2DInputs[6], vec2(uv.x, 1. - uv.y));
}

// La boca: forma (reposo, A, O, E, U, triste) según sonrisa, abierta y redonda; se abre hacia el mentón.
vec4 boca(vec2 b) {
    float son = max(uBoca.x, 0.), pena = max(-uBoca.x, 0.), abre = clamp(uBoca.y, 0., 1.), red = clamp(uBoca.z, 0., 1.);
    b.y -= 7. * abre;
    float v = mix(.22, 1., abre);
    vec4 cerrada = mix(mix(boca1(0, b, 1.), boca1(3, b, .2), .8 * son), boca1(4, b, 1.), red);
    vec4 abierta = (1. - red) * mix(boca1(1, b, v), boca1(3, b, v), son) + red * mix(boca1(4, b, 1.), boca1(2, b, v), abre);
    vec4 m = mix(cerrada, abierta, smoothstep(.05, .35, abre));
    return mix(m, boca1(5, b, mix(.55, 1., abre)), smoothstep(0., .6, pena));
}

// La cabeza de una vista: 0 de frente (entradas 3 y 4), 1 en tres cuartos (7 y 8; espejo -1 la voltea).
vec4 cabeza(vec2 h, vec2 rueda, int vista, float espejo, float t, vec2 n, vec2 fina, vec2 deshace, float pres, float con) {
    vec4 ojo[2]; vec2 bc; float ancho_boca;
    if (vista == 0) { ojo[0] = vec4(OJO[0], R, R); ojo[1] = vec4(OJO[1], R, R); bc = BOCA; ancho_boca = 1.; }
    else { ojo[0] = OJO34[0]; ojo[1] = OJO34[1]; bc = BOCA34; ancho_boca = .8; }
    if (espejo < 0.) { h.x = 1016. - h.x; rueda.x = -rueda.x; }                  // se pinta en el espacio de la pintura
    vec2 mira = uOjos.xy * vec2(espejo, 1.), cab_xy = uCabeza.xy * vec2(espejo, 1.);
    vec2 k = h;
    for (int i = 0; i < 2; i++) {                                                    // dónde estaba este punto antes de girar
        vec2 e = (k - CRANEO) / vec2(196., 168.);
        k = h - rueda * sqrt(max(1. - dot(e, e), 0.));
    }
    float alto = clamp((215. - k.y) / 200., 0., 1.1);                               // la mecha: se dobla más cuanto más arriba
    k.x -= espejo * (uCola.z * alto * alto + (7. * sin(t * 1.7 + k.y * .022) + 4. * sin(t * 3.1 + k.y * .045)) * alto);
    vec2 m = (k - bc) / vec2(95., 46.);                                             // al abrir la boca baja el mentón
    vec2 piel = k;
    piel.y -= 13. * uBoca.y * smoothstep(-.05, .45, m.y) * exp(-dot(m, m) * .9);
    vec2 mej = vec2(abs(k.x - bc.x) - 54. * ancho_boca, k.y - 450.) / vec2(36., 24.);   // al sonreír suben las mejillas
    piel.y += 8. * max(uBoca.x, 0.) * exp(-dot(mej, mej));
    float hueso = 1. - smoothstep(.80, 1.12, length((k - vec2(506., 388.)) / vec2(172., 128.)));
    piel += (n * 20. + fina * 7.) * (1. - hueso) + deshace * vec2(espejo, 1.);
    vec2 qk = q01(piel, Z_CABEZA);
    float dk = orilla(qk);
    vec4 cab, cerr;
    if (vista == 0) { cab = texture(sTD2DInputs[3], qk) * dk; cerr = texture(sTD2DInputs[4], qk) * dk; }
    else { cab = texture(sTD2DInputs[7], qk) * dk; cerr = texture(sTD2DInputs[8], qk) * dk; }

    float tapa = 0., sombra = 0., dentro = 0., luz = 0., halo = 0., derrame = 0.;
    for (int i = 0; i < 2; i++) {
        vec2 e = (k - ojo[i].xy) * vec2(R / ojo[i].z, R / ojo[i].w);                  // cada cuenca, llevada a un círculo de radio R
        float parp = (espejo < 0.) ? uParpados[1 - i] : uParpados[i];                // el párpado es el del ojo de la pantalla
        float r = length(e / vec2(1., 1.04));
        float zona = 1. - smoothstep(R * 1.30, R * 1.50, r);
        float hacia = e.x * (i == 0 ? 1. : -1.);                                    // positivo: lado de la nariz
        float cejas = uParpados.z * (.62 * R + .60 * hacia) + uParpados.w * (.45 * R - .50 * hacia);
        float linea = mix(-R * 1.35 + cejas, R * 1.40, parp) + .16 * e.x * e.x / R * (2. * parp - 1.);
        float abajo = mix(R * 1.6, R * .46, smoothstep(.25, 1., uBoca.x)) + .16 * e.x * e.x / R;
        tapa = max(tapa, zona * max(1. - smoothstep(-2.5, 2.5, e.y - linea), smoothstep(-2.5, 2.5, e.y - abajo)));
        sombra = max(sombra, zona * exp(-max(e.y - linea, 0.) / 9.) * step(linea, e.y));   // el párpado pesa: deja sombra
        dentro = max(dentro, 1. - smoothstep(R * .84, R * 1.0, r));
        float tam = mix(8., 12.5, con) * (.55 + .45 * uOjos.z) * (1. + .05 * sin(t * 2.3)) * sqrt(ojo[i].z * ojo[i].w) / R;
        vec2 el = (e - mira * R * .56 + cab_xy * vec2(7., 5.)) * vec2(ojo[i].z, ojo[i].w) / R;   // la luz, redonda aunque la cuenca no lo sea
        float dl = length(el);
        luz = max(luz, 1. - smoothstep(tam - 1.6, tam + 1.6, dl));
        halo += exp(-dl * dl / (tam * tam * 3.2)) * .80 + exp(-dl / (tam * 1.5)) * .28;
        derrame += exp(-max(r - R, 0.) / 26.) * (1. - parp);
    }
    cab = mix(cab, cerr, tapa);
    cab.rgb *= 1. - .55 * sombra * (1. - tapa);

    // volumen: la luz del cuarto viene de arriba y resbala cuando gira
    vec2 nor = (k - CRANEO) / vec2(196., 168.);
    cab.rgb *= 1. + hueso * .22 * dot(nor, vec2(-.55 * espejo, -.85) + cab_xy * vec2(.9, .7));

    float ve = dentro * (1. - tapa) * uOjos.z * smoothstep(.25, .60, pres);
    float fondo = fbm(k * .022 + vec2(t * .10, -t * .16));                          // el hueco no es plano: algo se mueve adentro
    cab.rgb += vec3(.020, .030, .060) * fondo * dentro * (1. - tapa) * cab.a;
    cab.rgb += ORO * derrame * .055 * uOjos.z * (.35 + con) * (1. - dentro) * hueso * cab.a;
    cab.rgb += ORO * halo * ve * .85;
    cab.rgb = mix(cab.rgb, vec3(1., .97, .88), luz * ve);

    // --- la boca, pintada: en el espacio de la cabeza, así gira, sube y baja con ella ---
    vec2 b = (k - bc) / vec2(ancho_boca, 1.);
    b.y += 1.2 * (ruido(k * .16) - .5);
    vec4 bo = boca(b);
    cab = encima(cab, bo * cab.a);
    return cab;
}

void main() {
    float t = uTiempo.x, pres = uCabeza.w, aire = uTiempo.w, con = uOjos.w;
    float suelto = 1. - smoothstep(.12, .78, pres);
    vec2 s = vec2(vUV.x, 1. - vUV.y);
    vec2 p = (s - .5) * vec2(uTiempo.y, 1.) * 1120. / uTiempo.z + vec2(508., 512.);

    // el humo mueve todo lo que no es hueso; cuando no hay nadie, también el hueso
    vec2 n = vec2(fbm(p * .0075 + vec2(0., t * .25)), fbm(p * .0075 + vec2(31., t * .25 + 9.))) - .5;
    vec2 fina = vec2(ruido(p * .028 + vec2(0., t * .9)), ruido(p * .028 + vec2(17., t * .9))) - .5;
    vec2 deshace = n * 200. * suelto + fina * 26. * suelto;

    // --- cabeza: gira con el cuello y, por dentro, como una esfera ---
    vec2 h = gira(p - uRaiz.zw, CUELLO, uCabeza.z);
    vec2 rueda = uCabeza.xy * vec2(34., 24.);

    // --- orejas: detrás del cráneo, se mueven al contrario del giro ---
    vec4 todo = vec4(0.);
    {
        float lado = h.x < 508. ? -1. : 1.;
        vec2 raiz = vec2(508. + lado * 150., 372.);
        vec2 e = h + rueda * .30 + deshace;
        e.x = raiz.x + (e.x - raiz.x) / (1. - .20 * lado * uCabeza.x);             // la que se aleja se ve más corta
        float d = clamp(length(e - raiz) / 270., 0., 1.3);
        float base = lado < 0. ? uOrejas.x : uOrejas.y, punta = lado < 0. ? uOrejas.z : uOrejas.w;
        e = gira(e, raiz, lado * (base + punta * d * d));
        e.y += 2.2 * sin(e.x * .035 - t * 2.6) * d * d;                             // la membrana tiembla
        vec2 q = q01(e, Z_OREJAS);
        if ((e.x - 508.) * lado > 60.) todo = texture(sTD2DInputs[0], q) * orilla(q);
    }

    // --- cuerpo: respira en el pecho y se vuelve cola hacia abajo ---
    vec2 c = p - uRaiz.xy;
    float f = clamp((c.y - 540.) / 440., 0., 1.2);
    c.x -= uCola.x * f * f + (9. * sin(t * 1.1 - c.y * .011) + 5. * sin(t * 1.9 - c.y * .021)) * f;
    float rizo = smoothstep(600., 720., c.x) * smoothstep(930., 780., c.y);
    c = mix(c, gira(c, vec2(650., 830.), uCola.y), rizo);
    float pecho = smoothstep(500., 560., c.y) * smoothstep(760., 640., c.y);
    c.x = 508. + (c.x - 508.) / (1. + .022 * aire * pecho);
    c.y += 3. * aire * smoothstep(760., 520., c.y);
    c += n * 40. * f + fina * 11. * f + deshace;
    // agachado (cargándose) y estirado (en el brinco): otras dos pinturas. Mientras se pasa de una a otra, cada una se
    // estira desde el cuello hacia el tamaño de la otra, así las siluetas coinciden y no se ve un cuerpo doble
    float agacha = clamp(uPostura.x, 0., 1.), estira = clamp(uPostura.y, 0., 1.) * (1. - agacha);
    vec2 tam = 1. + (AGACHADO - 1.) * agacha + (ESTIRADO - 1.) * estira;           // el tamaño que se ve ahora
    vec2 qc = q01(CUELLO_C + (c - CUELLO_C) / tam, Z_CUERPO);
    vec4 cu = texture(sTD2DInputs[1], qc) * orilla(qc);
    if (agacha + estira > .005) {
        vec2 qa = q01(CUELLO_C + (c - CUELLO_C) * AGACHADO / tam, Z_POSTURA), qe = q01(CUELLO_C + (c - CUELLO_C) * ESTIRADO / tam, Z_POSTURA);
        cu = cu * (1. - agacha - estira) + texture(sTD2DInputs[9], qa) * orilla(qa) * agacha + texture(sTD2DInputs[10], qe) * orilla(qe) * estira;
    }
    todo = encima(todo, cu);

    // --- brazos: copian los de la persona; si la mano sube por encima del hombro, pasa por delante de la cara ---
    vec2 pb = p - uRaiz.xy - vec2(0., 2.5 * aire) + n * 10. + fina * 5. + deshace;
    vec4 bi = brazo(pb, HOMBRO[0], uBrazoI, uManoI, uManoI2, -1., uCara.x, t), bd = brazo(pb, HOMBRO[1], uBrazoD, uManoD, uManoD2, 1., uCara.y, t);
    float sube_i = smoothstep(-15., -45., uBrazoI.w), sube_d = smoothstep(-15., -45., uBrazoD.w);
    // cada brazo se pinta dos veces, detrás y delante de la cabeza; los pesos están hechos para que, donde no hay
    // cabeza, las dos pasadas sumen exactamente un brazo entero (antes, a media altura quedaba al 75 %)
    todo = encima(encima(todo, bi * ((1. - sube_i) / max(1. - sube_i * bi.a, 1e-4))), bd * ((1. - sube_d) / max(1. - sube_d * bd.a, 1e-4)));

    // --- cabeza: de frente y, al girar mucho, la pintura en tres cuartos (espejada hacia la izquierda) ---
    float g = uCabeza.x, lado_g = g < 0. ? -1. : 1.;
    float w34 = smoothstep(.50, .90, abs(g));                                     // franja corta: dos cabezas cuestan el doble
    vec4 cab = vec4(0.);
    if (w34 < .995) cab = cabeza(h, rueda, 0, 1., t, n, fina, deshace, pres, con);
    if (w34 > .005) {
        // la pintura ya está girada GIRO34: la esfera solo pone lo que falta (o lo devuelve, si gira menos)
        vec4 c34 = cabeza(h, vec2((g - lado_g * GIRO34) * 34., uCabeza.y * 24.), 1, lado_g, t, n, fina, deshace, pres, con);
        cab = mix(cab, c34, w34);
    }

    // la cabeza le hace sombra al cuello
    vec2 som = (p - uRaiz.zw - vec2(508., 500.)) / vec2(105., 46.);
    todo.rgb *= 1. - .38 * exp(-dot(som, som)) * (1. - suelto);
    todo = encima(todo, cab);
    todo = encima(encima(todo, bi * sube_i), bd * sube_d);

    // --- aparición: la tinta se junta donde el ruido la deja ---
    float grano = fbm(p * .009 + vec2(0., -t * .10)) * .75 + ruido(p * .03 + 3.) * .25;
    float forma = smoothstep(grano - .16, grano + .16, pres * 1.15 - .02);
    float queda = mix(.42, 1., forma) * mix(.62, 1., smoothstep(.1, .75, pres)) * smoothstep(0., .08, pres);
    float densa = dot(todo.a - todo.rgb, vec3(.34));                                // a medio formar es humo azul, no mancha gris
    vec4 humo = vec4(densa * vec3(.08, .17, .38), densa);
    todo = mix(humo, todo, smoothstep(.30, .85, pres)) * queda;
    fragColor = clamp(todo, 0., 1.);
}

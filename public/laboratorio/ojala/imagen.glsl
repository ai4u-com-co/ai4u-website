#version 300 es
// Lo escribe preparar.py a partir de horizonte.glsl: no editar aquí.
precision highp float;
precision highp sampler2D;
in vec2 vUV;
uniform sampler2D capa0;
uniform sampler2D capa1;
uniform sampler2D capa2;
uniform sampler2D capa3;
uniform sampler2D capa4;
uniform sampler2D capa5;
uniform sampler2D capa6;
uniform sampler2D capa7;
uniform sampler2D capa8;
uniform vec4 uVista;            // centro (x, y), ancho y alto de lo que se ve
uniform float uLod;
// OJALÁ, EL SOL EN EL HORIZONTE: la música sale del disco y entra en los dos.
//
// Se arma por capas, como un teatro de papel:
//
//   fondo       la portada sin personajes ni oro. La copa del árbol se mece.
//   sol         un disco de papel dorado que sube y baja detrás de la hierba: lo lleva el guion.
//   monje       recortado de la portada, con su aureola: respira, se balancea, cabecea.
//   kukeri      igual, con la suya detrás: se inclina, salta, hace scratch.
//   lo dorado   el pentagrama, los hilos, los corazones y las notas. No es un recorte: se
//               dibuja aquí, con la distancia a cada trazo que dejó calculada capas.py.
//
// Los personajes se buscan en la portada corrida: color = portada(P − D), donde D es
// cuánto se movió ese punto. El pentagrama es más simple: cada línea es «a tantos
// pixeles del centro», así que para hacerla vibrar basta con cambiar esa cantidad.
//
// Cada instrumento se ve distinto, para que se note qué está sonando:
//   bombo     un pulso corre por el hilo hasta el corazón y la cabeza de quien baila: su
//             aureola suelta rayos. Se enciende una nota. Además, un aro por el suelo
//   palma     de los dos corazones sale un aro que se abre
//   platillo  estrellas en cruz en la copa del árbol, en otro sitio cada vez
//   bajo      la copa se mece más, el pentagrama ondula más ancho y crecen los rayos del sol
//   melodía   las cinco líneas vibran como cuerdas, cada una con una parte del sonido
//   pausa     se apaga hacia el centro; en el drop el sol salta sobre el horizonte
//
// De día todo esto se dibuja con tinta dorada sobre el papel; de noche, con luz.
//
// Se trabaja en los pixeles de la portada: 0..2048, con y hacia abajo. A la
// izquierda del cuadrado sigue el papel (x negativo) hasta completar el 16:9.
// Entradas: 0 fondo · 1 mascaras · 2 cuerpos · 3 campo · 4 limpio · 5 aire · 6 hilos · 7 notas (las hace capas.py).

#define PI 3.14159265
#define BANDAS 12
uniform vec4 uTiempo;           // tiempo del viento, tiempo real, onda (segundos desde la última), fuerza de la onda
uniform vec4 uLuz;              // sol, modo noche (solo a mano), vibración del pentagrama, nombre
uniform vec4 uMusica;           // energía, bajo, agudos, ráfaga de viento
uniform vec4 uGolpes;           // bombo, palma, platillo (1 en el golpe y caen), cuántos platillos van
uniform vec4 uForma;            // melodía, subida de la pausa, calma, sacudida del pelaje
uniform vec4 uEventos;          // lluvia de hojas, giro del vinilo, mano del kukeri (pixeles)
uniform vec4 uSol;              // altura (0 escondido, 1 como la portada, 2 entero), salto del drop, llegada de un pulso al monje y al kukeri
uniform vec4 uKukeri;           // inclinación, estirón, turno (0..1), pulso del ritmo
uniform vec4 uMonje;            // torso, cabeza, turno (0..1), fogonazo del drop
uniform vec4 uAjLuz;            // foco, aureolas, hierba, rayos del sol (1 = como se diseñó)
uniform vec4 uAjColor;          // brillo, calidez (0 azul, 1 dorado), color, contraste
uniform vec4 uAjCinta;          // vaivén (pixeles), curvas, brillo del oro, grosor de los pulsos
uniform vec4 uAjArbol;          // mecer la copa, temblor de las hojas, oro del árbol, hojas que caen
uniform vec4 uAjCuerpos;        // pelaje al viento, respiración, sombra cuando no hay sol
uniform vec4 uCamara;           // acercar (0..1), dónde está el sol de lado a lado (pixeles de la portada)
uniform vec2 uVida[BANDAS];     // x: energía de cada banda · y: ángulo de las campanas (los tres primeros)
uniform vec4 uPulso[BANDAS];    // los cuatro primeros: avance por el hilo (más de 1 = no hay), fuerza hacia el monje, hacia el kukeri · w: luz de cada nota
uniform vec4 uNota[BANDAS];     // las notas (siete): x, y, altura en el pentagrama (−1 y −2 = en los hilos), tamaño
uniform vec4 uNotaB[BANDAS];    // hacia dónde las lleva el vaivén (x, y), figura (0 corchea, 1 doble, 2 blanca, 3 negra), ángulo

out vec4 fragColor;

const vec2 SOL = vec2(391.0, 1414.5);               // donde lo puso la portada y el horizonte donde se esconde, y su radio
const float RSOL = 254.7;
const vec2 VINILO = vec2(1068.0, 1432.0);
const vec2 HALO_M = vec2(897.0, 1069.0), HALO_K = vec2(1298.5, 1077.0);
const vec2 CORAZON_M = vec2(891.6, 1224.1), CORAZON_K = vec2(1275.3, 1207.0);
const vec3 TINTA_ORO = vec3(0.80, 0.59, 0.30);
const vec3 PAPEL = vec3(0.956, 0.940, 0.914);

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

vec2 uvDe(vec2 P) { P = clamp(P, 2.0, 2046.0); return vec2(P.x / 2048.0, 1.0 - P.y / 2048.0); }

// La portada es cuadrada. A su izquierda sigue el papel: un retazo limpio de ella
// misma, repetido en espejo para que no se le vean las uniones.
vec3 fondo(vec2 Q) {
    vec3 real = textureLod(capa4, uvDe(Q), uLod).rgb;
    if (Q.x > 140.0 && Q.y < 1700.0) return real;
    vec2 r = abs(fract((Q - vec2(30.0, 700.0)) / vec2(900.0, 1300.0)) * 2.0 - 1.0);
    vec3 papel = textureLod(capa4, uvDe(vec2(30.0, 700.0) + r * vec2(450.0, 650.0)), uLod).rgb;
    vec3 dif = abs(real - PAPEL);
    float tinta = smoothstep(0.05, 0.13, max(dif.r, max(dif.g, dif.b)));       // las puntas de las ramas se quedan
    float lado = max(smoothstep(0.0, 140.0, Q.x), tinta * smoothstep(4.0, 40.0, Q.x)) * step(0.0, Q.x);
    return mix(papel, real, lado * smoothstep(1950.0, 1700.0, Q.y));
}

// Campana: gira sobre su nudo. Pesa 1 en la campana y va soltando hacia la borla.
vec2 campana(vec2 P, vec2 nudo, float ancho, float angulo) {
    vec2 q = P - nudo;
    float peso = smoothstep(ancho + 9.0, ancho - 6.0, abs(q.x)) * smoothstep(-4.0, 22.0, q.y) * smoothstep(205.0, 95.0, q.y);
    return vec2(q.y, -q.x) * angulo * peso;
}

// El vaivén del pentagrama: atado abajo (tocadiscos, s = 0) y suelto arriba, entre las hojas.
float desvio(float s) {
    float ola = sin(s * uAjCinta.y * 2.0 * PI - uTiempo.x * 1.3) * (0.55 + 0.70 * uMusica.y);
    return 46.0 * tanh(uAjCinta.x * smoothstep(0.02, 0.30, s) * ola / 46.0);
}

// Cuánto se separan las cinco líneas a cada altura.
float separa(float s) {
    return 1.0 + 3.8 * clamp(s / 0.08, 0.0, 1.0) + 6.8 * clamp((s - 0.08) / 0.22, 0.0, 1.0)
         + 2.1 * clamp((s - 0.30) / 0.25, 0.0, 1.0) + 4.7 * clamp((s - 0.55) / 0.21, 0.0, 1.0);
}

// Cómo se mueve cada cuerpo entero, sin el pelo ni la cabeza: lo siguen el hilo, el corazón y la aureola.
vec2 mueveM(vec2 P) {
    vec2 v = P - vec2(880.0, 1445.0);
    return vec2(-v.y * clamp(-v.y / 440.0, 0.0, 1.0) * uMonje.x, 0.0) + vec2(v.x * 0.005, v.y * 0.011) * sin(uTiempo.y * 0.8) * uAjCuerpos.y;
}
vec2 mueveK(vec2 P) {
    vec2 v = P - vec2(1400.0, 1495.0);
    float alto = clamp(-v.y / 545.0, 0.0, 1.0);
    return vec2(-v.y * alto, v.x * 0.6 * alto) * uKukeri.x + vec2(-0.45 * v.x, v.y) * uKukeri.y;
}

// Rayitas alrededor de un círculo: `desde` es donde nacen y `largo` cuánto miden.
float rayitas(vec2 q, float cuantas, float desde, float largo) {
    float r = length(q), ang = atan(q.y, q.x);
    float fino = pow(0.5 + 0.5 * cos(ang * cuantas + uTiempo.y * 0.22), 12.0) * (0.6 + 0.4 * cos(ang * cuantas * 0.5 - uTiempo.y * 0.22));
    return fino * smoothstep(desde, desde + 8.0, r) * smoothstep(desde + 10.0 + largo, desde + 10.0 + 0.3 * largo, r) * smoothstep(2.0, 16.0, largo);
}

// La sombra que echa en el suelo algo que está parado en `base`: se aleja del sol, y es más larga cuanto más bajo esté.
float sombraDe(vec2 P, vec2 cs, vec2 base, float ancho, float alto) {
    vec2 v = vec2(base.x - cs.x, 0.14 * abs(base.x - cs.x) + 70.0), dir = normalize(v), q = P - base;
    float largo = clamp(alto * length(v) / (260.0 + max(SOL.y - cs.y, 0.0)) * 0.55, 90.0, 680.0), t = dot(q, dir) / largo;
    float lado = abs(q.x * dir.y - q.y * dir.x) / mix(ancho * 0.30, ancho, dir.y * dir.y);
    return smoothstep(1.0, 0.1, t) * smoothstep(-0.25, 0.05, t) * smoothstep(1.0, 0.25, lado);
}

void main() {
    vec3 ORO = mix(vec3(0.40, 0.70, 1.00), vec3(1.15, 0.725, 0.125), uAjColor.y);
    float px = uVista.z / uCamara.x;          // cuánto mide un pixel de la pantalla en la portada
    vec2 P = uVista.xy + vec2(vUV.x - 0.5, 0.5 - vUV.y) * uVista.zw;
    vec3 b = texture(capa2, uvDe(P)).rgb;      // hasta dónde llegan: kukeri, monje, cabeza o pelaje
    vec3 aire = texture(capa5, uvDe(P)).rgb;   // luz del oro, ramas
    float ramas = aire.g * smoothstep(-220.0, 0.0, P.x);        // fuera de la portada, las ramas dejan de mecerse
    float t = uTiempo.x, viento = uMusica.w;

    // --- El fondo: quieto. Solo una brisa pasa por grupos de hojas (y, si se pide, se mecen las ramas) --
    vec2 D = vec2(0.0);
    if (ramas > 0.0) {
        float mece = uAjArbol.x * (0.45 + 0.90 * uMusica.y + 1.1 * viento);
        D += ramas * mece * vec2(9.0 * sin(t * 0.55 + P.y * 0.0035), 4.0 * sin(t * 0.80 + P.x * 0.0040));
        float brisa = smoothstep(0.50, 0.95, 0.5 + 0.25 * (sin(P.x * 0.0061 + P.y * 0.0023 - t * 0.9) + sin(P.y * 0.0083 - P.x * 0.0037 + t * 0.53)));
        D += ramas * (uAjArbol.y * brisa * (0.5 + 1.5 * uMusica.z) + 1.5 * viento) * 2.2 * vec2(sin(P.x * 0.045 + t * 2.9) * sin(P.y * 0.038 - t * 2.1),
                                                                    cos(P.x * 0.050 - t * 2.4) * sin(P.y * 0.041 + t * 3.1));
    }
    vec3 pintura = fondo(P - D);
    // El vinilo gira: brillos que dan la vuelta y surcos finos. Va en el fondo: la mano del kukeri lo tapa.
    vec2 d = (P - VINILO) / vec2(82.0, 14.0);
    float rd = length(d);
    if (rd < 1.0) {
        float g = atan(d.y, d.x) - uEventos.y;
        float destello = pow(0.5 + 0.5 * cos(g * 2.0), 9.0) + 0.5 * pow(0.5 + 0.5 * cos(g + 1.1), 24.0);
        float surco = 0.85 + 0.15 * sin(rd * 44.0);
        pintura *= mix(1.0, (0.72 + 1.15 * destello) * surco, smoothstep(0.34, 0.46, rd) * smoothstep(1.0, 0.88, rd));
    }

    // --- El sol: un disco de papel dorado que se asoma detrás de la hierba ----------------------------
    float rsol = RSOL * (1.0 + 0.025 * uMusica.y), hay = smoothstep(0.005, 0.05, uSol.x);
    vec2 cs = vec2(uCamara.y, SOL.y + rsol * (1.0 - uSol.x));
    // Donde lo puso la portada, la luz es la que ya está pintada. Al moverlo, `fuera` crece y la luz se va con él.
    float fuera = min(length(vec2((cs.x - SOL.x) / 500.0, (uSol.x - 1.0) / 1.6)), 1.0) * smoothstep(0.0, 0.6, uSol.x) * (1.0 - uLuz.y);
    vec2 haciaSol = normalize(cs - P + vec2(0.01));
    float rs = length(P - cs);
    float hierba = smoothstep(0.80, 0.50, dot(pintura, vec3(0.333)));              // la hierba le pasa por delante
    float cielo = smoothstep(0.5 * px, -0.5 * px, P.y - SOL.y);
    float elSol = smoothstep(0.5 * px, -0.5 * px, rs - rsol) * cielo * hay;
    float bajoSol = smoothstep(14.0, -8.0, length(P - cs - vec2(4.0, 6.0)) - rsol) * smoothstep(12.0, -6.0, P.y - SOL.y - 5.0) * (1.0 - hierba) * hay;
    pintura *= 1.0 - 0.28 * bajoSol * (1.0 - elSol);
    pintura = mix(pintura, mix(TINTA_ORO * 0.97 * pintura / PAPEL, pintura, hierba), elSol);      // como tinta sobre papel dorado: sin filos blancos
    elSol *= 1.0 - hierba;

    // Con el sol en otro sitio: la corteza, las hojas y el papel brillan por el lado que le da la luz, y en el suelo caen sombras.
    if (fuera > 0.01) {
        float hoja = smoothstep(0.90, 0.72, dot(pintura, vec3(0.333)));        // el papel vacío casi no cambia: solo lo pintado
        float relieve = dot(pintura - fondo(P - D + haciaSol * 5.0), vec3(0.333)) * (1.0 - elSol) * (0.12 + 0.88 * hoja);
        pintura *= 1.0 + fuera * clamp(1.1 * relieve, -0.22, 0.30);
        if (P.y > 1380.0) pintura *= 1.0 - vec3(0.36, 0.32, 0.26) * fuera * (0.16 + 0.84 * hoja) * 1.25 * smoothstep(1385.0, 1440.0, P.y)
            * max(max(sombraDe(P, cs, vec2(885.0, 1450.0), 150.0, 440.0), sombraDe(P, cs, vec2(1390.0, 1488.0), 170.0, 540.0)), sombraDe(P, cs, vec2(1715.0, 1470.0), 200.0, 800.0));
    }
    float filo = 0.0;                                   // el borde iluminado de los personajes

    // --- Los recortes. Cada uno gira o se estira desde donde está agarrado: ahí no se mueve. -----
    // m junta lo que se ve en este punto: kukeri, monje, oro plano y la luz que el oro echa alrededor.
    vec4 m = vec4(0.0, 0.0, 0.0, aire.r * step(0.0, P.x));
    vec2 haloM = HALO_M + vec2(321.0 * uMonje.x, 0.0) + uMonje.y * vec2(83.0, -3.0);      // a dónde fueron a dar las cabezas
    vec2 haloK = HALO_K + mueveK(HALO_K);
    float detras = smoothstep(0.5 * px, -0.5 * px, length(P - haloK) - 77.0);             // la aureola del kukeri va detrás de él
    float sombraK = smoothstep(86.0, 68.0, length(P - haloK - vec2(1.5, 2.7)));
    pintura *= 1.0 - 0.30 * sombraK * (1.0 - detras);
    pintura = mix(pintura, TINTA_ORO * 0.97, detras);
    m.b = detras;
    vec2 Qm = P;                                        // de qué punto de la portada sale el monje
    if (b.g > 0.0) {                                    // el monje
        vec2 M = mueveM(P);                                                         // se balancea y respira
        vec2 q = P - M - vec2(900.0, 1152.0);
        M += b.b * vec2(-q.y, q.x) * uMonje.y;                                       // cabecea desde el cuello, con su aureola
        Qm = P - M * smoothstep(0.0, 0.25, b.g);
        vec3 k = textureLod(capa1, uvDe(Qm), uLod).rgb;
        pintura = mix(pintura, textureLod(capa0, uvDe(Qm), uLod).rgb, k.g);
        m.g = k.g;
        if (fuera > 0.01) filo = k.g * (1.0 - k.b) * (1.0 - textureLod(capa1, uvDe(Qm + haciaSol * 11.0), uLod).g);
        m.b = mix(m.b, k.b, k.g);
    }
    if (b.r > 0.0) {                                    // el kukeri
        vec2 K = mueveK(P);                                                         // se inclina y salta
        float alto = clamp((1495.0 - P.y) / 545.0, 0.0, 1.0), pelo = b.b;
        float ola = sin(P.y * 0.030 - t * 2.6 + P.x * 0.021) + 0.6 * sin(P.y * 0.071 - t * 4.1 - P.x * 0.047);
        K.x += (uAjCuerpos.x + 1.6 * viento) * (5.0 * alto * alto * sin(t * 0.9) + pelo * 1.6 * ola) + pelo * 26.0 * abs(uKukeri.x) * ola;
        K.x += pelo * 6.0 * uForma.w * sin(P.y * 0.13 + uTiempo.y * 41.0);          // la palma lo eriza
        K.x += uEventos.z * smoothstep(60.0, 20.0, length((P - vec2(1140.0, 1412.0)) * vec2(1.0, 1.5)));   // scratch
        vec2 Q = P - K;
        K += campana(Q, vec2(1258.0, 1298.0), 24.0, uVida[0].y);
        K += campana(Q, vec2(1304.0, 1309.0), 24.0, uVida[1].y);
        K += campana(Q, vec2(1360.0, 1293.0), 27.0, uVida[2].y);
        Q = P - K * smoothstep(0.0, 0.25, b.r);
        vec3 k = textureLod(capa1, uvDe(Q), uLod).rgb;
        pintura = mix(pintura, textureLod(capa0, uvDe(Q), uLod).rgb, k.r);
        m.r = k.r;
        filo *= 1.0 - k.r;
        if (fuera > 0.01) filo = max(filo, k.r * (1.0 - textureLod(capa1, uvDe(Q + haciaSol * 11.0), uLod).r));
        m.gb *= 1.0 - k.r;
    }

    // --- Lo dorado, por encima de todos: hilos, pentagrama, corazones y notas ------------------------
    float oro = 0.0, sombra = 0.0, brillo = 0.0, marca = 0.0, tinta = 0.0;     // tinta dorada (de día), luz (de noche), parpadeo oscuro sobre el oro (de día)
    vec2 latM = mueveM(CORAZON_M), latK = mueveK(CORAZON_K);
    float vivoM = 0.35 + 0.65 * uMonje.z, vivoK = 0.35 + 0.65 * uKukeri.z;     // al que espera se le apaga el hilo
    vec3 h = texture(capa6, uvDe(P)).rgb;
    if (min(h.r, h.g) < 0.99) {                         // el hilo: quieto en el disco, y en la otra punta va con el corazón
        bool esM = h.r < h.g;
        float va = smoothstep(0.0, 0.8, h.b), cuello = clamp((h.b - 0.8) / 0.2, 0.0, 1.0);
        vec2 lleva = esM ? mix(latM, mueveM(vec2(902.0, 1162.0)), cuello) : mix(latK, mueveK(vec2(1286.0, 1139.0)), cuello);
        h = texture(capa6, uvDe(P - lleva * va)).rgb;
        float dh = 64.0 * (esM ? h.r : h.g), ancho = 1.5, pasa = 0.0;
        for (int i = 0; i < 4; i++) {                   // los pulsos: el hilo se hincha por donde van
            float cerca_ = (h.b - uPulso[i].x) / 0.075;
            pasa = max(pasa, exp(-cerca_ * cerca_) * (esM ? uPulso[i].y : uPulso[i].z) * step(uPulso[i].x, 1.0));
        }
        ancho += 6.0 * uAjCinta.w * pasa;
        float hilo = clamp((ancho - dh) / px + 0.5, 0.0, 1.0);
        oro = hilo * mix(esM ? vivoM : vivoK, 1.0, min(pasa, 1.0));
        sombra = 0.5 * exp(-dh * dh / 22.0);
        brillo += pasa * (1.1 * hilo + 0.8 * exp(-dh / (6.0 + 8.0 * uAjCinta.w)));
        marca += 0.35 * pasa * hilo;
    }
    vec3 campo = vec3(texture(capa3, uvDe(P)).rg, textureLod(capa8, uvDe(P), uLod).r);    // altura en el pentagrama, distancia a su centro, espiral
    float s = campo.r, corre = pow(0.5 + 0.5 * sin(s * 22.0 - uTiempo.y * 3.0), 5.0) * uMusica.x;       // una luz que sube
    if (abs(campo.g - 0.5) < 0.49 && s < 0.76) {
        float n = (campo.g - 0.5) * 256.0 - desvio(s), sep = separa(s), raya = 0.0, cerca_ = 99.0;
        float atada = smoothstep(0.0, 0.10, s) * smoothstep(0.76, 0.60, s), vib = 9.0 * tanh(uLuz.z * uForma.x) * atada;
        const float HASTA[5] = float[5](0.645, 0.70, 0.755, 0.715, 0.665);
        for (int k = 0; k < 5; k++) {                   // cinco cuerdas: cada una tiembla con su parte del sonido
            float fk = float(k), e = uVida[2 + 2 * k].x;
            float dn = abs(n - (fk - 2.0) * sep - vib * (0.25 + 1.1 * e) * sin((9.0 + 2.0 * fk) * PI * s) * cos(uTiempo.y * (11.0 + 2.3 * fk)));
            float ancho = mix(1.1, 1.45, smoothstep(0.0, 0.1, s)) * smoothstep(HASTA[k], HASTA[k] - 0.16, s) * (1.0 + 0.9 * e * uForma.x);
            raya = max(raya, clamp(ancho / px + 0.5 - dn / px, 0.0, 1.0) * smoothstep(0.0, 0.5, ancho));
            if (s < HASTA[k]) cerca_ = min(cerca_, dn);
        }
        oro = max(oro, raya);
        sombra = max(sombra, 0.45 * exp(-cerca_ * cerca_ / 16.0));
        brillo += raya * (0.9 * corre + 0.5 * uForma.x);
        marca += 0.40 * raya * corre;
    }
    oro = max(oro, campo.b);                            // la espiral sobre el disco late con el bombo
    brillo += campo.b * 0.8 * uGolpes.x;
    for (int i = 0; i < 2; i++) {                       // los corazones: se hinchan cuando les llega el pulso
        float late = 0.0;
        for (int j = 0; j < 4; j++) late = max(late, exp(-pow((uPulso[j].x - 0.80) / 0.13, 2.0)) * (i == 0 ? uPulso[j].y : uPulso[j].z));
        vec2 q = P - (i == 0 ? CORAZON_M + latM : CORAZON_K + latK);
        float r = length(q) / (1.0 + 0.28 * min(late, 1.2));
        if (r > 60.0) continue;
        float punto = clamp((20.5 - r) / px + 0.5, 0.0, 1.0), aro = clamp((1.9 - abs(r - 29.7)) / px + 0.5, 0.0, 1.0);
        float todo = max(punto, aro), hueco = smoothstep(29.0, 27.0, r);
        oro = mix(oro, todo, hueco);                    // dentro del aro el hilo no se ve
        oro = max(oro, todo);
        sombra = max(sombra, 0.6 * smoothstep(38.0, 29.0, r));
        brillo += todo * (1.1 * late + 0.25 * (i == 0 ? uMonje.z : uKukeri.z) * uKukeri.w);
        marca += 0.35 * todo * late;
    }
    for (int i = 0; i < 7; i++) {                       // las notas: figuras de notas.png, giradas desde su cabeza
        vec4 a = uNota[i], g = uNotaB[i];
        if (a.w < 1.0) continue;
        vec2 va = a.z >= 0.0 ? g.xy * desvio(a.z) : (a.z > -1.5 ? latM * 0.5 : latK * 0.216);
        float luzN = uPulso[i].w;
        vec2 q = (P - a.xy - va) / (a.w * (1.0 + 0.22 * luzN));              // en cabezas de nota
        if (abs(q.x - 1.2) > 3.9 || q.y > 1.7 || q.y < -5.6) continue;
        q = vec2(q.x * cos(g.w) + q.y * sin(g.w), q.y * cos(g.w) - q.x * sin(g.w));
        vec2 celda = (q * 34.0 + vec2(90.0, 190.0)) / 256.0;
        if (celda.x < 0.01 || celda.x > 0.99 || celda.y < 0.01 || celda.y > 0.99) continue;
        vec3 figura = texture(capa7, vec2((celda.x + step(2.5, g.z)) * 0.5, 1.0 - celda.y)).rgb;
        float f = g.z > 2.5 || g.z < 0.5 ? figura.r : (g.z < 1.5 ? figura.g : figura.b);
        oro = max(oro, f);
        sombra = max(sombra, 0.5 * f);
        brillo += f * (0.15 + 1.2 * luzN);
        marca += 0.45 * f * luzN;
    }
    pintura *= 1.0 - 0.34 * sombra * (1.0 - oro);
    pintura *= 1.0 - 0.20 * elSol * m.b * (1.0 - oro);
    pintura = mix(pintura, TINTA_ORO * (0.98 - 0.45 * elSol * (1.0 - m.r) * (1.0 - m.g * (1.0 - m.b))), oro);      // con el sol detrás, lo dorado se dibuja más oscuro para que se lea
    m.rg *= 1.0 - oro;
    m.b = max(m.b, oro);

    // --- Luz ------------------------------------------------------------------------
    float noche = uLuz.y, golpe = min(uGolpes.x, 1.0), palma = min(uGolpes.y, 1.0), asoma = smoothstep(0.0, 1.0, uSol.x);
    float lejos = length(P - vec2(cs.x, min(cs.y, SOL.y)));
    float temblor = 0.94 + 0.06 * sin(uTiempo.y * 11.0) * sin(uTiempo.y * 7.3);
    float sol = uLuz.x * (0.22 + 0.78 * asoma + 0.6 * uSol.y) * (0.45 + 0.45 * uMusica.y) * temblor * (1.0 - 0.6 * uForma.y);
    // La luz del día la pone el sol: con él a medio salir, la portada tal cual; escondido, un día nublado, nunca oscuro.
    float bajito = 4.0 * asoma * (1.0 - asoma);         // a media altura, la luz llega dorada y de lado
    vec3 dia = mix(mix(vec3(1.0), vec3(0.66, 0.72, 0.80), uAjCuerpos.z), vec3(1.0), asoma);
    dia *= mix(vec3(1.0), vec3(1.07, 0.93, 0.74), min(uLuz.x * (0.75 * bajito + 0.30 * clamp(uSol.x - 1.0, 0.0, 1.1) + 0.35 * fuera) * (1.0 - 0.55 * smoothstep(2.0, 5.0, uSol.x)), 1.0) * exp(-lejos / 750.0));
    dia *= 1.0 + fuera * (0.05 - 0.17 * smoothstep(350.0, 1900.0, lejos) * (1.0 - 0.5 * smoothstep(2.0, 5.0, uSol.x)));      // lejos del sol hay menos luz; con el sol alto se reparte
    vec3 ambiente = mix(dia, vec3(0.075, 0.105, 0.20), noche);
    vec3 calor = ORO * vec3(1.0, 0.92, 0.80) * sol * (1.2 * exp(-lejos / 190.0) + 1.05 * exp(-lejos / (640.0 * (0.75 + 0.65 * uMusica.y))));
    float oroVivo = uAjCinta.z * (0.50 + 0.45 * uMusica.x + 0.60 * uForma.x) * (1.0 - 0.6 * uForma.y);
    calor += ORO * m.a * oroVivo * 0.60;                // de noche, el oro alumbra lo que tiene cerca
    // Foco: de noche, el que tiene el turno recibe luz; de día, el que espera se destiñe.
    float papel = smoothstep(0.40, 0.75, min(pintura.r, min(pintura.g, pintura.b)));
    float turnoK = m.r * uKukeri.z * (1.0 - papel), turnoM = m.g * smoothstep(0.5, 0.95, m.g) * uMonje.z * (1.0 - papel);
    vec3 foco = turnoK * vec3(1.00, 0.78, 0.46) * (0.9 + 0.5 * uKukeri.w) + turnoM * vec3(0.50, 0.74, 1.00) * (1.3 + 0.6 * uKukeri.w);
    foco *= 1.0 + 0.8 * uGolpes.y;
    calor *= 1.0 - 0.60 * max(m.r, m.g) * (1.0 - m.b);  // a ellos los alumbra el foco: el sol no los quema
    vec3 c = pintura * (ambiente + calor * mix(0.03, 1.0, noche) + uAjLuz.x * foco * noche);
    c += uAjLuz.x * foco * 0.05 * noche;                // la tinta negra casi no devuelve luz: un velo la deja ver
    float espera = (m.r * (1.0 - uKukeri.z) * uMonje.z + m.g * (1.0 - m.b) * (1.0 - uMonje.z) * uKukeri.z) * (1.0 - noche);
    c = mix(c, PAPEL, 0.28 * min(uAjLuz.x, 1.5) * espera);

    c += vec3(1.0, 0.70, 0.34) * filo * 0.50 * fuera * min(uLuz.x * 1.25, 1.5) * exp(-lejos / 1500.0);

    float tapa = max(m.r, m.g * (1.0 - m.b));           // los personajes van delante de los aros y las estrellas
    float tarde = 4.0 * noche * (1.0 - noche);          // a media luz, el papel se calienta alrededor del sol
    c *= mix(vec3(1.0), vec3(1.10, 0.80, 0.52), 0.65 * tarde * asoma * exp(-lejos / 800.0));

    // Lo dorado de la portada conduce pulsos que suben desde el tocadiscos.
    float dorado = smoothstep(0.22, 0.50, pintura.r - pintura.b) * smoothstep(0.35, 0.75, pintura.r);
    float del_disco = length(P - VINILO);
    float pulso = pow(0.5 + 0.5 * sin(del_disco * 0.016 - uTiempo.y * 3.2), 6.0);
    c += ORO * dorado * uAjArbol.z * (0.15 + 1.5 * pulso * uMusica.x + 0.9 * uMusica.y) * exp(-del_disco / 900.0) * mix(0.10, 1.0, noche);
    c += pintura * max(m.b, 0.0) * oroVivo * 1.3 * noche;         // el oro se enciende sin perder su textura

    // --- La hierba: del suelo crecen hebras, una por cada banda del sonido. Graves al centro.
    float cual = abs(P.x - 1180.0) / 56.0;
    if (P.y > 1370.0 && P.y < 1560.0 && cual < 11.99) {
        int bi = int(cual);
        float e = mix(uVida[bi].x, uVida[min(bi + 1, BANDAS - 1)].x, smoothstep(0.0, 1.0, fract(cual))) * uAjLuz.z;
        e *= 0.45 + 0.55 * (smoothstep(1200.0, 1240.0, P.x) + smoothstep(905.0, 865.0, P.x));     // bajita frente al tocadiscos
        float nh = floor(P.x / 13.0);
        float px = (fract(P.x / 13.0) - 0.5) * 13.0 + 2.6 * sin(P.y * 0.07 + nh * 2.4);
        float base = 1538.0 - 46.0 * hash(nh + 7.0) - 26.0 * pow(cual / 12.0, 2.0);
        float punta = base - 8.0 - 95.0 * e * (0.50 + 0.50 * hash(nh));
        float hebra = exp(-px * px * 0.22) * smoothstep(punta - 3.0, punta + 26.0, P.y) * smoothstep(base + 6.0, base - 12.0, P.y) * step(0.05, e);
        tinta += 0.85 * hebra * (1.0 - tapa);
        brillo += (0.5 + 0.9 * e) * hebra * (1.0 - tapa);
    }

    // --- El sol encendido y sus rayos ----------------------------------------------------------------
    elSol *= 1.0 - max(max(m.r, m.g), m.b);
    c += ORO * elSol * (0.35 + 0.65 * sol) * noche * 0.45;
    if (rs < 640.0) {
        float largo = uAjLuz.w * (55.0 + 120.0 * uMusica.y + 45.0 * golpe + 150.0 * uSol.y) * (1.0 - 0.6 * uForma.y) * smoothstep(0.02, 0.35, uSol.x);
        float rayo = rayitas(P - cs, 36.0, rsol + 12.0, largo) * cielo * (1.0 - hierba) * (1.0 - tapa) * (1.0 - m.b);
        tinta += 0.9 * rayo;
        brillo += 0.9 * rayo;
    }

    // --- Palma: de los dos corazones sale un aro que se abre -------------------------------------------
    if (palma > 0.02) {
        for (int i = 0; i < 2; i++) {
            float dc = length(P - (i == 0 ? CORAZON_M + latM : CORAZON_K + latK));
            float abre = 36.0 + 150.0 * (1.0 - palma), grueso = 3.0 + 3.0 * palma;
            float aro = palma * exp(-pow((dc - abre) / grueso, 2.0)) * (0.55 + 0.45 * (i == 0 ? uMonje.z : uKukeri.z));
            tinta += 1.2 * aro;
            brillo += 1.5 * aro;
        }
    }

    // --- Las aureolas: una luz les da la vuelta; al que tiene el turno le salen rayos con cada pulso
    for (int i = 0; i < 2; i++) {
        vec2 q = P - (i == 0 ? haloM : haloK);
        float r = length(q), turno = i == 0 ? uMonje.z : uKukeri.z, llega = i == 0 ? uSol.z : uSol.w;
        if (r > 210.0) continue;
        float vuelta = pow(0.5 + 0.5 * cos(atan(q.y, q.x) - (i == 0 ? 0.9 : -0.9) * uTiempo.y), 6.0);
        float en = max(m.b - oro, 0.0) * smoothstep(82.0, 76.0, r);
        brillo += uAjLuz.y * en * (0.05 + 0.5 * vuelta * (0.3 + 1.4 * uForma.x) + 0.7 * llega);
        marca += 0.5 * uAjLuz.y * en * max(vuelta * (0.25 + uForma.x) * 0.8, 0.0);
        float rayo = rayitas(q, 18.0, 82.0, min(uAjLuz.y, 1.6) * 62.0 * llega) * (1.0 - tapa) * (1.0 - oro);
        tinta += rayo;
        brillo += 1.2 * rayo;
        float f = 1.0 - sqrt(clamp(uKukeri.w, 0.0, 1.0));                         // por dónde va el tiempo: 0 en el golpe
        float aro = min(uAjLuz.y, 1.5) * turno * (1.0 - f) * (1.0 - f) * exp(-pow((r - 84.0 - 90.0 * f) / 2.6, 2.0));
        tinta += 0.8 * aro * (1.0 - tapa);
        brillo += 1.1 * aro * (1.0 - tapa);
    }

    // Bombo, al instante: un aro que sale del tocadiscos y se abre por el suelo.
    float suelo = length((P - VINILO) * vec2(1.0, 2.7));
    float choque = golpe * golpe * exp(-pow((suelo - 90.0 - 560.0 * (1.0 - golpe)) / 20.0, 2.0)) * smoothstep(1392.0, 1440.0, P.y);
    c += pintura * ORO * choque * mix(0.0, 1.6, noche);
    tinta += 0.8 * choque * (1.0 - tapa);

    // Platillo: estrellas en cruz en la copa. Se reparte en celdas; cada golpe enciende otras.
    if (uGolpes.z > 0.02 && P.y < 1120.0) {
        vec2 celda = floor(P / 190.0);
        float azar = hash(celda.x * 7.3 + celda.y * 13.7 + uGolpes.w * 3.1);
        if (azar > 0.74) {
            vec2 q = P - (celda + 0.25 + 0.5 * vec2(hash(azar * 91.0), hash(azar * 37.0))) * 190.0;
            float cruz = exp(-abs(q.x) * 0.55 - abs(q.y) * 0.045) + exp(-abs(q.y) * 0.55 - abs(q.x) * 0.045) + exp(-dot(q, q) * 0.008);
            float estrella = min(uGolpes.z, 1.3) * cruz * smoothstep(1120.0, 960.0, P.y);
            tinta += 1.1 * estrella;
            brillo += 1.5 * estrella;
        }
    }

    // Hojas que caen de la copa, meciéndose. Con los agudos y con el drop caen más.
    float cuantas = uAjArbol.w * (0.22 + 0.5 * uMusica.z + 1.6 * uEventos.x);
    if (cuantas > 0.01 && P.x > 150.0 && P.x < 1800.0) {
        for (int i = 0; i < 16; i++) {
            float fi = float(i) + 50.0, visible = clamp((cuantas - hash(fi + 21.0)) * 6.0, 0.0, 1.0);
            if (visible <= 0.0) continue;
            float v = fract(uTiempo.y * (0.055 + 0.050 * hash(fi)) + hash(fi + 9.0));
            vec2 pos = vec2(280.0 + 1350.0 * hash(fi + 3.0) + 46.0 * sin(v * 11.0 + fi) + 260.0 * viento * v,
                            mix(330.0 + 360.0 * hash(fi + 5.0), 1545.0, v * (0.55 + 0.45 * v)));
            float gira = 2.2 * sin(v * 13.0 + fi * 1.7);
            vec2 q = P - pos;
            q = vec2(q.x * cos(gira) - q.y * sin(gira), q.x * sin(gira) + q.y * cos(gira)) / vec2(11.0, 4.6);
            float hoja = smoothstep(1.15, 0.75, length(q)) * visible * smoothstep(0.0, 0.06, v) * smoothstep(1.0, 0.94, v);
            tinta += hoja;
            brillo += 0.9 * hoja;
        }
    }

    c *= mix(1.0, 0.84 + 0.20 * uMusica.x, noche);

    // Onda de la campanada: un aro que sale de las campanas del kukeri.
    float lc = length(P - vec2(1304.0, 1340.0));
    float onda = uTiempo.w * exp(-uTiempo.z * 1.5) * exp(-pow((lc - uTiempo.z * 900.0) / (7.0 + 14.0 * uTiempo.z), 2.0));
    c += pintura * ORO * onda * mix(0.0, 1.3, noche);
    tinta += 0.8 * onda * (1.0 - tapa);

    vec3 luzOro = ambiente + calor * mix(0.03, 1.0, noche);
    c = mix(c, c * 0.22 + TINTA_ORO * luzOro * 0.78, clamp(tinta, 0.0, 1.0) * (1.0 - 0.5 * noche));
    c = mix(c, c * vec3(0.46, 0.36, 0.25), clamp(marca, 0.0, 1.0) * (1.0 - noche));
    c += ORO * brillo * mix(0.025, 1.0, noche);

    c = c * (1.0 + 1.3 * uMonje.w * (1.0 - 0.7 * max(m.r, m.g))) + ORO * uMonje.w * (0.05 + 0.75 * exp(-lejos / 600.0)) * mix(0.3, 1.0, noche);      // fogonazo del drop
    c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, uAjColor.z * (1.0 - 0.35 * uForma.z * noche)) * uAjColor.x;
    c = max((c - 0.4) * uAjColor.w + 0.4, 0.0);

    // Limitar sin quemar: hasta 0.9 queda igual que la portada; de ahí en adelante se aplana.
    // Se aplanan los tres colores juntos: así el oro encendido sigue siendo oro y no amarillo.
    float tope = max(c.r, max(c.g, c.b));
    if (tope > 0.9) c = mix(c * (0.9 + 0.1 * (1.0 - exp(-(tope - 0.9) / 0.35))) / tope, vec3(1.0, 0.97, 0.88), 0.55 * smoothstep(1.2, 3.5, tope));
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    fragColor = (vec4(clamp(c, 0.0, 1.0), 1.0));
}

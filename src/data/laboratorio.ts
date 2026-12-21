// Laboratorio: piezas de arte generativo en vivo hechas en TouchDesigner (diciembre 2026).
// Se muestran en /portafolio, debajo de los casos. Los videos son grabaciones de la pieza corriendo
// (sin audio, por eso no llevan subtítulos) y viven en public/assets/portafolio/.
export interface PiezaLab {
  id: string;
  nombre: string;
  /** Una línea: qué es. */
  bajada: string;
  /** Qué hace, en frases cortas y verdaderas. */
  hace: string[];
  /** Con qué está hecha. */
  con: string[];
  video: string;
  poster: string;
  /** Texto alternativo del video: lo que se ve. */
  alt: string;
  /** La pieza viva en el navegador (public/laboratorio/<id>/), si ya existe. */
  experiencia?: {
    ruta: string;
    /** Qué permiso pide y qué pasa con lo que capta, en una frase. */
    permisos: string;
  };
}

export const LABORATORIO: PiezaLab[] = [
  {
    id: 'ojala',
    nombre: 'Ojalá',
    bajada: 'Una portada que baila con la música.',
    hace: [
      'Oye la canción y distingue el bombo, la caja, los platillos, el bajo y la melodía; cada uno mueve algo distinto.',
      'El sol se pone en la pausa y vuelve a salir en el drop.',
      'Se controla desde el celular y también corre en el navegador.',
    ],
    con: ['TouchDesigner', 'GLSL', 'Python', 'Web Audio'],
    video: '/assets/portafolio/ojala.mp4',
    poster: '/assets/portafolio/ojala.webp',
    experiencia: {
      ruta: '/laboratorio/ojala',
      permisos: 'Te pedirá el micrófono para oír la música del lugar, o puedes poner una canción tuya. Nada se graba ni se envía.',
    },
    alt: 'Pintura en acuarela de un monje y un personaje con cuernos y campanas sentados bajo un árbol, con una consola de DJ entre los dos. Unas notas doradas suben entre ellos y un sol dorado baja, se oculta y vuelve a salir al ritmo de la música.',
  },
  {
    id: 'fantasma-de-tinta',
    nombre: 'Fantasma de tinta',
    bajada: 'Un espíritu de humo que te mira y te imita.',
    hace: [
      'Con una cámara sigue la cara, las manos y la distancia de quien tiene enfrente, y lo imita como un espejo.',
      'Saluda, se asusta si alguien se le viene encima y se despide cuando te vas.',
      'Cuando suena música, baila al pulso.',
    ],
    con: ['TouchDesigner', 'GLSL', 'Python', 'MediaPipe'],
    video: '/assets/portafolio/fantasma-de-tinta.mp4',
    poster: '/assets/portafolio/fantasma-de-tinta.webp',
    experiencia: {
      ruta: '/laboratorio/fantasma',
      permisos: 'Te pedirá la cámara para mirarte e imitarte y, si quieres, el micrófono para bailar. También puedes ponerle una canción tuya. La imagen no sale de tu aparato.',
    },
    alt: 'Criatura de humo de tinta azul sobre fondo blanco, con orejas grandes y ojos de luz dorada. Aparece desde el humo, guiña un ojo, ladea la cabeza, levanta las manos y se acerca.',
  },
];

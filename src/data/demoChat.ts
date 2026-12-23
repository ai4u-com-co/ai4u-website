// Demostración de «Chatea con tu empresa». Empresa y cifras INVENTADAS: nada sale de un cliente ni de un sistema real.
// Las respuestas están escritas aquí; los totales se calculan de las filas para que siempre cuadren.
export interface FilaDemo { nombre: string; valor: number; detalle?: string }
export interface RespuestaDemo {
  id: string;
  pregunta: string;
  pasos: string[];
  texto: string;
  columnas: [string, string, string?];
  formato: 'pesos' | 'dias' | 'unidades';
  filas: FilaDemo[];
  nota: string;
}

const suma = (filas: FilaDemo[]) => filas.reduce((s, f) => s + f.valor, 0);
export const pesos = (n: number) => `$\u00a0${Math.round(n).toLocaleString('es-CO')}`;
export const formatear = (n: number, f: RespuestaDemo['formato']) =>
  f === 'pesos' ? pesos(n) : `${n.toLocaleString('es-CO')} ${f === 'dias' ? (n === 1 ? 'día' : 'días') : 'unidades'}`;

const ventas: FilaDemo[] = [
  { nombre: 'Vendedor 1', valor: 184_600_000 },
  { nombre: 'Vendedor 2', valor: 142_300_000 },
  { nombre: 'Vendedor 3', valor: 97_850_000 },
  { nombre: 'Vendedor 4', valor: 61_250_000 },
];
const cartera: FilaDemo[] = [
  { nombre: 'Cliente A', valor: 38_400_000, detalle: '64 días' },
  { nombre: 'Cliente B', valor: 21_750_000, detalle: '41 días' },
  { nombre: 'Cliente C', valor: 12_900_000, detalle: '18 días' },
];
const atrasadas: FilaDemo[] = [
  { nombre: 'Orden 1048', valor: 6, detalle: 'Impresión' },
  { nombre: 'Orden 1053', valor: 3, detalle: 'Corte' },
  { nombre: 'Orden 1061', valor: 1, detalle: 'Empaque' },
];
const inventario: FilaDemo[] = [
  { nombre: 'Bodega principal', valor: 12_400 },
  { nombre: 'Planta', valor: 3_150 },
  { nombre: 'Reservado en pedidos', valor: -4_800 },
];

export const DEMO_CHAT: RespuestaDemo[] = [
  {
    id: 'ventas',
    pregunta: '¿Cuánto vendimos este mes, por vendedor?',
    pasos: ['Sumando ventas por vendedor'],
    texto: `Este mes van ${pesos(suma(ventas))} sin IVA. El vendedor 1 lleva el ${Math.round((ventas[0].valor / suma(ventas)) * 100)} %.`,
    columnas: ['Vendedor', 'Venta sin IVA'],
    formato: 'pesos',
    filas: ventas,
    nota: 'Venta: facturas menos notas crédito, sin IVA.',
  },
  {
    id: 'cartera',
    pregunta: '¿Qué clientes tienen la cartera más vencida?',
    pasos: ['Revisando la cartera'],
    texto: `Tres clientes suman ${pesos(suma(cartera))} vencidos. Empieza por el cliente A: es el que más debe y el más atrasado.`,
    columnas: ['Cliente', 'Vencido', 'Atraso'],
    formato: 'pesos',
    filas: cartera,
    nota: 'La cartera incluye IVA: es lo que el cliente debe pagar.',
  },
  {
    id: 'produccion',
    pregunta: '¿Qué órdenes de producción van atrasadas?',
    pasos: ['Revisando producción', 'Comparando con la fecha prometida'],
    texto: `Hay ${atrasadas.length} órdenes atrasadas. La 1048 es la más urgente: lleva ${atrasadas[0].valor} días y sigue en impresión.`,
    columnas: ['Orden', 'Atraso', 'Va en'],
    formato: 'dias',
    filas: atrasadas,
    nota: 'Atraso contra la fecha prometida al cliente.',
  },
  {
    id: 'inventario',
    pregunta: '¿Cuánto inventario tenemos de este artículo?',
    pasos: ['Buscando el artículo', 'Revisando bodegas y pedidos'],
    texto: `Puedes prometer ${suma(inventario).toLocaleString('es-CO')} unidades: es lo que hay menos lo que ya está reservado.`,
    columnas: ['Dónde', 'Cantidad'],
    formato: 'unidades',
    filas: inventario,
    nota: 'Lo reservado ya está comprometido en pedidos.',
  },
];

// Circuito Mundial de seven: las etapas de cada año, con las fechas reales de la 2026/27 y el mismo dibujo para los años que siguen.
export const FECHAS_VIEJAS = 18;
const DIA = 86_400_000;

export interface Etapa7 {
  sede: string;
  /** El sábado de la etapa. */
  fecha: Date;
  salen: Date;
  vuelven: Date;
}

/** El sábado número n de un mes (0 = enero). */
function sabado(y: number, mes: number, n: number) {
  const d = new Date(y, mes, 1, 12);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  d.setDate(d.getDate() + (n - 1) * 7);
  return d;
}
const mas = (d: Date, n: number) => new Date(d.getTime() + n * DIA);

/** Etapas del año calendario. Viajan el martes y vuelven el lunes. */
export function etapasDe(y: number): Etapa7[] {
  const perth = sabado(y, 1, 1);
  const vancouver = sabado(y, 2, 1);
  const valladolid = sabado(y, 4, 4);
  let dubai = sabado(y, 10, 4);
  if (mas(dubai, 7).getMonth() === 10) dubai = mas(dubai, 7);
  const lista: [string, Date][] = [
    ['Singapur', mas(perth, -7)], ['Perth', perth], ['Vancouver', vancouver], ['Nueva York', mas(vancouver, 7)], ['Hong Kong', sabado(y, 3, 2)],
    ['Valladolid', valladolid], ['Burdeos', mas(valladolid, 7)], ['Dubái', dubai], ['Ciudad del Cabo', mas(dubai, 7)],
  ];
  return lista.map(([sede, fecha]) => ({ sede, fecha, salen: mas(fecha, -4), vuelven: mas(fecha, 1) }));
}

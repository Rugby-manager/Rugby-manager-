// Búsqueda del Mercado: por nombre, club, puesto y edad, con orden a elección.
import { POS_ORDER, esPilar, ladoDe, overall } from './players';
import type { Lado, Player, Pos } from './types';

export type Edad = 'all' | 'sub21' | 'medio' | 'vet';
export type Orden = 'media' | 'barato' | 'caro' | 'joven' | 'puesto';
export interface Filtros {
  nombre: string;
  club: string | null;
  pos: Pos | 'ALL' | `PIL-${Lado}`;
  edad: Edad;
  /** Solo los Pumas 7. */
  pumas7?: boolean;
}
export const SIN_FILTROS: Filtros = { nombre: '', club: null, pos: 'ALL', edad: 'all' };

/** Sin mayúsculas ni acentos, para que "nunez" encuentre a Núñez. */
export const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').trim();

/** Cada palabra escrita tiene que ser el comienzo de alguna palabra del nombre, en cualquier orden. */
export function coincideNombre(p: Pick<Player, 'nombre' | 'apellido'>, texto: string): boolean {
  const palabras = normal(`${p.nombre} ${p.apellido}`).split(/[\s-]+/);
  return normal(texto).split(/[\s-]+/).every((t) => palabras.some((w) => w.startsWith(t)));
}

/** 'PIL-I' y 'PIL-D' son los pilares de un lado (los que juegan de los dos salen en ambos). */
const posOk = (p: Player, pos: Filtros['pos']) => pos === 'ALL' || p.pos === pos || (esPilar(p) && (p.ambos ? pos.startsWith('PIL-') : pos === `PIL-${ladoDe(p)}`));
const edadOk = (e: number, f: Edad) => f === 'all' || (f === 'sub21' ? e <= 21 : f === 'medio' ? e >= 22 && e <= 28 : e >= 29);

export function filtrar(list: Player[], f: Filtros): Player[] {
  return list.filter(
    (p) => (!f.pumas7 || !!p.pumas7) && (!f.club || p.clubId === f.club) && posOk(p, f.pos) && edadOk(p.edad, f.edad) && coincideNombre(p, f.nombre),
  );
}

export function ordenar(list: Player[], orden: Orden, precio: (p: Player) => number): Player[] {
  const media = (a: Player, b: Player) => overall(b) - overall(a);
  const por: Record<Orden, (a: Player, b: Player) => number> = {
    media,
    barato: (a, b) => precio(a) - precio(b) || media(a, b),
    caro: (a, b) => precio(b) - precio(a) || media(a, b),
    joven: (a, b) => a.edad - b.edad || media(a, b),
    puesto: (a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || media(a, b),
  };
  return [...list].sort(por[orden]);
}

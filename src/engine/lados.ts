// De qué lado juega cada pilar: izquierdo (camiseta 1) o derecho (camiseta 3). Algunos juegan de los dos.
import { esPilar, ladoDe, overall } from './players';
import { PLANTELES_PAMPEANO } from './pampeano';
import { PLANTELES_URBA } from './urba';
import type { Club, GameState, Lado, Player } from './types';

/**
 * Lados publicados en 2026: camisetas 1 y 3 en las formaciones del Top 14 (ESPN, La Nación, La Capital),
 * del Regional Pampeano (La Capital de Mar del Plata) y de Los Pumas.
 */
const IZQUIERDOS = [
  'Franco Diviesti', 'Federico Lucca Ibos', 'Juan Cruz Bottoni', 'Isidro Bosch', 'Miguel Prince', 'Facundo Scaiano',
  'Marcos Piccinini', 'Francisco Calandra', 'Francisco Ferronato', 'Lucas Roque Pitt', 'Joaquín Yakiche', 'Francisco Garoby',
  'Elio Basualdo', 'Manuel Puertas', 'Ariel del Cerro', 'Fabrizio Cebron', 'Diego Torres Agüero', 'Tomás Barbaccia',
  'Tomás Gallo', 'José Carro', 'Ezequiel Reyes', 'Felipe Rubio', 'Tomás Sestelo', 'Josué Ballesteros',
  'Mayco Vivas', 'Thomas Gallo', 'Boris Wenger', 'Rodrigo Martínez',
];
const DERECHOS = [
  'Nicolás Leiva', 'Ramiro Herrera', 'Francisco Bottoni', 'Bautista Vidal', 'Luciano Borio', 'Bautista Bosch', 'Manuel Lozano',
  'Joaquín Domínguez Perdigón', 'Félix Paolucci', 'Benjamín Chiappe', 'Eliseo Marchetti', 'Lisandro García Dragui',
  'Esteban Iribarne', 'Ramiro Berardi', 'Facundo Maffei', 'Martín Patat', 'Felipe Galli', 'Marcos Camerlinckx',
  'Juan Manuel Gobet', 'Bautista Solveyra', 'Renzo Zanella', 'Blas Coria', 'Bruno Montenegro', 'Franco Bombini', 'Guido Bertozzi',
  'Tomás Rapetti', 'Joel Sclavi', 'Pedro Delgado', 'Francisco Coria Marchetti', 'Francisco Moreno',
];
/** Aparecieron con la 1 y con la 3. Ballesteros (Sporting) lo pidió Luca. */
const DE_LOS_DOS = ['Tomás Gallo', 'Francisco Garoby', 'Felipe Galli', 'Josué Ballesteros'];
/** Pilares que también jugaron de hooker en 2026 y no lo tenían cargado. */
const TAMBIEN_HOOKER = ['Ignacio Noel'];

let tabla: Map<string, Lado> | undefined;
/** El lado publicado de un jugador real. En los planteles, los dos primeros pilares de la lista son la 1 y la 3. */
export function ladoReal(nombre: string): Lado | undefined {
  if (!tabla) {
    tabla = new Map();
    for (const lista of [...Object.values(PLANTELES_URBA), ...Object.values(PLANTELES_PAMPEANO)]) {
      const pil = lista.filter((j) => j[2] === 'PIL');
      if (pil[0]) tabla.set(`${pil[0][0]} ${pil[0][1]}`, 'I');
      if (pil[1]) tabla.set(`${pil[1][0]} ${pil[1][1]}`, 'D');
    }
    for (const n of IZQUIERDOS) tabla.set(n, 'I');
    for (const n of DERECHOS) tabla.set(n, 'D');
  }
  return tabla.get(nombre);
}

/** Le pone el lado publicado a un pilar real. Devuelve si lo conocía. */
export function ponerLadoReal(p: Player): boolean {
  const nombre = `${p.nombre} ${p.apellido}`;
  const lado = esPilar(p) && !p.amigo ? ladoReal(nombre) : undefined;
  if (!lado) return false;
  p.lado = lado;
  if (DE_LOS_DOS.includes(nombre)) p.ambos = true;
  else delete p.ambos;
  return true;
}

/** Pilares del club que pueden jugar de ese lado. */
export const pilaresDe = (club: Club, players: Record<string, Player>, lado: Lado, menos?: string) =>
  club.plantel.filter((id) => id !== menos && players[id] && esPilar(players[id]) && (players[id].ambos || ladoDe(players[id]) === lado)).length;

/** A un pilar inventado que recién llega al plantel le toca el lado que más falta. */
export function equilibrarLado(club: Club, players: Record<string, Player>, p: Player) {
  if (!esPilar(p)) return;
  const falta = pilaresDe(club, players, 'D', p.id) - pilaresDe(club, players, 'I', p.id);
  if (falta) p.lado = falta > 0 ? 'I' : 'D';
}

/**
 * Partidas guardadas: le pone lado a cada pilar que no lo tenga. Los reales, el publicado; los inventados,
 * el de la camiseta que vienen usando o el que más falta en su club. Devuelve true si había alguno sin lado.
 */
export function ponerLados(g: GameState): boolean {
  const sueltos = [...Object.values(g.nacional?.pool ?? {}), ...(g.pumas?.esperan ?? []).map((x) => x.jugador)];
  const nuevos = new Set([...Object.values(g.players), ...sueltos].filter((p) => esPilar(p) && !p.lado));
  if (!nuevos.size) return false;
  const pendientes = new Set<Player>();
  for (const p of nuevos) {
    if (TAMBIEN_HOOKER.includes(`${p.nombre} ${p.apellido}`) && !p.pos2.includes('HOO')) p.pos2 = [...p.pos2, 'HOO'];
    if (!ponerLadoReal(p)) pendientes.add(p);
  }
  for (const c of Object.values(g.clubs)) {
    const suyos = c.plantel.map((id) => g.players[id]).filter((p) => p && pendientes.has(p)).sort((a, b) => overall(b) - overall(a));
    // Primero los titulares, para que nadie quede cambiado en el XV que ya armaste.
    for (const p of suyos) {
      const i = c.xv.indexOf(p.id);
      if (i === 0 || i === 2) p.lado = i === 0 ? 'I' : 'D';
    }
    for (const p of suyos) {
      if (!p.lado) {
        // Sin contar a los que todavía no tienen lado.
        const cuenta = (l: Lado) => c.plantel.filter((id) => g.players[id] && esPilar(g.players[id]) && (g.players[id].ambos || g.players[id].lado === l)).length;
        const d = cuenta('D') - cuenta('I');
        p.lado = d ? (d > 0 ? 'I' : 'D') : ladoDe(p);
      }
    }
    // Si los dos pilares titulares quedaron cruzados, cambian de camiseta entre ellos.
    const [a, b] = [g.players[c.xv[0] ?? ''], g.players[c.xv[2] ?? '']];
    if (a && b && esPilar(a) && esPilar(b) && !a.ambos && !b.ambos && a.lado === 'D' && b.lado === 'I') [c.xv[0], c.xv[2]] = [c.xv[2], c.xv[0]];
  }
  for (const p of pendientes) p.lado ??= ladoDe(p);
  return true;
}

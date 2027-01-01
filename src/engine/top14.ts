// La primera división es el Top 14 de la URBA: planteles reales y el pase de las partidas viejas.
import { addClub, divisionClubs } from './game';
import { equilibrarLado, ponerLadoReal } from './lados';
import { marcarPumas7 } from './circuito7';
import { CLUB_SEEDS_URBA } from './names';
import { PLANTELES_PAMPEANO } from './pampeano';
import { assignDorsal, ATTR_KEYS, generatePlayer, overall, ratingAs } from './players';
import type { Rng } from './rng';
import type { Attrs, Club, GameState, Player, Pos } from './types';
import { AJUSTE_TRAYECTORIA, edadUrba, PLANTELES_URBA } from './urba';

export const FECHAS_TOP14 = 26;
export const CLUBES_TOP14 = 14;
export const CLUBES_B = 14;

/** Suma los jugadores reales del club (si es de la URBA o del Pampeano). Devuelve cuántos hay de cada puesto, o null si es inventado. */
export function plantelUrba(g: GameState, rng: Rng, club: Club, nuevoId: () => string): Partial<Record<Pos, number>> | null {
  const cuenta: Partial<Record<Pos, number>> = {};
  const sinLado: Player[] = [];
  const clave = club.codigo?.slice(2) ?? '';
  const lista = club.codigo?.startsWith('U-') ? PLANTELES_URBA[clave] : club.codigo?.startsWith('P-') ? PLANTELES_PAMPEANO[clave] : undefined;
  if (!lista) return null;
  for (const [nombre, apellido, pos, pos2, nivel, capitan] of lista) {
    const p = generatePlayer(rng, nuevoId(), pos, club.reputacion + nivel + rng.normal(0, 2), club.codigo!.startsWith('U-') ? edadUrba(clave, `${nombre} ${apellido}`) : undefined);
    Object.assign(p, { nombre, apellido, pos2: [...pos2], clubId: club.id });
    if (capitan) {
      p.attrs.liderazgo = Math.max(p.attrs.liderazgo, 88);
      p.attrsInicio = { ...p.attrs };
      p.ovrInicio = Math.round(ratingAs(p.attrs, p.pos));
      p.potencial = Math.max(p.potencial, p.ovrInicio);
    }
    if (!ponerLadoReal(p)) sinLado.push(p);
    g.players[p.id] = p;
    club.plantel.push(p.id);
    assignDorsal(club, g.players, p);
    if (capitan) club.capitan = p.id;
    cuenta[pos] = (cuenta[pos] ?? 0) + 1;
  }
  // Los pilares sin lado publicado, recién al final: cubren el que falta.
  for (const p of sinLado) equilibrarLado(club, g.players, p);
  return cuenta;
}

/**
 * Les pone la edad real a los jugadores de la URBA de una partida que ya los tenía con edad estimada.
 * A cada uno le suma las temporadas que lleva jugadas en la partida. No cambia lo que rinde hoy.
 */
export function corregirEdades(g: GameState) {
  const reales = new Map<string, number>();
  for (const [clave, lista] of Object.entries(PLANTELES_URBA))
    for (const [nombre, apellido, pos] of lista) {
      const edad = edadUrba(clave, `${nombre} ${apellido}`);
      if (edad) reales.set(`${nombre} ${apellido}|${pos}`, edad);
    }
  for (const p of Object.values(g.players)) {
    if (p.amigo) continue;
    if (p.nombre === 'S.' && p.apellido === 'Bonavento') p.nombre = 'Santiago';
    const real = reales.get(`${p.nombre} ${p.apellido}|${p.pos}`);
    if (!real) continue;
    p.edad = real + (p.historia?.length ?? 0);
    // Lo que puede crecer va con la edad: los pibes tienen margen y los grandes ya no.
    const o = overall(p);
    p.potencial = p.edad <= 25 ? Math.min(94, Math.max(p.potencial, Math.round(o + (26 - p.edad) * 2.2))) : Math.max(o, Math.min(p.potencial, o + 2));
  }
}

/**
 * Les suma a los jugadores de la URBA de una partida guardada lo que cambió su nivel por trayectoria y los otros
 * puestos en los que juegan. Es una suma sobre lo que tienen hoy: lo que progresaron o bajaron en la partida queda.
 */
export function corregirTrayectorias(g: GameState) {
  const datos = new Map<string, { pos2: Pos[]; delta: number }>();
  for (const [clave, lista] of Object.entries(PLANTELES_URBA))
    for (const [nombre, apellido, pos, pos2] of lista) datos.set(`${nombre} ${apellido}|${pos}`, { pos2, delta: AJUSTE_TRAYECTORIA[clave]?.[`${nombre} ${apellido}`] ?? 0 });
  for (const p of Object.values(g.players)) {
    const d = p.amigo ? undefined : datos.get(`${p.nombre} ${p.apellido}|${p.pos}`);
    if (!d) continue;
    p.pos2 = [...new Set([...(p.pos2 ?? []), ...d.pos2])];
    if (!d.delta) continue;
    const mover = (a: Attrs) => {
      for (const k of ATTR_KEYS) if (k !== 'actitud') a[k] = Math.round(Math.min(97, Math.max(25, a[k] + d.delta)));
    };
    const antes = overall(p);
    mover(p.attrs);
    if (p.attrsInicio && p.attrsInicio !== p.attrs) mover(p.attrsInicio);
    const cambio = overall(p) - antes;
    p.ovrInicio += cambio;
    p.potencial = Math.max(overall(p), Math.min(94, p.potencial + cambio));
  }
}

/**
 * Partidas de antes del Top 14: entran los 14 clubes de la URBA y los que estaban se reacomodan en la B y la C.
 * Nadie desaparece y tu club nunca cambia de categoría. Si estás en Primera, San Cirano (el último en ascender) espera en la B.
 */
export function pasarATop14(g: GameState, rng: Rng): string {
  const user = g.clubs[g.userClubId];
  const exA = divisionClubs(g, 'A');
  const viejos = Object.values(g.clubs).filter((c) => c.division !== 'X');
  // Los de la URBA tienen que ser tan fuertes como los que estaban en Primera.
  const prom = exA.reduce((s, c) => s + c.reputacion, 0) / Math.max(1, exA.length);
  const extra = Math.max(0, Math.round(prom - 71));
  let n = Math.max(-1, ...Object.keys(g.clubs).map((id) => (/^c\d+$/.test(id) ? Number(id.slice(1)) : -1))) + 1;
  const urba = CLUB_SEEDS_URBA.map((s) => addClub(g, rng, `c${n++}`, s, Math.min(82, s.rep! + extra)));
  const enA = user.division === 'A';
  if (enA) urba[urba.length - 1].division = 'B';
  // Primero los que tienen a los amigos de Luca, después por categoría y tamaño.
  const conAmigos = (c: Club) => (c.plantel.some((id) => g.players[id]?.amigo) ? 0 : 1);
  const orden = viejos.filter((c) => c.id !== user.id).sort((a, b) => conAmigos(a) - conAmigos(b) || a.division.localeCompare(b.division) || b.reputacion - a.reputacion);
  const lugaresB = CLUBES_B - (enA || user.division === 'B' ? 1 : 0);
  orden.forEach((c, i) => (c.division = i < lugaresB ? 'B' : 'C'));
  g.fechas = FECHAS_TOP14;
  marcarPumas7(g);
  return `La primera división ahora es el Top 14, con los clubes y jugadores de la URBA, y la liga tiene ${FECHAS_TOP14} fechas. Los clubes que estaban en Primera siguen en el juego: pasaron a la Primera B.${enA ? ` ${user.nombre} se ganó su lugar y juega el Top 14; San Cirano arranca en la B.` : ''}`;
}

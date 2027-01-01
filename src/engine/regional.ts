// Torneo Regional Pampeano: los clubes de Mar del Plata, Tandil, Bahía Blanca, Junín y Olavarría.
// Va en paralelo a las ligas de siempre: primero el Clasificatorio por zonas y después el Pampeano A y el B.
import { addClub, divisionClubs, makeLeagueFixtures, tablaDeZona } from './game';
import { CLUB_SEEDS_PAMPEANO } from './names';
import type { Rng } from './rng';
import type { Club, DivId, Fixture, GameState, SeasonRecord } from './types';

/** Las fechas 1 a 12 son del Clasificatorio; de la 13 a la 26 se juega el Pampeano (14 fechas). */
export const FECHAS_CLASIF = 12;
export type Zona = 'mdp' | 'interior';
export const ZONA_NOMBRE: Record<Zona, string> = { mdp: 'Zona Mar del Plata', interior: 'Zona Interior' };
const DE_MDP = ['P-MDP', 'P-SPR', 'P-UMP', 'P-COM', 'P-SIG', 'P-BIG', 'P-PUE', 'P-UDS'];

export const esRegional = (d: DivId | string) => d === 'P' || d === 'Q';
export const zonaDe = (c: Club): Zona => (DE_MDP.includes(c.codigo ?? '') ? 'mdp' : 'interior');
export const clubesZona = (g: GameState, z: Zona) => Object.values(g.clubs).filter((c) => esRegional(c.division) && zonaDe(c) === z);
/** El Pampeano se juega esta temporada (en partidas empezadas puede arrancar en la próxima). */
export const hayRegional = (g: GameState) => g.fixtures.some((f) => f.comp === 'P');
/** Para la plata, el Pampeano A es como la Primera B, y el B como la C. */
export const categoria = (d: DivId): DivId => (d === 'P' ? 'B' : d === 'Q' ? 'C' : d);
/** "el Top 14", "la Primera B", "el Pampeano A". */
export const artDiv = (d: DivId) => (d === 'B' || d === 'C' ? 'la' : 'el');
/** Número de fecha dentro de su torneo. */
export const fechaTorneo = (f: Fixture) => (esRegional(f.comp) ? f.round - FECHAS_CLASIF : f.round);

/** ¿Este club subió o bajó de categoría en la temporada? */
export const subio = (r: SeasonRecord, id: string) => r.asciende.includes(id) || !!r.ascC?.includes(id) || !!r.ascP?.includes(id);
export const bajo = (r: SeasonRecord, id: string) => r.desciende.includes(id) || !!r.descB?.includes(id) || !!r.descP?.includes(id);

/** Los dos ganadores de zona del Clasificatorio, cuando ya terminó. */
export function ganadoresClasif(g: GameState): [Zona, string][] {
  const fs = g.fixtures.filter((f) => f.comp === 'CLA');
  if (!fs.length || fs.some((f) => !f.result)) return [];
  return (['mdp', 'interior'] as const).map((z) => [z, tablaDeZona(g, z)[0].clubId]);
}

/**
 * Suma los 16 clubes a una partida que no los tenía. Ningún club que ya estaba cambia de categoría.
 * Con la temporada en marcha, el Pampeano entra si todavía no pasó su primera fecha; si no, en la próxima.
 */
export function sumarPampeano(g: GameState, rng: Rng, enJuego = true): string {
  if (divisionClubs(g, 'P').length) return '';
  let n = Math.max(-1, ...Object.keys(g.clubs).map((id) => (/^c\d+$/.test(id) ? Number(id.slice(1)) : -1))) + 1;
  for (const s of CLUB_SEEDS_PAMPEANO) addClub(g, rng, `c${n++}`, s, s.rep!);
  const texto = 'Se suma el Torneo Regional Pampeano, con 16 clubes de Mar del Plata, Tandil, Bahía Blanca, Junín y Olavarría. Sus jugadores ya están en el mercado.';
  if (!enJuego) return texto;
  if (g.phase !== 'regular' || g.round > FECHAS_CLASIF + 1) return `${texto} Empieza a jugarse la próxima temporada.`;
  const nuevos = makeLeagueFixtures(g, rng, ['P', 'Q']);
  const desdeCero = g.round === 1 && !g.fixtures.some((f) => f.result);
  g.fixtures.push(...nuevos.filter((f) => desdeCero || f.comp !== 'CLA'));
  return desdeCero ? texto : `${texto} Empieza en la fecha ${FECHAS_CLASIF + 1}.`;
}

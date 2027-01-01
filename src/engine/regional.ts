// Torneo Regional Pampeano: los clubes de Mar del Plata, Tandil, Bahía Blanca, Junín y Olavarría.
// Es otra liga, aparte del Top 14: no se sube ni se baja de una a la otra. Primero el Clasificatorio por zonas y después el Pampeano A y el B.
import { addClub, divisionClubs, makeLeagueFixtures, tablaDeZona } from './game';
import { bestXV } from './players';
import { CLUB_SEEDS, CLUB_SEEDS_C, CLUB_SEEDS_PAMPEANO } from './names';
import { isDerby } from './extras';
import type { Rng } from './rng';
import type { Club, DivId, Fixture, GameState, SeasonRecord } from './types';

/** Las fechas 1 a 12 son del Clasificatorio; de la 13 a la 26 se juega el Pampeano (14 fechas). */
export const FECHAS_CLASIF = 12;
export type Zona = 'mdp' | 'interior';
export const ZONA_NOMBRE: Record<Zona, string> = { mdp: 'Zona Mar del Plata', interior: 'Zona Interior' };
const DE_MDP = ['P-MDP', 'P-SPR', 'P-UMP', 'P-COM', 'P-SIG', 'P-BIG', 'P-PUE', 'P-UDS', 'LAG', 'MIS'];

export const esRegional = (d: DivId | string) => d === 'P' || d === 'Q';
export const zonaDe = (c: Club): Zona => (DE_MDP.includes(c.codigo ?? '') ? 'mdp' : 'interior');
export const clubesZona = (g: GameState, z: Zona) => Object.values(g.clubs).filter((c) => esRegional(c.division) && zonaDe(c) === z);
/** El Pampeano se juega esta temporada (en partidas empezadas puede arrancar en la próxima). */
export const hayRegional = (g: GameState) => g.fixtures.some((f) => f.comp === 'P');
/** Para la plata hay tres niveles: 'A' el Top 14, 'B' el Pampeano A y 'C' el Pampeano B. */
export const categoria = (d: DivId): DivId => (d === 'P' ? 'B' : d === 'Q' ? 'C' : d);
/** "el Top 14", "el Pampeano A" (y "la Primera B" en las temporadas viejas). */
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

/** Luca: los clubes inventados que siguen, con él y sus amigos. Los demás se fueron con la Primera B y la C. */
const SIGUEN = [...CLUB_SEEDS, ...CLUB_SEEDS_C].filter((s) => esRegional(s.division)).map((s) => s.codigo ?? s.corto);
const esReal = (c: Club) => /^[UP]-/.test(c.codigo ?? '');
/** Quedan clubes en la Primera B o la C: la temporada en marcha termina como arrancó. */
export const hayByC = (g: GameState) => Object.values(g.clubs).some((c) => c.division === 'B' || c.division === 'C');

/** Un club deja de existir. Queda su nombre y su camiseta para el historial, sin jugadores. */
function disolver(g: GameState, c: Club) {
  const libre = (id: string) => {
    g.players[id].clubId = null;
    g.libres.push(id);
  };
  for (const id of c.plantel) {
    const p = g.players[id];
    if (!p) continue;
    const dueno = p.prestamo ? g.clubs[p.prestamo.clubId] : undefined;
    if (dueno && !dueno.disuelto) {
      // Estaba a préstamo: vuelve a su club.
      delete p.prestamo;
      p.clubId = dueno.id;
      dueno.plantel.push(id);
      if (p.contrato <= 1) p.contrato = 2;
    } else if (p.amigo || p.pumas7 || p.puma) {
      delete p.prestamo;
      libre(id);
    } else delete g.players[id];
  }
  // Los que había prestado se quedan donde están.
  for (const p of Object.values(g.players)) {
    if (p.prestamo?.clubId !== c.id) continue;
    delete p.prestamo;
    if (p.contrato <= 1) p.contrato = 2;
  }
  c.plantel = [];
  c.xv = Array(15).fill(null);
  c.capitan = null;
  delete c.banco;
  delete c.alBanco;
  delete c.credito;
  c.division = 'X';
  c.disuelto = true;
}

/**
 * Luca: se borran la Primera B y la C, y el Top 14 y el Pampeano quedan como ligas separadas.
 * Los 14 de la URBA van al Top 14. Galera RC y Deportivo Camet, al Pampeano B. Si dirigís a otro club inventado,
 * sigue: va al Pampeano con un rival, para que los clubes sean pares. Los demás se disuelven.
 * Se llama con la temporada sin empezar; después hay que armar el fixture.
 */
export function dejarTop14YPampeano(g: GameState): string {
  const user = g.clubs[g.userClubId];
  const antes = user.division;
  const inventados = Object.values(g.clubs).filter((c) => c.division !== 'X' && !esReal(c));
  const quedan = inventados.filter((c) => SIGUEN.includes(c.codigo ?? c.corto));
  for (const c of quedan) c.division = 'Q';
  if (!esReal(user) && !quedan.includes(user)) {
    const d: DivId = user.reputacion >= 57 ? 'P' : 'Q';
    const resto = inventados.filter((c) => c !== user && !quedan.includes(c));
    const rival = resto.find((c) => isDerby(c, user)) ?? resto.sort((a, b) => Math.abs(a.reputacion - user.reputacion) - Math.abs(b.reputacion - user.reputacion))[0];
    for (const c of [user, rival]) {
      if (!c) continue;
      c.division = d;
      quedan.push(c);
    }
  }
  // Los que subieron o bajaron en las temporadas viejas vuelven a su liga.
  for (const c of Object.values(g.clubs)) if (c.codigo?.startsWith('U-')) c.division = 'A';
  const seVan = inventados.filter((c) => !quedan.includes(c));
  for (const c of seVan) disolver(g, c);
  for (const c of Object.values(g.clubs)) if (!c.disuelto) c.xv = bestXV(c, g.players, c.id === user.id ? c.xv : []);
  g.ofertas = (g.ofertas ?? []).filter((o) => !g.clubs[o.clubId]?.disuelto);
  if (g.career) g.career.propuestas = (g.career.propuestas ?? []).filter((o) => !g.clubs[o.clubId]?.disuelto);
  const tuyo = user.division === antes ? '' : user.division === 'A' ? ` ${user.nombre} juega el Top 14.` : ` ${user.nombre} juega el ${user.division === 'P' ? 'Pampeano A' : 'Pampeano B'}, con el mismo plantel y la misma plata.`;
  return `Quedan dos ligas separadas: el Top 14 y el Regional Pampeano. No se sube ni se baja de una a la otra, pero a fin de año los dos campeones juegan la Final de Campeones.${tuyo}`;
}

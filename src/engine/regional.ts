// Torneo Regional Pampeano: los clubes de Mar del Plata, Tandil, Bahía Blanca, Junín y Olavarría.
// Es otra liga, aparte del Top 14: no se sube ni se baja de una a la otra. El Pampeano A y el B son dos campeonatos separados: suben dos y bajan dos.
import { addClub, divisionClubs, makeLeagueFixtures, tablaDeZona } from './game';
import { bestXV } from './players';
import { CLUB_SEEDS_PAMPEANO } from './names';
import { isDerby } from './extras';
import type { Rng } from './rng';
import type { Club, DivId, Fixture, GameState, SeasonRecord } from './types';

/** Con la temporada en marcha, el Pampeano se puede sumar hasta esta fecha: así entra al menos una ida y vuelta. */
const ULTIMA_PARA_ENTRAR = 13;
/** Zonas del viejo Clasificatorio, que mezclaba clubes del A y del B. Solo para partidas guardadas. */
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
export function fechaTorneo(g: GameState, f: Fixture) {
  if (!esRegional(f.comp)) return f.round;
  // En partidas viejas el Pampeano arrancó con la temporada en marcha.
  return f.round + 1 - Math.min(...g.fixtures.filter((x) => x.comp === f.comp).map((x) => x.round));
}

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
 * Con la temporada en marcha, el Pampeano entra si queda lugar para una ida y vuelta; si no, en la próxima.
 */
export function sumarPampeano(g: GameState, rng: Rng, enJuego = true): string {
  if (divisionClubs(g, 'P').length) return '';
  let n = Math.max(-1, ...Object.keys(g.clubs).map((id) => (/^c\d+$/.test(id) ? Number(id.slice(1)) : -1))) + 1;
  for (const s of CLUB_SEEDS_PAMPEANO) addClub(g, rng, `c${n++}`, s, s.rep!);
  const texto = 'Se suma el Torneo Regional Pampeano, con 16 clubes de Mar del Plata, Tandil, Bahía Blanca, Junín y Olavarría. Sus jugadores ya están en el mercado.';
  if (!enJuego) return texto;
  if (g.phase !== 'regular' || Math.ceil(g.round) > ULTIMA_PARA_ENTRAR) return `${texto} Empieza a jugarse la próxima temporada.`;
  const desde = Math.ceil(g.round);
  g.fixtures.push(...makeLeagueFixtures(g, rng, ['P', 'Q'], desde));
  return desde === 1 ? texto : `${texto} Empieza en la fecha ${desde}.`;
}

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
    } else if (p.pumas7 || p.puma) {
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

/** Si dirigís a un club inventado, siguen él y un rival: así los clubes del Pampeano son pares. */
function tuyoYRival(user: Club, inventados: Club[]): Club[] {
  if (esReal(user)) return [];
  const resto = inventados.filter((c) => c !== user);
  const rival = resto.find((c) => isDerby(c, user)) ?? resto.sort((a, b) => Math.abs(a.reputacion - user.reputacion) - Math.abs(b.reputacion - user.reputacion))[0];
  return rival ? [user, rival] : [user];
}

function disolverVarios(g: GameState, clubes: Club[]) {
  for (const c of clubes) disolver(g, c);
  for (const c of Object.values(g.clubs)) if (!c.disuelto) c.xv = bestXV(c, g.players, c.id === g.userClubId ? c.xv : []);
  g.ofertas = (g.ofertas ?? []).filter((o) => !g.clubs[o.clubId]?.disuelto);
  if (g.career) g.career.propuestas = (g.career.propuestas ?? []).filter((o) => !g.clubs[o.clubId]?.disuelto);
}

/** Los clubes inventados del Pampeano que ya no tienen por qué seguir (los dirigía alguien, o vienen de la versión 92). */
export function inventadosDeMas(g: GameState): Club[] {
  if (hayByC(g)) return [];
  const inv = Object.values(g.clubs).filter((c) => esRegional(c.division) && !esReal(c));
  const quedan = tuyoYRival(g.clubs[g.userClubId], inv);
  return inv.filter((c) => !quedan.includes(c));
}

/**
 * Luca: Galera RC y Deportivo Camet dejan de existir, salvo en las partidas donde alguien los dirige.
 * Se llama con la temporada sin empezar; después hay que armar el fixture. Devuelve la noticia, o '' si no cambió nada.
 */
export function sacarInventados(g: GameState): string {
  const seVan = inventadosDeMas(g);
  if (!seVan.length) return '';
  const nombres = seVan.map((c) => c.nombre);
  disolverVarios(g, seVan);
  // El Pampeano A queda con 8 clubes o más, siempre pares: si falta uno, sube el más fuerte del B.
  for (let a = divisionClubs(g, 'P').length; a < 8 || a % 2; a++) {
    const sube = divisionClubs(g, 'Q').sort((x, y) => y.reputacion - x.reputacion)[0];
    if (!sube) break;
    sube.division = 'P';
  }
  return `${nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]} dejan` : `${nombres[0]} deja`} de existir, con todos sus jugadores.`;
}

/**
 * Luca: se borran la Primera B y la C, y el Top 14 y el Pampeano quedan como ligas separadas.
 * Los 14 de la URBA van al Top 14. Si dirigís a un club inventado, sigue: va al Pampeano con un rival, para que
 * los clubes sean pares. Los demás se disuelven (también Galera RC y Deportivo Camet).
 * Se llama con la temporada sin empezar; después hay que armar el fixture.
 */
export function dejarTop14YPampeano(g: GameState): string {
  const user = g.clubs[g.userClubId];
  const antes = user.division;
  const inventados = Object.values(g.clubs).filter((c) => c.division !== 'X' && !esReal(c));
  const quedan = tuyoYRival(user, inventados);
  const d: DivId = user.reputacion >= 57 && !['LAG', 'MIS'].includes(user.codigo ?? '') ? 'P' : 'Q';
  for (const c of quedan) c.division = d;
  // Los que subieron o bajaron en las temporadas viejas vuelven a su liga.
  for (const c of Object.values(g.clubs)) if (c.codigo?.startsWith('U-')) c.division = 'A';
  disolverVarios(g, inventados.filter((c) => !quedan.includes(c)));
  const tuyo = user.division === antes ? '' : user.division === 'A' ? ` ${user.nombre} juega el Top 14.` : ` ${user.nombre} juega el ${user.division === 'P' ? 'Pampeano A' : 'Pampeano B'}, con el mismo plantel y la misma plata.`;
  return `Quedan dos ligas separadas: el Top 14 y el Regional Pampeano. No se sube ni se baja de una a la otra, pero a fin de año los dos campeones juegan la Final de Campeones.${tuyo}`;
}

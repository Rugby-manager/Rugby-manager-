// Federico Almejun, el periodista del juego (pedido de Luca): elige la figura de cada partido y,
// cada tanto, publica algo que un jugador tuyo no tenía que contar. Vos decidís qué hacer con el jugador.
import { Rng, clamp } from './rng';
import { ELIGE_FIGURA as PERIODISTA } from './names';
import { isDerby } from './extras';
import { userFixture } from './game';
import { logMoney } from './market';
import { BENCH_SHIRT, puedeSerTitular, completarXV, slotRating } from './players';
import { esPers } from './personalidad';
import type { Fixture, GameState, Player, VestuarioEvento } from './types';

export { PERIODISTA };

/** Fechas que pasan, como mínimo, entre una nota y otra. */
const DESCANSO = 3;
/** La multa: el viático de dos fechas. */
const MULTA_FECHAS = 2;
export const multaDe = (p: Player) => p.sueldo * MULTA_FECHAS;
const plata = (v: number) => `$${Math.round(v).toLocaleString('es-AR')}`;

/** Lo que contó. Los "grandes" también salen antes de una final, una semi o un clásico. */
const TEMAS: { grande?: boolean; titulo: string; conto: (contra: string) => string }[] = [
  { grande: true, titulo: 'habló de la táctica', conto: (c) => `le contó la táctica que preparaste para ${c}` },
  { grande: true, titulo: 'adelantó el equipo', conto: (c) => `le adelantó quiénes van a ser titulares en ${c}` },
  { grande: true, titulo: 'contó las jugadas', conto: (c) => `le explicó las jugadas de line y scrum que venían practicando en secreto para ${c}` },
  { titulo: 'habló del vestuario', conto: () => 'le contó cosas que se dijeron puertas adentro del vestuario' },
  { titulo: 'criticó los entrenamientos', conto: () => 'le dijo que no está de acuerdo con cómo entrena el equipo' },
];

/** Cómo se nombra el próximo partido, y si es de los importantes. */
function partido(g: GameState, f: Fixture): { contra: string; grande: boolean } {
  const rival = g.clubs[f.home === g.userClubId ? f.away : f.home].nombre;
  if (f.comp === 'SUPER') return { contra: `la Final de Campeones contra ${rival}`, grande: true };
  if (f.comp === 'FINAL' || f.comp === 'PFINAL') return { contra: `la final contra ${rival}`, grande: true };
  if (f.comp === 'SEMI' || f.comp === 'PSEMI') return { contra: `la semifinal contra ${rival}`, grande: true };
  if (f.comp.startsWith('PROMOP')) return { contra: `la reubicación contra ${rival}`, grande: true };
  if (isDerby(g.clubs[f.home], g.clubs[f.away])) return { contra: `el clásico contra ${rival}`, grande: true };
  return { contra: `el partido contra ${rival}`, grande: false };
}

/** Después de cada fecha, con el próximo partido ya definido: ¿alguien habló de más? */
export function notaPeriodista(g: GameState, rng: Rng): boolean {
  if (g.vestuario || g.phase === 'fin' || g.career?.despedido) return false;
  const f = userFixture(g);
  if (!f || f.result || f.comp === 'AMISTOSO') return false;
  const u = g.ultimaNota;
  if (u && u.temporada === g.temporada && g.round - u.round < DESCANSO) return false;
  const { contra, grande } = partido(g, f);
  if (!rng.chance(grande ? 0.55 : 0.15)) return false;
  const club = g.clubs[g.userClubId];
  const titulares = club.xv.map((id) => (id ? g.players[id] : undefined)).filter(puedeSerTitular);
  if (!titulares.length) return false;
  const p = rng.weighted(
    titulares,
    titulares.map((x) => (esPers(x, 'conflictivo') ? 4 : esPers(x, 'lider') || esPers(x, 'declub') ? 0.4 : 1) * (x.attrs.actitud < 65 ? 1.5 : 1) * (1 + (x.perdones ?? 0))),
  );
  const tema = rng.pick(TEMAS.map((t, i) => ({ t, i })).filter(({ t }) => !grande || t.grande)).i;
  g.ultimaNota = { temporada: g.temporada, round: g.round };
  g.vestuario = { id: `v${g.nextId++}`, tipo: 'periodista', players: [p.id], round: g.round, tema, contra };
  // La nota sale en el diario.
  const nota = { titulo: `${p.apellido} ${TEMAS[tema].titulo}`, bajada: `Antes de ${contra}, el jugador de ${club.nombre} habló de más con nuestro periodista. Por ${PERIODISTA}.` };
  const ed = g.diario?.[0];
  if (ed && ed.temporada === g.temporada) ed.titulares.splice(1, 0, nota);
  else g.diario = [{ temporada: g.temporada, round: g.round, titulares: [nota] }, ...(g.diario ?? [])].slice(0, 30);
  return true;
}

export function describirNota(g: GameState, e: VestuarioEvento) {
  const p = g.players[e.players[0]];
  const veces = p.perdones ?? 0;
  return {
    titulo: `${p.apellido} habló de más`,
    texto: `${p.nombre} ${p.apellido} habló con el periodista ${PERIODISTA} y ${TEMAS[e.tema ?? 0].conto(e.contra ?? 'el próximo partido')}. Salió publicado en el diario.${veces ? ' No es la primera vez: ya lo habías perdonado.' : ''} ¿Qué hacés con él?`,
    opciones: [
      { texto: 'Dejarlo en el banco', efecto: 'No puede ser titular en el próximo partido, aunque puede entrar desde el banco. Se enoja (−10 de moral), pero el resto ve que hay orden (+2).' },
      { texto: 'Perdonarlo', efecto: 'Te lo agradece (+5 de moral). Al resto no le gusta (−2) y es más fácil que vuelva a hablar.' },
      { texto: 'Hacerle una multa', efecto: `Paga ${plata(multaDe(p))} (${MULTA_FECHAS} fechas de viático), que van a la caja del club. Se enoja un poco (−6 de moral).` },
    ],
  };
}

export function resolverNota(g: GameState, p: Player, opcion: number): string {
  const club = g.clubs[g.userClubId];
  const mov = (x: Player | undefined, d: number) => x && (x.moral = clamp(x.moral + d, 20, 100));
  const resto = (d: number) => club.plantel.forEach((id) => id !== p.id && mov(g.players[id], d));
  if (opcion === 0) {
    mov(p, -10);
    resto(2);
    mandarAlBanco(g, p);
    return `${p.apellido} va al banco en el próximo partido. Después vuelve a estar disponible para ser titular.`;
  }
  if (opcion === 1) {
    mov(p, 5);
    resto(-2);
    p.perdones = (p.perdones ?? 0) + 1;
    return `Perdonaste a ${p.apellido}: "Gracias, profe. No va a volver a pasar." Veremos.`;
  }
  mov(p, -6);
  const m = multaDe(p);
  club.presupuesto += m;
  logMoney(g, `Multa a ${p.apellido} por hablar con ${PERIODISTA}`, m);
  return `${p.apellido} pagó una multa de ${plata(m)}. La próxima lo va a pensar dos veces.`;
}

/** Lo saca del XV y lo sienta en el lugar del banco que mejor le queda. */
function mandarAlBanco(g: GameState, p: Player) {
  const club = g.clubs[g.userClubId];
  const slot = club.xv.indexOf(p.id);
  club.alBanco = { id: p.id, slot, reemplazo: null };
  if (slot >= 0) {
    club.xv = club.xv.map((id) => (id === p.id ? null : id));
    completarXV(club, g.players);
    club.alBanco.reemplazo = club.xv[slot];
  }
  const b = BENCH_SHIRT.map((_, k) => club.banco?.[k] ?? null);
  if (!b.includes(p.id)) {
    const k = BENCH_SHIRT.reduce((m, s, i) => (slotRating(p, s) > slotRating(p, BENCH_SHIRT[m]) ? i : m), 0);
    b[k] = p.id;
  }
  club.banco = b;
}

/** Jugado el partido, el castigo termina: si no tocaste el equipo, vuelve a su lugar. */
export function terminarCastigo(g: GameState) {
  for (const club of Object.values(g.clubs)) {
    const c = club.alBanco;
    if (!c) continue;
    delete club.alBanco;
    if (club.id !== g.userClubId || c.slot < 0 || !c.reemplazo) continue;
    if (club.xv[c.slot] === c.reemplazo && !club.xv.includes(c.id) && club.plantel.includes(c.id) && puedeSerTitular(g.players[c.id])) club.xv[c.slot] = c.id;
  }
}

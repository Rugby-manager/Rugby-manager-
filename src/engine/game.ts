import { rehacerAmigo, sumarAmigos } from './amigos';
import { aplicarPostemporada } from './postemporada';
import { efectosPersonalidad, asignarPersonalidad } from './personalidad';
import { MAX_M19, initM19, jugarFechaM19, nuevaJoya, nuevaTemporadaM19, pibesM19, textoJoya } from './m19';
import { campanaElectoral, directivaDe } from './elecciones';
import { anotarIdolo, limpiarIdolos } from './idolos';
import { ESTILO, arbitroDe } from './arbitros';
import { logrosPartido, logrosTemporada } from './logros';
import { copaTrasPartido, copasDeTabla, copasViejas } from './copas';
import { chequearRecaidas } from './lesiones';
import { aplicarAyuda, ponerEnXV, type AyudaInicial } from './ayuda';
import { eventosVestuario } from './vestuario';
import { PERIODISTA, notaPeriodista, terminarCastigo } from './periodista';
import { alientoInput, riesgoAliento } from './aliento';
import { hotelInput } from './hotel';
import { moverPrestigio, prestigioTrasPartido } from './prestigio';
import { HINCHADA_INICIAL, hinchadaTrasPartido } from './hinchada';
import { cerrarPrensa, editarDiario, premiosTemporada } from './diario';
import { refreshTransferibles, returnLoans } from './loans';
import { makePreseason, nextFriendly, preseasonPending, choosePreseason as choosePre } from './preseason';
import { generateOffers, pasePampeanoUrba, nombreOfertante, OFERTA_FECHAS } from './offers';
const formatPesos = (v: number) => `$${Math.round(v).toLocaleString('es-AR')}`;
import { checkRecords, climaDe, convocatoria, isDerby, seasonRecords } from './extras';
import { avanzarHasta, fechaClub, finDeTemporadaSel, inicioTemporadaSel, nuevaTemporadaSel, ventanaJulio } from './seleccion';
import { rondaVentana } from './calendario';
import { pumasQueVuelven } from './pumas';
import { actualizarCircuito7, sumarPumas7 } from './circuito7';
import { describirVida, generarVida, limpiarVida, pasarFechaVida, vencerVida } from './vida';
import { equilibrarLado, pilaresDe, ponerLados } from './lados';
import { corregirCasi, corregirEdades, corregirEdadesPampeano, corregirTrayectorias, FECHAS_TOP14, pasarATop14, plantelUrba, ponerXVCasi, sumarPilarSporting, asegurarGarciaFierro } from './top14';
import { sumarRealesV89 } from './pampeano';
import { bajo as bajoDeDivision, categoria, clubesZona, esRegional, ganadoresClasif, hayRegional, sumarPampeano, subio as subioDeDivision, ZONA_NOMBRE, type Zona, dejarTop14YPampeano, hayByC, inventadosDeMas, sacarInventados } from './regional';
import { Rng, clamp } from './rng';
import { CLUB_SEEDS, CLUB_SEEDS_C, CLUB_SEEDS_PAMPEANO, CLUB_SEEDS_URBA, type ClubSeed } from './names';
import { LiveMatch, simulateMatch } from './match';
import {
  ATTR_KEYS, CANSANCIO_PILAR, convertirAttrs, MIN_BY_POS, POS_ORDER, SQUAD_TEMPLATE, assignDorsal, bestXV, generatePlayer, overall, ratingAs, readyXV, rollSecondary, wageFor,
  rollActitud, teamAverage, lesionNombre, completarXV, benchOf,
} from './players';
import { presupuestoInicial, refreshFreeAgents, sponsor, taquilla, logMoney } from './market';
import { ENERGIA_ENTRENO, FECHAS_RIVALES, planNuevo, rivalesEnAlza, trabajoRivales, trainAll } from './training';
import { COPA_NOMBRE, CUP_ETAPA, advanceCup, drawCup, scoutYouth } from './cup';
import { INTL_NOMBRE, INTL_PREMIO, avanzarIntl, elegirRivales, fixturesGrupo } from './internacional';
import { rematarCamisetas, renovarMarca, venderMerch } from './merch';
import { asistencia, cobrarTemporada, pasarAAmateur, initClubBusiness, saldarGastos, ofrecerCocina, signSponsor, sponsorOffers, presentarGrandes, sumarGrandes, weeklyFinances } from './club';
import { cobrarCuotasBanco } from './banco';
import { animar } from './psicologo';
import { EDAD_CUIDADO, FISICO, cuidadoVeteranos } from './preparador';
import { acuerdosTrasPartido, iniciarAcuerdos, nuevaTemporadaAcuerdos, presentarClinica, presentarICH, presentarKampa, presentarNuevos, vencerGracia } from './acuerdos';
import { CRIMINAL, EFECTO, ICH, SANO, nivelConvenio, nivelGimnasio, nivelKampa, nivelClinica } from './convenios';
import { afterUserMatch, closeCareerSeason, generarPropuesta, makeObjective, newCareer, startCareerSeason } from './career';
import type {
  Club, Comp, DivId, Fixture, GameState, MatchResult, Player, Pos, SeasonRecord, StandingRow, Tactics,
} from './types';

export const SAVE_VERSION = 54;
/** Cuántas fechas tiene la liga esta temporada (26 con el Top 14; las temporadas viejas, 18). */
export const fechasLiga = (g: Pick<GameState, 'fechas'>) => g.fechas ?? 18;
/** La última ronda del año: la Final de Campeones (o las finales, si en esa temporada no se jugó el Pampeano). */
export const ultimaRonda = (g: Pick<GameState, 'fechas' | 'fixtures'>) => fechasLiga(g) + (g.fixtures.some((f) => f.comp === 'P') ? 3 : 2);
export const FIRST_SEASON = 2027;

export const DEFAULT_TACTICS: Tactics = { ataque: 'equilibrado', pie: 'medio', defensa: 'equilibrada' };

const AI_TACTICS: Tactics[] = [
  DEFAULT_TACTICS,
  { ataque: 'forwards', pie: 'mucho', defensa: 'equilibrada' },
  { ataque: 'abrir', pie: 'poco', defensa: 'agresiva' },
  { ataque: 'forwards', pie: 'medio', defensa: 'agresiva' },
  { ataque: 'abrir', pie: 'medio', defensa: 'conservadora' },
  { ataque: 'equilibrado', pie: 'mucho', defensa: 'conservadora' },
];

/** Todos los clubes en orden: el lugar en esta lista es el id. */
export const TODOS_LOS_CLUBES: ClubSeed[] = [...CLUB_SEEDS, ...CLUB_SEEDS_C, ...CLUB_SEEDS_URBA, ...CLUB_SEEDS_PAMPEANO];

function newId(g: GameState, prefix: string) {
  return `${prefix}${(g.nextId++).toString(36)}`;
}

export function createGame(opts: { seed?: number; userClubIndex?: number; manager?: string; modo?: 'carrera' | 'libre'; amistosos?: boolean; ayuda?: AyudaInicial; leyenda?: string } = {}): GameState {
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = new Rng(seed);
  const g: GameState = {
    version: SAVE_VERSION,
    rng: 0,
    temporada: FIRST_SEASON,
    round: 1,
    fechas: FECHAS_TOP14,
    phase: 'regular',
    userClubId: '',
    manager: opts.manager?.trim() || 'Manager',
    clubs: {},
    players: {},
    fixtures: [],
    history: [],
    news: [],
    nextId: 1,
    libres: [],
    caja: [],
    copas: [],
    ultimasMejoras: [],
    modo: opts.modo ?? 'libre',
    career: null as unknown as GameState['career'],
    sponsorOfertas: [],
    juveniles: [],
  };
  // El id de cada club es su lugar en la lista y no puede cambiar. Los de la B y la C ya no juegan.
  TODOS_LOS_CLUBES.forEach((s, i) => {
    if (DIVS.includes(s.division)) addClub(g, rng, `c${i}`, s, s.rep!);
  });
  for (const c of Object.values(g.clubs)) c.xv = bestXV(c, g.players);
  const casi = Object.values(g.clubs).find((c) => c.codigo === 'U-CASI');
  if (casi) ponerXVCasi(g, casi);
  // Si ese lugar es de un club que ya no juega, toca uno de los que siguen.
  const idx = Math.max(0, opts.userClubIndex ?? 0);
  const ids = Object.keys(g.clubs);
  g.userClubId = g.clubs[`c${idx}`] ? `c${idx}` : ids[idx % ids.length];
  g.clubs[g.userClubId].tactica = { ...DEFAULT_TACTICS };
  g.clubs[g.userClubId].hinchada = HINCHADA_INICIAL;
  g.fixtures = makeLeagueFixtures(g, rng);
  refreshFreeAgents(g, rng);
  refreshTransferibles(g, rng);
  directivaDe(g);
  g.career = newCareer(g);
  const textoAyuda = aplicarAyuda(g, opts.ayuda ?? 'nada', rng, opts.leyenda);
  g.sponsorOfertas = sponsorOffers(g.clubs[g.userClubId].reputacion, rng, g.clubs[g.userClubId]);
  drawCup(g, rng);
  scoutYouth(g, rng);
  initM19(g);
  g.amistosos = !!opts.amistosos;
  if (g.amistosos) makePreseason(g, rng);
  inicioTemporadaSel(g, rng);
  sumarPumas7(g);
  avisarCircuito7(g);
  cobrarTemporada(g);
  iniciarAcuerdos(g, new Rng((g.rng ^ seed ^ 0xacae0000) >>> 0 || 9));
  {
    // Para arrancar, la comisión directiva se asegura de que haya algo de plata para gastar.
    const u = g.clubs[g.userClubId];
    const piso = { A: 25_000_000, B: 18_000_000, C: 12_000_000 }[categoria(u.division) as 'A' | 'B' | 'C'] ?? 12_000_000;
    if (u.presupuesto < piso) {
      logMoney(g, 'Aporte de la comisión directiva para arrancar', piso - u.presupuesto);
      u.presupuesto = piso;
    }
  }
  g.rng = rng.s;
  if (textoAyuda) {
    addNews(g, 'Ayuda para arrancar', textoAyuda);
    g.ayudaAviso ??= { texto: textoAyuda };
  }
  addNews(g, 'Bienvenido al club', `${g.manager} asume como entrenador de ${g.clubs[g.userClubId].nombre}.${g.modo === 'carrera' ? ' Nadie te conoce todavía: es tu oportunidad de hacerte un nombre.' : ''} La comisión directiva pide: ${g.career.objetivo.texto.toLowerCase()}.`);
  return g;
}

/** Cuántos le faltan a un club en un puesto para el plantel ideal. */
const falta = (c: Club, pos: Pos, g: GameState) => SQUAD_TEMPLATE[pos] - c.plantel.filter((id) => g.players[id].pos === pos).length;

export function addClub(g: GameState, rng: Rng, id: string, seedClub: ClubSeed, rep: number): Club {
  const { rep: _rep, ...datos } = seedClub;
  const club: Club = {
    id,
    ...datos,
    codigo: seedClub.codigo ?? seedClub.corto,
    reputacion: rep,
    plantel: [],
    xv: Array(15).fill(null),
    tactica: { ...rng.pick(AI_TACTICS) },
    presupuesto: presupuestoInicial(rep),
    entrenamiento: { foco: 'auto', intensidad: 'normal' },
  } as unknown as Club;
  initClubBusiness(club);
  g.clubs[id] = club;
  // Los clubes de la URBA traen sus jugadores reales; los lugares que faltan se completan con inventados.
  const reales = plantelUrba(g, rng, club, () => newId(g, 'p'));
  for (const pos of POS_ORDER) {
    const lleno = reales && club.plantel.length >= 15 ? MIN_BY_POS[pos] : SQUAD_TEMPLATE[pos];
    for (let k = reales?.[pos] ?? 0; k < lleno; k++) {
      // Los primeros de cada puesto son titulares (más buenos).
      const starterBoost = k < Math.ceil(SQUAD_TEMPLATE[pos] / 2) ? 3 : -3;
      addPlayer(g, rng, club, pos, rep + starterBoost + rng.normal(0, 4.5));
    }
  }
  while (club.plantel.length < 28) {
    const pos = POS_ORDER.reduce((a, b) => (falta(club, b, g) > falta(club, a, g) ? b : a));
    addPlayer(g, rng, club, pos, rep - 3 + rng.normal(0, 4.5));
  }
  // Siempre dos pilares de cada lado (con su propio azar, para no cambiar el resto).
  const rp = new Rng((rng.s ^ 0x1b1b1b1b) >>> 0 || 13);
  while (Math.min(pilaresDe(club, g.players, 'I'), pilaresDe(club, g.players, 'D')) < 2) addPlayer(g, rp, club, 'PIL', rep - 3 + rp.normal(0, 4.5));
  club.xv = bestXV(club, g.players);
  if (club.codigo === 'U-CASI') ponerXVCasi(g, club);
  return club;
}

function addPlayer(g: GameState, rng: Rng, club: Club, pos: Pos, target: number, edad?: number): Player {
  const p = generatePlayer(rng, newId(g, 'p'), pos, target, edad);
  p.clubId = club.id;
  equilibrarLado(club, g.players, p);
  g.players[p.id] = p;
  club.plantel.push(p.id);
  assignDorsal(club, g.players, p);
  return p;
}

export function addNews(g: GameState, titulo: string, texto: string) {
  g.news.unshift({ id: newId(g, 'n'), temporada: g.temporada, round: g.round, titulo, texto });
  g.news = g.news.slice(0, 40);
}

export const DIV_NAME: Record<DivId, string> = { A: 'Top 14', B: 'Primera B', C: 'Primera C', P: 'Pampeano A', Q: 'Pampeano B', X: 'Internacional' };
export const DIVS: DivId[] = ['A', 'P', 'Q'];
/** Las divisiones de esta partida: la B y la C solo mientras termina una temporada vieja. */
export const divsDe = (g: GameState): DivId[] => (hayByC(g) ? ['A', 'B', 'C', 'P', 'Q'] : DIVS);
export const isLeague = (c: Comp) => c === 'A' || c === 'B' || c === 'C' || c === 'P' || c === 'Q' || c === 'CLA';
export const COMP_NAME: Record<Comp, string> = {
  A: 'Top 14', B: 'Primera B', C: 'Primera C', SEMI: 'Semifinal', FINAL: 'Final del Top 14', SUPER: 'Final de Campeones',
  AMISTOSO: 'Amistoso', COPA: 'Copa Juan Manuel Durán', INTL: 'Copa Cruz del Sur',
  CLA: 'Torneo Clasificatorio', P: 'Regional Pampeano A', Q: 'Regional Pampeano B', PSEMI: 'Semifinal del Pampeano', PFINAL: 'Final del Pampeano',
  PROMOP1: 'Reubicación Pampeano A-B (ida)', PROMOP2: 'Reubicación Pampeano A-B (vuelta)',
};

export function divisionClubs(g: GameState, d: DivId): Club[] {
  return Object.values(g.clubs).filter((c) => c.division === d);
}

/** Todos contra todos, ida y vuelta (método del círculo). */
function roundRobin(ids: string[], rng: Rng): [string, string][][] {
  const t = rng.shuffle([...ids]);
  const n = t.length;
  const rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = t[i];
      const b = t[n - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    t.splice(1, 0, t.pop()!);
  }
  return [...rounds, ...rounds.map((rs) => rs.map(([a, b]) => [b, a] as [string, string]))];
}

/**
 * El fixture de cada liga, de la fecha `desde` a la última. Con 14 clubes entra la ida y vuelta justa; en el Pampeano A y
 * en el B son 8, así que se cruzan 3 o 4 veces por temporada, siempre contra los de su propio campeonato.
 */
export function makeLeagueFixtures(g: GameState, rng: Rng, divs: DivId[] = DIVS, desde = 1): Fixture[] {
  const out: Fixture[] = [];
  for (const d of divs) {
    const ids = divisionClubs(g, d).map((c) => c.id);
    if (ids.length < 2) continue;
    const ruedas = roundRobin(ids, rng);
    for (let r = desde; r <= fechasLiga(g); r++)
      for (const [home, away] of ruedas[(r - desde) % ruedas.length]) out.push({ id: newId(g, 'f'), round: r, comp: d as Comp, home, away });
  }
  return out;
}

export function leaguePoints(r: MatchResult, side: 'H' | 'A') {
  const my = side === 'H' ? r.ptsH : r.ptsA;
  const op = side === 'H' ? r.ptsA : r.ptsH;
  const tries = side === 'H' ? r.triesH : r.triesA;
  const base = my > op ? 4 : my === op ? 2 : 0;
  const bo = tries >= 4 ? 1 : 0;
  const bd = my < op && op - my <= 7 ? 1 : 0;
  return { base, bo, bd, total: base + bo + bd };
}

export const standings = (g: GameState, d: DivId): StandingRow[] => tabla(g, divisionClubs(g, d), d as Comp);
/** Tabla de una zona del Clasificatorio (partidas de antes de la versión 53 del guardado). */
export const tablaDeZona = (g: GameState, z: Zona): StandingRow[] => tabla(g, clubesZona(g, z), 'CLA');
/** La tabla del campeonato que juega el club. */
export const tablaDe = (g: GameState, c: Club): StandingRow[] => standings(g, c.division);
/** El nombre de ese campeonato. */
export const torneoDe = (_g: GameState, c: Club): string => DIV_NAME[c.division];

function tabla(g: GameState, clubes: Club[], comp: Comp): StandingRow[] {
  const rows = new Map<string, StandingRow>();
  for (const c of clubes) rows.set(c.id, { clubId: c.id, pj: 0, pg: 0, pe: 0, pp: 0, pf: 0, pc: 0, tf: 0, bo: 0, bd: 0, pts: 0 });
  for (const f of g.fixtures) {
    if (f.comp !== comp || !f.result) continue;
    const r = f.result;
    for (const side of ['H', 'A'] as const) {
      const row = rows.get(side === 'H' ? f.home : f.away);
      if (!row) continue;
      const my = side === 'H' ? r.ptsH : r.ptsA;
      const op = side === 'H' ? r.ptsA : r.ptsH;
      const lp = leaguePoints(r, side);
      row.pj++;
      row.pf += my;
      row.pc += op;
      row.tf += side === 'H' ? r.triesH : r.triesA;
      if (my > op) row.pg++;
      else if (my === op) row.pe++;
      else row.pp++;
      row.bo += lp.bo;
      row.bd += lp.bd;
      row.pts += lp.total;
    }
  }
  return [...rows.values()].sort(
    (a, b) => b.pts - a.pts || b.pg - a.pg || b.pf - b.pc - (a.pf - a.pc) || b.tf - a.tf || b.pf - a.pf || a.clubId.localeCompare(b.clubId),
  );
}

export function roundFixtures(g: GameState, round = g.round) {
  return g.fixtures.filter((f) => f.round === round);
}

export function userFixture(g: GameState, round = g.round) {
  if (preseasonPending(g) && round === g.round) return nextFriendly(g);
  return roundFixtures(g, round).find((f) => f.home === g.userClubId || f.away === g.userClubId);
}

/** Si jugás sin contestarle al que avisó que no viene, se va nomás. */
function cerrarVida(g: GameState) {
  if (preseasonPending(g) || !g.vida?.evento) return;
  const d = describirVida(g, g.vida.evento);
  const t = vencerVida(g);
  if (t) addNews(g, `${d.icono} ${d.banda}`, `No contestaste. ${t}`);
}

/** Los Pumas 7 se van o vuelven según el día, y te avisa si son tuyos. */
export function avisarCircuito7(g: GameState) {
  const n = actualizarCircuito7(g);
  if (!n) return;
  if (n.viajan) moverPrestigio(g, 1, 'Jugadores en los Pumas 7');
  addNews(g, n.titulo, n.texto);
}

/** Prepara el plantel de cada club antes de la fecha (la IA elige su XV). */
function prepareLineups(g: GameState) {
  for (const c of Object.values(g.clubs)) {
    if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
  }
}

/** Con quiénes sale un club en el próximo partido: los mismos 23 que arma startUserMatch. No cambia la partida. */
export function formacionPrevia(g: GameState, clubId: string): { xv: (string | null)[]; banco: string[] } {
  const c = g.clubs[clubId];
  const xv = clubId === g.userClubId ? readyXV(c, g.players).xv : bestXV(c, g.players);
  return { xv, banco: benchOf(c, g.players, xv) };
}

export interface RoundReport {
  round: number;
  fixtures: Fixture[];
  userFixture?: Fixture;
  autoCambios: number;
}

/** Arma el partido del usuario para jugarlo en vivo (no cambia la partida hasta que termina). */
export function startUserMatch(g: GameState): { fixture: Fixture; live: LiveMatch } | null {
  if (g.phase === 'fin' || g.career?.despedido) return null;
  const f = userFixture(g);
  if (!f || f.result) return null;
  cerrarVida(g);
  prepareLineups(g);
  const home = g.clubs[f.home];
  const away = g.clubs[f.away];
  const side = home.id === g.userClubId ? 'H' : 'A';
  const live = new LiveMatch(
    { home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, neutral: f.comp === 'SUPER', amistoso: f.comp === 'AMISTOSO', detailed: true, usuario: g.userClubId, interactive: side, clima: climaDe(f, g.temporada), clasico: isDerby(home, away), aliento: alientoInput(g, f), hotel: hotelInput(g, f), arbitro: arbitroInput(f, g.temporada) },
    new Rng((g.rng ^ 0x5bd1e995) >>> 0 || 1),
  );
  return { fixture: f, live };
}

/** Juega toda la fecha. Si el usuario jugó su partido en vivo, se usa ese resultado. */
export function playRound(g: GameState, userResult?: MatchResult): RoundReport {
  if (g.phase === 'fin') throw new Error('La temporada terminó');
  if (g.career?.despedido) throw new Error('Primero elegí un club nuevo');
  {
    // Primero se juega lo de las selecciones que cae antes (si quedó algo tuyo sin jugar, se juega solo).
    const r = new Rng(g.rng);
    avanzarHasta(g, fechaClub(g), r, true);
    g.rng = r.s;
  }
  if (preseasonPending(g)) return playFriendly(g, userResult);
  const rng = new Rng(g.rng);
  // Si no elegiste sponsor, la directiva firma con el que paga más seguro.
  if (g.sponsorOfertas?.length && g.round >= 2) {
    // Si ya tenías una obra social, renueva con esa para que los jugadores no la pierdan.
    const i = g.clubs[g.userClubId].saludGracia ? Math.max(0, g.sponsorOfertas.findIndex((o) => o.extra?.tipo === 'salud')) : 0;
    const nombre = g.sponsorOfertas[i].nombre;
    signSponsor(g, i);
    addNews(g, 'La directiva eligió sponsor', `Como no elegiste, la comisión directiva firmó con ${nombre}.`);
  }
  vencerGracia(g);
  saldarGastos(g);
  cerrarVida(g);
  prepareLineups(g);
  const fixtures = roundFixtures(g);
  let autoCambios = 0;
  const user = g.clubs[g.userClubId];
  for (const f of fixtures) {
    if (f.result) continue;
    const home = g.clubs[f.home];
    const away = g.clubs[f.away];
    const hx = readyXV(home, g.players);
    const ax = readyXV(away, g.players);
    if (home === user) autoCambios = hx.cambios;
    if (away === user) autoCambios = ax.cambios;
    const isUser = home === user || away === user;
    const res =
      isUser && userResult
        ? userResult
        : simulateMatch({ home, away, homeXV: hx.xv, awayXV: ax.xv, players: g.players, neutral: f.comp === 'SUPER', detailed: isUser, usuario: g.userClubId, clima: climaDe(f, g.temporada), clasico: isDerby(home, away), aliento: alientoInput(g, f), hotel: hotelInput(g, f), arbitro: arbitroInput(f, g.temporada) }, rng);
    if ((f.comp === 'SEMI' || f.comp === 'FINAL' || f.comp === 'PSEMI' || f.comp === 'PFINAL' || f.comp === 'SUPER' || (f.comp === 'INTL' && f.etapa === 3)) && res.ptsH === res.ptsA) {
      res.definicion = res.triesH !== res.triesA
        ? `Empate: pasa ${res.triesH > res.triesA ? home.nombre : away.nombre} por más tries.`
        : f.comp === 'SUPER'
          ? `Empate en tries: gana ${home.nombre} en la definición con patadas a los palos.`
          : `Empate en tries: pasa ${home.nombre} por mejor ubicación en la tabla.`;
    }
    f.result = res;
    applyMatchEffects(g, f, rng);
    for (const n of checkRecords(g, f)) addNews(g, '¡Récord!', n);
    if (isUser) copaTrasPartido(g, f, matchWinner(f));
    if (isUser) for (const l of logrosPartido(g, f)) addNews(g, `🏅 Logro: ${l.titulo}`, `${l.icono} ${l.desc}`);
    if (isUser) afterUserMatch(g, f, rng);
    if (isUser) for (const t of hinchadaTrasPartido(g, f, matchWinner(f))) addNews(g, '📣 Hinchada', t);
    if (isUser) {
      // Con su propio azar, para no cambiar el resto.
      const t = prestigioTrasPartido(g, f, matchWinner(f), riesgoAliento(g, f), new Rng((g.rng ^ 0x9a9e1000) >>> 0 || 21));
      if (t) addNews(g, '😳 Papelón de la hinchada', t);
      acuerdosTrasPartido(g, f, matchWinner(f), new Rng((g.rng ^ 0xacae1000) >>> 0 || 23));
    }
    // La recaudación es para el local (en la promoción y los playoffs, un poco más).
    const playoff = !isLeague(f.comp);
    if (f.comp === 'SUPER') {
      // Cancha neutral: no hay entradas para nadie, la federación paga un premio.
    } else if (home === user) {
      const a = asistencia(g, home, away, playoff);
      home.ultimaAsistencia = a.total;
      home.presupuesto += a.recaudacion + a.quincho;
      logMoney(g, `Entradas vs ${away.nombre} (${a.total.toLocaleString('es-AR')} personas${a.lleno ? ', lleno' : ''})`, a.recaudacion);
      if (a.quincho) logMoney(g, 'Quincho del tercer tiempo', a.quincho);
    } else {
      home.presupuesto += taquilla(home.reputacion, playoff);
    }
  }
  trainAll(g, rng);
  if (FECHAS_RIVALES.includes(g.round)) {
    const t = rivalesEnAlza(g);
    if (t) addNews(g, '📈 Los rivales también mejoran', t);
  }
  if (Number.isInteger(g.round) && g.round % 3 === 0) refreshTransferibles(g, rng);
  // Ventana de julio: se para la liga y juegan las selecciones.
  if (Math.floor(g.round) === rondaVentana(fechasLiga(g)) && !g.fixtures.some((f) => f.round > g.round && f.round < Math.floor(g.round) + 1)) ventanaJulio(g, rng, () => convocatoria(g));
  for (const o of generateOffers(g, rng)) {
    const p = g.players[o.playerId];
    addNews(g, o.exterior ? '🌍 ¡Lo quieren de Europa!' : '💰 Oferta por un jugador', `${nombreOfertante(g, o)} ofrece ${formatPesos(o.monto)} por ${p.nombre} ${p.apellido}. Tenés ${OFERTA_FECHAS} fechas para responder (en Mercado > Ofertas).`);
  }
  const pase = pasePampeanoUrba(g);
  if (pase) addNews(g, '✈️ Del Pampeano a la URBA', pase);
  const uf = fixtures.find((f) => f.home === user.id || f.away === user.id);
  weeklyFinances(g, uf, rng);
  {
    // La tienda del club (con su propio azar, para no cambiar el resto).
    const t = venderMerch(g, uf, new Rng((rng.s ^ 0x3e7c4000) >>> 0 || 31));
    if (t) addNews(g, '🧢 Tienda del club', t);
  }
  if (g.career && user.presupuesto < 0) {
    g.career.confianza = clamp(g.career.confianza - 3, 0, 100);
    addNews(g, 'Números en rojo', `La caja de ${user.nombre} está en rojo. La comisión directiva está preocupada: vendé jugadores o bajá gastos.`);
  }
  editarDiario(g, fixtures);
  if (uf?.result) cerrarPrensa(g, uf);
  if (uf) for (const t of eventosVestuario(g, rng)) addNews(g, '🗣 Vestuario', t);
  if (uf) for (const t of efectosPersonalidad(g, rng)) addNews(g, '🗣 Vestuario', t);
  {
    // La M19 juega sola en las fechas de la liga (con su propio azar, para no cambiar el resto).
    const r19 = new Rng((rng.s ^ 0x19190019) >>> 0 || 19);
    const t19 = jugarFechaM19(g, r19);
    if (t19) addNews(g, '🌱 M19', t19);
  }
  // Otro club te puede querer como entrenador (con su propio azar, para no cambiar el resto).
  generarPropuesta(g, new Rng((rng.s ^ 0x0d70d700) >>> 0 || 7));
  const campana = campanaElectoral(g);
  if (campana) addNews(g, '🗳 Elecciones en el club', campana);
  const report: RoundReport = { round: g.round, fixtures, userFixture: fixtures.find((f) => f.home === user.id || f.away === user.id), autoCambios };
  weeklyRecovery(g, fixtures, rng);
  // Casamientos, viajes y finales (con su propio azar, para no cambiar el resto).
  const rv = new Rng((rng.s ^ 0x0ca5a000) >>> 0 || 5);
  if (Number.isInteger(g.round)) for (const t of pasarFechaVida(g, rv)) addNews(g, '📚 Rindió el final', t);
  advanceCalendar(g, rng);
  // Los Pumas que vuelven a su club (con su propio azar, para no cambiar el resto).
  for (const n of pumasQueVuelven(g, new Rng((rng.s ^ 0x0a7e0a7e) >>> 0 || 15))) addNews(g, n.titulo, n.texto);
  avisarCircuito7(g);
  // El periodista: con el próximo partido ya definido (con su propio azar, para no cambiar el resto).
  if (uf) terminarCastigo(g);
  if (uf && notaPeriodista(g, new Rng((rng.s ^ 0x0a1e3e00) >>> 0 || 11))) addNews(g, `📰 ${PERIODISTA}`, 'Un jugador tuyo habló de más con el periodista. Decidí qué hacer con él.');
  if (userFixture(g)) generarVida(g, rv, fechasLiga(g));
  g.rng = rng.s;
  return report;
}

function applyMatchEffects(g: GameState, f: Fixture, rng: Rng) {
  const r = f.result!;
  for (const id of r.jugaron) {
    const p = g.players[id];
    p.temporada.partidos++;
    p.carrera.partidos++;
    // El desgaste depende de los minutos que jugó.
    const share = r.minutos ? clamp((r.minutos[id] ?? 0) / 80, 0.15, 1) : 1;
    p.energia = Math.round(clamp(p.energia - ((30 - p.attrs.resistencia / 10) + rng.int(0, 6)) * share * (p.pos === 'PIL' ? CANSANCIO_PILAR : 1), 5, 100));
  }
  if (!r.events) delete r.minutos;
  for (const s of r.scorers) {
    const p = g.players[s.playerId];
    p.temporada.tries += s.tries;
    p.temporada.puntos += s.puntos;
    p.carrera.tries += s.tries;
    p.carrera.puntos += s.puntos;
  }
  for (const l of r.lesionados) {
    const pl = g.players[l.playerId];
    if (pl.lesion <= l.semanas) pl.lesionTipo = l.tipo ?? lesionNombre(l.semanas, pl.id + f.id);
    // Una más, porque al terminar la fecha ya se descuenta una.
    pl.lesion = Math.max(pl.lesion, l.semanas + 1);
  }
  avisarLesionados(g, r);
  for (const t of chequearRecaidas(g, f, rng)) addNews(g, '🩹 Recaída', t);
  const winner = matchWinner(f);
  for (const side of ['H', 'A'] as const) {
    const club = g.clubs[side === 'H' ? f.home : f.away];
    const clasico = isDerby(g.clubs[f.home], g.clubs[f.away]) ? 1.6 : 1;
    const delta = Math.round((winner === null ? 1 : winner === club.id ? 6 : -5) * clasico);
    for (const id of club.plantel) {
      const p = g.players[id];
      p.moral = clamp(p.moral + delta + (p.moral > 60 ? -1 : 1), 20, 100);
    }
  }
}

/** Noticia con los jugadores tuyos que se rompieron en el partido y cuánto se pierden. */
function avisarLesionados(g: GameState, r: MatchResult) {
  const mios = r.lesionados.filter((l) => g.players[l.playerId]?.clubId === g.userClubId);
  if (!mios.length) return;
  const txt = mios.map((l) => `${g.players[l.playerId].nombre} ${g.players[l.playerId].apellido} (${(l.tipo ?? 'lesión').toLowerCase()}, ${l.semanas} ${l.semanas === 1 ? 'fecha' : 'fechas'})`).join(', ');
  addNews(g, mios.length === 1 ? '🚑 Un lesionado en el partido' : `🚑 ${mios.length} lesionados en el partido`, `No ${mios.length === 1 ? 'va' : 'van'} a poder jugar: ${txt}. Revisá El XV antes de la próxima fecha.`);
}

/** Ganador del partido (en eliminación, el empate se define por tries y después por localía). */
export function matchWinner(f: Fixture): string | null {
  const r = f.result;
  if (!r) return null;
  if (r.ptsH !== r.ptsA) return r.ptsH > r.ptsA ? f.home : f.away;
  if (isLeague(f.comp) || f.comp === 'PROMOP1' || (f.comp === 'INTL' && (f.etapa ?? 0) < 3)) return null;
  if (r.triesH !== r.triesA) return r.triesH > r.triesA ? f.home : f.away;
  return f.home;
}

function weeklyRecovery(g: GameState, played: Fixture[], rng: Rng) {
  const playedIds = new Set(played.flatMap((f) => f.result?.jugaron ?? []));
  for (const p of Object.values(g.players)) {
    const club = p.clubId ? g.clubs[p.clubId] : null;
    if (p.lesion > 0) p.lesion--;
    // El kinesiólogo acelera la recuperación.
    if (p.lesion > 1 && club && rng.chance(0.18 * (club.staff?.kinesiologo ?? 0))) p.lesion--;
    if (p.lesion > 1 && nivelClinica(club) && rng.chance(EFECTO.clinicaCura[nivelClinica(club)])) p.lesion--;
    animar(club, p);
    const extra = club ? ENERGIA_ENTRENO[club.entrenamiento.intensidad] + 2.5 * (club.staff?.nutricionista ?? 0) + 1.5 * nivelGimnasio(club) + SANO.energia[nivelKampa(club)] + nivelConvenio(club, 'micros') : 10;
    p.energia = Math.round(clamp(p.energia + (playedIds.has(p.id) ? 20 : 26) + extra, 0, 100));
  }
}

function advanceCalendar(g: GameState, rng: Rng) {
  const finished = g.round;
  const user = g.clubs[g.userClubId];
  if (!Number.isInteger(finished)) {
    // Terminó una ronda de copa (a mitad de semana).
    const campeon = advanceCup(g, finished, rng, matchWinner);
    const ronda = g.fixtures.filter((f) => f.comp === 'COPA' && f.round === finished);
    const uf = ronda.find((f) => f.home === user.id || f.away === user.id);
    if (campeon) {
      addNews(g, `¡${g.clubs[campeon].nombre} gana la ${COPA_NOMBRE}!`, campeon === user.id ? `¡Tu equipo es campeón de la ${COPA_NOMBRE}! La gente está de fiesta.` : `${g.clubs[campeon].nombre} se quedó con la copa.`);
    } else if (uf) {
      const etapa = uf.etapa ?? 0;
      addNews(g, COPA_NOMBRE, matchWinner(uf) === user.id ? `¡Pasaste ${CUP_ETAPA[etapa].toLowerCase()}! Próxima ronda: ${CUP_ETAPA[etapa + 1].toLowerCase()}.` : `Quedaste afuera en ${CUP_ETAPA[etapa].toLowerCase()}.`);
    }
    cerrarFechaIntl(g, finished);
    g.round = Math.ceil(finished);
    return;
  }
  g.round = g.fixtures.some((f) => f.round === finished + 0.5) ? finished + 0.5 : finished + 1;
  const F = fechasLiga(g);
  if (finished === F) {
    g.phase = 'playoffs';
    const tA = standings(g, 'A');
    const [a1, a2, a3, a4] = tA.map((r) => r.clubId);
    g.fixtures.push(
      { id: newId(g, 'f'), round: F + 1, comp: 'SEMI', home: a1, away: a4 },
      { id: newId(g, 'f'), round: F + 1, comp: 'SEMI', home: a2, away: a3 },
    );
    let extra = '';
    if (hayRegional(g)) {
      const tP = standings(g, 'P').map((r) => r.clubId);
      const tQ = standings(g, 'Q').map((r) => r.clubId);
      g.fixtures.push(
        { id: newId(g, 'f'), round: F + 1, comp: 'PSEMI', home: tP[0], away: tP[3] },
        { id: newId(g, 'f'), round: F + 1, comp: 'PSEMI', home: tP[1], away: tP[2] },
      );
      const n = (id: string) => g.clubs[id].nombre;
      extra = ` En el Pampeano A terminó primero ${n(tP[0])}, y el B lo ganó ${n(tQ[0])}. Suben al A ${n(tQ[0])} y ${n(tQ[1])}, y bajan al B ${n(tP[tP.length - 2])} y ${n(tP[tP.length - 1])}.`;
    }
    const pos = standings(g, user.division).findIndex((r) => r.clubId === user.id) + 1;
    addNews(g, 'Terminó la fase regular', `${g.clubs[a1].nombre} terminó primero en el Top 14. Los cuatro primeros juegan las semifinales.${extra} Tu equipo terminó ${pos}.º en ${DIV_NAME[user.division]}.`);
  } else if (finished === F + 1) {
    const semis = g.fixtures.filter((f) => f.comp === 'SEMI');
    const tA = standings(g, 'A');
    const seed = (id: string) => tA.findIndex((r) => r.clubId === id);
    const [w1, w2] = semis.map(matchWinner) as string[];
    const [home, away] = seed(w1) < seed(w2) ? [w1, w2] : [w2, w1];
    g.fixtures.push({ id: newId(g, 'f'), round: F + 2, comp: 'FINAL', home, away });
    const semisP = g.fixtures.filter((f) => f.comp === 'PSEMI');
    if (semisP.length) {
      const orden = standings(g, 'P').map((r) => r.clubId);
      const [h, a] = (semisP.map(matchWinner) as string[]).sort((x, y) => orden.indexOf(x) - orden.indexOf(y));
      g.fixtures.push({ id: newId(g, 'f'), round: F + 2, comp: 'PFINAL', home: h, away: a });
    }
    for (const p1 of g.fixtures.filter((f) => f.comp === 'PROMOP1')) {
      g.fixtures.push({ id: newId(g, 'f'), round: F + 2, comp: 'PROMOP2', serie: p1.serie, home: p1.away, away: p1.home });
    }
  } else if (finished === F + 2 && armarSuperfinal(g, rng)) {
    // Falta un partido: la Final de Campeones.
  } else if (finished >= F + 2) {
    g.phase = 'fin';
    closeSeason(g, rng);
  }
}

/** El campeón del Top 14 contra el del Pampeano A, en cancha neutral. Devuelve false si esta temporada no hay con quién. */
function armarSuperfinal(g: GameState, rng: Rng): boolean {
  const [a, p] = (['FINAL', 'PFINAL'] as const).map((c) => g.fixtures.find((f) => f.comp === c && f.result));
  if (!a || !p) return false;
  const top = matchWinner(a)!;
  const pam = matchWinner(p)!;
  const [home, away] = rng.chance(0.5) ? [top, pam] : [pam, top];
  g.fixtures.push({ id: newId(g, 'f'), round: fechasLiga(g) + 3, comp: 'SUPER', home, away });
  const mia = [top, pam].includes(g.userClubId);
  addNews(g, '👑 Se viene la Final de Campeones', `${g.clubs[top].nombre}, campeón del Top 14, contra ${g.clubs[pam].nombre}, campeón del Pampeano A. Un partido, en cancha neutral.${mia ? ` ¡Lo jugás vos! Si ganás, la federación paga ${millones(PREMIO_SUPER.ganar)}.` : ''}`);
  return true;
}

/** Premio por ganar tu zona del Clasificatorio, que se jugaba hasta la versión 53 del guardado. */
export const PREMIO_CLASIF = 2_000_000;
function cerrarClasif(g: GameState) {
  for (const [z, id] of ganadoresClasif(g)) {
    g.clubs[id].presupuesto += PREMIO_CLASIF;
    if (id === g.userClubId) logMoney(g, `Premio por ganar la ${ZONA_NOMBRE[z]} del Clasificatorio`, PREMIO_CLASIF);
    if (esRegional(g.clubs[g.userClubId].division)) addNews(g, `🌾 ${g.clubs[id].nombre} ganó el Clasificatorio`, `Terminó primero en la ${ZONA_NOMBRE[z]}.`);
  }
}

/** Copa Cruz del Sur: premios, la final y el campeón. */
function cerrarFechaIntl(g: GameState, finished: number) {
  const ronda = g.fixtures.filter((f) => f.comp === 'INTL' && f.round === finished);
  if (!ronda.length) return;
  const user = g.clubs[g.userClubId];
  const uf = ronda.find((f) => f.home === user.id || f.away === user.id);
  if (uf && matchWinner(uf) === user.id) {
    user.presupuesto += INTL_PREMIO.victoria;
    logMoney(g, `${INTL_NOMBRE}: premio por ganarle a ${g.clubs[uf.home === user.id ? uf.away : uf.home].nombre}`, INTL_PREMIO.victoria);
  }
  const { campeon, final } = avanzarIntl(g, finished, matchWinner, () => newId(g, 'f'));
  const nom = (id: string) => `${g.clubs[id].nombre}${g.clubs[id].pais ? ` (${g.clubs[id].pais})` : ''}`;
  if (final) {
    const mia = final.home === user.id || final.away === user.id;
    addNews(g, `${INTL_NOMBRE}: la final`, mia ? `¡Tu equipo está en la final! Juega contra ${nom(final.home === user.id ? final.away : final.home)}${final.home === user.id ? ' en casa' : ' de visitante'}.` : `La final la juegan ${nom(final.home)} y ${nom(final.away)}.${uf ? ' Tu equipo quedó afuera en el grupo.' : ''}`);
  }
  if (campeon) {
    const c = g.clubs[campeon];
    if (campeon === user.id) {
      user.presupuesto += INTL_PREMIO.campeon;
      logMoney(g, `${INTL_NOMBRE}: premio por salir campeón`, INTL_PREMIO.campeon);
      user.reputacion = clamp(user.reputacion + 2, 45, 82);
      if (g.career) g.career.confianza = clamp(g.career.confianza + 6, 0, 100);
      addNews(g, `¡Campeones de la ${INTL_NOMBRE}!`, `${user.nombre} es el mejor de Sudamérica. La directiva y la gente están de fiesta.`);
    } else addNews(g, `${INTL_NOMBRE}: campeón ${c.nombre}`, c.pais ? `La copa se fue a ${c.pais}: ganó ${c.nombre}.` : `${c.nombre} dejó la copa en casa.`);
  }
}

/** El campeón del Top 14 juega la Copa Cruz del Sur con 3 clubes de afuera. */
function drawIntl(g: GameState, rng: Rng) {
  let campeon = g.history[g.history.length - 1]?.campeonA;
  if (!campeon || !g.clubs[campeon]) return;
  // Si el campeón era de los que ya no existen, va el más grande del Top 14.
  if (g.clubs[campeon].disuelto) campeon = divisionClubs(g, 'A').sort((a, b) => b.reputacion - a.reputacion)[0].id;
  const ids = [campeon];
  for (const s of elegirRivales(rng)) {
    const c = addClub(g, rng, newId(g, 'x'), s, rng.int(69, 76));
    c.pais = s.pais;
    ids.push(c.id);
  }
  g.fixtures.push(...fixturesGrupo(ids, () => newId(g, 'f')));
  const user = g.clubs[g.userClubId];
  const rivales = ids.slice(1).map((id) => `${g.clubs[id].nombre} (${g.clubs[id].pais})`).join(', ');
  if (campeon === user.id) {
    user.presupuesto += INTL_PREMIO.jugar;
    logMoney(g, `${INTL_NOMBRE}: premio por jugarla`, INTL_PREMIO.jugar);
    addNews(g, `🌎 ¡A jugar la ${INTL_NOMBRE}!`, `Por ser campeón, ${user.nombre} juega contra ${rivales}. Grupo de 4 a una rueda (miércoles después de las fechas 2, 6 y 10) y final entre los dos primeros.`);
  } else addNews(g, `🌎 ${INTL_NOMBRE}`, `${g.clubs[campeon].nombre}, el campeón, representa al país contra ${rivales}.`);
}

/** Los clubes de afuera se van cuando termina la temporada. */
function quitarExtranjeros(g: GameState) {
  for (const c of Object.values(g.clubs)) {
    if (c.division !== 'X' || c.disuelto) continue;
    for (const id of c.plantel) if (g.players[id]?.clubId === c.id) delete g.players[id];
    delete g.clubs[c.id];
  }
}

/** Las dos series de reubicación entre el Pampeano A y el B: solo en partidas guardadas que ya las estaban jugando. */
export function promoSeries(g: GameState) {
  const series = [...new Set(g.fixtures.filter((f) => f.comp === 'PROMOP1').map((f) => f.serie ?? 0))].sort();
  return series.map((s) => promoAggregate(g, s)!);
}

/** Premios en plata por el campeonato y los ascensos (para todos los clubes). */
export const PREMIOS_LIGA = {
  campeonA: 32_000_000,
  subcampeonA: 12_000_000,
  campeonB: 16_000_000,
  campeonC: 10_000_000,
  campeonP: 16_000_000,
  subcampeonP: 6_000_000,
  campeonQ: 10_000_000,
  ascensoRepechaje: 5_000_000,
};
/** Final de Campeones: se suma al premio de la liga. */
export const PREMIO_SUPER = { ganar: 10_000_000, perder: 4_000_000 };
/** Ayuda de la federación a cada club al empezar la temporada, según la categoría. */
export const AYUDA_TEMPORADA: Record<'A' | 'B' | 'C', number> = { A: 8_000_000, B: 6_500_000, C: 5_500_000 };

const millones = (n: number) => `$${(n / 1_000_000).toLocaleString('es-AR')} millones`;

function pagarPremiosTemporada(g: GameState, rec: SeasonRecord) {
  // Cada club cobra el premio más grande que le toque.
  const pagos = new Map<string, { monto: number; motivo: string }>();
  const dar = (id: string | undefined, monto: number, motivo: string) => {
    if (!id || !g.clubs[id] || (pagos.get(id)?.monto ?? 0) >= monto) return;
    pagos.set(id, { monto, motivo });
  };
  for (const id of rec.ascP ?? []) dar(id, PREMIOS_LIGA.ascensoRepechaje, 'premio por ascender al Pampeano A');
  dar(rec.subcampeonA, PREMIOS_LIGA.subcampeonA, 'premio por el subcampeonato del Top 14');
  dar(rec.subcampeonP, PREMIOS_LIGA.subcampeonP, 'premio por el subcampeonato del Regional Pampeano');
  dar(rec.campeonP, PREMIOS_LIGA.campeonP, 'premio por salir campeón del Regional Pampeano');
  dar(rec.campeonQ, PREMIOS_LIGA.campeonQ, 'premio por ganar el Pampeano B');
  dar(rec.campeonC, PREMIOS_LIGA.campeonC, 'premio por salir campeón de Primera C');
  dar(rec.campeonB, PREMIOS_LIGA.campeonB, 'premio por salir campeón de Primera B');
  dar(rec.campeonA, PREMIOS_LIGA.campeonA, 'premio por salir campeón del Top 14');
  const user = g.clubs[g.userClubId];
  const sx = user.sponsor?.extra;
  const titulo = [rec.campeonA, rec.campeonB, rec.campeonC, rec.campeonP, rec.campeonQ].includes(user.id) || subioDeDivision(rec, user.id);
  if (sx?.tipo === 'titulo' && sx.monto && titulo) {
    user.presupuesto += sx.monto;
    logMoney(g, `Premio de ${user.sponsor!.nombre} por el título`, sx.monto);
    (rec.cobros ??= []).push({ texto: `Premio del sponsor ${user.sponsor!.nombre}`, monto: sx.monto });
    addNews(g, 'Premio del sponsor', `${user.sponsor!.nombre} cumplió: pagó ${millones(sx.monto)} extra por la gran temporada.`);
  }
  if (rec.superfinal) {
    for (const [id, monto, motivo] of [[rec.superfinal.ganador, PREMIO_SUPER.ganar, 'por ganar la Final de Campeones'], [rec.superfinal.perdedor, PREMIO_SUPER.perder, 'por jugar la Final de Campeones']] as const) {
      g.clubs[id].presupuesto += monto;
      if (id !== user.id) continue;
      logMoney(g, `Federación: premio ${motivo}`, monto);
      (rec.cobros ??= []).push({ texto: `Federación: premio ${motivo}`, monto });
    }
  }
  for (const [id, p] of pagos) {
    g.clubs[id].presupuesto += p.monto;
    if (id === g.userClubId) {
      logMoney(g, `Federación: ${p.motivo}`, p.monto);
      (rec.cobros ??= []).unshift({ texto: `Federación: ${p.motivo}`, monto: p.monto });
      addNews(g, '\u{1F4B0} ¡Premio cobrado!', `La federación pagó ${millones(p.monto)} de ${p.motivo}. La plata ya está en la caja.`);
    }
  }
}

function pagarAyudaTemporada(g: GameState) {
  for (const c of Object.values(g.clubs)) {
    if (c.division === 'X') continue;
    const monto = AYUDA_TEMPORADA[categoria(c.division) as 'A' | 'B' | 'C'];
    c.presupuesto += monto;
    if (c.id === g.userClubId) logMoney(g, `Ayuda de la federación (${DIV_NAME[c.division]})`, monto);
  }
}

/** Una serie de reubicación, con el global: aTeam es el del Pampeano A y bTeam el del B. */
export function promoAggregate(g: GameState, serie = 0) {
  const p1 = g.fixtures.find((f) => f.comp === 'PROMOP1' && (f.serie ?? 0) === serie);
  const p2 = g.fixtures.find((f) => f.comp === 'PROMOP2' && (f.serie ?? 0) === serie);
  if (!p1) return null;
  const bTeam = p1.home;
  const aTeam = p1.away;
  let ptsA = 0, ptsB = 0, triesA = 0, triesB = 0;
  for (const f of [p1, p2]) {
    if (!f?.result) continue;
    const r = f.result;
    const aIsHome = f.home === aTeam;
    ptsA += aIsHome ? r.ptsH : r.ptsA;
    ptsB += aIsHome ? r.ptsA : r.ptsH;
    triesA += aIsHome ? r.triesH : r.triesA;
    triesB += aIsHome ? r.triesA : r.triesH;
  }
  let winner: string | null = null;
  let motivo = '';
  if (p2?.result) {
    if (ptsA !== ptsB) winner = ptsA > ptsB ? aTeam : bTeam;
    else if (triesA !== triesB) {
      winner = triesA > triesB ? aTeam : bTeam;
      motivo = ' (por más tries en la serie)';
    } else {
      winner = aTeam;
      motivo = ` (empate total: se queda el del Pampeano A)`;
    }
  }
  return { aTeam, bTeam, ptsA, ptsB, triesA, triesB, winner, motivo };
}

function closeSeason(g: GameState, rng: Rng) {
  limpiarVida(g);
  const final = g.fixtures.find((f) => f.comp === 'FINAL')!;
  const campeon = matchWinner(final)!;
  const sub = campeon === final.home ? final.away : final.home;
  const glob = (p: NonNullable<ReturnType<typeof promoAggregate>>) => `${g.clubs[p.aTeam].corto} ${p.ptsA} - ${p.ptsB} ${g.clubs[p.bTeam].corto}`;
  const repechajes: NonNullable<SeasonRecord['repechajes']> = [];
  // Regional Pampeano.
  const finalP = g.fixtures.find((f) => f.comp === 'PFINAL');
  const regional: Partial<SeasonRecord> = {};
  if (finalP) {
    regional.campeonP = matchWinner(finalP)!;
    regional.subcampeonP = regional.campeonP === finalP.home ? finalP.away : finalP.home;
    regional.campeonQ = standings(g, 'Q')[0].clubId;
    // Luca: los dos primeros del B suben y los dos últimos del A bajan, directo.
    const viejas = promoSeries(g);
    regional.ascP = viejas.length ? [] : standings(g, 'Q').slice(0, 2).map((r) => r.clubId);
    regional.descP = viejas.length ? [] : standings(g, 'P').slice(-2).map((r) => r.clubId);
    for (const p of viejas) {
      if (p.winner === p.bTeam) {
        regional.ascP.push(p.bTeam);
        regional.descP.push(p.aTeam);
      }
      repechajes.push({ cual: 'P', primera: p.aTeam, ascenso: p.bTeam, ganador: p.winner!, global: glob(p) });
    }
  }
  const fs = g.fixtures.find((f) => f.comp === 'SUPER' && f.result);
  let superfinal: SeasonRecord['superfinal'];
  if (fs) {
    const ganador = matchWinner(fs)!;
    superfinal = { ganador, perdedor: ganador === fs.home ? fs.away : fs.home, texto: `${g.clubs[fs.home].corto} ${fs.result!.ptsH} - ${fs.result!.ptsA} ${g.clubs[fs.away].corto}` };
  }
  const user = g.clubs[g.userClubId];
  const table = standings(g, user.division);
  const scorersA = Object.values(g.players)
    .filter((p) => p.clubId && g.clubs[p.clubId].division === 'A')
    .sort((a, b) => b.temporada.tries - a.temporada.tries);
  const top = scorersA[0];
  const copaFinal = g.fixtures.find((f) => f.comp === 'COPA' && f.etapa === 3 && f.result);
  const intlFinal = g.fixtures.find((f) => f.comp === 'INTL' && f.etapa === 3 && f.result);
  const intlCampeon = intlFinal ? g.clubs[matchWinner(intlFinal) ?? intlFinal.home] : null;
  const rec: SeasonRecord = {
    campeonCopa: copaFinal ? matchWinner(copaFinal) ?? undefined : undefined,
    campeonIntl: intlCampeon ? `${intlCampeon.nombre}${intlCampeon.pais ? ` (${intlCampeon.pais})` : ''}` : undefined,
    temporada: g.temporada,
    campeonA: campeon,
    subcampeonA: sub,
    // En la última temporada con Primera B y C, su primero es campeón pero nadie sube ni baja.
    campeonB: standings(g, 'B')[0]?.clubId,
    campeonC: standings(g, 'C')[0]?.clubId,
    asciende: [],
    desciende: [],
    ...regional,
    superfinal,
    repechajes,
    maxTrymanA: top ? { playerId: top.id, nombre: `${top.nombre} ${top.apellido}`, clubId: top.clubId!, tries: top.temporada.tries } : undefined,
    posicionUsuario: { division: user.division, puesto: table.findIndex((r) => r.clubId === user.id) + 1 },
  };
  copasDeTabla(g, rec);
  g.history.push(rec);
  pagarPremiosTemporada(g, rec);
  seasonRecords(g);
  for (const l of logrosTemporada(g, rec)) addNews(g, `🏅 Logro: ${l.titulo}`, `${l.icono} ${l.desc}`);
  const premios = premiosTemporada(g);
  if (premios.length) addNews(g, '🏆 Premios de la temporada', premios.map((x) => `${x.premio}: ${x.nombre} (${g.clubs[x.clubId]?.corto ?? ''})`).join('. ') + '.');
  closeCareerSeason(g, rec, rng);
  finDeTemporadaSel(g, rng);
  addNews(
    g,
    `¡${g.clubs[campeon].nombre} campeón!`,
    `${g.clubs[campeon].nombre} le ganó la final a ${g.clubs[sub].nombre} y es campeón del Top 14 ${g.temporada}.` +
      (rec.campeonP ? ` ${g.clubs[rec.campeonP].nombre} ganó el Regional Pampeano.` : '') +
      (superfinal ? ` Y ${g.clubs[superfinal.ganador].nombre} se quedó con la Final de Campeones (${superfinal.texto}).` : ''),
  );
  if (campeon === g.userClubId) addNews(g, '📞 No para de sonar el teléfono', 'Sos el campeón del Top 14 y las empresas más grandes del país quieren tu camiseta. Para la temporada que viene te van a ofrecer mucha más plata.');
}

/** Empieza la temporada siguiente: ascensos, edad, progresión, retiros y juveniles. */
export function startNextSeason(g: GameState): string[] {
  if (g.phase !== 'fin') throw new Error('La temporada no terminó');
  if (g.career?.despedido) throw new Error('Primero elegí un club nuevo');
  const rng = new Rng(g.rng);
  quitarExtranjeros(g);
  const rec = g.history[g.history.length - 1];
  for (const id of rec.descP ?? []) g.clubs[id].division = 'Q';
  for (const id of rec.ascP ?? []) g.clubs[id].division = 'P';
  const informes: string[] = [];
  const europa: string[] = [];
  const user = g.clubs[g.userClubId];
  // Así terminó cada uno la temporada (para su ficha).
  for (const p of Object.values(g.players)) {
    if (!p.clubId) continue;
    p.historia = [...(p.historia ?? []), { temporada: g.temporada, ovr: overall(p), partidos: p.temporada.partidos, tries: p.temporada.tries, clubId: p.prestamo ? p.prestamo.clubId : p.clubId }].slice(-12);
  }
  limpiarIdolos(g);
  const vuelven = returnLoans(g);
  if (vuelven.length) informes.push(`Préstamos: ${vuelven.join(', ')}.`);

  const trabajo = trabajoRivales(g);
  for (const c of Object.values(g.clubs)) {
    if (c.disuelto) continue;
    // Reputación según el resultado.
    if (subioDeDivision(rec, c.id)) c.reputacion += 2;
    if (bajoDeDivision(rec, c.id)) c.reputacion -= 2;
    if (c.id === rec.campeonA || c.id === rec.campeonP) c.reputacion += 1;
    if (c.id === rec.superfinal?.ganador) c.reputacion += 1;
    c.reputacion = clamp(c.reputacion, 45, 82);

    const retirados: Player[] = [];
    for (const id of [...c.plantel]) {
      const p = g.players[id];
      p.edad++;
      developPlayer(p, rng, cuidadoVeteranos(c));
      p.temporada = { partidos: 0, tries: 0, puntos: 0 };
      p.energia = 100;
      p.lesion = 0;
      p.ovrInicio = overall(p);
      p.attrsInicio = { ...p.attrs };
      p.moral = clamp(Math.round((p.moral + 62) / 2), 30, 90);
      const retireP = (p.estrella || p.amigo) && p.edad < 37 ? 0 : p.edad >= 36 ? 0.85 : p.edad >= 34 ? 0.45 : p.edad >= 32 ? 0.15 : 0;
      if (rng.chance(retireP)) retirados.push(p);
    }
    for (const p of retirados) {
      // Si es un ídolo de tu club, después le podés ofrecer un lugar en el cuerpo técnico.
      if (c.id === user.id) anotarIdolo(g, p);
      c.plantel = c.plantel.filter((x) => x !== p.id);
      p.clubId = null;
      delete g.players[p.id];
    }
    // Las figuras de los clubes de la computadora a veces se van a jugar a Europa (así ningún club acapara todo).
    if (c.id !== user.id) {
      const prom = teamAverage(c, g.players);
      for (const id of [...c.plantel]) {
        const p = g.players[id];
        if (!p.prestamo && !p.amigo && !p.pumas7 && !p.puma && overall(p) >= 84 && p.edad >= 23 && p.edad <= 31 && rng.chance(prom > 86 ? 0.4 : prom > 84 ? 0.2 : 0.07)) {
          c.plantel = c.plantel.filter((x) => x !== id);
          c.xv = c.xv.map((x) => (x === id ? null : x));
          europa.push(`${p.nombre} ${p.apellido} (${c.corto})`);
          delete g.players[id];
        }
      }
    }
    const count = (pos: Pos) => c.plantel.filter((id) => g.players[id].pos === pos).length;
    // Contratos: se descuenta un año. Los de la computadora renuevan; los tuyos se van si no renovaste.
    const libres: Player[] = [];
    for (const id of [...c.plantel]) {
      const p = g.players[id];
      // Mientras está a préstamo, su contrato queda congelado.
      if (p.prestamo) continue;
      p.contrato = (p.contrato ?? 1) - 1;
      if (p.contrato > 0) continue;
      // La estrella de la ayuda inicial renueva sola: se va solo si la vendés vos.
      if (p.estrella) {
        p.contrato = 4;
        continue;
      }
      if (c.id === user.id && count(p.pos) > MIN_BY_POS[p.pos]) {
        libres.push(p);
        c.plantel = c.plantel.filter((x) => x !== id);
        c.xv = c.xv.map((x) => (x === id ? null : x));
        p.clubId = null;
        g.libres.push(id);
      } else {
        p.contrato = rng.int(1, 3);
        p.sueldo = wageFor(p);
      }
    }
    // Juveniles: al menos 2 por temporada, y los que hagan falta por puesto.
    const juveniles: Player[] = [];
    for (const pos of POS_ORDER) {
      while (count(pos) < MIN_BY_POS[pos]) juveniles.push(addYouth(g, rng, c, pos));
    }
    // Los clubes de la computadora siempre tienen dos pilares de cada lado.
    if (c.id !== user.id) while (Math.min(pilaresDe(c, g.players, 'I'), pilaresDe(c, g.players, 'D')) < 2) juveniles.push(addYouth(g, rng, c, 'PIL'));
    // Tu club tiene la M19: los pibes los subís vos (salvo que falte gente).
    while ((c.id !== user.id && juveniles.length < 2) || c.plantel.length < 28) juveniles.push(addYouth(g, rng, c, rng.pick(POS_ORDER)));
    // Si el plantel queda muy grande, se van los más flojos y veteranos.
    while (c.plantel.length > 33) {
      const sorted = c.plantel.map((id) => g.players[id]).sort((a, b) => overall(a) - a.edad * 0.3 - (overall(b) - b.edad * 0.3));
      const out = sorted.find((p) => count(p.pos) > MIN_BY_POS[p.pos]) ?? sorted[0];
      c.plantel = c.plantel.filter((x) => x !== out.id);
      // Queda libre: otro club (o vos) lo puede fichar.
      out.clubId = null;
      g.libres.push(out.id);
    }
    // Los rivales también sacan promesas, sobre todo los del Top 14 que mejor trabajan.
    if (c.id !== user.id && c.division === 'A' && juveniles.length && rng.chance(trabajo.get(c.id) === 'fuerte' || trabajo.get(c.id) === 'revelacion' ? 0.6 : 0.15)) {
      const pibe = rng.pick(juveniles);
      pibe.potencial = Math.max(pibe.potencial, Math.round(clamp(c.reputacion + 8 + rng.normal(4, 3), 80, 93)));
    }
    for (const id of c.plantel) g.players[id].ovrInicio = overall(g.players[id]);
    if (c.id !== user.id) c.presupuesto += sponsor(c.reputacion);
    c.xv = bestXV(c, g.players, c.id === user.id ? c.xv : []);
    if (c.id === user.id) {
      if (libres.length) informes.push(`Se fueron libres (no les renovaste): ${libres.map((p) => `${p.nombre} ${p.apellido}`).join(', ')}.`);
      if (retirados.length) informes.push(`Se retiraron: ${retirados.map((p) => `${p.nombre} ${p.apellido} (${p.edad})`).join(', ')}.`);
      if (juveniles.length) informes.push(`Suben de la cantera para completar el plantel: ${juveniles.map((p) => `${p.nombre} ${p.apellido} (${p.edad} años, ${p.pos})`).join(', ')}.`);
    }
  }

  for (const id of g.libres) {
    const p = g.players[id];
    if (!p) continue;
    p.edad++;
    developPlayer(p, rng);
    p.ovrInicio = overall(p);
    p.attrsInicio = { ...p.attrs };
    p.temporada = { partidos: 0, tries: 0, puntos: 0 };
  }
  // Socios según cómo terminó la temporada, y sponsors nuevos para elegir.
  const subio = subioDeDivision(rec, user.id);
  const bajo = bajoDeDivision(rec, user.id);
  const sociosF = rec.campeonA === user.id || rec.campeonP === user.id || subio ? 1.12 : bajo ? 0.88 : 1.02;
  user.socios = Math.round(user.socios * sociosF);
  const eraSalud = user.sponsor?.extra?.tipo === 'salud' ? user.sponsor.nombre : undefined;
  user.sponsor = null;
  delete g.cambioSponsor;
  g.sponsorOfertas = sponsorOffers(user.reputacion, rng, user, eraSalud);
  // Luca: cuando salís campeón del Top 14 llegan empresas enormes (con su propio azar, para no cambiar el resto).
  sumarGrandes(g, user, new Rng((rng.s ^ 0x14141414) >>> 0 || 14));
  // Partidas de antes del Top 14: los clubes de la URBA entran al arrancar la temporada.
  const cambioTop14 = g.fechas == null ? pasarATop14(g, rng) : '';
  // Y los del Regional Pampeano, si todavía no estaban.
  const cambioPampeano = sumarPampeano(g, rng, false);
  // Y se van la Primera B y la C.
  const cambioLigas = hayByC(g) ? dejarTop14YPampeano(g) : sacarInventados(g);
  refreshFreeAgents(g, rng);
  refreshTransferibles(g, rng);
  nuevaTemporadaSel(g, rng);
  g.temporada++;
  inicioTemporadaSel(g, rng);
  pagarAyudaTemporada(g);
  g.round = 1;
  g.phase = 'regular';
  g.ultimasMejoras = [];
  {
    // Antes de los juveniles y de cobrar el año (con su propio azar, para no cambiar el resto).
    const campeon = rec.campeonA === user.id || rec.campeonP === user.id || rec.campeonQ === user.id;
    const t = nuevaTemporadaAcuerdos(g, new Rng((rng.s ^ 0xacae2000) >>> 0 || 27), campeon ? 12 : subio ? 8 : bajo ? -6 : 0, eraSalud);
    if (t) informes.push(t);
  }
  g.fixtures = makeLeagueFixtures(g, rng);
  drawCup(g, rng);
  drawIntl(g, rng);
  scoutYouth(g, rng);
  let joya: Player | undefined;
  {
    // La M19: crecen un año, se van los de 20 y suben chicos de Infantiles.
    const r19 = new Rng((rng.s ^ 0x20202020) >>> 0 || 20);
    for (const p of pibesM19(g)) developPlayer(p, r19);
    const t19 = nuevaTemporadaM19(g, r19, (p) => (joya = p));
    if (t19) informes.push(t19);
  }
  startCareerSeason(g);
  if (g.amistosos) makePreseason(g, rng);
  const post = aplicarPostemporada(g, rng);
  if (post) addNews(g, '💪 Postemporada', post);
  cobrarTemporada(g);
  cobrarCuotasBanco(g);
  const remate = rematarCamisetas(g);
  const marca = renovarMarca(g);
  g.rng = rng.s;
  addNews(g, `Arranca la temporada ${g.temporada}`, `${user.nombre} juega en ${DIV_NAME[user.division]}. ${informes.join(' ')}`);
  if (marca) addNews(g, '👕 Cambia la marca de la ropa', marca);
  if (remate) addNews(g, '👕 Camiseta nueva', remate);
  if (cambioTop14) addNews(g, '🏉 Llega el Top 14 de la URBA', cambioTop14);
  if (cambioPampeano) addNews(g, '🌾 Llega el Regional Pampeano', cambioPampeano);
  if (cambioLigas) addNews(g, NOTICIA_LIGAS, cambioLigas);
  if (joya) addNews(g, '💎 Apareció una joya en la M19', textoJoya(joya));
  avisarCircuito7(g);
  if (europa.length) addNews(g, 'Se van a Europa', `Clubes de afuera se llevaron a ${europa.join(', ')}.`);
  return informes;
}

function addYouth(g: GameState, rng: Rng, c: Club, pos: Pos): Player {
  const target = c.reputacion - 14 + rng.normal(0, 5);
  const p = addPlayer(g, rng, c, pos, target, rng.int(18, 19));
  p.potencial = Math.round(clamp(overall(p) + 8 + rng.normal(8, 6), overall(p) + 2, 92));
  return p;
}

/** Progresión anual: los jóvenes crecen hacia su potencial y los veteranos bajan. */
export function developPlayer(p: Player, rng: Rng, cuidado = 0) {
  const o = ratingAs(p.attrs, p.pos);
  let delta: number;
  if (p.edad <= 23) delta = Math.max(0, (p.potencial - o) * (0.15 + rng.next() * 0.15));
  else if (p.edad <= 27) delta = Math.max(-1, (p.potencial - o) * 0.2 + rng.normal(0, 1));
  else if (p.edad <= 30) delta = rng.normal(-0.3, 1.2);
  else if (p.edad <= 32) delta = rng.normal(-1.8, 1.2);
  else delta = rng.normal(-3.2, 1.5);
  for (const k of ATTR_KEYS) {
    let d = delta + rng.normal(0, 1);
    // Los veteranos pierden velocidad y físico primero, pero ganan liderazgo.
    if (delta < 0 && (k === 'velocidad' || k === 'resistencia')) d *= 1.4;
    // El preparador físico cuida a los más grandes.
    if (d < 0 && p.edad >= EDAD_CUIDADO && FISICO.includes(k)) d *= 1 - cuidado;
    if (k === 'liderazgo' && p.edad >= 27) d = Math.abs(d) * 0.4 + 0.3;
    // La actitud casi no cambia con la edad.
    if (k === 'actitud') d = rng.normal(0, 1.5);
    p.attrs[k] = Math.round(clamp(p.attrs[k] + d, 20, 99));
  }
  const now = Math.round(ratingAs(p.attrs, p.pos));
  if (now > p.potencial) p.potencial = now;
}

const NOTICIA_LIGAS = '🏉 Se van la Primera B y la C';

/** La temporada todavía no arrancó: no se jugó nada, ni amistosos ni selecciones. */
const sinEmpezar = (g: GameState) =>
  g.phase === 'regular' && g.round === 1 && !g.fixtures.some((f) => f.result) && !g.pretemporada?.partidos.some((f) => f.result) && !g.nacional?.ventanas.some((v) => v.temporada === g.temporada && v.partidos.some((p) => p.ph != null));

/** Cambiaron los clubes con la temporada sin empezar: fixture, copa, amistosos, M19 y objetivo de nuevo. */
function rearmarTemporada(g: GameState, rng: Rng) {
  const intl = g.fixtures.filter((f) => f.comp === 'INTL');
  g.fixtures = [...makeLeagueFixtures(g, rng), ...intl];
  drawCup(g, rng);
  delete (g as Partial<GameState>).pretemporada;
  if (g.amistosos) makePreseason(g, rng);
  if (g.m19) {
    g.m19.tabla = [];
    initM19(g);
  }
  if (g.career && !g.career.despedido) g.career.objetivo = makeObjective(g, g.clubs[g.userClubId]);
}

/**
 * Partidas guardadas con el Clasificatorio, que mezclaba clubes del A y del B. Si todavía se estaba jugando, lo que falta
 * pasa a ser del campeonato de cada uno; lo ya jugado queda en el fixture y el primero de cada zona cobra su premio.
 */
function separarRegional(g: GameState, rng: Rng): string {
  if (!divisionClubs(g, 'P').length) return '';
  const reglas = 'El Pampeano A y el Pampeano B son dos campeonatos aparte. Al terminar, los dos primeros del B suben al A y los dos últimos del A bajan al B, directo.';
  const faltan = g.fixtures.filter((f) => f.comp === 'CLA' && !f.result);
  if (!faltan.length || g.phase !== 'regular') return g.fixtures.some((f) => f.comp === 'PROMOP1') ? `${reglas} La reubicación que ya empezó se termina de jugar.` : reglas;
  const desde = Math.min(...faltan.map((f) => f.round));
  const u = g.userClubId;
  const mio = (f: Fixture) => f.round === desde && (f.home === u || f.away === u);
  const viejo = faltan.find(mio);
  g.fixtures = g.fixtures.filter((f) => !(f.comp === 'CLA' && !f.result) && f.comp !== 'P' && f.comp !== 'Q');
  const nuevos = makeLeagueFixtures(g, rng, ['P', 'Q'], desde);
  // Tu próximo partido conserva su número: el hotel o la prensa ya pueden estar resueltos.
  const nuevo = nuevos.find(mio);
  if (viejo && nuevo) nuevo.id = viejo.id;
  g.fixtures.push(...nuevos);
  if (desde === 1) return reglas;
  cerrarClasif(g);
  return `${reglas} El Clasificatorio, que los mezclaba, se corta acá. Desde la fecha ${desde} cada uno juega solo contra los de su campeonato, con la tabla de cero.`;
}

/** Cambia un texto por otro en todo lo guardado (noticias, títulos, caja, diario...). */
function renombrarTextos(o: object, viejo: string, nuevo: string) {
  const r = o as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    const v = r[k];
    if (typeof v === 'string') {
      if (v.includes(viejo)) r[k] = v.split(viejo).join(nuevo);
    } else if (v && typeof v === 'object') renombrarTextos(v, viejo, nuevo);
  }
}

/** Actualiza partidas guardadas con versiones anteriores del juego. */
export function migrate(g: GameState): GameState {
  const orig = g.version ?? 1;
  if (orig < 19) {
    // Atributos nuevos (velocidad, penetración, pase... resistencia) y entrenamiento individual.
    // Va primero porque las migraciones de abajo ya calculan medias con los atributos nuevos.
    for (const p of Object.values(g.players)) {
      if (p.attrs) p.attrs = convertirAttrs(p.attrs as unknown as Record<string, number>, p.id);
      if (p.attrsInicio) p.attrsInicio = convertirAttrs(p.attrsInicio as unknown as Record<string, number>, p.id);
      p.entreno = planNuevo(p.entreno);
    }
    for (const c of Object.values(g.clubs)) if (c.entrenamiento) c.entrenamiento.foco = (planNuevo(c.entrenamiento.foco) ?? 'auto') as Club['entrenamiento']['foco'];
  }
  if ((g.version ?? 1) < 2) {
    const rng = new Rng(g.rng || 12345);
    for (const c of Object.values(g.clubs)) {
      c.presupuesto ??= presupuestoInicial(c.reputacion);
      c.entrenamiento ??= { foco: 'auto', intensidad: 'normal' };
    }
    for (const p of Object.values(g.players)) p.ovrInicio ??= overall(p);
    g.libres ??= [];
    g.caja ??= [];
    g.ultimasMejoras ??= [];
    refreshFreeAgents(g, rng);
    g.rng = rng.s;
    g.version = 2;
  }
  if (g.version < 3) {
    const rng = new Rng(g.rng || 777);
    for (const p of Object.values(g.players)) p.pos2 ??= rollSecondary(rng, p.pos);
    g.rng = rng.s;
    g.version = 3;
  }
  if (g.version < 4) {
    for (const p of Object.values(g.players)) {
      p.attrsInicio ??= { ...p.attrs };
      p.entreno ??= null;
      p.dorsal ??= 0;
    }
    for (const c of Object.values(g.clubs)) for (const id of c.plantel) assignDorsal(c, g.players, g.players[id]);
    g.version = 4;
  }
  if (g.version < 5) {
    g.modo = 'libre';
    g.career = newCareer(g);
    g.version = 5;
  }
  if (g.version < 6) {
    const rng = new Rng(g.rng || 4242);
    for (const p of Object.values(g.players)) {
      if (p.attrs.actitud === undefined) p.attrs.actitud = rollActitud(rng);
      if (p.attrsInicio && p.attrsInicio.actitud === undefined) p.attrsInicio.actitud = p.attrs.actitud;
    }
    g.rng = rng.s;
    g.version = 6;
  }
  if (g.version < 7) {
    // La plata pasa a pesos de verdad (x100), y llegan sueldos, socios, estadio y empleados.
    const rng = new Rng(g.rng || 9191);
    if (orig >= 2) {
      for (const c of Object.values(g.clubs)) c.presupuesto = Math.round(c.presupuesto * 100);
      for (const m of g.caja ?? []) m.monto = Math.round(m.monto * 100);
    }
    for (const p of Object.values(g.players)) {
      p.contrato ??= rng.int(1, 4);
      p.sueldo ??= 0;
    }
    for (const c of Object.values(g.clubs)) initClubBusiness(c);
    for (const p of Object.values(g.players)) if (!p.sueldo) p.sueldo = wageFor(p);
    g.sponsorOfertas = g.clubs[g.userClubId].sponsor ? [] : sponsorOffers(g.clubs[g.userClubId].reputacion, rng);
    g.rng = rng.s;
    g.version = 7;
  }
  if (g.version < 8) {
    const rng = new Rng(g.rng || 5151);
    for (const c of Object.values(g.clubs)) initClubBusiness(c);
    g.juveniles ??= [];
    if (g.phase === 'regular' && g.round <= 4 && !g.fixtures.some((f) => f.comp === 'COPA')) drawCup(g, rng);
    if (!g.juveniles.length) scoutYouth(g, rng);
    g.rng = rng.s;
    g.version = 8;
  }
  if (g.version < 10) g.ofertas ??= [];
  if (g.version < 18) {
    // Más nombres que eligió Luca (Club Atlético El Puerto, La Perla RC pasa a otro club).
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
      const s = [...CLUB_SEEDS, ...CLUB_SEEDS_C].find((x) => x.codigo && x.codigo === c.codigo);
      if (s) Object.assign(c, { nombre: s.nombre, corto: s.corto, ciudad: s.ciudad });
    }
    if (g.version >= 17) g.version = 18;
  }
  if (g.version < 17) {
    // Camisetas nuevas (más cuadros y cuartos, Mataderos azul con banda blanca).
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
      const s = [...CLUB_SEEDS, ...CLUB_SEEDS_C].find((x) => (x.codigo ?? x.corto) === c.codigo);
      if (s) Object.assign(c, { colores: s.colores, patron: s.patron });
    }
    if (g.version >= 15) g.version = 18;
  }
  if (g.version < 15) {
    // Nombres nuevos que eligió Luca (los clásicos siguen por el código interno).
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
      const s = [...CLUB_SEEDS, ...CLUB_SEEDS_C].find((x) => x.codigo && x.codigo === c.codigo);
      if (s) Object.assign(c, { nombre: s.nombre, corto: s.corto, ciudad: s.ciudad });
    }
    if (g.version >= 13) g.version = 18;
  }
  if (g.version < 13) {
    // Pretemporada con amistosos: arranca en la próxima temporada.
    g.amistosos ??= true;
    if (g.version >= 12) g.version = 18;
  }
  if (g.version < 12) {
    // Luca les puso nombre nuevo a los clubes de Primera A (de la temporada 2027).
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
      const s = CLUB_SEEDS.find((x) => x.codigo && x.codigo === c.codigo);
      if (s) Object.assign(c, { nombre: s.nombre, corto: s.corto, ciudad: s.ciudad, apodo: s.apodo });
    }
    if (g.version >= 11) g.version = 18;
  }
  if (g.version < 11) {
    // Llega la Primera C: diez clubes nuevos. Si la temporada ya arrancó, juegan desde la próxima.
    const rng = new Rng(g.rng || 777);
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
    }
    if (!Object.values(g.clubs).some((c) => c.division === 'C')) {
      const base = Object.keys(g.clubs).length;
      const reps = rng.shuffle([57, 56, 55, 54, 53, 52, 51, 50, 49, 47]);
      CLUB_SEEDS_C.forEach((s, i) => addClub(g, rng, `c${base + i}`, { ...s, division: 'C' }, reps[i]));
      const empezo = g.fixtures.some((f) => f.result) || g.phase !== 'regular' || g.round > 1;
      if (!empezo) {
        const nuevos = makeLeagueFixtures(g, rng, ['C']);
        g.fixtures.push(...nuevos);
      }
      addNews(g, 'Nace la Primera C', `Se suman diez clubes en una tercera categoría.${empezo ? ' Empiezan a jugar la temporada que viene.' : ''} Los dos primeros de la C suben a la B, y el 3.º y el 4.º juegan repechaje con el 8.º y el 7.º de la B.`);
    }
    g.rng = rng.s;
    if (g.version >= 9) g.version = 18;
  }
  if (g.version < 9) {
    g.records ??= {};
    for (const c of Object.values(g.clubs)) c.capitan ??= null;
    g.version = 18;
  }
  if (g.version < 19) {
    for (const p of Object.values(g.players)) {
      const o = overall(p);
      if (p.potencial < o) p.potencial = o;
    }
    g.ultimasMejoras = [];
    g.version = 19;
  }
  if (g.version < 20) {
    // Luca: Valle Hermoso, Tandil, Santa Celina, ODP, Deportivo Camet y Sierras de los Padres (con sus camisetas).
    const cambian = ['LAG', 'BRR', 'ALG', 'BAÑ', 'CUB', 'PEN'];
    for (const c of Object.values(g.clubs)) {
      c.codigo ??= c.corto;
      if (!cambian.includes(c.codigo)) continue;
      const s = [...CLUB_SEEDS, ...CLUB_SEEDS_C].find((x) => x.codigo === c.codigo);
      if (s) Object.assign(c, { nombre: s.nombre, corto: s.corto, ciudad: s.ciudad, colores: s.colores, patron: s.patron });
    }
    g.version = 20;
  }
  if (g.version < 21) {
    // Luca: Parque Luro rojo, negro y blanco.
    const s = CLUB_SEEDS_C.find((x) => x.codigo === 'TAL')!;
    for (const c of Object.values(g.clubs)) if ((c.codigo ?? c.corto) === 'TAL') Object.assign(c, { colores: s.colores, color3: s.color3, patron: s.patron });
    g.version = 21;
  }
  for (const p of Object.values(g.players)) p.energia = Math.round(p.energia);
  // Juveniles M19, comisión directiva con elecciones y personalidades (no cambian nada si ya estaban).
  for (const c of Object.values(g.clubs)) initClubBusiness(c);
  for (const p of Object.values(g.players)) if (p.personalidad === undefined) asignarPersonalidad(p);
  if (g.clubs[g.userClubId]) {
    directivaDe(g);
    initM19(g);
  }
  if (g.version < 22) g.version = 22;
  if (g.version < 23) {
    // Luca: sus amigos (y él, el mejor del juego) juegan en Deportivo Camet.
    sumarAmigos(g);
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 23;
  }
  if (g.version < 24) {
    // Luca: Mistol Blanco pasa a ser Galera RC (toda negra, en Primera A) y Uvita baja a la C.
    const cod = (c: Club) => c.codigo ?? c.corto;
    const ident = (x: ClubSeed) => ({ nombre: x.nombre, corto: x.corto, codigo: x.codigo ?? x.corto, ciudad: x.ciudad, apodo: x.apodo, colores: x.colores, patron: x.patron, color3: x.color3 });
    const sGal = CLUB_SEEDS_C.find((x) => x.codigo === 'MIS')!;
    const sUvi = CLUB_SEEDS.find((x) => x.codigo === 'CRN')!;
    const mis = Object.values(g.clubs).find((c) => cod(c) === 'MIS');
    const uvi = Object.values(g.clubs).find((c) => cod(c) === 'CRN');
    // Si Uvita está en la A y no es tu club, los dos clubes cambian de lugar: el de la A pasa a ser Galera.
    const cambiar = mis && uvi && uvi.division === 'A' && mis.division !== 'A' && uvi.id !== g.userClubId && mis.id !== g.userClubId;
    if (cambiar) {
      Object.assign(uvi, ident(sGal));
      Object.assign(mis, ident(sUvi));
    } else if (mis) Object.assign(mis, ident(sGal));
    for (const c of Object.values(g.clubs)) if (c.color3 === undefined) delete c.color3;
    sumarAmigos(g);
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 24;
  }
  if (g.version < 25) {
    // Luca: Justin Gg se llama Justin García.
    for (const p of Object.values(g.players)) if (p.amigo === 'Justin Gg') Object.assign(p, { apellido: 'García', amigo: 'Justin García' });
    g.version = 25;
  }
  if (g.version < 26) {
    // Luca: Felipao García (wing) en Galera RC.
    sumarAmigos(g);
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 26;
  }
  if (g.version < 27) {
    // Luca: Ena Nosati (ala), el mejor de Galera RC.
    sumarAmigos(g);
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 27;
  }
  if (g.version < 28) {
    // Luca: Tiki Alonso juega de centro y es mejor que los otros centros de Camet.
    rehacerAmigo(g, 'Tiki Alonso');
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 28;
  }
  if (g.version < 29) {
    // Luca: Iván Vallestano (ala) en Galera RC.
    sumarAmigos(g);
    for (const c of Object.values(g.clubs)) if (c.id !== g.userClubId) c.xv = bestXV(c, g.players);
    g.version = 29;
  }
  if (g.version < 30) {
    // Luca: la primera división es el Top 14 de la URBA. Si la temporada no empezó, entra ya; si no, en la próxima.
    if (g.fechas == null && sinEmpezar(g)) {
      const rng = new Rng(g.rng || 3030);
      const texto = pasarATop14(g, rng);
      const intl = g.fixtures.filter((f) => f.comp === 'INTL');
      g.fixtures = [...makeLeagueFixtures(g, rng), ...intl];
      drawCup(g, rng);
      delete (g as Partial<GameState>).pretemporada;
      if (g.amistosos) makePreseason(g, rng);
      if (g.m19) {
        g.m19.tabla = [];
        initM19(g);
      }
      if (g.career && !g.career.despedido) g.career.objetivo = makeObjective(g, g.clubs[g.userClubId]);
      g.rng = rng.s;
      addNews(g, '🏉 Llega el Top 14 de la URBA', texto);
    } else if (g.fechas == null) {
      addNews(g, '🏉 Se viene el Top 14 de la URBA', 'Desde la próxima temporada, la primera división es el Top 14 con los clubes y jugadores de la URBA. Esta temporada termina como arrancó.');
    }
    g.version = 30;
  }
  if (g.version < 31) {
    // Luca: edades reales de los jugadores de la URBA y Buenos Aires toda azul.
    corregirEdades(g);
    const s = CLUB_SEEDS_URBA.find((x) => x.codigo === 'U-BCR')!;
    for (const c of Object.values(g.clubs)) if (c.codigo === s.codigo) Object.assign(c, { colores: s.colores, patron: s.patron });
    g.version = 31;
  }
  if (g.version < 32) {
    // Luca: más edades de la URBA (publicadas, por año de nacimiento o deducidas del debut).
    corregirEdades(g);
    g.version = 32;
  }
  if (g.version < 33) {
    // Luca: puntajes según la trayectoria, los otros puestos en los que juegan y más edades.
    // Las de antes de la 30 ya recibieron a los de la URBA con los puntajes nuevos.
    if (orig >= 30) corregirTrayectorias(g);
    corregirEdades(g);
    g.version = 33;
  }
  if (g.version < 34) {
    // Luca: los Pumas 7 están libres y se van cuando hay circuito de seven.
    sumarPumas7(g);
    addNews(g, '🇦🇷 Llegan los Pumas 7', 'Moneta, González, Mare y compañía están en Mercado > Libres. Los podés contratar, pero cuando hay circuito de seven se van y después vuelven.');
    avisarCircuito7(g);
    g.version = 34;
  }
  if (g.version < 35) {
    // Luca: que cada tanto suba un juvenil bueno. Las partidas en juego arrancan con uno.
    const m = g.m19;
    if (m && !m.plantel.some((id) => g.players[id]?.joya)) {
      const p = nuevaJoya(g, new Rng((g.rng ^ 0x35353535) >>> 0 || 35));
      // Si la M19 está llena, le deja el lugar el más flojo.
      if (m.plantel.length >= MAX_M19) {
        const peor = pibesM19(g).pop()!;
        m.plantel = m.plantel.filter((id) => id !== peor.id);
        delete g.players[peor.id];
      }
      m.plantel.push(p.id);
      addNews(g, '💎 Apareció una joya en la M19', textoJoya(p));
    }
    g.version = 35;
  }
  if (g.version < 36) {
    // Luca: rugby amateur, con poca plata. Los pases y viáticos bajan a la cuarta parte y se ficha con trabajo, depto, facultad o marca.
    for (const p of [...Object.values(g.players), ...(g.pumas?.esperan ?? []).map((x) => x.jugador)]) {
      // En las muy viejas el sueldo ya se calculó recién, con los montos nuevos.
      if (orig >= 7) p.sueldo = Math.round((p.sueldo ?? 0) / 4000) * 1000;
      if (p.compra) p.compra.precio = Math.round(p.compra.precio / 400_000) * 100_000;
    }
    for (const o of g.ofertas ?? []) {
      o.monto = Math.max(100_000, Math.round(o.monto / 400_000) * 100_000);
      o.max = Math.max(o.monto, Math.round(o.max / 400_000) * 100_000);
    }
    pasarAAmateur(g);
    addNews(g, '🤝 El rugby vuelve a ser amateur', 'Los pases y los viáticos bajan a la cuarta parte. Para fichar ahora ofrecés trabajo, departamento, facultad o una marca de ropa: cada jugador busca algo distinto. La plata que tenías en la caja sigue siendo tuya.');
    g.version = 36;
  }
  if (g.version < 37) {
    // Luca: el Regional Pampeano, con clubes y jugadores reales. Va aparte: nadie cambia de categoría.
    // Las que todavía terminan la temporada de 18 fechas lo reciben junto con el Top 14.
    if (g.fechas != null) {
      const texto = sumarPampeano(g, new Rng((g.rng ^ 0x37373737) >>> 0 || 37));
      if (texto) addNews(g, '🌾 Llega el Regional Pampeano', texto);
    }
    g.version = 37;
  }
  if (g.version < 38) {
    // Luca: las camisetas verdaderas de los clubes del Pampeano.
    for (const c of Object.values(g.clubs)) {
      const s = CLUB_SEEDS_PAMPEANO.find((x) => x.codigo === c.codigo);
      if (s) Object.assign(c, { colores: s.colores, color3: s.color3, patron: s.patron });
    }
    g.version = 38;
  }
  if (g.version < 39) {
    // Luca: que los jugadores del Pampeano sean reales.
    sumarRealesV89(g, new Rng((g.rng ^ 0x39393939) >>> 0 || 39), () => newId(g, 'p'));
    g.version = 39;
  }
  if (g.version < 40) {
    // Luca: se borran la Primera B y la C. Si la temporada no empezó, ya; si está en marcha, al terminar.
    if (hayByC(g)) {
      if (sinEmpezar(g)) {
        const rng = new Rng((g.rng ^ 0x40404040) >>> 0 || 40);
        const texto = dejarTop14YPampeano(g);
        rearmarTemporada(g, rng);
        addNews(g, NOTICIA_LIGAS, texto);
      } else {
        // Los repechajes entre ligas ya no se juegan.
        g.fixtures = g.fixtures.filter((f) => !/^PROMOC?[12]$/.test(f.comp));
        addNews(g, NOTICIA_LIGAS, 'Es la última temporada con Primera B y Primera C: termina como arrancó, pero nadie sube ni baja. Desde la próxima quedan el Top 14 y el Regional Pampeano, cada uno por su lado, y los dos campeones juegan una final.');
      }
    }
    g.version = 40;
  }
  if (g.version < 41) {
    // Luca: Galera RC y Deportivo Camet dejan de existir. Si los dirigís, siguen. Con la temporada en marcha, se van al terminar.
    const seVan = inventadosDeMas(g);
    if (seVan.length && sinEmpezar(g)) {
      const texto = sacarInventados(g);
      rearmarTemporada(g, new Rng((g.rng ^ 0x41414141) >>> 0 || 41));
      addNews(g, NOTICIA_LIGAS, texto);
    } else if (seVan.length) addNews(g, NOTICIA_LIGAS, `Es la última temporada de ${seVan.map((c) => c.nombre).join(' y ')}: desde la próxima no existen más.`);
    g.version = 41;
  }
  if (g.version < 42) {
    // Luca: el XV del CASI como lo armó él. Las de antes de la 30 ya lo recibieron así.
    const mio = orig >= 30 && corregirCasi(g, new Rng((g.rng ^ 0x42424242) >>> 0 || 42), () => newId(g, 'p'));
    if (mio) addNews(g, '🏉 El XV del CASI', 'Llegaron Alejo Lavayén y Nicanor Castillo, y el equipo titular quedó armado con los 15 de siempre. Si preferís otro, lo cambiás en XV.');
    g.version = 42;
  }
  if (g.version < 43) {
    // Luca: las edades del Pampeano A estaban mal (salían al azar).
    corregirEdadesPampeano(g);
    g.version = 43;
  }
  if (g.version < 44) {
    // Luca: Josué Ballesteros, el mejor pilar de Sporting, juega de los dos lados.
    if (sumarPilarSporting(g, new Rng((g.rng ^ 0x44444444) >>> 0 || 44), () => newId(g, 'p'))) addNews(g, '💪 Llegó Josué Ballesteros', 'Es el mejor pilar de Sporting y juega de izquierdo y de derecho. Ya está en tu plantel: ponelo en XV.');
    g.version = 44;
  }
  if (g.version < 45) {
    // Luca: Tomás García Fierro, de Sporting, con nivel de Top 14 en segunda y tercera línea.
    const suClub = g.clubs[asegurarGarciaFierro(g) ?? ''];
    if (suClub && suClub.id === g.userClubId) addNews(g, '💪 Tomás García Fierro, nivel Top 14', 'Ahora es de los mejores de tu plantel y juega de segunda o de tercera línea.');
    else if (suClub) suClub.xv = bestXV(suClub, g.players);
    g.version = 45;
  }
  if (g.version < 46) {
    // Luca: más de un sponsor y convenios con empresas.
    if (!g.career?.despedido) iniciarAcuerdos(g, new Rng((g.rng ^ 0x46464646) >>> 0 || 46));
    addNews(g, '🤝 Más sponsors y convenios', 'Ahora podés tener más de un sponsor, y convenios con clínicas, gimnasios, constructoras, universidades y más. Cuanto mejor anda el equipo, más empresas se acercan. Tu sponsor de hoy sigue igual. Mirá las propuestas en Club > Sponsors.');
    g.version = 46;
  }
  if (g.version < 47) {
    // Luca: la copa ahora se llama Juan Manuel Durán, también en los títulos y noticias ya guardados.
    renombrarTextos(g, 'Copa del Ñandubay', COPA_NOMBRE);
    addNews(g, '🏺 La copa cambia de nombre', `Desde ahora se llama ${COPA_NOMBRE}. Los títulos que ya ganaste siguen contando.`);
    g.version = 47;
  }
  if (g.version < 48) {
    g.version = 48;
    // Luca: Hollyfood puede ser el sponsor de la camiseta y pagar los terceros tiempos.
    ofrecerCocina(g);
  }
  if (g.version < 49) {
    // Luca: ICH es la constructora del club y también puede ser sponsor.
    presentarICH(g, new Rng((g.rng ^ 0x49494949) >>> 0 || 49));
    addNews(g, '🏗️ ICH, la constructora del club', 'Desde ahora ICH hace todas las obras. Si es tu sponsor o firmás un convenio, las obras te salen más baratas y alguna puede ser gratis.');
    g.version = 49;
  }
  if (g.version < 50) {
    // Luca: Kampa, sponsor de comida saludable.
    presentarKampa(g, new Rng((g.rng ^ 0x50505050) >>> 0 || 50));
    addNews(g, '🥗 Kampa quiere ser sponsor', 'Trae comida saludable: con ellos el plantel recupera más energía, se cansa menos, se lesiona menos y mejora el físico. Se ofrece en Club > Sponsors.');
    g.version = 50;
  }
  if (g.version < 51) {
    // Luca: dos inmobiliarias y el gimnasio Criminal, que pueden ser sponsors.
    presentarNuevos(g, new Rng((g.rng ^ 0x51515151) >>> 0 || 51));
    addNews(g, '🏠 Dos inmobiliarias quieren ser sponsors', 'Con Rigueiro Propiedades los deptos para los jugadores te salen mucho menos. Matías Sosa Propiedades consigue deptos mejores, que convencen más. Se ofrecen en Club > Sponsors.');
    addNews(g, '🏋️ El gimnasio se llama Criminal', 'Ahí entrena el plantel. Criminal también puede ser tu sponsor: mientras dure, es como tener más niveles de gimnasio.');
    g.version = 51;
  }
  if (g.version < 52) {
    // Luca: al campeón del Top 14 lo buscan empresas enormes, también si ya ganó el último.
    if (presentarGrandes(g, new Rng((g.rng ^ 0x52525252) >>> 0 || 52)))
      addNews(g, '📞 Las empresas más grandes quieren al campeón', 'Ganaste el Top 14 y una empresa enorme quiere estar en tu camiseta. Mirala en Club > Sponsors.');
    g.version = 52;
  }
  if (g.version < 53) {
    // Luca: el Pampeano A y el B son dos campeonatos separados, con dos ascensos y dos descensos directos.
    const texto = separarRegional(g, new Rng((g.rng ^ 0x53535353) >>> 0 || 53));
    if (texto) addNews(g, '🌾 Pampeano A y Pampeano B, por separado', texto);
    g.version = 53;
  }
  if (g.version < 54) {
    // Luca: clínicas y hospitales que pueden ser sponsors.
    presentarClinica(g, new Rng((g.rng ^ 0x54545454) >>> 0 || 54));
    addNews(g, '🏥 Clínicas y hospitales quieren ser sponsors', 'Si firmás con una, los lesionados vuelven antes, hay menos lesiones y te pagan parte del equipo médico y de la obra social. Se ofrecen en Club > Sponsors.');
    g.version = 54;
  }
  // Luca: los pilares son izquierdos o derechos (no cambia nada si ya tienen lado).
  if (ponerLados(g)) addNews(g, '💪 Pilares izquierdos y derechos', 'Cada pilar ahora tiene su lado: el izquierdo usa la 1 y el derecho la 3. Del otro lado rinden menos. Algunos juegan de los dos lados y valen más. Además, los pilares se cansan más que el resto: conviene cambiarlos en el segundo tiempo.');
  // Luca: la constructora del club es ICH (los convenios firmados antes de la 117 tenían otro nombre).
  for (const x of [...(g.clubs[g.userClubId].convenios ?? []), ...(g.acuerdos?.ofertas ?? []).map((o) => o.convenio)]) {
    if (x?.tipo === 'constructora') x.nombre = ICH;
    if (x?.tipo === 'gimnasio') x.nombre = CRIMINAL;
  }
  // La vitrina: las partidas de antes la llenan con lo que ya ganaron.
  g.copas ??= copasViejas(g);
  // Presupuesto anual: las partidas viejas arman el presupuesto de lo que queda de la temporada.
  saldarGastos(g);
  g.clubs[g.userClubId].hinchada ??= HINCHADA_INICIAL;
  // La estrella de la ayuda inicial tiene que estar en el XV mientras el cartel siga sin cerrar.
  completarXV(g.clubs[g.userClubId], g.players);
  const est = g.ayudaAviso?.playerId ? g.players[g.ayudaAviso.playerId] : undefined;
  if (est) {
    est.estrella = true;
    ponerEnXV(g, est.id);
  }
  return g;
}

/** Elegís el torneo amistoso de pretemporada. */
export function choosePreseason(g: GameState, i: number) {
  choosePre(g, i, () => newId(g, 'f'));
  const p = g.pretemporada!;
  addNews(g, 'Pretemporada', `Vas a jugar el ${p.propuestas[i].nombre}: tres amistosos para conocer al plantel antes de la liga.`);
}

/** Juega el próximo amistoso. No suma en la tabla ni en las estadísticas de la temporada. */
function playFriendly(g: GameState, userResult?: MatchResult): RoundReport {
  const p = g.pretemporada!;
  if (p.elegida === null) throw new Error('Primero elegí un torneo amistoso');
  const f = nextFriendly(g)!;
  const rng = new Rng(g.rng);
  prepareLineups(g);
  const home = g.clubs[f.home];
  const away = g.clubs[f.away];
  const hx = readyXV(home, g.players);
  const ax = readyXV(away, g.players);
  const res =
    userResult ??
    simulateMatch({ home, away, homeXV: hx.xv, awayXV: ax.xv, players: g.players, neutral: false, amistoso: true, detailed: true, usuario: g.userClubId, clima: climaDe(f, g.temporada), arbitro: arbitroInput(f, g.temporada) }, rng);
  f.result = res;
  const me = g.userClubId;
  for (const id of res.jugaron) {
    const pl = g.players[id];
    if (!pl) continue;
    const share = res.minutos ? clamp((res.minutos[id] ?? 0) / 80, 0.15, 1) : 1;
    pl.energia = Math.round(clamp(pl.energia - (22 - pl.attrs.resistencia / 10) * share * (pl.pos === 'PIL' ? CANSANCIO_PILAR : 1), 5, 100));
  }
  // En los amistosos las lesiones duran la mitad (ya viene descontado del partido).
  for (const l of res.lesionados) {
    const pl = g.players[l.playerId];
    if (pl) {
      pl.lesion = Math.max(pl.lesion, l.semanas + 1);
      pl.lesionTipo = l.tipo ?? lesionNombre(l.semanas, pl.id + f.id);
    }
  }
  avisarLesionados(g, res);
  const w = matchWinner({ ...f, comp: 'A' });
  const prop = p.propuestas[p.elegida];
  const delta = w === null ? 0 : w === me ? (prop.tipo === 'gira' ? 4 : 3) : prop.tipo === 'fuerte' ? -3 : -2;
  for (const id of g.clubs[me].plantel) g.players[id].moral = clamp(g.players[id].moral + delta, 20, 100);
  trainAll(g, rng);
  weeklyRecovery(g, [f], rng);
  terminarCastigo(g);
  if (p.partidos.every((x) => x.result)) {
    p.terminada = true;
    const user = g.clubs[me];
    user.presupuesto += prop.premio;
    logMoney(g, `Premio del ${prop.nombre}`, prop.premio);
    const ganados = p.partidos.filter((x) => matchWinner({ ...x, comp: 'A' }) === me).length;
    const perdidos = p.partidos.filter((x) => {
      const ww = matchWinner({ ...x, comp: 'A' });
      return ww !== null && ww !== me;
    }).length;
    addNews(
      g,
      ganados === 3 ? `¡Ganaste el ${prop.nombre}!` : 'Terminó la pretemporada',
      `Ganaste ${ganados}, empataste ${3 - ganados - perdidos} y perdiste ${perdidos} en el ${prop.nombre}. Cobraste el premio. Ahora sí: ¡arranca la liga!`,
    );
  }
  avisarCircuito7(g);
  g.rng = rng.s;
  return { round: g.round, fixtures: [f], userFixture: f, autoCambios: f.home === me ? hx.cambios : ax.cambios };
}

/** El árbitro del partido, listo para el simulador. */
export function arbitroInput(f: Fixture, temporada: number) {
  const a = arbitroDe(f, temporada);
  const e = ESTILO[a.estilo];
  return { nombre: a.nombre, estilo: e.label.toLowerCase(), pen: e.pen, amarilla: e.amarilla };
}

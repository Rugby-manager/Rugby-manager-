import { cierre } from './preparador';
import { EFECTO, SANO, TOPE_CANSANCIO, nivelConvenio, nivelKampa } from './convenios';
import { Rng, clamp } from './rng';
import { SHIRT_POS, actitudMult, condition, encaje, familiarity, CANSANCIO_PILAR, ratingAs, isForward, benchOf, lesionNombre } from './players';
import { captainOf, type Charla, type Clima } from './extras';
import { localiaDeZona } from './viajes';
import { conIA, LINE_TIRO_OPS, lineJuegoDe, MOMENTOS, PENAL_LABEL, SALIDA_OPS, SIT_DEFAULT, SITUACION, tiroDe, type Efecto } from './situaciones';
import type { Club, Formacion, JugadaSalida, MatchEvent, MatchResult, MomentoTipo, PenalOpcion, Player, ScoringEntry, SideStats, SituacionTipo, Tactics, EventKind, ZonaPenal } from './types';

/** Parámetros del motor. Calibrados con las pruebas de muchas temporadas. */
export const TUNING = {
  minutos: 80,
  baseTry: 0.136,
  basePen: 0.095,
  baseDrop: 0.003,
  kTry: 0.062,
  kPen: 0.025,
  localia: 3.6,
  forma: 2.6,
  amarilla: 0.016,
  roja: 0.0011,
  /** Por equipo y por posesión: una lesión cada 2 o 3 partidos (menos con un buen médico). */
  lesion: 0.012,
  /** Cuánta energía pierde por minuto un jugador en cancha (antes del físico). */
  desgaste: 0.42,
  tmo: 0.12,
};

interface Ratings {
  F: number;
  B: number;
  scrum: number;
  line: number;
  def: number;
  kickPct: number;
  kickerSlot: number;
  lid: number;
  /** Actitud promedio de los que están en cancha. */
  act: number;
  /** Coordinación del pack: menos penales en contra. */
  coord: number;
  /** Pelea de los forwards en el ruck. */
  ruck: number;
}

export type SideKey = 'H' | 'A';

/** Una camiseta vacía por una amarilla, hasta qué minuto. */
export interface Afuera {
  slot: number;
  until: number;
  /** El amonestado es un primera línea y entró otro en su lugar: el que está afuera (sin amarilla) es el de `slot`.
   *  `slot` de acá es la camiseta del amonestado (null: ya la volvió a ocupar otro y él va al banco). */
  primera?: { pid: string; slot: number | null };
}

export interface LiveSide {
  key: SideKey;
  club: Club;
  tactics: Tactics;
  xv: (Player | null)[];
  bench: Player[];
  /** Los que ya salieron (no pueden volver). */
  salieron: string[];
  binned: Afuera[];
  /** Camisetas con roja: quedan vacías hasta el final. */
  rojas: number[];
  ratings: Ratings;
  form: number;
  pts: number;
  tries: number;
  amarillas: number;
  posesiones: number;
  stats: SideStats;
  /** La computadora hace los cambios y decide los penales. */
  auto: boolean;
  capitan: string | null;
  /** Charlas que ya dio el entrenador (antes del partido y en el entretiempo). */
  charlas: Partial<Record<'previa' | 'entretiempo', Charla>>;
  talkForm: number;
  talkCards: number;
}

export type Pause =
  | { kind: 'previa' }
  | { kind: 'entretiempo' }
  | { kind: 'penal'; side: SideKey; zona: ZonaPenal; dist: number; min: number; falta: string }
  | { kind: 'situacion'; side: SideKey; tipo: SituacionTipo; cerca: boolean; propio: boolean; ultima?: boolean; min: number }
  | { kind: 'salida'; side: SideKey; min: number }
  | { kind: 'momento'; side: SideKey; tipo: MomentoTipo; min: number }
  | LesionPendiente
  | TarjetaPendiente;

/** Un jugador tuyo lesionado que pide el cambio. */
export interface LesionPendiente { kind: 'lesion'; side: SideKey; slot: number; pid: string; semanas: number; tipo: string; min: number }

/** Un primera línea tuyo con tarjeta: tiene que entrar otro primera línea y salir un compañero. */
export interface TarjetaPendiente { kind: 'primeraLinea'; side: SideKey; slot: number; pid: string; roja: boolean; min: number }

type Origen = 'scrum' | 'line' | 'ruck';
/** Una pelota que se está por jugar (queda esperando si te preguntan qué hacer). */
interface Pelota {
  att: LiveSide;
  def: LiveSide;
  origen: Origen;
  /** Cerca del ingoal del que defiende. */
  cerca: boolean;
  /** En las 22 del que tiene la pelota. */
  propio: boolean;
  /** Ya se sabe si ganó el line y si arma el maul. */
  line?: { gano: boolean; maul: boolean };
  /** La última pelota del partido. */
  ultima?: boolean;
}
/** Quién tiene la próxima pelota, de dónde sale y en qué lugar, cuando ya lo dejó definido la jugada anterior. */
interface Sigue {
  side: SideKey;
  origen: Origen;
  cerca: boolean;
  propio?: boolean;
}

// Jugadas preparadas: cuánto cambian ganar la formación y lo que viene después.
export const LINE_MOD: Record<string, { win: number; t: number }> = { medio: { win: 0.03, t: 1 }, corto: { win: 0, t: 1 }, fondo: { win: -0.04, t: 1 }, maul: { win: -0.02, t: 1.06 } };
/** Cuánto rinde cada lugar del line según lo que se juega después: adelante para el maul, atrás para abrirla o patear. */
const TIRO_MOD: Record<string, { maul: number; abierto: number }> = { corto: { maul: 1.16, abierto: 0.92 }, medio: { maul: 1, abierto: 1 }, fondo: { maul: 0.88, abierto: 1.18 } };
/** Una jugada arriesgada que quedó como plan fijo se intenta solo de vez en cuando. */
const CADA_TANTO = 0.33;
export const SCRUM_MOD: Record<string, { t: number; p: number }> = { normal: { t: 1, p: 1 }, empujar: { t: 0.96, p: 1.3 }, rapida: { t: 1.08, p: 0.92 }, penal: { t: 0.9, p: 1 }, octavo: { t: 1.05, p: 1 }, despejar: { t: 1, p: 1 } };
/** Chance de try al elegir line, scrum o jugarla, según dónde es el penal (equipos parejos). */
const PENAL_TRY: Record<Exclude<PenalOpcion, 'palos'>, Record<ZonaPenal, number>> = {
  line: { propias: 0.04, mitad: 0.24, rival22: 0.36, rival5: 0.43 },
  scrum: { propias: 0.03, mitad: 0.18, rival22: 0.3, rival5: 0.43 },
  jugar: { propias: 0.11, mitad: 0.2, rival22: 0.27, rival5: 0.39 },
};
/** Cuánto pesa la diferencia entre los equipos según la zona. */
const PENAL_PESO: Record<ZonaPenal, number> = { propias: 0.15, mitad: 0.6, rival22: 1, rival5: 1 };
const PENAL_DIST: Record<ZonaPenal, [number, number]> = { propias: [80, 92], mitad: [40, 52], rival22: [18, 32], rival5: [8, 15] };
const ATAQUE_MOD = { forwards: { t: 0.97, p: 1.12 }, equilibrado: { t: 1, p: 1 }, abrir: { t: 1.08, p: 0.9 } };
const PIE_MOD = { poco: { t: 1.06, p: 0.85, d: 0.4 }, medio: { t: 1, p: 1, d: 1 }, mucho: { t: 0.88, p: 1.25, d: 3 } };
const DEF_MOD = { conservadora: { t: 1.06, p: 0.82, y: 0.6 }, equilibrada: { t: 1, p: 1, y: 1 }, agresiva: { t: 0.9, p: 1.28, y: 1.7 } };

/** Cuánto sube la chance de try si la jugás apenas cobran el penal, cerca del ingoal rival. */
export const BONUS_RAPIDO = 1.5;
export const hayRapido = (z: ZonaPenal) => z === 'rival22' || z === 'rival5';

export interface MatchInput {
  home: Club;
  away: Club;
  homeXV: (string | null)[];
  awayXV: (string | null)[];
  players: Record<string, Player>;
  neutral?: boolean;
  detailed?: boolean;
  /** Lado que maneja el usuario en vivo (cambios, entretiempo y penales). */
  interactive?: SideKey;
  /** Club que maneja el usuario: juega con lo que eligió; a los demás les elige la computadora. */
  usuario?: string;
  clima?: Clima;
  /** Clásico: más tarjetas y partido más impredecible. */
  clasico?: boolean;
  /** Amistoso: se cuida a los jugadores y las lesiones duran la mitad. */
  amistoso?: boolean;
  /** La hinchada que bancaste para el clásico: cuánto empuja y a quién. */
  aliento?: { side: SideKey; pts: number };
  /** El plantel concentró en el hotel: llega descansado y con la moral muy alta. */
  hotel?: { side: SideKey; pts: number };
  /** Árbitro del partido: cuánto cobra (penales) y cuántas tarjetas saca. */
  arbitro?: { nombre: string; estilo: string; pen: number; amarilla: number };
}

const CLIMA_KICK: Record<Clima, number> = { sol: 0, nublado: 0, lluvia: -0.06, viento: -0.1, frio: -0.01 };
const CLIMA_DRAIN: Record<Clima, number> = { sol: 1.08, nublado: 1, lluvia: 1.03, viento: 1, frio: 0.9 };

const nm = (p: Player | null | undefined) => (p ? p.apellido : 'un suplente');
const full = (p: Player | null | undefined) => (p ? `${p.nombre} ${p.apellido}` : 'un suplente');
const emptyStats = (): SideStats => ({ penales: 0, scrumsG: 0, scrumsP: 0, linesG: 0, linesP: 0, quiebres: 0, tackles: 0, tacklesErrados: 0, rojas: 0, robos: 0 });

/** Partido que se juega de a una posesión: lo usa la pantalla en vivo y la simulación rápida. */
export class LiveMatch {
  readonly H: LiveSide;
  readonly A: LiveSide;
  readonly events: MatchEvent[] = [];
  t = 0;
  finished = false;
  pause: Pause | null = null;
  /** Jugada preparada que salió en la pelota actual (para el relato y el tipo de try). */
  jugada: string | null = null;
  /** Momentos que esperan que el entrenador decida, y los que ya se preguntaron. */
  private momentos: MomentoTipo[] = [];
  private readonly vistos = new Set<string>();
  /** Cómo se cambió la manera de jugar por un rato, y hasta qué minuto. */
  private readonly efecto: Partial<Record<SideKey, Efecto & { hasta: number }>> = {};
  /** El que pateó al touch y ganó metros: la próxima pelota se juega más lejos de su ingoal. */
  private metros: SideKey | null = null;
  /** La próxima pelota, si la jugada anterior ya la dejó definida. */
  private sigue: Sigue | null = null;
  /** El que tiene que patear la salida (al empezar cada tiempo y después de cada tanto). */
  private saque: SideKey | null = null;
  private readonly saco: SideKey;
  /** Penales por contra ruck de cada equipo desde la última amarilla por eso. */
  readonly contraRucks: Record<SideKey, number> = { H: 0, A: 0 };
  /** Cómo salió la última decisión del entrenador, cuando el marcador no alcanza para saberlo. */
  salio: 'bien' | 'mal' | null = null;
  private pendiente: Pelota | null = null;
  /** La situación que acaba de decidir el entrenador. */
  private elegida: SituacionTipo | null = null;
  /** El entrenador decidió esta pelota: se cuenta siempre qué pasó. */
  private contar = false;
  private halftimeDone = false;
  private readonly detailed: boolean;
  private readonly rng: Rng;
  private readonly input: MatchInput;
  /** Energía en vivo de cada jugador del partido. */
  readonly energia = new Map<string, number>();
  private readonly mins = new Map<string, number>();
  private readonly jugaron = new Set<string>();
  private readonly scorers = new Map<string, ScoringEntry>();
  private readonly lesionados: MatchResult['lesionados'] = [];
  /** Lesionados y primeras líneas con tarjeta tuyos que todavía esperan el cambio. */
  private esperanCambio: (LesionPendiente | TarjetaPendiente)[] = [];
  private readonly expulsados = new Set<string>();
  /** Ya habían salido y volvieron solo para cubrir a un primera línea amonestado. */
  private readonly vueltos = new Set<string>();
  private readonly formaciones: Record<SideKey, Formacion>;

  constructor(input: MatchInput, rng: Rng) {
    this.input = input;
    this.rng = rng;
    this.detailed = !!input.detailed || !!input.interactive;
    const used = new Set<string>([...input.homeXV, ...input.awayXV].filter((x): x is string => !!x));
    const mk = (key: SideKey, club: Club, ids: (string | null)[]): LiveSide => {
      const xv = ids.map((id) => (id ? input.players[id] : null));
      const bench = benchOf(club, input.players, ids).map((id) => input.players[id]).filter((p) => !used.has(p.id));
      const s: LiveSide = {
        key, club, tactics: { ...club.tactica }, xv, bench, salieron: [], binned: [], rojas: [], ratings: null as unknown as Ratings,
        form: rng.normal(0, TUNING.forma * (input.clasico ? 1.4 : 1)), pts: 0, tries: 0, amarillas: 0, posesiones: 0, stats: emptyStats(),
        auto: input.interactive !== key,
        capitan: captainOf(club, input.players, ids), charlas: {}, talkForm: 0, talkCards: 1,
      };
      for (const p of [...xv, ...bench]) if (p) this.energia.set(p.id, p.energia);
      for (const p of xv) if (p) this.jugaron.add(p.id);
      return s;
    };
    this.H = mk('H', input.home, input.homeXV);
    this.A = mk('A', input.away, input.awayXV);
    this.H.ratings = this.computeRatings(this.H);
    this.A.ratings = this.computeRatings(this.A);
    for (const s of [this.H, this.A]) if (s.auto && s.club.id !== input.usuario) s.tactics = conIA(s.tactics, s.ratings, this.other(s).ratings);
    const formacion = (s: LiveSide): Formacion => {
      const energia: Record<string, number> = {};
      for (const p of [...s.xv, ...s.bench]) if (p) energia[p.id] = Math.round(p.energia);
      return { xv: s.xv.map((p) => p?.id ?? null), banco: s.bench.map((p) => p.id), energia };
    };
    this.formaciones = { H: formacion(this.H), A: formacion(this.A) };
    this.push(0, 'inicio', null, `¡Arranca el partido! ${input.home.nombre} recibe a ${input.away.nombre}.`);
    if (input.clasico) this.push(0, 'jugada', null, `🔥 ¡Es el clásico! La cancha explota, nadie quiere perder este partido.`);
    if (input.arbitro) this.push(0, 'jugada', null, `🧑‍⚖️ Arbitra ${input.arbitro.nombre} (${input.arbitro.estilo}).`);
    if (input.clima === 'lluvia') this.push(0, 'jugada', null, '🌧️ Llueve fuerte: la pelota está jabonosa y la cancha pesada.');
    else if (input.clima === 'viento') this.push(0, 'jugada', null, '💨 Sopla un viento bárbaro: los pateadores van a sufrir.');
    else if (input.clima === 'frio') this.push(0, 'jugada', null, '❄️ Hace un frío de locos, se ve el vapor en los scrums.');
    this.saco = rng.chance(0.5) ? 'H' : 'A';
    this.saque = this.saco;
    if (input.interactive) this.pause = { kind: 'previa' };
  }

  /** Charla del entrenador (antes del partido o en el entretiempo). Devuelve cómo reaccionó el plantel. */
  talk(k: SideKey, c: Charla): string | null {
    const when = this.pause?.kind;
    if (when !== 'previa' && when !== 'entretiempo') return null;
    const s = this.side(k);
    const o = this.other(s);
    if (s.charlas[when]) return null;
    s.charlas[when] = c;
    const on = s.xv.filter((p): p is Player => !!p);
    const moral = on.reduce((x, p) => x + p.moral, 0) / Math.max(1, on.length);
    const capi = s.capitan ? this.playerById(s.capitan) : null;
    const lid = capi ? (capi.attrs.liderazgo - 60) * 0.02 : 0;
    let msg: string;
    if (c === 'tranquila') {
      s.talkForm = 0.5 + lid;
      s.talkCards = 0.7;
      msg = 'El plantel sale tranquilo y concentrado.';
    } else if (c === 'arenga') {
      const abajo = o.pts > s.pts || o.ratings.F + o.ratings.B > s.ratings.F + s.ratings.B + 2;
      s.talkForm = (abajo ? 2.2 : 0.8) + lid;
      s.talkCards = 1.35;
      msg = abajo ? '¡El vestuario se prende fuego! Salen a comerse la cancha.' : 'Salen motivados, aunque algo pasados de revoluciones.';
    } else {
      s.talkForm = (moral >= 68 ? 2 : moral < 52 ? -1.8 : 0.6) + lid;
      s.talkCards = 1;
      msg = moral >= 68 ? 'El plantel recoge el guante: salen con todo.' : moral < 52 ? 'Les cayó mal: se los ve tensos y bajoneados.' : 'Escucharon. Salen con ganas.';
    }
    this.push(this.min, 'jugada', s, `🗣️ Charla en el vestuario de ${s.club.corto}: ${msg}`);
    return msg;
  }

  playerById(id: string): Player | null {
    return this.input.players[id] ?? null;
  }
  /** Camiseta con la que empezó (1-15), o 0. */
  startNumber(k: SideKey, id: string) {
    return this.formaciones[k].xv.indexOf(id) + 1;
  }
  /** Posición original en el banco (0 = la 16). */
  benchIndex(k: SideKey, id: string) {
    return this.formaciones[k].banco.indexOf(id);
  }
  side(k: SideKey) {
    return k === 'H' ? this.H : this.A;
  }
  private other(s: LiveSide) {
    return s === this.H ? this.A : this.H;
  }
  get min() {
    return Math.min(80, Math.max(0, Math.round(this.t)));
  }
  marcador() {
    return `${this.H.club.corto} ${this.H.pts} - ${this.A.pts} ${this.A.club.corto}`;
  }

  // ---------- Jugadores en cancha ----------

  isOff(s: LiveSide, i: number) {
    return s.rojas.includes(i) || s.binned.some((b) => b.slot === i);
  }
  private activeSlots(s: LiveSide) {
    return s.xv.map((_, i) => i).filter((i) => s.xv[i] && !this.isOff(s, i));
  }
  private bySlot(s: LiveSide, i: number) {
    return this.isOff(s, i) ? null : s.xv[i];
  }
  private pickBy(s: LiveSide, weights: Partial<Record<string, number>>) {
    const slots = this.activeSlots(s);
    if (!slots.length) return null;
    return s.xv[this.rng.weighted(slots, slots.map((i) => weights[SHIRT_POS[i]] ?? 0.02))];
  }
  /** Estado físico en vivo (energía y moral). */
  cond(p: Player) {
    return condition(p, this.energia.get(p.id) ?? p.energia);
  }
  /** Cuánto rinde ahora un jugador en una camiseta. */
  liveRating(p: Player, i: number) {
    return ratingAs(p.attrs, SHIRT_POS[i]) * encaje(p, i) * this.cond(p);
  }

  private computeRatings(s: LiveSide): Ratings {
    const eff = s.xv.map((p, i) => (this.isOff(s, i) ? 0 : p ? this.liveRating(p, i) : 30));
    const attr = (i: number, k: keyof Player['attrs']) => {
      const p = s.xv[i];
      if (!p || this.isOff(s, i)) return 0;
      return p.attrs[k] * encaje(p, i) * this.cond(p);
    };
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    const F = sum(eff.slice(0, 8)) / 8;
    const B = sum(eff.slice(8)) / 7;
    const sw = [2, 2, 2, 1.5, 1.5, 1, 1, 1];
    // Scrum: el empuje, la coordinación para no hacer penales y la dureza para aguantar.
    const scrum = sum(sw.map((w, i) => w * (attr(i, 'scrum') * 0.65 + attr(i, 'coordinacion') * 0.2 + attr(i, 'dureza') * 0.15))) / sum(sw);
    // Line: el lanzamiento del hooker, los saltadores y los que levantan.
    const line =
      (attr(1, 'pase') * 1.5 + attr(3, 'salto') * 1.5 + attr(4, 'salto') * 1.5 + attr(5, 'salto') * 0.5 + attr(7, 'salto') * 0.5 + attr(0, 'fuerzaLine') * 0.5 + attr(2, 'fuerzaLine') * 0.5) / 6.5;
    // Defensa: tackle y trabajo en el ruck.
    const def = sum(s.xv.map((_, i) => attr(i, 'tackle') * 0.7 + attr(i, 'ruck') * 0.3)) / 15;
    // Coordinación del pack (menos penales en scrums y rucks).
    const coord = sum([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => attr(i, 'coordinacion'))) / 9;
    const ruck = sum([0, 1, 2, 3, 4, 5, 6, 7].map((i) => attr(i, 'ruck'))) / 8;
    let kickerSlot = 9;
    let bestPie = -1;
    s.xv.forEach((p, i) => {
      if (!p || this.isOff(s, i)) return;
      const v = (p.attrs.precision * 0.8 + p.attrs.potencia * 0.2) * this.cond(p);
      if (v > bestPie) {
        bestPie = v;
        kickerSlot = i;
      }
    });
    const kickPct = clamp(0.3 + Math.max(bestPie, 30) * 0.0058 + CLIMA_KICK[this.input.clima ?? 'nublado'], 0.35, 0.92);
    let lid = Math.max(...s.xv.map((p, i) => (p && !this.isOff(s, i) ? p.attrs.liderazgo : 30)));
    // El capitán en cancha suma: se lo escucha más que a cualquiera.
    const ci = s.capitan ? s.xv.findIndex((p) => p?.id === s.capitan) : -1;
    if (ci >= 0 && !this.isOff(s, ci)) lid = Math.max(lid, s.xv[ci]!.attrs.liderazgo + 6);
    const acts = s.xv.filter((p, i) => p && !this.isOff(s, i)).map((p) => p!.attrs.actitud ?? 66);
    const act = acts.length ? sum(acts) / acts.length : 66;
    return { F, B, scrum, line, def, kickPct, kickerSlot, lid, act, coord, ruck };
  }
  private refresh() {
    this.H.ratings = this.computeRatings(this.H);
    this.A.ratings = this.computeRatings(this.A);
  }

  private attackScore(s: LiveSide) {
    const r = s.ratings;
    const [wf, wb] = s.tactics.ataque === 'forwards' ? [0.65, 0.35] : s.tactics.ataque === 'abrir' ? [0.35, 0.65] : [0.5, 0.5];
    return wf * r.F + wb * r.B + (r.lid - 60) * 0.05 + 0.5 * (s.club.staff?.ayudante ?? 0);
  }
  private defenseScore(s: LiveSide) {
    const r = s.ratings;
    return 0.55 * r.def + 0.25 * r.F + 0.2 * r.B + (r.lid - 60) * 0.03 + 8 + 0.4 * (s.club.staff?.ayudante ?? 0);
  }

  private push(min: number, kind: EventKind, side: LiveSide | null, text: string, who?: { pid?: string; slot?: number; out?: string }) {
    if (this.detailed || kind === 'try') {
      this.events.push({ min, kind, side: side ? side.key : null, text, scoreH: this.H.pts, scoreA: this.A.pts, ...(who && this.detailed ? who : {}) });
    }
  }
  private credit(s: LiveSide, p: Player | null, tries: number, puntos: number) {
    if (!p) return;
    const e = this.scorers.get(p.id) ?? { playerId: p.id, side: s.key, tries: 0, puntos: 0 };
    e.tries += tries;
    e.puntos += puntos;
    this.scorers.set(p.id, e);
  }

  // ---------- Órdenes del entrenador ----------

  /** Todavía no llegó a la cancha (viene para el segundo tiempo). */
  noLlego(p: Player) {
    return !!p.llegaTarde && !this.halftimeDone;
  }

  /** Hace un cambio. Devuelve un error en palabras, o null si salió bien. */
  substitute(k: SideKey, slot: number, benchId: string, motivo?: string): string | null {
    const s = this.side(k);
    if (this.finished) return 'El partido terminó';
    const bi = s.bench.findIndex((p) => p.id === benchId);
    if (bi < 0) return 'Ese jugador no está en el banco';
    if (this.noLlego(s.bench[bi])) return `${s.bench[bi].apellido} ${s.bench[bi].llegaTarde === 'final' ? 'está rindiendo un final' : 'sigue durmiendo'}: llega para el segundo tiempo`;
    if (s.rojas.includes(slot)) return 'No se puede reemplazar a un expulsado';
    if (s.binned.some((b) => b.slot === slot && b.primera)) return 'Salió para que entre un primera línea: vuelve cuando termina la amarilla';
    if (s.binned.some((b) => b.slot === slot)) return 'No se puede reemplazar a un amonestado mientras cumple la amarilla';
    const sub = s.bench.splice(bi, 1)[0];
    const out = s.xv[slot];
    if (out) s.salieron.push(out.id);
    s.xv[slot] = sub;
    this.jugaron.add(sub.id);
    if (out) this.yaSalio(out.id);
    this.push(this.min, 'cambio', s, (out ? `Cambio en ${s.club.corto}: sale ${full(out)}, entra ${full(sub)} con la ${slot + 1}.` : `Entra ${full(sub)} con la camiseta ${slot + 1}.`) + (motivo ? ` ${motivo}` : ''), { pid: sub.id, slot, out: out?.id });
    s.ratings = this.computeRatings(s);
    return null;
  }

  /** Dos titulares se cambian el puesto. Si uno está afuera por tarjeta, el hueco pasa a la otra camiseta. */
  intercambiar(k: SideKey, a: number, b: number): string | null {
    const s = this.side(k);
    if (this.finished) return 'El partido terminó';
    if (a === b) return null;
    if (this.esperanCambio.some((l) => l.kind === 'primeraLinea' && l.side === k && (l.slot === a || l.slot === b))) return 'Primero elegí qué primera línea entra por el de la tarjeta';
    if ((a > 2 || b > 2) && s.binned.some((x) => x.primera && (x.primera.slot === a || x.primera.slot === b))) return 'El que entró por el amonestado se queda en la primera línea hasta que termine la amarilla';
    if (this.isOff(s, a) && this.isOff(s, b)) return 'Los dos están afuera de la cancha';
    const pa = s.xv[a];
    const pb = s.xv[b];
    if (!pa && !pb) return 'No hay nadie en esos puestos';
    const otro = (i: number) => (i === a ? b : i === b ? a : i);
    s.xv[a] = pb;
    s.xv[b] = pa;
    s.rojas = s.rojas.map(otro);
    s.binned = s.binned.map((x) => ({ ...x, slot: otro(x.slot), ...(x.primera ? { primera: { ...x.primera, slot: x.primera.slot === null ? null : otro(x.primera.slot) } } : {}) }));
    // El mismo objeto puede ser la pausa: el lesionado sigue pidiendo el cambio desde su puesto nuevo.
    for (const l of this.esperanCambio) if (l.side === k) l.slot = otro(l.slot);
    const va = (p: Player | null, i: number) => (p && !this.isOff(s, i) ? `${nm(p)} pasa a jugar con la ${i + 1}` : null);
    this.push(this.min, 'jugada', s, `🔄 Cambio de puestos en ${s.club.corto}: ${[va(pb, a), va(pa, b)].filter(Boolean).join(' y ')}.`);
    s.ratings = this.computeRatings(s);
    return null;
  }

  setTactics(k: SideKey, patch: Partial<Tactics>) {
    const s = this.side(k);
    s.tactics = { ...s.tactics, ...patch };
  }

  /** Sigue después del entretiempo. */
  resume() {
    if (this.pause?.kind === 'entretiempo' || this.pause?.kind === 'previa') this.pause = null;
    else if (this.pause?.kind === 'situacion') this.decideSituacion();
    else if (this.pause?.kind === 'salida') this.decideSalida();
    else if (this.pause?.kind === 'momento') this.decideMomento();
    else if (this.pause?.kind === 'primeraLinea') this.cambiarPrimera(this.pause.side);
    else if (this.pause?.kind === 'lesion') this.reemplazarLesionado(this.side(this.pause.side), this.pause.slot);
  }

  /** El usuario decide qué hacer en esta pelota (sin nada: lo que ya tenía elegido). Vale solo para esta jugada. */
  decideSituacion(eleccion?: string, tiro?: Tactics['line']) {
    const p = this.pause;
    const pel = this.pendiente;
    if (p?.kind !== 'situacion' || !pel) return;
    this.pause = null;
    this.pendiente = null;
    const s = this.side(p.side);
    const antes = s.tactics;
    if (eleccion) s.tactics = { ...antes, [p.tipo]: eleccion, ...(tiro ? { line: tiro } : {}) };
    this.contar = true;
    this.salio = null;
    this.elegida = eleccion ? p.tipo : null;
    this.jugar(p.min, pel);
    this.elegida = null;
    this.contar = false;
    s.tactics = antes;
  }

  /** El usuario decide cómo se patea la salida (sin nada: como la tenía preparada). */
  decideSalida(eleccion?: JugadaSalida) {
    const p = this.pause;
    if (p?.kind !== 'salida') return;
    this.pause = null;
    this.contar = true;
    this.salio = null;
    this.patearSalida(this.side(p.side), p.min, eleccion);
    this.contar = false;
  }

  /** Lo que harían los jugadores en la cancha: con buenos líderes leen mejor el partido. */
  delegar(): { v: string; l: string; tiro?: Tactics['line'] } | null {
    const p = this.pause;
    if (!p || !('side' in p) || p.kind === 'lesion' || p.kind === 'primeraLinea') return null;
    const s = this.side(p.side);
    const o = this.other(s);
    const y = s.ratings;
    const r = o.ratings;
    const leen = this.rng.chance(clamp(0.6 + (y.lid - 70) * 0.012, 0.4, 0.95));
    if (p.kind === 'penal') {
      const v = this.aiPenalty(s, p.zona, p.dist);
      return { v, l: PENAL_LABEL[v] };
    }
    if (p.kind === 'salida') {
      const v: JugadaSalida = !leen ? this.rng.pick(SALIDA_OPS).v : y.line > r.line + 3 ? 'alta' : this.t > 65 && o.pts > s.pts ? 'corta' : 'larga';
      return { v, l: SALIDA_OPS.find((x) => x.v === v)!.l };
    }
    const fuerte = y.F - r.F >= y.B - r.B;
    if (p.kind === 'momento') {
      const ops = MOMENTOS[p.tipo].ops;
      const dif = s.pts - o.pts;
      const bueno: Record<MomentoTipo, string> = {
        rumbo: dif >= 0 ? 'igual' : fuerte ? 'cerrar' : 'abrir', unoMenos: dif > 0 ? 'reloj' : 'seguir', unoMas: fuerte ? 'castigar' : 'apurar',
        finalArriba: dif > 7 ? 'cuidar' : 'seguir', finalAbajo: dif < -7 ? 'todo' : 'apurar', finalIgual: y.F + y.B >= r.F + r.B ? 'ganar' : 'seguro',
      };
      const x = leen ? ops.find((q) => q.v === bueno[p.tipo]) ?? ops[0] : this.rng.pick(ops);
      return { v: x.v, l: x.l };
    }
    const ops = SITUACION[p.tipo].ops.filter((x) => x.v !== 'despejar' || !p.cerca);
    const ds = y.scrum - r.scrum;
    const packs = (y.F + y.ruck - r.F - r.ruck) / 2;
    const touch = this.pateador(p.side, 'touch').chance;
    const patea = p.ultima && o.pts - s.pts <= 3;
    const bueno: Record<SituacionTipo, string> = {
      scrum: p.propio && !p.cerca && touch >= 0.55 ? 'despejar' : ds > 4 ? 'penal' : ds > 1 ? 'empujar' : ds < -3 ? 'rapida' : 'normal',
      lineJuego: p.propio && !p.cerca && touch >= 0.55 ? 'despejar' : fuerte ? 'maul' : 'abrir',
      scrumDef: ds > 4 ? 'penal' : ds > 1 ? 'empujar' : 'bancar',
      lineDef: y.line > r.line + 6 ? 'torre' : y.line >= r.line - 2 ? 'saltar' : 'maul',
      ruckDef: packs > 8 ? 'contra' : packs > 2 ? 'comprometer' : 'marcar',
      maulDef: y.coord >= r.coord ? 'desarmar' : 'meter',
      ataque22: patea ? 'drop' : fuerte ? 'pick' : 'abrir',
      salida22: y.B > r.B + 6 ? 'jugar' : touch >= 0.6 ? 'patear' : 'normal',
      juego: fuerte ? 'pick' : 'abrir',
    };
    const x = (leen && ops.find((q) => q.v === bueno[p.tipo])) || this.rng.pick(ops);
    if (p.tipo !== 'lineJuego') return { v: x.v, l: x.l };
    const tiro = !leen ? this.rng.pick(LINE_TIRO_OPS).v : x.v === 'maul' ? 'corto' : y.line >= r.line && x.v !== 'normal' ? 'fondo' : 'medio';
    return { v: x.v, l: `${x.l}, ${LINE_TIRO_OPS.find((q) => q.v === tiro)!.l.toLowerCase()}`, tiro };
  }

  /** El usuario decide cómo se juega un rato (sin nada: se sigue igual). Después sigue el partido. */
  decideMomento(eleccion?: string) {
    const p = this.pause;
    if (p?.kind !== 'momento') return;
    this.pause = null;
    const s = this.side(p.side);
    const o = MOMENTOS[p.tipo].ops.find((x) => x.v === eleccion) ?? MOMENTOS[p.tipo].ops[0];
    if (o.tactica) s.tactics = { ...s.tactics, ...o.tactica };
    if (p.tipo.startsWith('final') || o.ef) {
      const tarjeta = p.tipo === 'unoMenos' || p.tipo === 'unoMas';
      if (o.ef) this.efecto[p.side] = { ...o.ef, hasta: tarjeta ? this.t + 10 : 81 };
      else delete this.efecto[p.side];
    }
    if (eleccion && o !== MOMENTOS[p.tipo].ops[0]) this.push(p.min, 'jugada', s, `📣 Orden del banco de ${s.club.corto}: ${o.l.replace(/[¡!]/g, '').toLowerCase()}.`);
  }

  /** ¿Hay un momento para decidir? Entonces para el partido. */
  private pedirMomento(min: number): boolean {
    const mio = !this.H.auto ? this.H : !this.A.auto ? this.A : null;
    if (!mio) return false;
    const cuando = mio.tactics.preguntar ?? 'importantes';
    if (cuando === 'nunca') {
      this.momentos = [];
      return false;
    }
    const hito = (k: string, t: MomentoTipo) => {
      if (this.vistos.has(k)) return;
      this.vistos.add(k);
      this.momentos.push(t);
    };
    if (cuando !== 'pocas' && this.t >= 20 && this.t < 36) hito('rumbo1', 'rumbo');
    if (cuando !== 'pocas' && this.t >= 55 && this.t < 66) hito('rumbo2', 'rumbo');
    if (this.t >= 70) {
      const dif = mio.pts - this.other(mio).pts;
      if (Math.abs(dif) <= 21) hito('final', dif > 0 ? 'finalArriba' : dif < 0 ? 'finalAbajo' : 'finalIgual');
    }
    const tipo = this.momentos.shift();
    if (!tipo) return false;
    this.pause = { kind: 'momento', side: mio.key, tipo, min };
    return true;
  }

  /** Salió una tarjeta: si juega el usuario, decide cómo seguir. */
  private tarjeta(s: LiveSide) {
    const t: MomentoTipo = s.auto ? 'unoMas' : 'unoMenos';
    if ((!this.H.auto || !this.A.auto) && !this.momentos.includes(t) && this.t < 78) this.momentos.push(t);
  }

  private efectoDe(s: LiveSide): Efecto | null {
    const e = this.efecto[s.key];
    return e && e.hasta > this.t ? e : null;
  }

  /** El usuario decide qué hacer con el penal. `rapido`: la jugó apenas lo cobraron. */
  decidePenalty(choice: PenalOpcion, siempre = false, tiro?: Tactics['line'], rapido = false) {
    const p = this.pause;
    if (p?.kind !== 'penal') return;
    this.pause = null;
    this.salio = null;
    const att = this.side(p.side);
    if (siempre) att.tactics = { ...att.tactics, penales: { ...att.tactics.penales, [p.zona]: choice } };
    const antes = att.tactics;
    if (tiro) att.tactics = { ...antes, lineJuego: lineJuegoDe(antes), line: tiro };
    this.resolvePenalty(att, this.other(att), p.min, p.zona, p.dist, p.falta, choice, rapido);
    att.tactics = antes;
  }

  // ---------- El partido ----------

  /** Juega una posesión. Devuelve los eventos nuevos. */
  step(): MatchEvent[] {
    if (this.finished || this.pause) return [];
    // Si se lesionó uno justo cuando tenías que decidir otra cosa, ahora pide el cambio.
    if (this.pedirCambio()) return [];
    if (this.pedirMomento(Math.max(1, this.min))) return [];
    const from = this.events.length;
    if (this.saque && this.reinicio()) return [];
    const rng = this.rng;
    const prev = this.t;
    this.t += rng.int(1, 3) * (0.8 + rng.next() * 0.4);
    this.wear(Math.min(this.t, 80) - prev);
    if (!this.halftimeDone && this.t >= 40) {
      this.halftimeDone = true;
      // El segundo tiempo lo abre el otro.
      this.sigue = null;
      this.saque = this.saco === 'H' ? 'A' : 'H';
      for (const s of [this.H, this.A]) {
        this.vuelven(s, 40, 40);
        // Al entretiempo recuperan un poco de aire.
        for (const p of s.xv) if (p) this.energia.set(p.id, Math.min(100, (this.energia.get(p.id) ?? 0) + 3));
      }
      this.refresh();
      this.push(40, 'entretiempo', null, `Entretiempo. ${this.marcador()}.`);
      for (const s of [this.H, this.A]) for (const p of s.bench) if (p.llegaTarde) this.push(40, 'jugada', s, p.llegaTarde === 'final' ? `📚 Llegó ${full(p)}: rindió el final y ya está en el banco, listo para entrar.` : `😵 Llegó ${full(p)}, con anteojos negros. Ya está en el banco, listo para entrar.`);
      this.t = Math.max(this.t, 40.5);
      if (!this.input.interactive) this.reinicio();
      if (this.input.interactive) {
        this.pause = { kind: 'entretiempo' };
        return this.events.slice(from);
      }
    }
    if (this.t >= TUNING.minutos) {
      this.finish();
      return this.events.slice(from);
    }
    const min = Math.min(80, Math.max(1, Math.round(this.t)));

    // Vuelven los amonestados.
    for (const s of [this.H, this.A]) this.vuelven(s, this.t, min);
    // Cambios de la computadora.
    for (const s of [this.H, this.A]) if (s.auto) this.autoSubs(s);
    this.refresh();
    this.possession(min);
    return this.events.slice(from);
  }

  /** Juega hasta el final; la computadora decide por todos. */
  runToEnd() {
    let guard = 0;
    while (!this.finished && guard++ < 1000) {
      if (this.pause && this.pause.kind !== 'penal') this.resume();
      else if (this.pause?.kind === 'penal') this.decidePenalty(this.aiPenalty(this.side(this.pause.side), this.pause.zona, this.pause.dist));
      this.step();
    }
  }

  private wear(dt: number) {
    if (dt <= 0) return;
    for (const s of [this.H, this.A]) {
      s.xv.forEach((p, i) => {
        if (!p || s.rojas.includes(i) || s.binned.some((b) => b.slot === i && b.primera)) return;
        this.mins.set(p.id, (this.mins.get(p.id) ?? 0) + dt);
        const nutri = 1 - Math.min(TOPE_CANSANCIO, 0.05 * (s.club.staff?.nutricionista ?? 0) + SANO.cansancio[nivelKampa(s.club)]);
        const drain = (TUNING.desgaste - p.attrs.resistencia / 1000) * (1.1 - (p.attrs.actitud ?? 66) / 660) * nutri * CLIMA_DRAIN[this.input.clima ?? 'nublado'] * (SHIRT_POS[i] === 'PIL' ? CANSANCIO_PILAR : 1);
        this.energia.set(p.id, Math.max(5, (this.energia.get(p.id) ?? 100) - dt * drain));
      });
    }
  }

  private autoSubs(s: LiveSide) {
    // Con ayudante de campo los cambios se hacen antes y mejor pensados.
    const ay = s.club.staff?.ayudante ?? 0;
    if (this.t < 45 - ay * 3 || !s.bench.length) return;
    for (let i = 0; i < 15 && s.bench.length; i++) {
      const p = s.xv[i];
      if (!p || this.isOff(s, i)) continue;
      const e = this.energia.get(p.id) ?? 100;
      // Cuanto más cansado y más avanzado el partido, más chance de cambio.
      const wish = (e < 55 + ay * 3 ? 0.5 : e < 65 + ay * 2 && this.t > 55 ? 0.25 : this.t > 62 && isForward(SHIRT_POS[i]) && i <= 2 ? 0.12 : 0) * (1 + 0.25 * ay);
      if (!wish || !this.rng.chance(Math.min(0.9, wish))) continue;
      const cur = this.liveRating(p, i);
      let best = -1;
      let bestR = cur + 1;
      s.bench.forEach((b, bi) => {
        if (this.noLlego(b)) return;
        const r = this.liveRating(b, i);
        if (r > bestR) {
          bestR = r;
          best = bi;
        }
      });
      if (best >= 0) this.substitute(s.key, i, s.bench[best].id, e < 62 ? '(estaba cansado)' : ay ? '(decisión del ayudante)' : '(cambio táctico)');
    }
  }

  private possession(min: number) {
    const rng = this.rng;
    const { H, A } = this;
    const setH = (H.ratings.scrum + H.ratings.line) / 2;
    const setA = (A.ratings.scrum + A.ratings.line) / 2;
    const homeBonus = this.input.neutral ? 0 : 0.01;
    const shareH = clamp(0.5 + (setH - setA) * 0.006 + (H.ratings.F - A.ratings.F) * 0.004 + homeBonus, 0.35, 0.65);
    const sigue = this.sigue;
    this.sigue = null;
    // El que maneja el partido hace correr el reloj: se va el tiempo y no pasa nada.
    for (const s of [H, A]) {
      const lento = this.efectoDe(s)?.lento;
      if (lento && rng.chance(lento)) {
        s.posesiones++;
        this.push(min, 'jugada', s, rng.pick([`⏱️ ${s.club.nombre} guarda la pelota en el ruck y corre el reloj.`, `⏱️ ${s.club.nombre} se toma todo el tiempo del mundo para armar el scrum.`, `⏱️ Fase corta tras fase corta: ${s.club.nombre} duerme el partido.`]));
        return;
      }
    }
    const sorteo = rng.chance(shareH) ? H : A;
    const att = sigue ? this.side(sigue.side) : sorteo;
    const def = this.other(att);
    att.posesiones++;

    // De dónde sale la pelota: formación fija o juego abierto (estadísticas).
    const sale = rng.weighted(['scrum', 'line', 'ruck'] as const, [0.24, 0.3, 0.46]);
    const origen = sigue?.origen ?? sale;
    const u = rng.next();
    // El que pateó al touch ganó metros para la jugada que sigue.
    const pCerca = this.metros === att.key ? 0.5 : this.metros === def.key ? 0.08 : 0.3;
    this.metros = null;
    const pel: Pelota = sigue ? { att, def, origen, cerca: sigue.cerca, propio: !!sigue.propio } : { att, def, origen, cerca: u < pCerca, propio: u > 0.8 };
    // La última pelota con el partido a tiro: se decide siempre.
    const falta = def.pts - att.pts;
    const ultima = !att.auto && this.t >= 77 && falta >= 0 && falta <= 7;
    pel.ultima = ultima;
    let tipo: SituacionTipo | null = null;
    if (origen === 'scrum') tipo = !att.auto ? 'scrum' : 'scrumDef';
    else if (origen === 'ruck') tipo = att.auto ? 'ruckDef' : pel.cerca || ultima ? 'ataque22' : pel.propio ? 'salida22' : 'juego';
    else {
      tipo = !att.auto ? 'lineJuego' : 'lineDef';
      // A veces, en vez del salto, te toca decidir cómo defender el maul que ya armaron.
      const arma = lineJuegoDe(att.tactics);
      if (!def.auto && rng.chance(arma === 'maul' ? 0.5 : arma === 'normal' ? 0.3 : 0)) {
        pel.line = this.tirarLine(att, def);
        tipo = pel.line.gano && pel.line.maul ? 'maulDef' : null;
      }
    }
    const mio = !att.auto ? att : !def.auto ? def : null;
    if (mio && tipo) {
      const cuando = mio.tactics.preguntar ?? 'importantes';
      // Bastantes: casi todo lo que pasa cerca de un ingoal y una parte de lo demás (unas 28 veces por partido con salidas y penales).
      const bastantes = pel.cerca ? (tipo === 'ruckDef' ? 0.5 : 1) : tipo === 'salida22' || (!att.auto && pel.propio) ? 0.5 : 0.1;
      const pregunta = cuando === 'nunca' ? false : cuando === 'todas' || ultima ? true : cuando === 'pocas' ? pel.cerca && rng.chance(0.5) : rng.chance(bastantes);
      if (pregunta) {
        this.pendiente = pel;
        this.pause = { kind: 'situacion', side: mio.key, tipo, cerca: pel.cerca, propio: pel.propio, ultima: ultima && tipo === 'ataque22', min };
        return;
      }
    }
    this.jugar(min, pel);
  }

  /** Se tira el line: quién lo gana y si se arma el maul. */
  private tirarLine(att: LiveSide, def: LiveSide) {
    const lj = lineJuegoDe(att.tactics);
    return { gano: this.rng.chance(this.chanceLine(att, def)), maul: lj === 'maul' || (lj === 'normal' && this.rng.chance(0.3)) };
  }

  private jugar(min: number, { att, def, origen, cerca, propio, line, ultima }: Pelota) {
    const rng = this.rng;
    const { H, A } = this;
    // Lo que suma (o resta) la jugada preparada en esta pelota.
    // Cerca del ingoal es más fácil llegar al try que desde lejos (en promedio da lo mismo que antes).
    let jt = 1;
    let jp = 1;
    const campo = cerca ? 1.5 : propio ? 0.4 : 0.94;
    const efA = this.efectoDe(att);
    const efD = this.efectoDe(def);
    for (const s of [att, def]) {
      const c = this.efectoDe(s)?.cansa;
      if (c) this.esfuerzo(s, c);
    }
    this.jugada = null;
    // true cuando la jugada ya terminó (penal, robo o formación perdida).
    let hecho = false;
    // Ganar la formación y patear: solo desde las 22 propias, salvo que lo pida el entrenador en el momento.
    const despeja = (x: string) => x === 'despejar' && !cerca && (propio || this.contar);
    if (origen === 'scrum') {
      const js = att.tactics.scrum ?? 'normal';
      const jd = def.tactics.scrumDef ?? SIT_DEFAULT.scrumDef;
      const d = att.ratings.scrum - def.ratings.scrum;
      if (js === 'empujar' || js === 'penal') this.esfuerzo(att, 0.3);
      if (jd !== 'bancar') this.esfuerzo(def, 0.3);
      // Forzar el penal: con mejor scrum lo cobran a favor; con peor, te lo cobran a vos.
      const apuro = js === 'rapida' || despeja(js) ? 0.5 : 1; // si sale rápido no hay tiempo para forzar nada
      const aFavor = (js === 'penal' ? clamp(0.17 + d * 0.014, 0.03, 0.42) * (jd === 'bancar' ? 0.8 : 1.1) : 0) + (jd === 'penal' ? clamp(0.08 + d * 0.012, 0.02, 0.3) * apuro : 0);
      const enContra = (js === 'penal' ? clamp(0.06 - d * 0.012, 0.01, 0.3) : 0) + (jd === 'penal' ? clamp(0.11 - d * 0.014, 0.02, 0.35) * apuro : 0);
      const x = rng.next();
      // Empujar rinde si tu scrum es mejor; si no, te pueden dar vuelta.
      const empuje = js === 'empujar' ? (d >= 0 ? 0.02 : -0.04) : js === 'rapida' ? -0.02 : 0;
      const contra = jd === 'empujar' ? (d < 0 ? -0.08 : 0.01) : 0;
      if (x < aFavor) {
        att.stats.scrumsG++;
        hecho = true;
        this.cobrarPenal(att, def, min, 'derrumbar el scrum', this.zonaAtaque(cerca, propio));
      } else if (x < aFavor + enContra) {
        att.stats.scrumsP++;
        def.stats.scrumsG++;
        hecho = true;
        this.cobrarPenal(def, att, min, 'derrumbar el scrum', cerca ? 'propias' : propio ? 'rival22' : 'mitad');
      } else if (rng.chance(clamp(0.88 + d * 0.012 + empuje + contra, 0.6, 0.98))) {
        att.stats.scrumsG++;
        jt = SCRUM_MOD[js].t;
        // Si el rival empujó y no pudo, sus forwards quedan atrapados en el scrum.
        if (jd === 'empujar') jt *= js === 'rapida' ? 1.08 : d < 0 ? 0.97 : 1.04;
        jp = js === 'empujar' && d >= 0 ? SCRUM_MOD[js].p : SCRUM_MOD[js].p > 1 ? 1 : SCRUM_MOD[js].p;
        this.jugada = js === 'normal' ? null : `scrum-${js}`;
        hecho = despeja(js) ? this.despejar(att, def, min, propio, 'Scrum ganado. ') : this.riesgo22(att, def, min, propio);
      } else {
        def.stats.scrumsG++;
        att.stats.scrumsP++;
        hecho = true;
        if (this.detailed && (this.contar || rng.chance(0.6))) this.push(min, 'jugada', def, jd === 'bancar' ? `${def.club.nombre} banca el scrum y la pelota queda del lado de ellos.` : `¡Empuja ${def.club.nombre} y da vuelta el scrum! Pelota robada.`);
      }
    } else if (origen === 'line') {
      const tiro = tiroDe(att.tactics);
      const lj = lineJuegoDe(att.tactics);
      const ld = def.tactics.lineDef ?? SIT_DEFAULT.lineDef;
      const torre = !line && ld === 'torre' && (this.elegida === 'lineDef' || rng.chance(CADA_TANTO));
      const { gano, maul } = line ?? this.tirarLine(att, def);
      if (torre) {
        hecho = true;
        this.cruzarTorre(att, def, min, cerca, propio);
      } else if (gano) {
        att.stats.linesG++;
        jt = maul ? TIRO_MOD[tiro].maul : TIRO_MOD[tiro].abierto;
        this.jugada = tiro === 'medio' ? null : `line-${tiro}`;
        if (despeja(lj)) hecho = this.despejar(att, def, min, propio, 'Line ganado. ', tiro);
        else if (this.riesgo22(att, def, min, propio)) hecho = true;
        else if (maul) {
          if (lj === 'maul') {
            jt *= 1.06;
            this.jugada = 'line-maul';
          }
          jt *= ld === 'maul' ? 0.84 : 1.05;
          const m = this.defenderMaul(att, def);
          jt *= m.t;
          if (m.penal) {
            hecho = true;
            this.cobrarPenal(att, def, min, 'derrumbar el maul', this.zonaAtaque(cerca, propio));
          } else if (m.texto && this.detailed && (this.contar || rng.chance(0.5))) this.push(min, 'jugada', def, m.texto);
        } else {
          // Esperaban el maul y la pelota salió por otro lado.
          if (ld === 'maul') jt *= 1.06;
          if (def.tactics.maulDef === 'meter') jt *= 1.03;
          if (lj === 'abrir') {
            jt *= 1.05;
            this.jugada = 'line-abrir';
          } else if (lj === 'jugada') {
            if (rng.chance(clamp(0.38 + (att.ratings.line - def.ratings.line) * 0.01 + (ld === 'maul' ? 0.1 : 0), 0.2, 0.65))) {
              jt *= 1.6;
              this.jugada = 'line-jugada';
            } else jt *= 0.82;
          }
        }
      } else {
        def.stats.linesG++;
        att.stats.linesP++;
        hecho = true;
        if (this.detailed && (this.contar || rng.chance(0.6))) this.push(min, 'jugada', def, ld !== 'maul' ? `¡Salta ${nm(this.bySlot(def, rng.pick([3, 4])))} y le roba el line a ${att.club.nombre}!` : `Line torcido de ${att.club.nombre}. La pelota es de ${def.club.nombre}.`);
      }
    } else {
      const rd = def.tactics.ruckDef ?? SIT_DEFAULT.ruckDef;
      const mete = rd === 'comprometer';
      const d = def.ratings.ruck - att.ratings.ruck;
      if (mete) this.esfuerzo(def, 0.25);
      if (rd === 'contra' && (this.elegida === 'ruckDef' || rng.chance(CADA_TANTO))) {
        hecho = true;
        this.contraRuck(att, def, min, cerca, propio);
      } else if (mete && rng.chance(clamp(0.06 - d * 0.003, 0.02, 0.12))) {
        hecho = true;
        this.cobrarPenal(att, def, min, 'entrar por el costado al ruck', this.zonaAtaque(cerca, propio));
      } else if (rng.chance(mete ? clamp(0.14 + d * 0.01, 0.04, 0.32) : clamp(0.05 + d * 0.003, 0.02, 0.1))) {
        def.stats.robos = (def.stats.robos ?? 0) + 1;
        hecho = true;
        const quien = nm(this.pickBy(def, { TER: 3, HOO: 1, SEG: 0.6, PIL: 0.5 }));
        if (this.detailed && (this.contar || rng.chance(0.7))) this.push(min, 'jugada', def, mete ? `${def.club.nombre} mete gente en el ruck y ${quien} roba la pelota.` : `${quien} se queda con la pelota en el piso. ¡Turnover de ${def.club.nombre}!`);
        // Con la defensa desarmada, a veces el robo termina en try.
        if (rng.chance(0.05)) this.scoreTry(def, att, min, 'contra');
      } else if (mete) {
        // Los que fueron al ruck no están parados en la línea.
        jt = att.tactics.ataque === 'abrir' ? 1.15 : 1.1;
      }
      if (!hecho) {
        const r = this.conLaPelota(att, def, min, cerca, propio, !!ultima);
        jt *= r.t;
        jp *= r.p;
        hecho = r.hecho;
      }
    }
    def.stats.tackles += rng.int(4, 9);
    if (rng.chance(0.35)) def.stats.tacklesErrados++;
    // Penales chicos que no terminan en patada a los palos (se patean al touch o se juegan rápido).
    if (rng.chance(0.22)) (rng.chance(0.5) ? att : def).stats.penales++;

    // Rosario y La Plata: más fuertes en casa (atacando y defendiendo) y un poco menos cuando viajan.
    const zona = this.input.neutral ? { casa: 0, viaje: 0 } : localiaDeZona(H.club, A.club);
    const suma = (x?: { side: SideKey; pts: number }) => (x ? (x.side === 'H' ? x.pts : -x.pts) : 0);
    const extra = zona.casa + zona.viaje + suma(this.input.aliento) + suma(this.input.hotel);
    const home = att === H ? (this.input.neutral ? 0 : TUNING.localia) + extra / 2 : -extra / 2;
    // En el último cuarto se nota quién deja todo: la actitud pesa más con el cansancio.
    const garra = (s: LiveSide) => (s.ratings.act - 66) * (this.t >= 60 ? 0.12 : 0.04);
    const diff = this.attackScore(att) - this.defenseScore(def) + home + att.form - def.form + att.talkForm - def.talkForm + garra(att) - garra(def) + cierre(att.club, this.t) - cierre(def.club, this.t);
    const am = ATAQUE_MOD[att.tactics.ataque];
    const pm = PIE_MOD[att.tactics.pie];
    const dm = DEF_MOD[def.tactics.defensa];
    // Con lluvia, abrir la pelota es una lotería; con los forwards se sufre menos.
    const lluvia = this.input.clima === 'lluvia' ? (att.tactics.ataque === 'abrir' ? 0.84 : att.tactics.ataque === 'forwards' ? 1.02 : 0.93) : 1;
    const pTry = TUNING.baseTry * Math.exp(diff * TUNING.kTry) * am.t * pm.t * dm.t * lluvia * jt * campo * (efA?.propio ?? 1) * (efD?.rival ?? 1);
    // Un pack descoordinado regala penales.
    const disciplina = clamp(1 + (att.ratings.coord - def.ratings.coord) * 0.01, 0.8, 1.25);
    const pPen = TUNING.basePen * Math.exp(diff * TUNING.kPen) * am.p * pm.p * dm.p * jp * (efA?.penales ?? 1) * disciplina * (this.input.arbitro?.pen ?? 1);
    const pDrop = TUNING.baseDrop * pm.d * (this.input.clima === 'viento' ? 0.5 : 1);
    const r = rng.next();

    if (hecho) {
      // La jugada ya terminó en la formación o en el ruck.
    } else if (r < pTry) {
      this.scoreTry(att, def, min);
    } else if (r < pTry + pPen) {
      this.cobrarPenal(att, def, min, rng.pick(FALTAS), this.zonaAtaque(cerca, propio));
    } else if (r < pTry + pPen + pDrop) {
      this.patearDrop(att, min, att.ratings.kickPct - 0.25);
    } else if (rng.chance(0.06)) {
      // El ataque comete un penal: cerca del ingoal rival es un alivio; en sus 22, un problema.
      this.cobrarPenal(def, att, min, rng.pick(['no soltar en el ruck', 'obstrucción', 'entrar por el costado al ruck']), cerca ? 'propias' : propio ? 'rival22' : 'mitad');
    } else if (this.detailed && (this.contar || rng.chance(0.42))) {
      this.push(min, 'jugada', att, this.contar ? this.quedoEnNada(att, def, origen) : this.flavor(att, def, origen));
    }

    // Tarjetas para el que defiende. Los indisciplinados (poca actitud) se hacen echar más.
    const indis = clamp(actitudMult(def.ratings.act, -0.02), 0.5, 1.6) * (this.input.clasico ? 1.3 : 1) * def.talkCards * (this.input.arbitro?.amarilla ?? 1);
    if (rng.chance(TUNING.amarilla * dm.y * indis)) {
      const slots = this.activeSlots(def);
      if (slots.length > 12) {
        const slot = rng.weighted(slots, slots.map((i) => (i < 8 ? 1.5 : 1) * Math.max(0.3, (110 - (def.xv[i]?.attrs.actitud ?? 66)) / 44)));
        this.amarilla(def, min, slot, rng.pick(FALTAS));
      }
    } else if (rng.chance(TUNING.roja * dm.y * indis)) {
      const slots = this.activeSlots(def);
      if (slots.length > 12) {
        const slot = rng.pick(slots);
        def.rojas.push(slot);
        def.stats.rojas++;
        def.ratings = this.computeRatings(def);
        this.push(min, 'roja', def, `🟥 ¡ROJA! ${full(def.xv[slot])} (${def.club.corto}) se va expulsado por un tackle peligroso. ${def.club.nombre} juega con uno menos hasta el final.`, { pid: def.xv[slot]?.id, slot });
        this.tarjeta(def);
        this.pedirPrimera(def, slot, min, true);
      }
    }
    // Lesiones.
    for (const s of [att, def]) if (rng.chance(TUNING.lesion * (1 - 0.15 * (s.club.staff?.medico ?? 0)) * (1 - EFECTO.clinicaLesion[nivelConvenio(s.club, 'clinica')]) * (1 - SANO.lesion[nivelKampa(s.club)]))) this.injure(s, min);
  }

  private amarilla(s: LiveSide, min: number, slot: number, motivo: string) {
    s.binned.push({ slot, until: this.t + 10 });
    s.amarillas++;
    s.ratings = this.computeRatings(s);
    this.push(min, 'amarilla', s, `🟨 Tarjeta amarilla para ${full(s.xv[slot])} (${s.club.corto}) por ${motivo}. Diez minutos afuera.`, { pid: s.xv[slot]?.id, slot });
    this.tarjeta(s);
    this.pedirPrimera(s, slot, min, false);
  }

  // ---------- Primera línea con tarjeta ----------

  /** Le sacaron tarjeta a un primera línea: entra otro de la primera y sale un compañero cualquiera. */
  private pedirPrimera(s: LiveSide, slot: number, min: number, roja: boolean) {
    if (slot > 2 || !s.xv[slot]) return;
    if (roja) this.expulsados.add(s.xv[slot]!.id);
    if (!this.primerasPara(s.key, slot).length) {
      this.push(min, 'cambio', s, `${s.club.nombre} no tiene otro primera línea para entrar: sigue con dos.`);
      return;
    }
    this.esperanCambio.push({ kind: 'primeraLinea', side: s.key, slot, pid: s.xv[slot]!.id, roja, min });
    if (s.auto) this.cambiarPrimera(s.key);
    else this.pedirCambio();
  }

  /** Los primeras líneas que pueden entrar con esa camiseta, primero los del banco. También puede volver uno que ya salió, si no fue por lesión ni por roja. */
  primerasPara(k: SideKey, slot: number): { p: Player; vuelve: boolean }[] {
    const s = this.side(k);
    const sirve = (p: Player) => familiarity(p, SHIRT_POS[slot]) >= 0.97;
    const volver = s.salieron
      .map((id) => this.input.players[id])
      .filter((p) => p && sirve(p) && !this.expulsados.has(p.id) && !this.lesionados.some((l) => l.playerId === p.id))
      .sort((a, b) => this.liveRating(b, slot) - this.liveRating(a, slot));
    return [...this.suplentesPara(k, slot).filter(sirve).map((p) => ({ p, vuelve: false })), ...volver.map((p) => ({ p, vuelve: true }))];
  }

  /** Los que pueden salir para que entre el primera línea: primero el tercera línea que menos rinde, como se hace siempre. */
  salenPorPrimera(k: SideKey): number[] {
    const s = this.side(k);
    const orden = (i: number) => (i >= 5 && i <= 7 ? 0 : i < 5 ? 1 : 2);
    return this.activeSlots(s)
      .filter((i) => i > 2 && !this.esperanCambio.some((l) => l.side === k && l.slot === i))
      .sort((a, b) => orden(a) - orden(b) || this.liveRating(s.xv[a]!, a) - this.liveRating(s.xv[b]!, b));
  }

  /** Hace el cambio por la tarjeta del primera línea. Sin elegir nada, decide el ayudante. Devuelve un error en palabras, o null. */
  cambiarPrimera(k: SideKey, entraId?: string, sale?: number): string | null {
    const s = this.side(k);
    const l = this.esperanCambio.find((x): x is TarjetaPendiente => x.kind === 'primeraLinea' && x.side === k);
    if (!l) return 'No hay ningún primera línea con tarjeta';
    const { slot, pid } = l;
    const entran = this.primerasPara(k, slot);
    const salen = this.salenPorPrimera(k);
    const e = entraId ? entran.find((x) => x.p.id === entraId) : entran[0];
    const q = sale ?? salen[0];
    if (entraId && !e) return 'Ese jugador no puede entrar en la primera línea';
    if (sale !== undefined && !salen.includes(sale)) return 'Ese jugador no puede salir';
    this.yaSalio(pid);
    if (!e || q === undefined) return null;
    const fuera = s.xv[slot]!;
    const compa = s.xv[q]!;
    if (e.vuelve) s.salieron = s.salieron.filter((id) => id !== e.p.id);
    else s.bench = s.bench.filter((b) => b.id !== e.p.id);
    s.xv[slot] = e.p;
    this.jugaron.add(e.p.id);
    if (l.roja) {
      s.rojas = s.rojas.map((i) => (i === slot ? q : i));
      s.xv[q] = null;
      s.salieron.push(fuera.id, compa.id);
    } else {
      if (e.vuelve) this.vueltos.add(e.p.id);
      s.binned = s.binned.map((b) => (b.slot === slot ? { slot: q, until: b.until, primera: { pid, slot } } : b));
    }
    this.push(this.min, 'cambio', s, `Cambio en ${s.club.corto}: ${e.vuelve ? 'vuelve' : 'entra'} ${full(e.p)} a la primera línea con la ${slot + 1} y sale ${full(compa)} ${l.roja ? 'hasta el final (por la roja)' : 'por diez minutos (por la amarilla)'}.`, { pid: e.p.id, slot, out: compa.id });
    s.ratings = this.computeRatings(s);
    return null;
  }

  /** El que entró por un primera línea amonestado deja la cancha: al banco, o con los que ya salieron si había vuelto. */
  private alBanco(s: LiveSide, p: Player) {
    if (this.vueltos.delete(p.id)) s.salieron.push(p.id);
    else {
      s.bench.push(p);
      s.bench.sort((a, b) => this.benchIndex(s.key, a.id) - this.benchIndex(s.key, b.id));
    }
  }

  /** Terminan las amarillas: vuelven los amonestados y se deshace el cambio de la primera línea. */
  private vuelven(s: LiveSide, hasta: number, min: number) {
    for (const b of s.binned.filter((x) => x.until <= hasta).sort((x, y) => x.until - y.until)) {
      s.binned = s.binned.filter((x) => x !== b);
      if (!b.primera) {
        this.push(min, 'jugada', s, `Vuelve a la cancha ${nm(s.xv[b.slot])} tras cumplir la amarilla.`);
        continue;
      }
      const { pid, slot } = b.primera;
      const p = this.input.players[pid];
      const compa = s.xv[b.slot];
      if (slot === null) {
        this.alBanco(s, p);
        this.push(min, 'jugada', s, `${nm(p)} cumplió la amarilla y va al banco. Vuelve ${nm(compa)}.`);
        continue;
      }
      const sub = s.xv[slot];
      s.xv[slot] = p;
      const roja = s.rojas.includes(slot);
      const otra = s.binned.find((x) => x.slot === slot && !x.primera);
      const misma = s.binned.find((x) => x.primera?.slot === slot);
      if (roja || otra) {
        // Al que había entrado también le sacaron tarjeta y no quedaba otro: el compañero sigue afuera por él.
        if (roja) {
          s.rojas = s.rojas.map((i) => (i === slot ? b.slot : i));
          s.xv[b.slot] = null;
          if (sub) s.salieron.push(sub.id);
          if (compa) s.salieron.push(compa.id);
        } else if (otra && sub) Object.assign(otra, { slot: b.slot, primera: { pid: sub.id, slot: null } });
        this.push(min, 'jugada', s, `Vuelve a la primera línea ${nm(p)} tras cumplir la amarilla.`);
        continue;
      }
      // Si el que había entrado también está cumpliendo una amarilla, cuando termine ya no tiene lugar.
      if (misma) misma.primera!.slot = null;
      if (sub) this.alBanco(s, sub);
      this.push(min, 'jugada', s, `Vuelve a la cancha ${nm(p)} tras cumplir la amarilla${compa ? `, y también ${nm(compa)}` : ''}.${sub ? ` Sale ${nm(sub)}.` : ''}`);
    }
  }
  /** Amarilla para un forward por una jugada que salió mal. */
  private amarillaForward(s: LiveSide, min: number, motivo: string, entre: number[]) {
    const slots = this.activeSlots(s);
    const cand = slots.filter((i) => entre.includes(i));
    if (slots.length > 12 && cand.length) this.amarilla(s, min, this.rng.pick(cand), motivo);
  }

  /** Cuánto mejor es el pack del que va a robar el ruck. */
  private difPacks(def: LiveSide, att: LiveSide) {
    return (def.ratings.F - att.ratings.F + def.ratings.ruck - att.ratings.ruck) / 2;
  }
  /** Chance de que el contra ruck salga bien: hace falta un pack bastante más fuerte. */
  chanceContraRuck(k: SideKey) {
    const s = this.side(k);
    return clamp(0.4 + this.difPacks(s, this.other(s)) * 0.03, 0.12, 0.82);
  }
  /** Chance de robar el line cruzando la torre. */
  chanceTorre(k: SideKey) {
    const s = this.side(k);
    return clamp(0.46 + (s.ratings.line - this.other(s).ratings.line) * 0.015, 0.15, 0.7);
  }

  /** Forzar contra ruck: pelota recuperada, penal a favor por retención o penal en contra. */
  private contraRuck(att: LiveSide, def: LiveSide, min: number, cerca: boolean, propio: boolean) {
    const rng = this.rng;
    this.esfuerzo(def, 0.4);
    const D = def.club.nombre;
    if (rng.chance(this.chanceContraRuck(def.key))) {
      def.stats.robos = (def.stats.robos ?? 0) + 1;
      this.salio = 'bien';
      if (rng.chance(0.6)) this.push(min, 'jugada', def, `¡Contra ruck de ${D}! El pack los pasa por arriba y ${nm(this.pickBy(def, { TER: 2, SEG: 1, HOO: 1, PIL: 0.6 }))} recupera la pelota.`);
      else {
        this.push(min, 'jugada', def, `¡Contra ruck de ${D}! ${nm(this.pickBy(att, { CEN: 1, WIN: 1, TER: 1 }))} queda enterrado y no suelta la pelota.`);
        this.cobrarPenal(def, att, min, 'retener la pelota', cerca ? 'propias' : propio ? 'rival22' : 'mitad');
      }
      return;
    }
    this.salio = 'mal';
    const van = ++this.contraRucks[def.key];
    this.push(min, 'jugada', att, `${D} va al contra ruck y entra por el costado: penal en contra${van > 1 ? `. Ya van ${van} y el árbitro avisa` : ''}.`);
    this.cobrarPenal(att, def, min, 'entrar por el costado al ruck', this.zonaAtaque(cerca, propio));
    if (rng.chance([0, 0, 0.3, 0.65][van] ?? 1)) {
      this.contraRucks[def.key] = 0;
      this.amarillaForward(def, min, van > 1 ? 'los penales acumulados en los rucks' : 'entrar por el costado al ruck', [0, 1, 2, 3, 4, 5, 6, 7]);
    }
  }

  /** Cruzar la torre en el line rival: o se la roban, o es penal (y a veces amarilla). */
  private cruzarTorre(att: LiveSide, def: LiveSide, min: number, cerca: boolean, propio: boolean) {
    const rng = this.rng;
    const quien = rng.pick([3, 4, 5]);
    if (rng.chance(this.chanceTorre(def.key))) {
      this.salio = 'bien';
      def.stats.linesG++;
      att.stats.linesP++;
      this.push(min, 'jugada', def, `¡${nm(this.bySlot(def, quien))} cruza la torre y le roba el line a ${att.club.nombre}!`);
      return;
    }
    this.salio = 'mal';
    this.push(min, 'jugada', att, `${nm(this.bySlot(def, quien))} cruza la torre y choca al saltador en el aire. Penal para ${att.club.nombre}.`);
    this.cobrarPenal(att, def, min, 'cruzar la torre en el line', this.zonaAtaque(cerca, propio));
    if (rng.chance(0.2)) this.amarillaForward(def, min, 'chocar al saltador en el aire', [quien]);
  }

  /** ¿Hay que patear una salida? Devuelve true si el partido para a preguntarte. */
  private reinicio(): boolean {
    const k = this.saque;
    this.saque = null;
    if (!k || this.t >= 78.5) return false;
    const s = this.side(k);
    const min = Math.max(1, this.min);
    const cuando = s.tactics.preguntar ?? 'importantes';
    // En una goleada hay una salida tras otra: ahí se usa la que dejaste elegida.
    const goleada = Math.abs(s.pts - this.other(s).pts) > 30;
    if (!s.auto && cuando !== 'nunca' && (cuando === 'todas' || (cuando === 'pocas' ? this.t >= 65 : !goleada))) {
      this.pause = { kind: 'salida', side: k, min };
      return true;
    }
    this.patearSalida(s, min);
    return false;
  }

  /** La salida: define quién juega la próxima pelota y dónde. */
  private patearSalida(s: LiveSide, min: number, eleccion?: JugadaSalida) {
    const rng = this.rng;
    const o = this.other(s);
    const S = s.club.nombre;
    const O = o.club.nombre;
    const k = nm(this.bySlot(s, 9) ?? this.bySlot(s, s.ratings.kickerSlot));
    const como = eleccion ?? s.tactics.salida ?? 'larga';
    const aire = (s.ratings.line - o.ratings.line) * 0.01;
    const pie = (s.ratings.kickPct - 0.75) * 0.5;
    const cae = this.input.clima === 'lluvia' ? 0.04 : 0;
    const x = rng.next();
    const va = (side: LiveSide, origen: Origen, cerca: boolean, propio = false) => { this.sigue = { side: side.key, origen, cerca, propio }; };
    const cuenta = (bien: boolean | null, side: LiveSide, texto: string) => {
      this.salio = bien === null ? null : bien ? 'bien' : 'mal';
      // Si no la decidiste vos, se cuenta solo lo que llama la atención.
      if (bien !== null || this.contar) this.push(min, 'jugada', side, texto);
    };
    if (como === 'corta') {
      const gana = clamp(0.3 + aire + cae, 0.15, 0.48);
      const falla = clamp(0.24 - pie, 0.12, 0.36);
      if (x < gana) {
        va(s, 'ruck', rng.chance(0.3));
        cuenta(true, s, `Salida corta de ${k}, ¡y la recupera ${nm(this.pickBy(s, { TER: 2, WIN: 1, SEG: 1 }))}! La pelota es de ${S}.`);
      } else if (x < gana + falla) {
        const line = rng.chance(0.35);
        va(o, line ? 'line' : 'scrum', false);
        cuenta(false, o, line ? `La salida corta de ${k} se va afuera antes de los 10 metros. Line para ${O} en mitad de cancha.` : `La salida corta de ${k} no llega a los 10 metros. Scrum para ${O} en mitad de cancha.`);
      } else {
        va(o, 'ruck', rng.chance(0.3));
        cuenta(false, o, `Salida corta de ${k}: la agarra ${O} cerca de mitad de cancha.`);
      }
    } else if (como === 'alta') {
      if (x < clamp(0.2 + aire * 1.4 + cae, 0.06, 0.45)) {
        va(s, 'ruck', rng.chance(0.35));
        cuenta(true, s, `Salida alta de ${k}, ¡la baja ${nm(this.pickBy(s, { SEG: 2, TER: 1, WIN: 1 }))} en el aire! Sigue ${S} con la pelota.`);
      } else {
        va(o, 'ruck', rng.chance(0.2));
        cuenta(null, s, `Salida alta de ${k}. La gana ${O} en el aire y arranca desde su campo.`);
      }
    } else {
      const cinco = clamp(0.07 + (o.ratings.kickPct - 0.75) * 0.2 - pie * 0.1, 0.03, 0.12);
      const knock = clamp(0.1 + pie * 0.2 + cae - (o.ratings.B - 70) * 0.001, 0.05, 0.2);
      if (x < cinco) {
        va(o, 'line', true);
        cuenta(false, o, `Salida larga de ${k}, y ${O} la devuelve con un 50/22: pica adentro y se va afuera. ¡Line de ellos en las 22 de ${S}!`);
      } else if (x < cinco + knock) {
        va(s, 'scrum', true);
        cuenta(true, s, `Salida larga de ${k}, ¡se le cae a ${nm(this.pickBy(o, { FUL: 2, WIN: 2, TER: 1 }))}! Scrum para ${S} en las 22 de ${O}.`);
      } else {
        // La mitad de las veces la devuelven con el pie y la pelota queda para cualquiera.
        if (rng.chance(0.5)) va(o, 'ruck', false, rng.chance(0.6));
        cuenta(null, s, `Salida larga de ${k}. ${O} la recibe y arma su juego tranquilo.`);
      }
    }
  }

  /** Bomba arriba. Siempre termina la jugada. */
  private bomba(att: LiveSide, def: LiveSide, min: number, propio: boolean): void {
    const rng = this.rng;
    const nueve = this.pateador(att.key, 'nueve');
    const k = nm(propio ? nueve.p : this.bySlot(att, 9));
    // Encerrado en sus 22, una mala patada se queda corta y es un regalo.
    if (propio && !rng.chance(nueve.chance)) {
      this.salio = 'mal';
      this.sigue = { side: def.key, origen: 'ruck', cerca: rng.chance(0.5) };
      this.push(min, 'jugada', def, `Le sale corta la bomba a ${k}: la agarra cómodo ${def.club.nombre} y ataca.`);
      return;
    }
    const d = (att.ratings.B - def.ratings.B) * 0.008;
    const cae = clamp(0.17 + d * 0.5 + (this.input.clima === 'lluvia' ? 0.06 : 0), 0.08, 0.3);
    const gana = clamp((propio ? 0.4 : 0.33) + d, 0.15, 0.55);
    const x = rng.next();
    if (x < gana) {
      this.salio = 'bien';
      this.push(min, 'jugada', att, `Bomba de ${k}, ¡la baja ${nm(this.pickBy(att, { WIN: 2, FUL: 1, CEN: 0.6 }))} entre dos y arranca!`);
      if (rng.chance(clamp((propio ? 0.1 : 0.14) + d, 0.04, 0.3))) this.scoreTry(att, def, min, 'contra');
      else this.sigue = { side: att.key, origen: 'ruck', cerca: rng.chance(propio ? 0.15 : 0.6) };
    } else if (x < gana + cae) {
      this.salio = 'bien';
      this.sigue = { side: att.key, origen: 'scrum', cerca: !propio && rng.chance(0.6) };
      this.push(min, 'jugada', att, `Bomba de ${k}, ¡y se le cae a ${nm(this.pickBy(def, { FUL: 3, WIN: 2 }))}! Knock-on: scrum para ${att.club.nombre}, más adelante.`);
    } else {
      this.salio = 'mal';
      this.push(min, 'jugada', def, `Bomba de ${k}. La agarra bien el fondo de ${def.club.nombre}.`);
    }
  }

  /** Patada al cajón del medio scrum para salir de las 22. Siempre termina la jugada. */
  private cajon(att: LiveSide, def: LiveSide, min: number): void {
    const rng = this.rng;
    const { p, chance } = this.pateador(att.key, 'nueve');
    const k = nm(p);
    const caso = !rng.chance(chance) ? 'mala' : rng.weighted(['sigue', 'buena', 'comun'] as const, [clamp(0.28 + (att.ratings.B - def.ratings.B) * 0.005, 0.12, 0.42), 0.36, 0.36]);
    if (caso === 'sigue') {
      this.salio = 'bien';
      this.sigue = { side: att.key, origen: 'ruck', cerca: rng.chance(0.2) };
      this.push(min, 'jugada', att, `Patada al cajón de ${k}, ¡llega ${nm(this.pickBy(att, { WIN: 3, CEN: 1 }))} y la recupera! ${att.club.nombre} avanza con la pelota.`);
    } else if (caso === 'buena') {
      this.salio = 'bien';
      this.sigue = { side: def.key, origen: 'line', cerca: false, propio: true };
      this.push(min, 'jugada', att, `¡Gran patada al cajón de ${k}! Se va afuera bien lejos: el line es de ${def.club.nombre}, pero en su campo.`);
    } else if (caso === 'comun') {
      this.metros = att.key;
      this.push(min, 'jugada', att, `Patada al cajón de ${k} y ${att.club.nombre} despeja el peligro.`);
    } else {
      this.salio = 'mal';
      this.sigue = { side: def.key, origen: 'line', cerca: true };
      this.push(min, 'jugada', def, `Le sale mal la patada al cajón a ${k}: se va afuera ahí nomás. Line de ${def.club.nombre} cerca del ingoal.`);
    }
  }

  /** Chance de meter el drop, para mostrarla antes de decidir. */
  chanceDrop(k: SideKey, cerca: boolean) {
    return clamp(this.side(k).ratings.kickPct - (cerca ? 0.24 : 0.42) - (this.input.clima === 'viento' ? 0.05 : 0), 0.08, 0.75);
  }

  private patearDrop(att: LiveSide, min: number, p: number) {
    const k = this.bySlot(att, 9) ?? this.bySlot(att, att.ratings.kickerSlot);
    if (this.rng.chance(p)) {
      att.pts += 3;
      this.huboTanto(att);
      this.credit(att, k, 0, 3);
      this.push(min, 'drop', att, `¡DROP de ${nm(k)}! Le pega de sobrepique y pasa entre los palos. ${this.marcador()}.`);
    } else if (this.detailed) this.push(min, 'jugada', att, `${nm(k)} intenta el drop pero se le va abierto.`);
  }

  /** Después de cada tanto saca el que lo recibió. */
  private huboTanto(att: LiveSide) {
    this.saque = this.other(att).key;
    this.sigue = null;
    this.metros = null;
  }

  /** Quién patea para salir y qué chance tiene de que le salga bien: al touch, el pateador; al cajón y la bomba, el medio scrum. */
  pateador(k: SideKey, como: 'touch' | 'nueve', tiro?: Tactics['line']): { p: Player | null; pie: number; chance: number } {
    const s = this.side(k);
    const p = (como === 'nueve' ? this.bySlot(s, 8) : null) ?? this.bySlot(s, s.ratings.kickerSlot) ?? this.bySlot(s, 9);
    const pie = p ? (p.attrs.precision * 0.6 + p.attrs.potencia * 0.4) * this.cond(p) : 35;
    const clima = (CLIMA_KICK[this.input.clima ?? 'nublado'] ?? 0) * 0.8;
    // Desde el fondo del line hay más lugar para patear cómodo; desde adelante, menos.
    const lugar = tiro === 'fondo' ? 0.06 : tiro === 'corto' ? -0.04 : 0;
    return { p, pie, chance: clamp(0.45 + (pie - 50) * 0.0125 + clima + lugar, 0.2, 0.95) };
  }

  /** Patear al touch para salir del apuro: si la patada es mala, le queda viva al rival. Siempre termina la jugada. */
  private despejar(att: LiveSide, def: LiveSide, min: number, propio: boolean, antes: string, tiro?: Tactics['line']): true {
    const rng = this.rng;
    const { p, pie, chance } = this.pateador(att.key, 'touch', tiro);
    const k = nm(p);
    this.jugada = null;
    if (!rng.chance(chance)) {
      this.salio = 'mal';
      this.sigue = { side: def.key, origen: 'ruck', cerca: rng.chance(propio ? 0.5 : 0.2) };
      this.push(min, 'jugada', def, `${antes}${k} no encuentra el touch: la pelota queda viva y la agarra ${nm(this.pickBy(def, { FUL: 2, WIN: 2 }))}. Ataca ${def.club.nombre}${this.sigue.cerca ? ', cerca del ingoal' : ''}.`);
    } else if (rng.chance(clamp(0.1 + (pie - 65) * 0.006, 0.03, 0.26))) {
      this.push(min, 'line', att, `${antes}¡Qué patada de ${k}! Pica en las 22 de ${def.club.nombre} y se va afuera: el line es para ${att.club.nombre}...`);
      if (rng.chance(clamp(0.32 + (att.ratings.F - def.ratings.F) * 0.012, 0.12, 0.6))) this.scoreTry(att, def, min, 'maul');
      else this.push(min, 'jugada', def, `${def.club.nombre} defiende el line cerca de su ingoal y se salva.`);
    } else {
      this.metros = att.key;
      this.salio = 'bien';
      this.push(min, 'jugada', att, `${antes}${k} encuentra el touch con una buena patada y ${att.club.nombre} ${propio ? 'sale de sus 22' : 'gana muchos metros'}.`);
    }
    return true;
  }

  /** Jugar desde las 22 propias siempre tiene su riesgo: a veces se pierde y es try del rival. */
  private riesgo22(att: LiveSide, def: LiveSide, min: number, propio: boolean, p = 0.045): boolean {
    if (!propio || !this.rng.chance(p)) return false;
    this.jugada = null;
    this.push(min, 'jugada', def, `¡${att.club.nombre} la pierde saliendo de sus 22! Queda servida para ${def.club.nombre}...`);
    this.scoreTry(def, att, min, 'pick');
    return true;
  }

  /** Qué hace el ataque con una pelota de ruck cerca del ingoal rival o encerrado en sus 22. */
  private conLaPelota(att: LiveSide, def: LiveSide, min: number, cerca: boolean, propio: boolean, ultima: boolean): { t: number; p: number; hecho: boolean } {
    const rng = this.rng;
    const a = att.ratings;
    const d = def.ratings;
    const D = def.club.nombre;
    const nada = { t: 1, p: 1, hecho: false };
    const fin = { t: 1, p: 1, hecho: true };
    if (propio && !(ultima && this.elegida === 'ataque22')) {
      const s = att.tactics.salida22 ?? SIT_DEFAULT.salida22;
      if (s === 'patear') {
        this.despejar(att, def, min, true, '');
        return fin;
      }
      if (s === 'alta') {
        this.bomba(att, def, min, true);
        return fin;
      }
      if (s === 'cajon') {
        this.cajon(att, def, min);
        return fin;
      }
      // Jugar desde el fondo siempre tiene su riesgo.
      if (this.riesgo22(att, def, min, true, s === 'jugar' ? clamp(0.09 - (a.B - d.B) * 0.003, 0.04, 0.16) : undefined)) return fin;
      if (s === 'jugar') {
        this.jugada = 'ruck-contra';
        return { t: 1.9, p: 1, hecho: false };
      }
      return nada;
    }
    // La última pelota te la pueden preguntar desde más lejos.
    if (!cerca && !(ultima && this.contar)) {
      const j = att.tactics.juego ?? SIT_DEFAULT.juego;
      if (j === 'bomba' && (this.elegida === 'juego' || rng.chance(CADA_TANTO))) {
        this.bomba(att, def, min, false);
        return fin;
      }
      if (j === 'pick') {
        this.jugada = 'ruck-pick';
        this.esfuerzo(att, 0.2);
        return { t: clamp(0.92 + (a.F - d.F) * 0.02, 0.7, 1.25), p: 1.2, hecho: false };
      }
      if (j === 'abrir') {
        this.jugada = 'ruck-abrir';
        return { t: clamp(1.04 + (a.B - d.B) * 0.02, 0.75, 1.3) * (this.input.clima === 'lluvia' ? 0.82 : 1), p: 0.88, hecho: false };
      }
      return nada;
    }
    const x = att.tactics.ataque22 ?? SIT_DEFAULT.ataque22;
    if (x === 'normal') return nada;
    if (x === 'pick') {
      this.jugada = 'ruck-pick';
      this.esfuerzo(att, 0.2);
      return { t: clamp(0.97 + (a.F - d.F) * 0.025, 0.7, 1.35), p: 1.25, hecho: false };
    }
    if (x === 'abrir') {
      this.jugada = 'ruck-abrir';
      return { t: clamp(1.06 + (a.B - d.B) * 0.025, 0.75, 1.45) * (this.input.clima === 'lluvia' ? 0.82 : 1), p: 0.85, hecho: false };
    }
    if (x === 'drop') {
      this.patearDrop(att, min, this.chanceDrop(att.key, cerca));
      return fin;
    }
    const k = nm(this.bySlot(att, 9) ?? this.bySlot(att, a.kickerSlot));
    if (rng.chance(clamp((cerca ? 0.25 : 0.12) + (a.B - d.B) * 0.008, 0.06, 0.42))) this.scoreTry(att, def, min, 'cruzada');
    else this.push(min, 'jugada', def, rng.pick([`Patada cruzada de ${k}... la agarra el fullback de ${D} y apoya en su ingoal.`, `Patada cruzada de ${k}: el wing llega tarde y la pelota se va afuera.`]));
    return fin;
  }

  /** Los forwards dejan un poco de energía de más. */
  private esfuerzo(s: LiveSide, n: number) {
    for (let i = 0; i < 8; i++) {
      const p = this.bySlot(s, i);
      if (p) this.energia.set(p.id, Math.max(5, (this.energia.get(p.id) ?? 100) - n * (i === 0 || i === 2 ? CANSANCIO_PILAR : 1)));
    }
  }

  private zonaAtaque(cerca?: boolean, propio = false): ZonaPenal {
    if (propio && !cerca) return this.rng.chance(0.5) ? 'propias' : 'mitad';
    if (cerca !== undefined) return cerca ? this.rng.weighted(['rival5', 'rival22'] as const, [0.4, 0.6]) : this.rng.weighted(['rival22', 'mitad'] as const, [0.45, 0.55]);
    return this.rng.weighted(['rival5', 'rival22', 'mitad'] as const, [0.15, 0.5, 0.35]);
  }

  /** Chance de ganar el line propio, según quién salta mejor y qué hace cada uno. */
  private chanceLine(att: LiveSide, def: LiveSide) {
    const lj = lineJuegoDe(att.tactics);
    const mod = LINE_MOD[tiroDe(att.tactics)].win + (lj === 'maul' ? LINE_MOD.maul.win : lj === 'jugada' ? -0.04 : lj === 'abrir' ? -0.01 : lj === 'despejar' ? 0.03 : 0);
    const rival = (def.tactics.lineDef ?? SIT_DEFAULT.lineDef) === 'maul' ? 0.05 : -0.02;
    return clamp(0.86 + (att.ratings.line - def.ratings.line) * 0.012 + mod + rival, 0.55, 0.98);
  }

  /** Cómo le va al que defiende un maul. */
  private defenderMaul(att: LiveSide, def: LiveSide): { t: number; penal?: boolean; texto?: string } {
    const md = def.tactics.maulDef ?? SIT_DEFAULT.maulDef;
    if (md === 'detener') return { t: 1 };
    if (md === 'meter') {
      this.esfuerzo(def, 0.5);
      return { t: 0.82, texto: `${def.club.nombre} mete gente en el maul y lo frena.` };
    }
    if (this.rng.chance(clamp(0.38 + (def.ratings.coord - att.ratings.coord) * 0.01 + (def.ratings.F - att.ratings.F) * 0.01, 0.15, 0.62))) return { t: 0.45, texto: `¡${def.club.nombre} desarma el maul! No pudieron avanzar.` };
    return this.rng.chance(0.38) ? { t: 1, penal: true } : { t: 1.08 };
  }

  /** La computadora (o el capitán) decide qué hacer con el penal. */
  aiPenalty(att: LiveSide, zona: ZonaPenal, dist: number): PenalOpcion {
    const rng = this.rng;
    const def = this.other(att);
    const behind = def.pts - att.pts;
    const late = this.t > 65;
    if (zona === 'propias') return rng.chance(late && behind > 0 ? 0.5 : 0.08) ? 'jugar' : 'line';
    if (late && behind > 0 && behind <= 3) return 'palos';
    const pack = (att.ratings.line + att.ratings.F) - (def.ratings.line + def.ratings.F);
    const pLine = clamp(0.18 + (dist >= 40 ? 0.2 : 0) + pack * 0.01 + (att.tactics.ataque === 'forwards' ? 0.1 : 0), 0.05, 0.7);
    if (!(late && behind >= 4) && !rng.chance(pLine)) return 'palos';
    // Va por el try: con mejor scrum que line, a veces pide scrum.
    const ds = att.ratings.scrum - def.ratings.scrum;
    if (ds > 2 && ds > att.ratings.line - def.ratings.line && rng.chance(0.5)) return 'scrum';
    return rng.chance(att.tactics.ataque === 'abrir' ? 0.2 : 0.08) ? 'jugar' : 'line';
  }

  /** Chance (0 a 1) de que salga bien: los 3 puntos si es a los palos, el try en las demás. */
  chancePenal(k: SideKey, choice: PenalOpcion, zona: ZonaPenal, dist: number, tiro?: Tactics['line'], rapido = false): number {
    const s = this.side(k);
    const c = this.partesPenal(tiro ? { ...s, tactics: { ...s.tactics, lineJuego: lineJuegoDe(s.tactics), line: tiro } } : s, choice, zona, dist);
    return this.conRapido(c.gana * c.exito, choice, zona, rapido);
  }

  private conRapido(chance: number, choice: PenalOpcion, zona: ZonaPenal, rapido: boolean) {
    return rapido && choice === 'jugar' && hayRapido(zona) ? Math.min(0.95, chance * BONUS_RAPIDO) : chance;
  }

  /** En el line de un penal: ¿la abren o arman el maul? */
  private abreLine(att: LiveSide) {
    const lj = lineJuegoDe(att.tactics);
    return lj === 'abrir' || lj === 'jugada' || (lj !== 'maul' && tiroDe(att.tactics) === 'fondo');
  }

  private partesPenal(att: LiveSide, choice: PenalOpcion, zona: ZonaPenal, dist: number): { gana: number; exito: number } {
    const def = att.key === 'H' ? this.A : this.H;
    const a = att.ratings;
    const d = def.ratings;
    if (choice === 'palos') return { gana: 1, exito: clamp(a.kickPct + (35 - dist) * 0.008 - Math.max(0, dist - 45) * 0.01, 0.15, 0.97) };
    const peso = PENAL_PESO[zona];
    const base = PENAL_TRY[choice][zona];
    const ds = a.scrum - d.scrum;
    if (choice === 'scrum') {
      const jd = def.tactics.scrumDef ?? SIT_DEFAULT.scrumDef;
      return { gana: clamp(0.92 + ds * 0.01 - (jd !== 'bancar' && ds < 0 ? 0.05 : 0), 0.6, 0.98), exito: clamp(base + peso * (ds * 0.012 + (a.F - d.F) * 0.006 + (att.tactics.scrum === 'octavo' ? 0.03 : 0)), 0.02, 0.7) };
    }
    if (choice === 'jugar') return { gana: 0.9, exito: clamp(base + peso * ((a.F - d.F) * 0.006 + (a.B - d.B) * 0.006), 0.02, 0.65) };
    const lj = lineJuegoDe(att.tactics);
    const espera = def.tactics.lineDef === 'maul';
    const md = def.tactics.maulDef ?? SIT_DEFAULT.maulDef;
    const empuje = (a.F - d.F) * 0.012 + ds * 0.006;
    const maul = (att.tactics.ataque === 'forwards' ? 0.05 : 0) + (lj === 'maul' ? 0.08 : 0) - (espera ? 0.05 : 0) - (md === 'detener' ? 0 : 0.04);
    const abierto = (a.B - d.B) * 0.008 + (espera ? 0.05 : 0) + (md === 'meter' ? 0.03 : 0) + (lj === 'jugada' ? 0.03 : 0);
    return { gana: this.chanceLine(att, def), exito: clamp((base + peso * (this.abreLine(att) ? abierto : empuje + maul)) * (this.abreLine(att) ? TIRO_MOD[tiroDe(att.tactics)].abierto : TIRO_MOD[tiroDe(att.tactics)].maul), 0.02, 0.7) };
  }

  /** Penal para `fav`: lo decide el entrenador, lo que dejó elegido o el capitán. */
  private cobrarPenal(fav: LiveSide, contra: LiveSide, min: number, falta: string, zona: ZonaPenal) {
    contra.stats.penales++;
    const dist = this.rng.int(...PENAL_DIST[zona]);
    const plan = fav.tactics.penales?.[zona] ?? 'preguntar';
    if (plan !== 'preguntar') this.resolvePenalty(fav, contra, min, zona, dist, falta, plan);
    else if (!fav.auto) this.pause = { kind: 'penal', side: fav.key, zona, dist, min, falta };
    else this.resolvePenalty(fav, contra, min, zona, dist, falta, this.aiPenalty(fav, zona, dist));
  }

  private resolvePenalty(att: LiveSide, def: LiveSide, min: number, zona: ZonaPenal, dist: number, falta: string, pedido: PenalOpcion, rapido = false) {
    const rng = this.rng;
    this.jugada = null;
    // Desde las 22 propias no hay quien llegue a los palos.
    const choice = zona === 'propias' && pedido === 'palos' ? 'line' : pedido;
    const { gana, exito } = this.partesPenal(att, choice, zona, dist);
    const A = att.club.nombre;
    const D = def.club.nombre;
    const penal = `Penal para ${A} por ${falta}`;
    if (choice === 'palos') {
      const kicker = this.bySlot(att, att.ratings.kickerSlot) ?? this.bySlot(att, 9);
      if (rng.chance(exito)) {
        att.pts += 3;
        this.huboTanto(att);
        this.credit(att, kicker, 0, 3);
        this.push(min, 'penal', att, `${penal} de ${D}. ${nm(kicker)} apunta a los palos desde ${dist} metros... ¡adentro! ${this.marcador()}.`);
      } else {
        this.push(min, 'penalErrado', att, `${penal}. ${nm(kicker)} le pega desde ${dist} metros pero se va afuera.`);
      }
      return;
    }
    const lejos = zona === 'propias';
    // 'line' se dibuja cerca del ingoal rival; lejos de ahí es una jugada más.
    const kind: EventKind = zona === 'rival22' || zona === 'rival5' ? 'line' : 'jugada';
    if (choice === 'line') {
      const lugar = lejos ? 'en mitad de cancha' : zona === 'mitad' ? 'en las 22' : 'en las 5 yardas';
      if (!rng.chance(gana)) {
        att.stats.linesP++;
        def.stats.linesG++;
        this.push(min, kind, att, `${penal}: patean al line. Pero ${D} roba el line ${lugar}${lejos ? '' : ' y se salva'}.`);
        return;
      }
      att.stats.linesG++;
      const lj = lineJuegoDe(att.tactics);
      const abre = this.abreLine(att);
      if (rng.chance(exito)) {
        this.push(min, kind, att, `${penal}: ¡patean al line! Line ${lugar}, lo gana ${A} y ${lj === 'jugada' ? 'sale la jugada ensayada...' : abre ? 'la abren para los backs...' : 'arman el maul...'}`);
        this.scoreTry(att, def, min, abre ? 'backs' : 'maul');
      } else if (lejos) this.push(min, kind, att, `${penal} en sus 22: patean al touch, ganan el line ${lugar} y salen del apuro.`);
      else {
        this.push(min, kind, att, `${penal}: ¡patean al line! Line ${lugar}, lo gana ${A} y ${abre ? 'la abren...' : 'arman el maul...'}`);
        this.push(min, 'jugada', def, abre ? `¡Aguanta ${D}! Tacklean a todos y la pelota queda retenida.` : def.tactics.maulDef === 'desarmar' ? `¡${D} desarma el maul y se salva!` : `¡Aguanta ${D}! Frenan el maul y la pelota queda retenida.`);
      }
      return;
    }
    if (choice === 'scrum') {
      if (!rng.chance(gana)) {
        att.stats.scrumsP++;
        def.stats.scrumsG++;
        this.push(min, kind, att, `${penal}: piden scrum. ¡Pero ${D} lo da vuelta y se queda con la pelota!`);
        return;
      }
      att.stats.scrumsG++;
      if (rng.chance(exito)) {
        this.push(min, kind, att, `${penal}: ¡piden scrum! Empuja el pack de ${A} y sale la pelota...`);
        this.scoreTry(att, def, min, rng.chance(0.55) ? 'pick' : 'backs');
      } else this.push(min, kind, att, `${penal}: piden scrum y lo ganan, pero ${lejos ? 'terminan pateando para salir.' : `${D} defiende bien y no pasa nada.`}`);
      return;
    }
    const nueve = nm(this.bySlot(att, 8));
    if (rng.chance(this.conRapido(gana * exito, choice, zona, rapido))) {
      this.push(min, kind, att, rapido ? `${penal}: ¡${nueve} la juega al toque y ${D} ni se acomodó!` : `${penal}: ¡${nueve} la juega rápido y agarra mal parado a ${D}!`);
      this.scoreTry(att, def, min, lejos ? 'contra' : zona === 'rival5' ? 'pick' : 'backs');
    } else if (lejos && rng.chance(0.06)) {
      this.push(min, kind, att, `${penal} en sus 22: ${nueve} la juega rápido, pero la pierden cerca de su ingoal...`);
      this.scoreTry(def, att, min, 'pick');
    } else this.push(min, kind, att, `${penal}: ${nueve} la juega rápido, pero ${D} llega a tiempo y lo frena.`);
  }

  private scoreTry(att: LiveSide, def: LiveSide, min: number, forced?: 'maul' | 'pick' | 'backs' | 'contra' | 'cruzada') {
    const rng = this.rng;
    // Si la jugada la eligió el entrenador en el momento, el try es de esa jugada.
    const sale = (w: number) => (this.contar && w > 1 ? w * 8 : w);
    const metodo =
      forced ??
      rng.weighted(
        ['maul', 'pick', 'backs', 'contra', 'intercepcion'] as const,
        (att.tactics.ataque === 'forwards' ? [3, 2.4, 2, 0.8, 0.15] : att.tactics.ataque === 'abrir' ? [1, 1, 4, 1.5, 0.2] : [2, 2, 3, 1, 0.2]).map((w, i) =>
          (this.input.clima === 'lluvia' && (i === 2 || i === 3) ? w * 0.6 : w) *
          // La jugada preparada empuja hacia un tipo de try.
          sale(this.jugada === 'line-maul' && i === 0 ? 3 : this.jugada === 'scrum-octavo' && i === 1 ? 3 : this.jugada === 'ruck-pick' && i === 1 ? 5 : this.jugada === 'ruck-abrir' && i === 2 ? 4 : this.jugada === 'ruck-contra' && i === 3 ? 9 : (this.jugada === 'line-fondo' || this.jugada === 'line-abrir' || this.jugada === 'scrum-rapida') && i === 2 ? 2.5 : 1),
        ),
      );
    let scorer: Player | null;
    let text: string;
    switch (metodo) {
      case 'maul':
        scorer = rng.chance(0.6) ? this.bySlot(att, 1) ?? this.pickBy(att, { HOO: 1, TER: 1 }) : this.pickBy(att, { TER: 1, SEG: 0.6 });
        text = rng.pick([
          `Line en las 5 yardas, se arma el maul y empuja todo el pack de ${att.club.nombre}. Apoya ${full(scorer)}.`,
          `Maul imparable desde el line. ${full(scorer)} sale del fondo y apoya en el ingoal.`,
        ]);
        break;
      case 'pick':
        scorer = this.pickBy(att, { PIL: 0.6, HOO: 0.7, SEG: 0.9, TER: 1.6 });
        text = rng.pick([
          `Fase tras fase pegados al ruck, hasta que ${full(scorer)} se tira de cabeza y apoya.`,
          `Pick and go de los forwards de ${att.club.nombre}. ${full(scorer)} se zambulle y es try.`,
        ]);
        break;
      case 'backs':
        att.stats.quiebres++;
        scorer = this.pickBy(att, { WIN: 2.2, CEN: 1.4, FUL: 0.8, APE: 0.35, MSC: 0.3, TER: 0.15 });
        text = rng.pick([
          `Pelota rápida de ${nm(this.bySlot(att, 8))}, ${nm(this.bySlot(att, 9))} abre la línea y ${full(scorer)} entra por el hueco.`,
          `Gran quiebre del centro, descarga en la cara del tackle y ${full(scorer)} apoya debajo de los palos.`,
          `Jugada de backs ensayada. La pelota llega a la punta y ${full(scorer)} la apoya en el rincón.`,
        ]);
        break;
      case 'contra':
        att.stats.quiebres++;
        scorer = this.pickBy(att, { FUL: 2, WIN: 2, CEN: 0.8 });
        text = rng.pick([
          `Contraataque desde su propio campo: ${full(scorer)} esquiva dos tackles y corre 60 metros hasta el ingoal.`,
          `Patada larga mal resuelta por la defensa, ${full(scorer)} la levanta y se va solo.`,
        ]);
        break;
      case 'cruzada':
        scorer = this.pickBy(att, { WIN: 3, FUL: 1, CEN: 0.3 });
        text = `¡Patada cruzada al rincón! ${full(scorer)} la agarra en el aire, le gana a su marca y apoya.`;
        break;
      default:
        scorer = this.pickBy(att, { CEN: 1.5, WIN: 1.2, APE: 0.6, FUL: 0.6 });
        text = `¡Intercepción! ${full(scorer)} le roba un pase a ${def.club.nombre} y corre hasta el ingoal.`;
    }
    // A veces lo revisa el TMO.
    if (this.detailed && rng.chance(TUNING.tmo)) {
      if (rng.chance(0.22)) {
        this.push(min, 'tmo', att, `📺 TMO: ${full(scorer)} apoya en el ingoal de ${def.club.nombre}... el árbitro lo manda a revisar. ¡No es try! Hubo un knock-on antes.`);
        return;
      }
      this.push(min, 'tmo', att, `📺 El árbitro pide el TMO para ver el apoyo de ${nm(scorer)}... ¡Try confirmado!`);
    }
    att.pts += 5;
    this.huboTanto(att);
    att.tries++;
    this.credit(att, scorer, 1, 5);
    const JUGADA_TXT: Record<string, string> = {
      'line-maul': 'Salió la jugada preparada: line para armar el maul.',
      'line-fondo': 'Salió la jugada preparada: line atrás para los backs.',
      'line-abrir': 'Ganaron el line y la abrieron, como estaba preparado.',
      'line-jugada': '¡Salió la jugada de line ensayada en la semana!',
      'line-corto': 'La tiraron adelante y a jugar.',
      'scrum-octavo': 'Salió la jugada del 8 desde el scrum.',
      'scrum-rapida': 'Scrum rápido y pelota limpia para los backs, como estaba preparado.',
      'scrum-empujar': 'El scrum empujó y dejó la pelota servida.',
    };
    // Un try de maul no cuenta que la abrieron.
    const coincide = metodo !== 'maul' || !['line-abrir', 'line-fondo', 'line-jugada'].includes(this.jugada ?? '');
    const extra = coincide && this.jugada && JUGADA_TXT[this.jugada] ? ` ${JUGADA_TXT[this.jugada]}` : '';
    this.jugada = null;
    this.push(min, 'try', att, `🏉 ¡TRY de ${att.club.nombre}! ${text}${extra} ${this.marcador()}.`, scorer ? { pid: scorer.id } : undefined);
    const kicker = this.bySlot(att, att.ratings.kickerSlot) ?? this.bySlot(att, 9);
    const angle = metodo === 'backs' || metodo === 'maul' ? rng.next() * 0.25 - 0.17 : rng.next() * 0.2 - 0.08;
    if (rng.chance(clamp(att.ratings.kickPct - 0.04 + angle, 0.25, 0.97))) {
      att.pts += 2;
      this.credit(att, kicker, 0, 2);
      this.push(min, 'conversion', att, `${nm(kicker)} convierte. ${this.marcador()}.`);
    } else {
      this.push(min, 'conversionErrada', att, rng.pick([
        `${nm(kicker)} erra la conversión, pega en el palo.`,
        `La conversión de ${nm(kicker)} se va desviada.`,
        `Patada difícil desde la punta y ${nm(kicker)} no la puede meter.`,
      ]));
    }
  }

  private injure(s: LiveSide, min: number) {
    const rng = this.rng;
    const slots = this.activeSlots(s).filter((i) => !this.esperanCambio.some((l) => l.pid === s.xv[i]!.id));
    if (!slots.length) return;
    // Los que están fundidos se rompen más.
    const slot = rng.weighted(slots, slots.map((i) => 1 + (100 - (this.energia.get(s.xv[i]!.id) ?? 100)) / 50));
    const p = s.xv[slot]!;
    let semanas = rng.weighted([1, 2, 3, 4, 6, 10], [40, 25, 15, 10, 7, 3]);
    // Un buen médico acorta las lesiones.
    if ((s.club.staff?.medico ?? 0) >= 2 && semanas > 1) semanas--;
    if (this.input.amistoso) semanas = Math.ceil(semanas / 2);
    const tipo = lesionNombre(semanas, `${p.id}${min}`);
    this.lesionados.push({ playerId: p.id, semanas, tipo });
    this.push(min, 'lesion', s, `🚑 Se lesiona ${full(p)} (${s.club.corto}) y pide el cambio. ${tipo}: se pierde ${semanas === 1 ? 'la próxima fecha' : `${semanas} fechas`}.`, { pid: p.id, slot });
    if (s.auto) this.reemplazarLesionado(s, slot);
    else {
      this.esperanCambio.push({ kind: 'lesion', side: s.key, slot, pid: p.id, semanas, tipo, min });
      this.pedirCambio();
    }
  }

  /** Para el partido para que elijas quién entra por el lesionado. */
  private pedirCambio(): boolean {
    if (this.pause || !this.esperanCambio.length) return false;
    this.pause = this.esperanCambio[0];
    return true;
  }

  /** Salió un jugador: si era el lesionado que pedía el cambio, ya está resuelto. */
  private yaSalio(id: string) {
    this.esperanCambio = this.esperanCambio.filter((l) => l.pid !== id);
    if ((this.pause?.kind === 'lesion' || this.pause?.kind === 'primeraLinea') && this.pause.pid === id) this.pause = null;
  }

  /** Los suplentes que pueden entrar con esa camiseta, del que más rinde ahí al que menos. */
  suplentesPara(k: SideKey, slot: number): Player[] {
    return this.side(k).bench.filter((b) => !this.noLlego(b)).sort((a, b) => this.liveRating(b, slot) - this.liveRating(a, slot));
  }

  /** Entra el mejor suplente para esa camiseta; si no queda ninguno, se juega con uno menos. */
  private reemplazarLesionado(s: LiveSide, slot: number) {
    const p = s.xv[slot];
    if (!p) return;
    const mejor = this.suplentesPara(s.key, slot)[0];
    if (mejor) this.substitute(s.key, slot, mejor.id, '(por lesión)');
    else {
      s.salieron.push(p.id);
      s.xv[slot] = null;
      this.yaSalio(p.id);
      this.push(this.min, 'jugada', s, `No quedan suplentes: ${s.club.nombre} sigue con ${this.activeSlots(s).length}.`);
    }
    s.ratings = this.computeRatings(s);
  }

  private finish() {
    this.t = 80;
    this.finished = true;
    this.push(80, 'final', null, `¡Final del partido! ${this.marcador()}.`);
  }

  /** Figura del partido: puntos, rendimiento y un poco de suerte. */
  private mvp(): string | undefined {
    const winner = this.H.pts === this.A.pts ? null : this.H.pts > this.A.pts ? 'H' : 'A';
    let best: string | undefined;
    let bestS = -Infinity;
    for (const s of [this.H, this.A]) {
      for (const p of [...s.xv, ...s.bench, ...s.salieron.map((id) => this.input.players[id])]) {
        if (!p || !this.jugaron.has(p.id)) continue;
        const sc = this.scorers.get(p.id);
        const mins = this.mins.get(p.id) ?? 0;
        const score = (sc?.puntos ?? 0) * 0.6 + (sc?.tries ?? 0) * 3 + (ratingAs(p.attrs, p.pos) - 60) * 0.25 + mins / 20 + (winner === s.key ? 4 : 0) + this.rng.normal(0, 2.5);
        if (score > bestS) {
          bestS = score;
          best = p.id;
        }
      }
    }
    return best;
  }

  result(): MatchResult {
    if (!this.finished) this.runToEnd();
    const totalPos = this.H.posesiones + this.A.posesiones || 1;
    const minutos: Record<string, number> = {};
    for (const [id, m] of this.mins) minutos[id] = Math.round(m);
    return {
      ptsH: this.H.pts,
      ptsA: this.A.pts,
      triesH: this.H.tries,
      triesA: this.A.tries,
      posesionH: Math.round((this.H.posesiones / totalPos) * 100),
      amarillasH: this.H.amarillas,
      amarillasA: this.A.amarillas,
      scorers: [...this.scorers.values()],
      lesionados: this.lesionados,
      jugaron: [...this.jugaron],
      events: this.detailed ? this.events : undefined,
      formaciones: this.detailed ? this.formaciones : undefined,
      stats: this.detailed ? { H: this.H.stats, A: this.A.stats } : undefined,
      mvp: this.detailed ? this.mvp() : undefined,
      minutos,
    };
  }

  /** La pelota que decidió el entrenador no terminó en puntos: igual se cuenta. */
  private quedoEnNada(att: LiveSide, def: LiveSide, origen: Origen): string {
    const A = att.club.nombre;
    const D = def.club.nombre;
    if (origen === 'scrum') return this.rng.pick([`${A} gana el scrum y juega, pero la defensa de ${D} aguanta.`, `Sale la pelota del scrum, ${A} avanza unos metros y ${D} lo frena.`]);
    if (origen === 'line') return this.rng.pick([`${A} gana el line y ataca, pero ${D} defiende bien.`, `Line ganado por ${A}. Avanzan unos metros hasta que ${D} los para.`]);
    return this.rng.pick([`${A} sigue con la pelota varias fases, pero ${D} no afloja.`, `${A} saca la pelota del ruck y ${D} tacklea todo lo que pasa.`]);
  }

  private flavor(att: LiveSide, def: LiveSide, origen: 'scrum' | 'line' | 'ruck'): string {
    const rng = this.rng;
    const b = (s: LiveSide, i: number) => nm(this.bySlot(s, i));
    const scrum = [
      () => `Scrum en mitad de cancha. Empuja fuerte el pack de ${att.club.nombre} y sale la pelota limpia para ${b(att, 8)}.`,
      () => `Scrum firme de ${att.club.nombre}: ${b(att, 7)} controla la pelota atrás y juegan.`,
      () => `Scrum torcido, lo vuelven a armar. Al final sale para ${att.club.nombre}.`,
    ];
    const line = [
      () => `Line de ${att.club.nombre} en campo rival. Salta ${b(att, rng.pick([3, 4]))} y la gana.`,
      () => `Line limpio de ${att.club.nombre}, pero ${def.club.nombre} sube rápido y no los deja avanzar.`,
      () => `${b(att, 1)} la tira justa y ${att.club.nombre} juega desde el line.`,
    ];
    const ruck = [
      () => `Gran tackle de ${nm(this.pickBy(def, { TER: 2, CEN: 1.5, SEG: 1 }))} que frena en seco el avance.`,
      () => `${b(att, att.ratings.kickerSlot)} patea largo buscando la espalda de la defensa. Gana 40 metros.`,
      () => `Knock-on de ${nm(this.pickBy(att, { CEN: 1, WIN: 1, TER: 1 }))}. Scrum para ${def.club.nombre}.`,
      () => `Ruck ganado por ${att.club.nombre}, varias fases pero la defensa de ${def.club.nombre} aguanta bien.`,
      () => `Pase forward en el ataque de ${att.club.nombre}. Se pierde una buena chance.`,
      () => `Corrida de ${nm(this.pickBy(att, { WIN: 2, FUL: 1.5, CEN: 1 }))} por la punta, lo sacan afuera cerca del ingoal.`,
      () => `${b(att, 8)} sale rápido del ruck pero lo agarran. Pelota retenida.`,
    ];
    return rng.pick(origen === 'scrum' ? scrum : origen === 'line' ? line : ruck)();
  }
}

/** Simula un partido entero sin pausas (la computadora maneja a los dos). */
export function simulateMatch(input: MatchInput, rng: Rng): MatchResult {
  const m = new LiveMatch({ ...input, interactive: undefined }, rng);
  m.runToEnd();
  return m.result();
}

export const FALTAS = [
  'off-side', 'no soltar en el ruck', 'tackle alto', 'entrar por el costado al ruck', 'derrumbar el maul',
  'derrumbar el scrum', 'no rolar después del tackle', 'obstrucción',
];

export const isForwardSlot = (i: number) => isForward(SHIRT_POS[i]);

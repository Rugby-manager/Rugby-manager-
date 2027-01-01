// Fichar en un club amateur (Luca): la plata es poca, así que a los jugadores se los convence con
// trabajo, departamento, facultad o una marca que los vista. Cada club tiene sus contactos y cada jugador busca algo distinto.
import { atractivoClub } from './prestigio';
import { categoria } from './regional';
import { fechasRestantes, costoDiv, nivelInst } from './club';
import { CLINICA_PAGA, EFECTO, clinicaSponsor, LAS_INMOBILIARIAS, INMOBILIARIAS, convenceDepto, descuentoDeptos, estrellasDeptos, nivelConvenio, nivelInmobiliaria, saludGratis } from './convenios';
import { clamp } from './rng';
import { overall, wageFor } from './players';
import type { Beneficios, BenKey, Club, GameState, InstContacto, Player } from './types';

export const BEN_KEYS: BenKey[] = ['trabajo', 'depto', 'facultad', 'marca', 'salud'];

export const BEN: Record<BenKey, { icono: string; nombre: string; niveles: [string, string, string]; costo: [number, number, number] }> = {
  // Al club no le cuesta plata: son contactos, y por eso hay pocos lugares.
  trabajo: { icono: '💼', nombre: 'Trabajo', niveles: ['Medio turno', 'Buen puesto', 'Puesto top'], costo: [0, 0, 0] },
  depto: { icono: '🏠', nombre: 'Departamento', niveles: ['Compartido', 'Un ambiente', 'Dos ambientes'], costo: [1_500_000, 3_000_000, 6_000_000] },
  facultad: { icono: '🎓', nombre: 'Facultad', niveles: ['Media beca', 'Beca completa', 'Beca y tutor'], costo: [1_000_000, 2_000_000, 4_000_000] },
  marca: { icono: '👕', nombre: 'Marca de ropa', niveles: ['Ropa y botines', 'Contrato de un año', 'Cara de la marca'], costo: [0, 0, 0] },
  // Gratis si un sponsor del club es una obra social.
  salud: { icono: '🩺', nombre: 'Obra social', niveles: ['Básica', 'Completa', 'Para la familia'], costo: [400_000, 800_000, 1_500_000] },
};

const TRABAJOS: [string[], string[], string[]] = [
  ['un call center', 'un local de ropa', 'un gimnasio', 'una cafetería', 'el depósito de un supermercado', 'la administración del club'],
  ['una inmobiliaria', 'un banco', 'una aseguradora', 'una concesionaria', 'una empresa de logística', 'una constructora'],
  ['una financiera', 'un estudio de abogados', 'una consultora', 'una empresa de tecnología', 'una exportadora de granos', 'un laboratorio'],
];
// Marcas inventadas.
const MARCAS = ['Ingoal', 'Guinda Sport', 'Tercera Línea', 'Vendaval', 'Palos Altos', 'Botín Negro'];
/** Media que pide una marca para poner plata en un jugador. */
export const MARCA_MEDIA = [0, 60, 72, 80];

/** Viático: poca plata. Veces lo que vale su viático normal. */
export const VIATICO = [
  { l: 'Nada', f: 0 },
  { l: 'Mínimo', f: 0.5 },
  { l: 'Normal', f: 1 },
  { l: 'Alto', f: 1.6 },
];

export interface Propuesta {
  ben: Beneficios;
  /** 0 a 3 (ver VIATICO). */
  viatico: number;
}
/** Con esto dice que sí. */
export const CONVENCIDO = 100;

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// ---------- Lo que tiene cada club ----------

/** El fuerte de cada club (inventado para el juego). Los demás lo sortean por su código. */
const FUERTE: Record<string, BenKey> = {
  'U-CUBA': 'facultad', 'U-LPR': 'facultad', 'U-TIL': 'facultad', 'U-SLU': 'facultad',
  'U-CASI': 'trabajo', 'U-SIC': 'trabajo', 'U-NEW': 'trabajo', 'U-BAC': 'trabajo', 'U-BCR': 'trabajo',
  'U-HIN': 'marca', 'U-ALU': 'marca', 'U-ROS': 'depto', 'U-RBV': 'depto', 'U-SCI': 'depto',
};
export const fuerteDe = (c: Club): BenKey => FUERTE[c.codigo ?? ''] ?? BEN_KEYS[hash(`${c.codigo ?? c.id}|fuerte`) % 4];

/** Qué ampliación del club mejora cada beneficio. */
export const AMPLIA: Partial<Record<BenKey, InstContacto>> = { trabajo: 'bolsa', depto: 'casa', facultad: 'convenio', marca: 'marcas' };

/** Lo que tiene el club por su tamaño, sin ampliaciones. */
function contactosBase(c: Club, k: BenKey): number {
  const base = c.reputacion >= 74 ? 4 : c.reputacion >= 65 ? 3 : c.reputacion >= 56 ? 2 : 1;
  return Math.min(5, base + (fuerteDe(c) === k ? 1 : 0));
}
/** De 1 a 5 estrellas: cuanto más grande el club y más ampliado, mejores contactos. */
export const contactos = (c: Club, k: BenKey) => {
  const a = AMPLIA[k];
  const uni = k === 'facultad' ? [0, 1, 1, 2][nivelConvenio(c, 'universidad')] : k === 'depto' ? estrellasDeptos(c) : 0;
  // Con una obra social de sponsor llegás a la mejor.
  if (k === 'salud' && saludGratis(c)) return 5;
  return Math.min(5, contactosBase(c, k) + (a ? nivelInst(c, a) : 0) + uni);
};
/** Hasta qué nivel puede ofrecer. */
export const nivelMax = (c: Club, k: BenKey) => [0, 1, 2, 2, 3, 3][contactos(c, k)];
/** Cuántos lugares tiene (los deptos y las becas no tienen tope: cuestan plata). El sponsor del club da dos puestos más. */
export function cupos(c: Club, k: BenKey): number {
  if (k === 'trabajo') return 3 + contactosBase(c, k) + 3 * nivelInst(c, 'bolsa') + (c.sponsor ? 2 : 0) + (c.sponsorsChicos ?? []).reduce((s, x) => s + (x.extra?.tipo === 'trabajo' ? x.extra.monto ?? 0 : 0), 0);
  if (k === 'marca') return 1 + contactosBase(c, k) + 2 * nivelInst(c, 'marcas');
  return Infinity;
}
export const usados = (g: GameState, c: Club, k: BenKey, menos?: string) => c.plantel.filter((id) => id !== menos && g.players[id]?.beneficios?.[k]).length;

/** Lo que cuesta por año un beneficio (en las categorías chicas, menos; con ampliaciones, 20% menos por nivel). */
export function costoBen(c: Club, k: BenKey, n: number): number {
  if (!n || (k === 'salud' && saludGratis(c))) return 0;
  const a = AMPLIA[k];
  const beca = k === 'facultad' ? 1 - EFECTO.beca[nivelConvenio(c, 'universidad')] : k === 'depto' ? 1 - descuentoDeptos(c) : k === 'salud' ? 1 - CLINICA_PAGA[clinicaSponsor(c)] : 1;
  return Math.round((BEN[k].costo[n - 1] * costoDiv(c) * (1 - 0.2 * (a ? nivelInst(c, a) : 0)) * beca) / 100_000) * 100_000;
}
/** Lo que cuestan por fecha todos los beneficios de un jugador (el año se reparte en 18 cuotas). */
export const costoBenFecha = (c: Club, b?: Beneficios) => (b ? BEN_KEYS.reduce((s, k) => s + Math.round(costoBen(c, k, b[k] ?? 0) / 18), 0) : 0);

/** Dónde sería el trabajo o qué marca lo viste: siempre lo mismo para ese club y ese jugador. */
export function detalle(c: Club, p: Player, k: BenKey, n: number): string {
  const h = hash(`${c.codigo ?? c.id}|${p.id}|${k}|${n}`);
  if (k === 'trabajo') return `${['Medio turno', 'Buen puesto', 'Puesto top'][n - 1]} en ${TRABAJOS[n - 1][h % TRABAJOS[n - 1].length]}`;
  if (k === 'marca') {
    const m = MARCAS[h % MARCAS.length];
    return [`Ropa y botines de ${m}`, `Contrato de un año con ${m}`, `Cara de la campaña de ${m}`][n - 1];
  }
  if (k === 'depto') {
    const i = LAS_INMOBILIARIAS.find((x) => nivelInmobiliaria(c, x));
    return ['Depto compartido con otros del plantel', 'Monoambiente gratis', 'Depto de dos ambientes gratis'][n - 1] + (i ? ` (de ${INMOBILIARIAS[i].nombre})` : '');
  }
  if (k === 'salud') return ['Obra social básica', 'Obra social completa', 'Obra social completa para la familia'][n - 1];
  const uni = c.convenios?.find((x) => x.tipo === 'universidad')?.nombre;
  const donde = uni ? `en la ${uni}` : 'en la facultad';
  return [`Media beca ${donde}`, `Beca completa ${donde}`, `Beca completa y tutor ${donde}`][n - 1];
}
export const textoBen = (c: Club, p: Player, b?: Beneficios) => BEN_KEYS.filter((k) => b?.[k]).map((k) => `${BEN[k].icono} ${detalle(c, p, k, b![k]!)}`);

// ---------- Lo que busca cada jugador ----------

/** Cuánto le importa cada cosa: 3 lo que más busca, 2 le sirve, 1 algo, 0 no le interesa. */
export function gustos(p: Player): Record<BenKey, number> {
  const az = (k: string) => (hash(`${p.id}|gusto|${k}`) % 1000) / 1000;
  const estudia = p.edad <= 27 && !p.estudio?.recibido;
  const v: Record<Exclude<BenKey, 'salud'>, number> = {
    trabajo: az('t') + (p.edad >= 24 ? 0.55 : 0.1),
    depto: az('d') + (p.casado ? 0.5 : p.edad <= 25 ? 0.35 : 0.1),
    facultad: estudia ? az('f') + (p.edad <= 22 ? 0.6 : 0.2) : -1,
    marca: az('m') + (overall(p) >= 78 ? 0.45 : 0) + (p.personalidad === 'conflictivo' ? 0.2 : 0),
  };
  const orden = (Object.keys(v) as (keyof typeof v)[]).sort((a, b) => v[b] - v[a]);
  const out = {} as Record<BenKey, number>;
  orden.forEach((k, i) => (out[k] = v[k] < 0 ? 0 : 3 - i));
  // La obra social les sirve a todos, y más a los casados, a los grandes y a los que se lesionan. No le saca el lugar a lo que más buscan.
  out.salud = p.casado || p.edad >= 27 || p.lesion > 0 ? 2 : 1;
  return out;
}

/** Puntos que suma cada nivel: lo que más busca pesa el triple. */
const PUNTOS = 5;
const PUNTOS_VIATICO = 7;
export const valorBen = (p: Player, b?: Beneficios) => {
  const q = gustos(p);
  return BEN_KEYS.reduce((s, k) => s + (b?.[k] ?? 0) * q[k] * PUNTOS, 0);
};
export const valorPropuesta = (p: Player, x: Propuesta) => valorBen(p, x.ben) + x.viatico * PUNTOS_VIATICO;

/** Cuántas ganas tiene de venir (o de quedarse, si ya es tuyo) antes de que le ofrezcas nada. */
export function interesBase(g: GameState, p: Player): number {
  const yo = g.clubs[g.userClubId];
  const diff = clamp(overall(p) - yo.reputacion, -8, 20);
  if (p.clubId === yo.id) {
    // Los de casa se quedan con el viático normal, salvo que estén mal o les quede chico el club.
    return 92 + (p.moral - 60) * 0.6 - Math.max(0, diff) * 3 + (p.personalidad === 'declub' ? 20 : 0) + (p.amigo || p.estrella ? 60 : 0);
  }
  let v = 70 + atractivoClub(yo) - diff * 3.2 + (p.amigo ? 20 : 0) + (p.pumas7 ? 15 : 0); // los Pumas 7 se van seguido: piden menos
  const el = p.clubId ? g.clubs[p.clubId] : null;
  if (el) {
    v -= p.transferible ? 2 : 14;
    if (p.personalidad === 'declub') v -= 12;
    if (p.moral < 50) v += 10;
  }
  // Va a donde sabe que juega.
  const mejores = yo.plantel.filter((id) => g.players[id]?.pos === p.pos && overall(g.players[id]) >= overall(p)).length;
  if (!mejores) v += 8;
  return v;
}
/** Con un convenio, la facultad que ofrecés es mejor y convence más. */
const mejorFacultad = (g: GameState, p: Player, b?: Beneficios) => (b?.facultad ? gustos(p).facultad * nivelConvenio(g.clubs[g.userClubId], 'universidad') * 2 : 0);
/** Con una inmobiliaria que consigue deptos mejores, el depto convence más. */
const mejorDepto = (g: GameState, p: Player, b?: Beneficios) => (b?.depto ? gustos(p).depto * b.depto * convenceDepto(g.clubs[g.userClubId]) : 0);
export const interes = (g: GameState, p: Player, x: Propuesta) => Math.round(interesBase(g, p) + valorPropuesta(p, x) + mejorFacultad(g, p, x.ben) + mejorDepto(g, p, x.ben));

/** ¿Se lo podés ofrecer? Devuelve por qué no. */
export function trabaBen(g: GameState, p: Player, k: BenKey, n: number): string | null {
  const c = g.clubs[g.userClubId];
  if (n > nivelMax(c, k)) return 'Tu club no llega';
  if (k === 'facultad' && !gustos(p).facultad) return p.estudio?.recibido ? 'Ya se recibió' : 'Ya no estudia';
  if (k === 'marca' && overall(p) < MARCA_MEDIA[n]) return `Piden ${MARCA_MEDIA[n]} de media`;
  // Lo que ya tiene no ocupa un lugar nuevo.
  if (usados(g, c, k, p.id) >= cupos(c, k)) return 'No quedan lugares';
  return null;
}

/** Viático por fecha. */
export function viaticoDe(g: GameState, p: Player, n: number): number {
  const d = categoria(g.clubs[g.userClubId].division);
  return Math.round((wageFor(p) * (d === 'C' ? 0.7 : d === 'B' ? 0.85 : 1) * VIATICO[n].f) / 1000) * 1000;
}
/** Lo que cuesta por fecha la propuesta entera. */
export const costoPropuesta = (g: GameState, p: Player, x: Propuesta) => viaticoDe(g, p, x.viatico) + costoBenFecha(g.clubs[g.userClubId], x.ben);

function opciones(g: GameState, p: Player, k: BenKey, desde = 0): number[] {
  const out = [];
  for (let n = desde; n <= 3; n++) if (!n || n === p.beneficios?.[k] || !trabaBen(g, p, k, n)) out.push(n);
  return out.length ? out : [0];
}

/** Lo máximo a lo que llega tu club con ese jugador. */
export function interesMaximo(g: GameState, p: Player): number {
  const ben: Beneficios = {};
  for (const k of BEN_KEYS) ben[k] = Math.max(...opciones(g, p, k));
  return interes(g, p, { ben, viatico: 3 });
}

/** La propuesta más barata que lo convence (o la mejor que podés hacer). "tope" es lo que podés gastar por fecha. */
export function sugerir(g: GameState, p: Player, tope = Infinity): Propuesta {
  const c = g.clubs[g.userClubId];
  const mio = p.clubId === c.id;
  const base = interesBase(g, p);
  // A los tuyos no se les saca lo que ya tienen.
  const facultad = mejorFacultad(g, p, { facultad: 1 });
  const depto = mejorDepto(g, p, { depto: 1 });
  const o = BEN_KEYS.map((k) => opciones(g, p, k, mio ? p.beneficios?.[k] ?? 0 : 0));
  let mejor: { x: Propuesta; ok: boolean; nota: number } | null = null;
  for (const t of o[0]) for (const d of o[1]) for (const f of o[2]) for (const m of o[3]) for (const s of o[4])
    for (let viatico = 0; viatico < 4; viatico++) {
      const x: Propuesta = { ben: { trabajo: t, depto: d, facultad: f, marca: m, salud: s }, viatico };
      const v = Math.round(base + valorPropuesta(p, x) + (f ? facultad : 0) + d * depto);
      const costo = costoPropuesta(g, p, x);
      const ok = v >= CONVENCIDO && costo <= tope;
      // Los contactos también valen: no se gasta un puesto top si alcanza con menos.
      const nota = ok ? -(costo * 18 + (t + m) * 700_000) : Math.min(v, CONVENCIDO) - (costo > tope ? 1000 : 0);
      if (!mejor || (ok && !mejor.ok) || (ok === mejor.ok && nota > mejor.nota)) mejor = { x, ok, nota };
    }
  return mejor!.x;
}

/** Queda escrito lo que le prometiste. */
export function firmarPropuesta(g: GameState, p: Player, x: Propuesta) {
  p.sueldo = viaticoDe(g, p, x.viatico);
  const b: Beneficios = {};
  for (const k of BEN_KEYS) if (x.ben[k]) b[k] = x.ben[k];
  if (Object.keys(b).length) p.beneficios = b;
  else delete p.beneficios;
}

/** Revisa que se le pueda ofrecer todo eso y que diga que sí. */
export function revisar(g: GameState, p: Player, x: Propuesta): string | null {
  for (const k of BEN_KEYS) {
    const n = x.ben[k] ?? 0;
    const ya = p.clubId === g.userClubId ? p.beneficios?.[k] ?? 0 : 0;
    if (n > ya) {
      const t = trabaBen(g, p, k, n);
      if (t) return `${BEN[k].nombre}: ${t.toLowerCase()}.`;
    }
  }
  return interes(g, p, x) >= CONVENCIDO ? null : `${p.apellido} no está convencido. Ofrecele algo más.`;
}

/** Con qué viático está hoy (el nivel que más se le parece). */
export function viaticoActual(g: GameState, p: Player): number {
  let m = 0;
  for (let n = 1; n < 4; n++) if (Math.abs(viaticoDe(g, p, n) - p.sueldo) < Math.abs(viaticoDe(g, p, m) - p.sueldo)) m = n;
  return m;
}

/** Le mejorás lo que tiene a uno tuyo: se pone más contento. */
export function mejorarAcuerdo(g: GameState, id: string, x: Propuesta): string {
  const p = g.players[id];
  const c = g.clubs[g.userClubId];
  if (p.clubId !== c.id || p.prestamo) throw new Error('No es de tu club.');
  const antes = valorBen(p, p.beneficios) + viaticoActual(g, p) * PUNTOS_VIATICO;
  for (const k of BEN_KEYS) {
    const n = x.ben[k] ?? 0;
    const t = n > (p.beneficios?.[k] ?? 0) ? trabaBen(g, p, k, n) : null;
    if (t) throw new Error(`${BEN[k].nombre}: ${t.toLowerCase()}.`);
  }
  const extra = (costoPropuesta(g, p, x) - p.sueldo - costoBenFecha(c, p.beneficios)) * fechasRestantes(g);
  if (extra > 0 && c.presupuesto < extra) throw new Error('No te alcanza la caja para eso.');
  firmarPropuesta(g, p, x);
  const d = valorPropuesta(p, x) - antes;
  // Sacarle cosas duele más de lo que alegra dárselas: así no conviene dar y quitar.
  p.moral = clamp(Math.round(p.moral + (d > 0 ? d * 0.4 : d * 0.8)), 20, 100);
  return d > 0 ? `${p.apellido} está más contento con lo que le da el club.` : d < 0 ? `${p.apellido} no lo tomó bien: ahora tiene menos que antes.` : 'Quedó como estaba.';
}

/** Lo que sale por año la obra social que ya tienen tus jugadores, si ningún sponsor la pagara. */
export const costoSaludPlantel = (g: GameState) => {
  const c = g.clubs[g.userClubId];
  return c.plantel.reduce((s, id) => s + Math.round((BEN.salud.costo[(g.players[id].beneficios?.salud ?? 0) - 1] ?? 0) * costoDiv(c)), 0);
};

/** Con un sponsor obra social: se la das (o se la sacás, n = 0) a todo el plantel de una. */
export function saludParaTodos(g: GameState, n: number): string {
  const c = g.clubs[g.userClubId];
  if (n && !saludGratis(c)) throw new Error('Solo cuando tu sponsor es una obra social.');
  let cambio = 0;
  for (const id of c.plantel) {
    const p = g.players[id];
    const ya = p.beneficios?.salud ?? 0;
    if (p.prestamo || (n ? ya >= n : !ya)) continue;
    const d = (n - ya) * gustos(p).salud * PUNTOS;
    p.beneficios = { ...p.beneficios };
    if (n) p.beneficios.salud = n;
    else delete p.beneficios.salud;
    p.moral = clamp(Math.round(p.moral + (d > 0 ? d * 0.4 : d * 0.8)), 20, 100);
    cambio++;
  }
  if (!cambio) return 'Ya estaba así.';
  return n ? `${cambio} jugadores ya tienen obra social. Están más contentos.` : `${cambio} jugadores se quedaron sin obra social. No les gustó nada.`;
}

/** Lo próximo que le podés dar, empezando por lo que más busca. */
export function proximaMejora(g: GameState, p: Player): { k: BenKey; n: number; texto: string } | null {
  const q = gustos(p);
  const c = g.clubs[g.userClubId];
  for (const k of [...BEN_KEYS].sort((a, b) => q[b] - q[a])) {
    const n = (p.beneficios?.[k] ?? 0) + 1;
    if (q[k] >= 2 && n <= 3 && !trabaBen(g, p, k, n) && c.presupuesto >= costoBen(c, k, n)) return { k, n, texto: detalle(c, p, k, n) };
  }
  return null;
}

// ---------- Lo que le ofrecen los otros clubes ----------

/** Con qué lo tienta otro club: lo que mejor puede ofrecer y a él le interesa. */
export function tentacion(c: Club, p: Player, fuerza: number): Beneficios {
  const q = gustos(p);
  const b: Beneficios = {};
  const ks = BEN_KEYS.filter((k) => k !== 'salud' && q[k] >= 1 && (k !== 'marca' || overall(p) >= 60)).sort((x, y) => q[y] * contactos(c, y) - q[x] * contactos(c, x));
  for (const k of ks.slice(0, fuerza > 0.6 ? 2 : 1)) {
    let n = nivelMax(c, k);
    while (k === 'marca' && n > 1 && overall(p) < MARCA_MEDIA[n]) n--;
    b[k] = n;
  }
  return b;
}

/** ¿Se quiere ir? Compara lo que le ofrecen con lo que tiene en tu club. */
export function quiereIrse(g: GameState, p: Player, ofrece?: Beneficios, rep = 0): boolean {
  if (!ofrece || p.amigo || p.estrella) return false;
  const queda = interes(g, p, { ben: p.beneficios ?? {}, viatico: viaticoActual(g, p) });
  const yo = g.clubs[g.userClubId];
  return 82 + valorBen(p, ofrece) + (rep - yo.reputacion) * 1.5 > queda;
}

/** Los que ya no son tuyos dejan el trabajo, el depto y la beca del club. */
export function limpiarBeneficios(g: GameState) {
  for (const p of Object.values(g.players)) if (p.beneficios && p.clubId !== g.userClubId && p.prestamo?.clubId !== g.userClubId) delete p.beneficios;
}

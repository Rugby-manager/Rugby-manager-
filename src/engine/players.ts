import { asignarPersonalidad } from './personalidad';
import { Rng, clamp } from './rng';
import { APELLIDOS, NOMBRES } from './names';
import type { AttrKey, Attrs, Club, Lado, Player, Pos } from './types';

export const ATTR_KEYS: AttrKey[] = [
  'velocidad', 'penetracion', 'pase', 'recepcion',
  'tackle', 'ruck', 'dureza',
  'scrum', 'salto', 'fuerzaLine',
  'precision', 'potencia', 'coordinacion',
  'resistencia',
  'liderazgo', 'actitud',
];

export const ATTR_LABEL: Record<AttrKey, string> = {
  velocidad: 'Velocidad',
  penetracion: 'Penetración',
  pase: 'Pase',
  recepcion: 'Recepción',
  tackle: 'Tackle',
  ruck: 'Ruck',
  dureza: 'Dureza',
  scrum: 'Scrum',
  salto: 'Salto en el line',
  fuerzaLine: 'Fuerza en el line',
  precision: 'Precisión de patada',
  potencia: 'Potencia de patada',
  coordinacion: 'Coordinación',
  resistencia: 'Resistencia',
  liderazgo: 'Liderazgo',
  actitud: 'Actitud',
};

/** Qué hace cada atributo, en palabras. */
export const ATTR_DESC: Record<AttrKey, string> = {
  velocidad: 'Llegar primero y dejar atrás al rival.',
  penetracion: 'Romper la línea de defensa y ganar metros en el contacto.',
  pase: 'Precisión y distancia de los pases (y el lanzamiento del hooker en el line).',
  recepcion: 'Agarrar la pelota sin knock-ons, también las patadas altas.',
  tackle: 'Frenar al que viene con la pelota.',
  ruck: 'Limpiar y robar pelotas en el piso.',
  dureza: 'Aguantar los choques y los golpes.',
  scrum: 'Empujar y aguantar en el scrum.',
  salto: 'Saltar y agarrar la pelota en el line.',
  fuerzaLine: 'Levantar a los saltadores y empujar en el maul.',
  precision: 'Meter las patadas a los palos y las de posición.',
  potencia: 'Patear lejos: salidas, despejes y penales de lejos.',
  coordinacion: 'Menos errores y menos penales en scrums y rucks.',
  resistencia: 'Llegar entero al final: se cansa menos en el partido.',
  liderazgo: 'Ordenar al equipo. Lo que más importa en el capitán.',
  actitud: 'Ganas de entrenar y de dejar todo. Pesa al final del partido.',
};

/** Atributos agrupados como en la ficha del jugador. */
export const ATTR_GROUPS: { k: string; l: string; attrs: AttrKey[] }[] = [
  { k: 'ataque', l: 'Ataque y manejo', attrs: ['velocidad', 'penetracion', 'pase', 'recepcion'] },
  { k: 'defensa', l: 'Defensa y contacto', attrs: ['tackle', 'ruck', 'dureza'] },
  { k: 'fijas', l: 'Formaciones fijas', attrs: ['scrum', 'salto', 'fuerzaLine'] },
  { k: 'pateo', l: 'Patada y coordinación', attrs: ['precision', 'potencia', 'coordinacion'] },
  { k: 'fisico', l: 'Estado físico', attrs: ['resistencia'] },
  { k: 'cabeza', l: 'Cabeza', attrs: ['liderazgo', 'actitud'] },
];

export const POS_LABEL: Record<Pos, string> = {
  PIL: 'Pilar',
  HOO: 'Hooker',
  SEG: 'Segunda línea',
  TER: 'Tercera línea',
  MSC: 'Medio scrum',
  APE: 'Apertura',
  CEN: 'Centro',
  WIN: 'Wing',
  FUL: 'Fullback',
};

export const POS_ORDER: Pos[] = ['PIL', 'HOO', 'SEG', 'TER', 'MSC', 'APE', 'CEN', 'WIN', 'FUL'];

/** Puesto natural de cada camiseta (índice 0 = camiseta 1). */
export const SHIRT_POS: Pos[] = ['PIL', 'HOO', 'PIL', 'SEG', 'SEG', 'TER', 'TER', 'TER', 'MSC', 'APE', 'WIN', 'CEN', 'CEN', 'WIN', 'FUL'];

export const SHIRT_LABEL = [
  'Pilar izquierdo', 'Hooker', 'Pilar derecho', 'Segunda línea', 'Segunda línea', 'Ala', 'Ala', 'Octavo',
  'Medio scrum', 'Apertura', 'Wing izquierdo', 'Primer centro', 'Segundo centro', 'Wing derecho', 'Fullback',
];

/** Lado que pide cada camiseta (solo la 1 y la 3). */
const ladoCamiseta = (i: number): Lado | null => (i === 0 ? 'I' : i === 2 ? 'D' : null);

export const esPilar = (p: Pick<Player, 'pos'>) => p.pos === 'PIL';
const semillaId = (id: string) => {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};
/** Lado del pilar. Si todavía no se le asignó, sale siempre el mismo según quién es. */
export const ladoDe = (p: Pick<Player, 'id' | 'lado'>): Lado => p.lado ?? (semillaId(p.id) % 2 ? 'I' : 'D');
/** Camiseta (índice) del puesto natural de un jugador. */
export const camisetaDe = (p: Pick<Player, 'id' | 'pos' | 'lado'>) => (esPilar(p) && ladoDe(p) === 'D' ? 2 : SHIRT_POS.indexOf(p.pos));
/** El puesto en palabras, con el lado si es pilar. */
export const puestoDe = (p: Pick<Player, 'id' | 'pos' | 'lado' | 'ambos'>) =>
  !esPilar(p) ? POS_LABEL[p.pos] : p.ambos ? 'Pilar de los dos lados' : SHIRT_LABEL[camisetaDe(p)];
/** Lado del pilar, corto: "izq", "der" o "izq/der". Vacío en los demás puestos. */
export const ladoCorto = (p: Pick<Player, 'id' | 'pos' | 'lado' | 'ambos'>) => (!esPilar(p) ? '' : p.ambos ? 'izq/der' : ladoDe(p) === 'I' ? 'izq' : 'der');

/** Los pilares empujan en cada scrum: se cansan más que el resto. */
export const CANSANCIO_PILAR = 1.3;

export const isForward = (p: Pos) => p === 'PIL' || p === 'HOO' || p === 'SEG' || p === 'TER';

/** Cuánto pesa cada atributo en cada puesto (suman 1). */
export const W: Record<Pos, Partial<Attrs>> = {
  PIL: { scrum: 0.32, dureza: 0.14, fuerzaLine: 0.1, ruck: 0.1, tackle: 0.1, coordinacion: 0.06, resistencia: 0.06, penetracion: 0.04, pase: 0.02, liderazgo: 0.06 },
  HOO: { scrum: 0.22, pase: 0.14, tackle: 0.12, ruck: 0.12, dureza: 0.1, fuerzaLine: 0.08, coordinacion: 0.06, resistencia: 0.06, velocidad: 0.04, liderazgo: 0.06 },
  SEG: { salto: 0.26, fuerzaLine: 0.14, tackle: 0.14, ruck: 0.12, dureza: 0.1, scrum: 0.1, resistencia: 0.06, coordinacion: 0.04, liderazgo: 0.04 },
  TER: { tackle: 0.22, ruck: 0.18, velocidad: 0.1, penetracion: 0.1, resistencia: 0.1, dureza: 0.08, salto: 0.06, recepcion: 0.06, scrum: 0.04, liderazgo: 0.06 },
  MSC: { pase: 0.3, velocidad: 0.14, precision: 0.14, recepcion: 0.08, coordinacion: 0.08, tackle: 0.06, resistencia: 0.06, ruck: 0.02, liderazgo: 0.12 },
  APE: { precision: 0.22, pase: 0.2, potencia: 0.12, recepcion: 0.08, penetracion: 0.08, velocidad: 0.06, tackle: 0.06, coordinacion: 0.04, liderazgo: 0.14 },
  CEN: { penetracion: 0.2, tackle: 0.18, pase: 0.14, velocidad: 0.14, recepcion: 0.12, dureza: 0.1, ruck: 0.04, resistencia: 0.02, liderazgo: 0.06 },
  WIN: { velocidad: 0.36, recepcion: 0.16, penetracion: 0.16, tackle: 0.1, pase: 0.06, resistencia: 0.06, potencia: 0.04, liderazgo: 0.06 },
  FUL: { velocidad: 0.2, recepcion: 0.18, potencia: 0.14, tackle: 0.12, precision: 0.1, pase: 0.1, penetracion: 0.06, resistencia: 0.04, liderazgo: 0.06 },
};

/** Puestos parecidos: jugar ahí cuesta poco. */
const RELATED: Record<Pos, Pos[]> = {
  PIL: ['HOO'],
  HOO: ['PIL'],
  SEG: ['TER'],
  TER: ['SEG'],
  MSC: ['APE'],
  APE: ['MSC', 'CEN', 'FUL'],
  CEN: ['APE', 'WIN'],
  WIN: ['FUL', 'CEN'],
  FUL: ['WIN', 'APE'],
};

export function ratingAs(attrs: Attrs, pos: Pos): number {
  const w = W[pos];
  let s = 0;
  for (const k of ATTR_KEYS) s += (w[k] ?? 0) * attrs[k];
  return s;
}

export function overall(p: Player): number {
  return Math.round(ratingAs(p.attrs, p.pos));
}

/** Multiplicador por jugar en un puesto: el suyo, uno secundario, uno parecido u otro. */
export function familiarity(p: Pick<Player, 'pos' | 'pos2'>, slot: Pos): number {
  if (p.pos === slot) return 1;
  if (p.pos2?.includes(slot)) return 0.97;
  if (RELATED[p.pos].includes(slot)) return 0.9;
  if (isForward(p.pos) === isForward(slot)) return 0.84;
  return 0.72;
}

/** 'natural' | 'secundario' | 'fuera' para mostrar en pantalla. */
export function fitKind(p: Pick<Player, 'pos' | 'pos2'>, slot: Pos): 'natural' | 'secundario' | 'fuera' {
  if (p.pos === slot) return 'natural';
  if (p.pos2?.includes(slot)) return 'secundario';
  return 'fuera';
}

/** Lo que rinde un pilar jugando del lado que no es el suyo. */
const LADO_CAMBIADO = 0.92;
const ladoCambiado = (p: Pick<Player, 'id' | 'pos' | 'lado' | 'ambos'>, shirtIdx: number) => {
  const l = ladoCamiseta(shirtIdx);
  return !!l && esPilar(p) && !p.ambos && ladoDe(p) !== l;
};
/** Como familiarity, pero por camiseta: para los pilares también cuenta el lado. */
export const encaje = (p: Player, shirtIdx: number) => (ladoCambiado(p, shirtIdx) ? LADO_CAMBIADO : familiarity(p, SHIRT_POS[shirtIdx]));
/** Como fitKind, pero por camiseta: un pilar del otro lado está fuera de su puesto. */
export const encajeTipo = (p: Player, shirtIdx: number) => (ladoCambiado(p, shirtIdx) ? 'fuera' : fitKind(p, SHIRT_POS[shirtIdx]));
/** Empujón para preferir a los del puesto aunque otro rinda un poquito más. */
const preferencia = (p: Player, shirtIdx: number) => ({ natural: 3, secundario: 1.5, fuera: 0 })[encajeTipo(p, shirtIdx)];

/** Puestos secundarios al azar: la mitad de los jugadores tiene uno y algunos tienen dos. */
export function rollSecondary(rng: Rng, pos: Pos): Pos[] {
  const r = rng.next();
  if (r < 0.4) return [];
  const opts = rng.shuffle([...RELATED[pos]]);
  const out: Pos[] = [opts[0]];
  if (r > 0.82) {
    const more = opts[1] ?? rng.pick(POS_ORDER.filter((x) => x !== pos && x !== opts[0] && isForward(x) === isForward(pos)));
    if (more) out.push(more);
  }
  return out;
}

export function posText(p: Pick<Player, 'id' | 'pos' | 'pos2' | 'lado' | 'ambos'>): string {
  return p.pos2?.length ? `${puestoDe(p)} (también ${p.pos2.map((x) => POS_LABEL[x].toLowerCase()).join(' y ')})` : puestoDe(p);
}

/** Con esta energía o más está fresco y rinde todo lo que vale. */
export const ENERGIA_FRESCO = 90;
/** Con esta moral o más ("Normal") rinde todo lo que vale. */
export const MORAL_BIEN = 50;
const porEnergia = (e: number) => 0.8 + 0.2 * Math.min(1, e / ENERGIA_FRESCO);
const porMoral = (m: number) => 0.92 + 0.08 * Math.min(1, m / MORAL_BIEN);

/** Cuánto de su nivel rinde (1 = todo): baja con el cansancio y la moral baja, nunca sube de su nivel.
 *  Es la misma cuenta en la pantalla del XV y en el partido (ahí con la energía del momento). */
export function condition(p: Player, energia = p.energia): number {
  return porEnergia(energia) * porMoral(p.moral);
}

/** Rendimiento real del jugador en una camiseta (ya con energía, moral y puesto). */
export function slotRating(p: Player, shirtIdx: number): number {
  const slot = SHIRT_POS[shirtIdx];
  return ratingAs(p.attrs, slot) * encaje(p, shirtIdx) * condition(p);
}

/** Por qué rinde distinto de su media en una camiseta: cuántos puntos mueve cada cosa (suman justo la diferencia). */
export function desglose(p: Player, shirtIdx: number) {
  const slot = SHIRT_POS[shirtIdx];
  const enPuesto = ratingAs(p.attrs, slot) * encaje(p, shirtIdx);
  const conEnergia = enPuesto * porEnergia(p.energia);
  const media = overall(p);
  const hoy = Math.round(slotRating(p, shirtIdx));
  return {
    media,
    hoy,
    puesto: Math.round(enPuesto) - media,
    cansancio: Math.round(conEnergia) - Math.round(enPuesto),
    moral: hoy - Math.round(conEnergia),
  };
}

/** Las bajas en palabras: "−3 por cansancio, −1 por moral baja". Vacío si rinde lo que vale. */
export function motivosTexto(p: Player, shirtIdx: number): string {
  const d = desglose(p, shirtIdx);
  const n = (x: number) => (x > 0 ? `+${x}` : `−${-x}`);
  return [
    d.puesto && `${n(d.puesto)} por jugar de ${(SHIRT_POS[shirtIdx] === 'PIL' ? SHIRT_LABEL[shirtIdx] : POS_LABEL[SHIRT_POS[shirtIdx]]).toLowerCase()}`,
    d.cansancio && `${n(d.cansancio)} por cansancio`,
    d.moral && `${n(d.moral)} por moral baja`,
  ].filter(Boolean).join(', ');
}

/** Valor en el mercado. Una media 70 vale unos $400 mil; una 80, cerca de $1 millón. */
export function marketValue(p: Player): number {
  const o = overall(p);
  const ageF = p.edad <= 23 ? 1.25 : p.edad <= 29 ? 1 : p.edad <= 32 ? 0.7 : 0.4;
  const potF = 1 + Math.max(0, p.potencial - o) / 60;
  // Luca: el pilar que juega de los dos lados vale más, y el que alterna entre pilar y hooker también.
  const versatil = esPilar(p) && p.ambos ? 1.25 : (esPilar(p) && p.pos2?.includes('HOO')) || (p.pos === 'HOO' && p.pos2?.includes('PIL')) ? 1.1 : 1;
  // Rugby amateur (Luca): los pases valen la cuarta parte que antes.
  return Math.max(300_000, Math.round((Math.pow(Math.max(o - 40, 1), 2.4) * 2_800 * ageF * potF * versatil) / 100_000) * 100_000);
}

/** Viático normal por fecha de un jugador (según su nivel y la edad): la cuarta parte de los sueldos de antes. */
export function wageFor(p: Player): number {
  const o = ratingAs(p.attrs, p.pos);
  // Los veteranos cobran por lo que fueron; los pibes, menos.
  const ageF = p.edad <= 21 ? 0.6 : p.edad <= 24 ? 0.85 : p.edad >= 31 ? 1.1 : 1;
  return Math.max(6_000, Math.round((Math.pow(Math.max(o - 40, 1), 2.2) * 41 * ageF) / 1000) * 1000);
}

export function randomName(rng: Rng): { nombre: string; apellido: string } {
  return { nombre: rng.pick(NOMBRES), apellido: rng.pick(APELLIDOS) };
}

/** La actitud no depende del nivel: hay cracks vagos y jugadores normales que dejan todo. */
export function rollActitud(rng: Rng): number {
  return Math.round(clamp(rng.normal(66, 12), 30, 97));
}

/** Multiplicador por actitud (1 con actitud 66). */
export const actitudMult = (a: number, k: number) => 1 + ((a ?? 66) - 66) * k;

export function makeAttrs(rng: Rng, pos: Pos, target: number): Attrs {
  const w = W[pos];
  const a = {} as Attrs;
  for (const k of ATTR_KEYS) {
    const weight = w[k] ?? 0;
    const base = weight >= 0.08 ? target + rng.normal(0, 5) : target - 14 + rng.normal(0, 9);
    a[k] = base;
  }
  // Los pateadores naturales son mejores con el pie.
  if (pos === 'APE' || pos === 'FUL') a.precision += 3;
  const diff = target - ratingAs(a, pos);
  for (const k of ATTR_KEYS) a[k] = Math.round(clamp(a[k] + diff, 25, 97));
  a.actitud = rollActitud(rng);
  return a;
}

/** Pasa los atributos de las partidas viejas (8 atributos) a los nuevos. */
export function convertirAttrs(old: Record<string, number>, seed: string): Attrs {
  if (old.penetracion !== undefined) return old as Attrs;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const rng = new Rng(h || 7);
  const v = (x: number) => Math.round(clamp(x + rng.normal(0, 2.5), 20, 97));
  const o = (k: string) => old[k] ?? 50;
  return {
    velocidad: v(o('velocidad')),
    penetracion: v((o('fisico') + o('velocidad') + o('manejo')) / 3),
    pase: v(o('manejo')),
    recepcion: v(o('manejo')),
    tackle: v(o('tackle')),
    ruck: v((o('tackle') + o('fisico')) / 2),
    dureza: v(o('fisico')),
    scrum: v(o('scrum')),
    salto: v(o('line')),
    fuerzaLine: v((o('line') + o('fisico') + o('scrum')) / 3),
    precision: v(o('pie')),
    potencia: v(o('pie')),
    coordinacion: v((o('scrum') + o('manejo') + o('tackle')) / 3),
    resistencia: v(o('fisico')),
    liderazgo: Math.round(o('liderazgo')),
    actitud: Math.round(o('actitud') || 66),
  };
}

export function generatePlayer(rng: Rng, id: string, pos: Pos, target: number, edad?: number): Player {
  const age = edad ?? clamp(Math.round(rng.normal(26, 4)), 18, 35);
  const t = clamp(target, 42, 90);
  const attrs = makeAttrs(rng, pos, t);
  const o = Math.round(ratingAs(attrs, pos));
  const room = age <= 25 ? Math.max(0, (26 - age) * 2.2 + rng.normal(2, 4)) : rng.normal(0, 1.5);
  const potencial = Math.round(clamp(o + Math.max(0, room), o, 94));
  const n = randomName(rng);
  const p: Player = {
    id,
    ...n,
    pos,
    pos2: rollSecondary(rng, pos),
    edad: age,
    attrs,
    potencial,
    moral: rng.int(55, 75),
    energia: 100,
    lesion: 0,
    clubId: null,
    temporada: { partidos: 0, tries: 0, puntos: 0 },
    carrera: { partidos: 0, tries: 0, puntos: 0 },
    ovrInicio: o,
    attrsInicio: { ...attrs },
    dorsal: 0,
    entreno: null,
    sueldo: 0,
    contrato: rng.int(1, 4),
  };
  if (esPilar(p)) {
    p.lado = ladoDe(p);
    // Uno de cada ocho juega de los dos lados.
    if ((semillaId(id) >>> 1) % 8 === 0) p.ambos = true;
  }
  p.sueldo = wageFor(p);
  asignarPersonalidad(p);
  return p;
}

const DORSAL_PREF: Record<Pos, number[]> = {
  PIL: [1, 17, 3, 18], HOO: [2, 16], SEG: [4, 5, 19], TER: [6, 7, 8, 20], MSC: [9, 21],
  APE: [10, 22], CEN: [12, 13, 23], WIN: [11, 14], FUL: [15],
};

/** Le da al jugador un número libre en su club, si puede el típico de su puesto. */
export function assignDorsal(club: Club, players: Record<string, Player>, p: Player) {
  const used = new Set(club.plantel.filter((id) => id !== p.id).map((id) => players[id]?.dorsal));
  if (p.dorsal && !used.has(p.dorsal)) return;
  const pref = esPilar(p) && ladoDe(p) === 'D' ? [3, 18, 1, 17] : DORSAL_PREF[p.pos];
  p.dorsal = pref.find((n) => !used.has(n)) ?? Array.from({ length: 75 }, (_, i) => i + 24).find((n) => !used.has(n)) ?? 99;
}

/** Composición del plantel: 30 jugadores. */
export const SQUAD_TEMPLATE: Record<Pos, number> = {
  PIL: 5, HOO: 3, SEG: 4, TER: 5, MSC: 3, APE: 2, CEN: 3, WIN: 3, FUL: 2,
};

export const MIN_BY_POS: Record<Pos, number> = {
  PIL: 4, HOO: 2, SEG: 3, TER: 4, MSC: 2, APE: 2, CEN: 3, WIN: 3, FUL: 2,
};

const PICK_ORDER = [8, 9, 1, 14, 0, 2, 3, 4, 7, 5, 6, 11, 12, 10, 13];

export function isAvailable(p: Player | undefined): p is Player {
  return !!p && p.lesion === 0 && !p.en7 && !p.ausente;
}

/** Puede arrancar en el XV (el que rinde un final llega recién para el segundo tiempo). */
export function puedeSerTitular(p: Player | undefined): p is Player {
  return isAvailable(p) && !p.llegaTarde;
}

/** Arma el mejor XV disponible (rápido y "suficientemente bueno"). */
export function bestXV(club: Club, players: Record<string, Player>, fixed: (string | null)[] = [], disponible: (p: Player | undefined) => p is Player = puedeSerTitular): (string | null)[] {
  // El castigado no puede ser titular (para medir el nivel del club, que usa otro criterio, no cuenta).
  const puede = (p: Player | undefined): p is Player => disponible(p) && !(disponible === puedeSerTitular && club.alBanco?.id === p.id);
  const xv: (string | null)[] = Array(15).fill(null);
  const used = new Set<string>();
  fixed.forEach((id, i) => {
    if (id && puede(players[id]) && !used.has(id)) {
      xv[i] = id;
      used.add(id);
    }
  });
  for (const i of PICK_ORDER) {
    if (xv[i]) continue;
    let best: string | null = null;
    let bestR = -1;
    for (const id of club.plantel) {
      if (used.has(id)) continue;
      const p = players[id];
      if (!puede(p)) continue;
      // Preferimos jugadores del puesto aunque otro rinda un poquito más.
      const r = slotRating(p, i) + preferencia(p, i);
      if (r > bestR) {
        bestR = r;
        best = id;
      }
    }
    xv[i] = best;
    if (best) used.add(best);
  }
  // Los dos pilares se eligen juntos: si uno juega de los dos lados, va donde más conviene.
  const libre = [0, 2].map((i) => !(fixed[i] && fixed[i] === xv[i]));
  if (libre[0] && libre[1]) {
    const cands = club.plantel.map((id) => players[id]).filter((p) => puede(p) && (!used.has(p.id) || p.id === xv[0] || p.id === xv[2]) && (esPilar(p) || p.pos2?.includes('PIL')));
    const r = cands.map((p) => [slotRating(p, 0) + preferencia(p, 0), slotRating(p, 2) + preferencia(p, 2)]);
    let max = -1;
    cands.forEach((a, x) => cands.forEach((b, y) => {
      if (x === y || r[x][0] + r[y][1] <= max) return;
      max = r[x][0] + r[y][1];
      xv[0] = a.id;
      xv[2] = b.id;
    }));
  }
  return xv;
}

/** Devuelve el XV listo para jugar: reemplaza lesionados o huecos. */
export function readyXV(club: Club, players: Record<string, Player>): { xv: (string | null)[]; cambios: number } {
  const keep = club.xv.map((id) => (id && puedeSerTitular(players[id]) && club.alBanco?.id !== id ? id : null));
  const cambios = keep.filter((x) => x === null).length;
  const filled = cambios ? bestXV(club, players, keep) : keep;
  return { xv: filled, cambios };
}

export function teamAverage(club: Club, players: Record<string, Player>): number {
  // El nivel del club no cambia porque los Pumas 7 estén unos días de viaje.
  const xv = bestXV(club, players, [], (p): p is Player => !!p && p.lesion === 0);
  const vals = xv.filter(Boolean).map((id) => overall(players[id!]));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

/** Suplentes 16 a 23: la camiseta de referencia de cada uno (índice del XV). */
export const BENCH_SHIRT = [1, 0, 2, 3, 5, 8, 9, 12];
export const BENCH_POS: Pos[] = BENCH_SHIRT.map((i) => SHIRT_POS[i]);

/** Un lugar del banco: quién está y si lo puso el ayudante (no lo eligió el DT). */
export interface LugarBanco {
  id: string | null;
  auto: boolean;
}

/** El banco que va a jugar: respeta lo que eligió el DT (club.banco) y el ayudante
 *  completa los lugares vacíos o los de quienes no pueden jugar (lesionados, se fueron, están en el XV). */
export function bancoEfectivo(club: Club, players: Record<string, Player>, xv: (string | null)[]): LugarBanco[] {
  // El que llega tarde no arranca: aunque siga anotado en tu XV, hoy va al banco.
  const used = new Set(xv.filter((id): id is string => !!id && !players[id]?.llegaTarde));
  const out: LugarBanco[] = BENCH_SHIRT.map(() => ({ id: null, auto: true }));
  (club.banco ?? []).slice(0, BENCH_SHIRT.length).forEach((id, k) => {
    if (id && !used.has(id) && club.plantel.includes(id) && isAvailable(players[id])) {
      out[k] = { id, auto: false };
      used.add(id);
    }
  });
  // El que llega para el segundo tiempo tiene su lugar en el banco, aunque no lo hayas puesto.
  for (const id of club.plantel) {
    const p = players[id];
    if (!p?.llegaTarde || !isAvailable(p) || used.has(id)) continue;
    const libre = (i: number, k: number) => !players[out[k].id ?? '']?.llegaTarde && (p.pos === SHIRT_POS[i] || p.pos2?.includes(SHIRT_POS[i]));
    let k = BENCH_SHIRT.findIndex(libre);
    if (k < 0) k = BENCH_SHIRT.length - 1;
    if (out[k].id) used.delete(out[k].id!);
    out[k] = { id, auto: true };
    used.add(id);
  }
  BENCH_SHIRT.forEach((i, k) => {
    if (out[k].id) return;
    let best: string | null = null;
    let bestR = -1;
    for (const id of club.plantel) {
      if (used.has(id)) continue;
      const p = players[id];
      if (!isAvailable(p)) continue;
      const r = slotRating(p, i) + preferencia(p, i) + (p.energia - 100) * 0.05;
      if (r > bestR) {
        bestR = r;
        best = id;
      }
    }
    if (best) {
      out[k] = { id: best, auto: true };
      used.add(best);
    }
  });
  return out;
}

/** Arma el banco (16 a 23): los que eligió el DT y, donde falte, los mejores disponibles que no están en el XV. */
export function benchOf(club: Club, players: Record<string, Player>, xv: (string | null)[]): string[] {
  return bancoEfectivo(club, players, xv)
    .map((l) => l.id)
    .filter((id): id is string => !!id);
}

const LESIONES: [number, string[]][] = [
  [1, ['Contractura', 'Golpe en el muslo', 'Esguince leve de tobillo', 'Corte en la ceja']],
  [3, ['Desgarro en el isquiotibial', 'Esguince de tobillo', 'Golpe en la rodilla', 'Hombro resentido']],
  [6, ['Fractura de mano', 'Luxación de hombro', 'Esguince de rodilla', 'Desgarro de gemelo']],
  [99, ['Fractura de clavícula', 'Rotura de ligamentos', 'Fractura de tobillo']],
];
/** Nombre de la lesión según cuántas semanas tiene afuera. */
export function lesionNombre(semanas: number, seed: string): string {
  const group = LESIONES.find(([max]) => semanas <= max)![1];
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return group[h % group.length];
}

/** Si se fue un titular (venta, préstamo, contrato, Europa…) su lugar no queda vacío:
 *  entra el mejor disponible para ese puesto. Los lesionados quedan donde están. Devuelve cuántos entraron. */
export function completarXV(club: Club, players: Record<string, Player>): number {
  // Del banco elegido se borran los que ya no están en el club (el ayudante completa ese lugar).
  if (club.banco) club.banco = club.banco.map((id) => (id && players[id] && club.plantel.includes(id) ? id : null));
  const keep = club.xv.map((id) => (id && players[id] && club.plantel.includes(id) ? id : null));
  if (keep.every(Boolean)) return 0;
  const fill = bestXV(club, players, keep);
  let n = 0;
  club.xv = keep.map((id, i) => {
    if (id) return id;
    if (fill[i] && !keep.includes(fill[i])) n++;
    return fill[i] && !keep.includes(fill[i]) ? fill[i] : null;
  });
  return n;
}

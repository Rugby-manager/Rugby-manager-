// La primera división es el Top 14 de la URBA: planteles reales y el pase de las partidas viejas.
import { addClub, divisionClubs } from './game';
import { equilibrarLado, ponerLadoReal } from './lados';
import { marcarPumas7 } from './circuito7';
import { CLUB_SEEDS_URBA } from './names';
import { PLANTELES_PAMPEANO } from './pampeano';
import { assignDorsal, ATTR_KEYS, bestXV, generatePlayer, overall, puedeSerTitular, ratingAs } from './players';
import type { Rng } from './rng';
import type { Attrs, Club, GameState, Player, Pos } from './types';
import { edadPampeano } from './edadesPampeano';
import { AJUSTE_CASI, AJUSTE_TRAYECTORIA, BANCO_CASI, edadUrba, type JugadorUrba, PLANTELES_URBA, XV_CASI } from './urba';

export const FECHAS_TOP14 = 26;
export const CLUBES_TOP14 = 14;

/** Suma los jugadores reales del club (si es de la URBA o del Pampeano). Devuelve cuántos hay de cada puesto, o null si es inventado. */
export function plantelUrba(g: GameState, rng: Rng, club: Club, nuevoId: () => string): Partial<Record<Pos, number>> | null {
  const cuenta: Partial<Record<Pos, number>> = {};
  const sinLado: Player[] = [];
  const clave = club.codigo?.slice(2) ?? '';
  const lista = club.codigo?.startsWith('U-') ? PLANTELES_URBA[clave] : club.codigo?.startsWith('P-') ? PLANTELES_PAMPEANO[clave] : undefined;
  if (!lista) return null;
  for (const [nombre, apellido, pos, pos2, nivel, capitan] of lista) {
    const p = generatePlayer(rng, nuevoId(), pos, club.reputacion + nivel + rng.normal(0, 2), (club.codigo!.startsWith('U-') ? edadUrba : edadPampeano)(clave, `${nombre} ${apellido}`));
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
  if (clave === 'CASI') asegurarXVCasi(g, club);
  if (clave === 'SPR') {
    asegurarPilarSporting(g, club);
    asegurarGarciaFierro(g);
  }
  return cuenta;
}

/**
 * Les pone la edad real a los jugadores de la URBA de una partida que ya los tenía con edad estimada.
 * A cada uno le suma las temporadas que lleva jugadas en la partida. No cambia lo que rinde hoy.
 */
export function corregirEdades(g: GameState) {
  ponerEdades(g, PLANTELES_URBA, edadUrba);
}

/** Lo mismo para los del Regional Pampeano. */
export function corregirEdadesPampeano(g: GameState) {
  ponerEdades(g, PLANTELES_PAMPEANO, edadPampeano);
}

function ponerEdades(g: GameState, planteles: Record<string, JugadorUrba[]>, edadDe: typeof edadUrba) {
  const reales = new Map<string, number>();
  for (const [clave, lista] of Object.entries(planteles))
    for (const [nombre, apellido, pos] of lista) {
      const edad = edadDe(clave, `${nombre} ${apellido}`);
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

/** Mueve todos los atributos de un jugador (menos la actitud), también los del arranque: lo que progresó queda. */
function subirNivel(p: Player, delta: number) {
  const mover = (a: Attrs) => {
    for (const k of ATTR_KEYS) if (k !== 'actitud') a[k] = Math.round(Math.min(97, Math.max(25, a[k] + delta)));
  };
  const antes = overall(p);
  mover(p.attrs);
  if (p.attrsInicio && p.attrsInicio !== p.attrs) mover(p.attrsInicio);
  const cambio = overall(p) - antes;
  p.ovrInicio += cambio;
  p.potencial = Math.max(overall(p), Math.min(94, p.potencial + cambio));
}

const nombreDe = (p: Player) => `${p.nombre} ${p.apellido}`;

/** Sube a un jugador hasta que ninguno de los otros lo iguale. */
function superar(p: Player | undefined, otros: Player[]) {
  for (let i = 0; p && i < 20 && otros.some((o) => o !== p && overall(o) >= overall(p)); i++) subirNivel(p, 1);
}

const PILAR_SPORTING = 'Josué Ballesteros';

/** Luca: Josué Ballesteros es el mejor pilar de Sporting. Se compara con los pilares reales del club, no con los que fichaste. */
function asegurarPilarSporting(g: GameState, club: Club) {
  const reales = new Set(PLANTELES_PAMPEANO.SPR.filter((j) => j[2] === 'PIL').map(([n, a]) => `${n} ${a}`));
  const pilares = club.plantel.map((id) => g.players[id]).filter((p) => p?.pos === 'PIL' && reales.has(nombreDe(p)));
  superar(pilares.find((p) => nombreDe(p) === PILAR_SPORTING), pilares);
}

/** Un buen titular del Top 14 en la segunda o la tercera línea: las figuras andan por los 83 a 87. */
const NIVEL_GARCIA_FIERRO = 79;

/**
 * Luca: Tomás García Fierro (Sporting) tiene nivel de Top 14 y juega de segunda o de tercera línea.
 * Sirve para partidas nuevas y guardadas: si ya era mejor, no lo baja. Devuelve su club.
 */
export function asegurarGarciaFierro(g: GameState): string | undefined {
  const p = Object.values(g.players).find((x) => nombreDe(x) === 'Tomás García Fierro' && !x.amigo);
  if (!p) return undefined;
  if (p.pos !== 'TER' && !p.pos2.includes('TER')) p.pos2 = [...p.pos2, 'TER'];
  for (let i = 0; i < 40 && overall(p) < NIVEL_GARCIA_FIERRO; i++) subirNivel(p, 1);
  // Lo que pide la tercera línea y no cuenta en la segunda: sube de a uno, siempre lo más flojo.
  const deTercera = ['velocidad', 'penetracion', 'recepcion'] as const;
  for (let i = 0; i < 150 && ratingAs(p.attrs, 'TER') < NIVEL_GARCIA_FIERRO - 2; i++) {
    const k = deTercera.reduce((x, y) => (p.attrs[y] < p.attrs[x] ? y : x));
    p.attrs[k] = Math.min(88, p.attrs[k] + 1);
    if (p.attrsInicio && p.attrsInicio !== p.attrs) p.attrsInicio[k] = Math.min(88, p.attrsInicio[k] + 1);
  }
  // Buen nivel, pero no de los mejores.
  p.potencial = Math.max(overall(p), Math.min(p.potencial, 84));
  return p.clubId ?? undefined;
}

/** Partidas guardadas: Josué Ballesteros llega a Sporting. Devuelve si es tu club. */
export function sumarPilarSporting(g: GameState, rng: Rng, nuevoId: () => string): boolean {
  const club = Object.values(g.clubs).find((c) => c.codigo === 'P-SPR');
  if (!club || Object.values(g.players).some((p) => nombreDe(p) === PILAR_SPORTING)) return false;
  const [nombre, apellido, pos, pos2, nivel] = PLANTELES_PAMPEANO.SPR.find(([n, a]) => `${n} ${a}` === PILAR_SPORTING)!;
  const p = generatePlayer(rng, nuevoId(), pos, club.reputacion + nivel, edadPampeano('SPR', PILAR_SPORTING));
  Object.assign(p, { nombre, apellido, pos2: [...pos2], clubId: club.id });
  ponerLadoReal(p);
  g.players[p.id] = p;
  club.plantel.push(p.id);
  assignDorsal(club, g.players, p);
  asegurarPilarSporting(g, club);
  const mio = club.id === g.userClubId;
  if (!mio) club.xv = bestXV(club, g.players);
  return mio;
}

/**
 * El XV del CASI es el que armó Luca: cada titular queda apenas mejor que los otros del club en su puesto.
 * Solo compara entre los jugadores reales del CASI: los que fichaste no cuentan.
 */
function asegurarXVCasi(g: GameState, club: Club) {
  const reales = new Set(PLANTELES_URBA.CASI.map(([n, a]) => `${n} ${a}`));
  const suyos = club.plantel.map((id) => g.players[id]).filter((p) => p && !p.amigo && reales.has(nombreDe(p)));
  const de = (n: string) => suyos.find((p) => nombreDe(p) === n);
  const titulares = XV_CASI.map(de).filter((p): p is Player => !!p);
  const pilar = de('Joaquín Domínguez Perdigón');
  superar(pilar, suyos.filter((p) => p.pos === 'PIL'));
  for (let i = 0; i < 20; i++) {
    // Se compara a todos sanos y descansados.
    const sanos = Object.fromEntries(suyos.map((p) => [p.id, { ...p, energia: 100, moral: 75, lesion: 0, en7: undefined }]));
    const xv = bestXV({ ...club, plantel: suyos.map((p) => p.id) }, sanos, [], (p): p is Player => !!p);
    const faltan = titulares.filter((p) => !xv.includes(p.id));
    if (!faltan.length) break;
    for (const p of faltan) subirNivel(p, 1);
  }
  for (const n of BANCO_CASI) {
    const p = de(n);
    superar(p, suyos.filter((o) => o.pos === p?.pos && !titulares.includes(o)));
  }
  superar(pilar, suyos.filter((p) => p.pos === 'PIL'));
  // Ochoa, el mejor en el line.
  const ochoa = de('Salvador Ochoa');
  if (ochoa) for (const k of ['salto', 'fuerzaLine'] as const) ochoa.attrs[k] = Math.max(ochoa.attrs[k], Math.min(97, 1 + Math.max(...suyos.filter((p) => p !== ochoa).map((p) => p.attrs[k]))));
}

/** Pone en la cancha el XV de Luca. Deja como está cada camiseta cuyo titular no está disponible. */
export function ponerXVCasi(g: GameState, club: Club) {
  const ids = XV_CASI.map((n) => club.plantel.map((id) => g.players[id]).find((p) => puedeSerTitular(p) && !p.amigo && nombreDe(p) === n)?.id ?? null);
  club.xv = bestXV(club, g.players, ids);
}

/** Partidas guardadas: el CASI como lo armó Luca. Suma a los que faltaban y sube a los titulares. Devuelve si tocó tu club. */
export function corregirCasi(g: GameState, rng: Rng, nuevoId: () => string): boolean {
  const club = Object.values(g.clubs).find((c) => c.codigo === 'U-CASI');
  if (!club) return false;
  const datos = new Map(PLANTELES_URBA.CASI.map((j) => [`${j[0]} ${j[1]}`, j]));
  for (const p of Object.values(g.players)) {
    const d = datos.get(nombreDe(p));
    // Phelan pasa de wing a centro; los demás tienen que coincidir en el puesto (puede haber un inventado con el mismo nombre).
    const phelan = nombreDe(p) === 'Tomás Phelan' && p.pos === 'WIN';
    if (!d || p.amigo || (p.pos !== d[2] && !phelan)) continue;
    const antes = overall(p);
    p.pos = d[2];
    p.pos2 = [...new Set([...(p.pos2 ?? []), ...d[3]])].filter((x) => x !== p.pos);
    // Al cambiar de puesto la media es la misma que tenía.
    if (phelan) for (let i = 0; i < 20 && overall(p) < antes; i++) subirNivel(p, 1);
    if (AJUSTE_CASI[nombreDe(p)]) subirNivel(p, AJUSTE_CASI[nombreDe(p)]);
  }
  for (const n of ['Alejo Lavayén', 'Nicanor Castillo']) {
    const [nombre, apellido, pos, pos2, nivel] = datos.get(n)!;
    if (Object.values(g.players).some((p) => nombreDe(p) === n)) continue;
    const p = generatePlayer(rng, nuevoId(), pos, club.reputacion + nivel, edadUrba('CASI', n));
    Object.assign(p, { nombre, apellido, pos2: [...pos2], clubId: club.id });
    g.players[p.id] = p;
    club.plantel.push(p.id);
    assignDorsal(club, g.players, p);
  }
  asegurarXVCasi(g, club);
  ponerXVCasi(g, club);
  return club.id === g.userClubId;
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
    subirNivel(p, d.delta);
  }
}

/** Partidas de antes del Top 14: entran los 14 clubes de la URBA. Después, dejarTop14YPampeano acomoda a los que estaban. */
export function pasarATop14(g: GameState, rng: Rng): string {
  const exA = divisionClubs(g, 'A');
  // Los de la URBA tienen que ser tan fuertes como los que estaban en Primera.
  const prom = exA.reduce((s, c) => s + c.reputacion, 0) / Math.max(1, exA.length);
  const extra = Math.max(0, Math.round(prom - 71));
  let n = Math.max(-1, ...Object.keys(g.clubs).map((id) => (/^c\d+$/.test(id) ? Number(id.slice(1)) : -1))) + 1;
  for (const c of exA) c.division = 'B';
  for (const s of CLUB_SEEDS_URBA) addClub(g, rng, `c${n++}`, s, Math.min(82, s.rep! + extra));
  g.fechas = FECHAS_TOP14;
  marcarPumas7(g);
  return `La primera división ahora es el Top 14, con los clubes y jugadores de la URBA, y la liga tiene ${FECHAS_TOP14} fechas.`;
}

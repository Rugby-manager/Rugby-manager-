// Los Pumas que juegan afuera: cada tanto uno vuelve al país, a su club de origen.
// Si es el tuyo, te avisan y elegís: te lo quedás, lo vendés o lo dejás libre.
import { fechasRestantes } from './club';
import { ponerLadoReal } from './lados';
import { MAX_SQUAD, factorSueldo, logMoney } from './market';
import { assignDorsal, generatePlayer, marketValue, overall, wageFor } from './players';
import { Rng, clamp } from './rng';
import type { Club, GameState, Player, Pos } from './types';

/**
 * nombre, apellido, puesto, otros puestos, media estimada, edad a fin de 2026, club de origen y,
 * si ese club está en el juego, su código.
 */
type Puma = [string, string, Pos, Pos[], number, number, string, string?];

/**
 * Los que jugaron o fueron citados en 2026 (sin Wade y Penoucos, que ya están en su club).
 * Clubes de origen: lospumas.com.ar y ESPN. Las medias son estimadas. Kremer y Vivas se formaron en
 * Concordia y Rafaela, pero su último club en el país fue Atlético del Rosario.
 */
export const PUMAS: Puma[] = [
  ['Pablo', 'Matera', 'TER', [], 89, 33, 'Alumni', 'U-ALU'],
  ['Tomás', 'Rapetti', 'PIL', [], 83, 21, 'Alumni', 'U-ALU'],
  ['Julián', 'Montoya', 'HOO', [], 90, 33, 'Newman', 'U-NEW'],
  ['Guido', 'Petti', 'SEG', ['TER'], 88, 32, 'SIC', 'U-SIC'],
  ['Justo', 'Piccardo', 'CEN', [], 86, 24, 'SIC', 'U-SIC'],
  ['Tomás', 'Lavanini', 'SEG', [], 86, 33, 'Hindú', 'U-HIN'],
  ['Matías', 'Moroni', 'CEN', ['WIN'], 85, 35, 'CUBA', 'U-CUBA'],
  ['Simón', 'Benítez Cruz', 'MSC', [], 85, 27, 'CUBA', 'U-CUBA'],
  ['Lucio', 'Cinti', 'CEN', ['WIN'], 88, 26, 'La Plata', 'U-LPR'],
  ['Ignacio', 'Ruiz', 'HOO', [], 85, 25, 'Regatas', 'U-RBV'],
  ['Bautista', 'Bernasconi', 'HOO', [], 84, 25, 'CASI', 'U-CASI'],
  ['Gerónimo', 'Prisciantelli', 'APE', ['FUL'], 85, 27, 'CASI', 'U-CASI'],
  ['Ignacio', 'Mendy', 'WIN', [], 85, 26, 'Los Tilos', 'U-TIL'],
  ['Marcos', 'Kremer', 'TER', ['SEG'], 88, 29, 'Atlético del Rosario', 'U-ROS'],
  ['Mayco', 'Vivas', 'PIL', [], 86, 28, 'Atlético del Rosario', 'U-ROS'],
  ['Joel', 'Sclavi', 'PIL', [], 87, 32, 'Pueyrredón', 'P-PUE'],
  // Su club no está en el juego: cuando vuelven quedan libres.
  ['Bautista', 'Delguy', 'WIN', ['FUL'], 86, 29, 'Pucará'],
  ['Santiago', 'Grondona', 'TER', [], 86, 28, 'Champagnat'],
  ['Benjamín', 'Grondona', 'TER', [], 83, 22, 'Champagnat'],
  ['Benjamín', 'Elizalde', 'FUL', ['CEN'], 83, 22, 'Tigres RC'],
  ['Pedro', 'Delgado', 'PIL', [], 84, 29, 'Old Lions'],
  ['Francisco', 'Coria Marchetti', 'PIL', [], 83, 26, 'Lince'],
  ['Francisco', 'Moreno', 'PIL', [], 83, 24, 'Universitario de Tucumán'],
  ['Thomas', 'Gallo', 'PIL', [], 88, 27, 'Universitario de Tucumán'],
  ['Boris', 'Wenger', 'PIL', [], 84, 24, 'Jockey de Villa María'],
  ['Rodrigo', 'Martínez', 'PIL', [], 82, 28, ''],
  ['Facundo', 'Bosch', 'HOO', [], 83, 35, ''],
  ['Leonel', 'Oviedo', 'HOO', [], 82, 28, 'Córdoba Athletic'],
  ['Joaquín', 'Oviedo', 'TER', [], 86, 25, 'Córdoba Athletic'],
  ['Matías', 'Alemanno', 'SEG', [], 85, 35, 'La Tablada'],
  ['Franco', 'Molina', 'SEG', [], 84, 29, 'Jockey Club de Córdoba'],
  ['Efraín', 'Elías', 'SEG', ['TER'], 85, 22, 'Jockey Club de Córdoba'],
  ['Pedro', 'Rubiolo', 'SEG', ['TER'], 87, 24, 'CRAR de Rafaela'],
  ['Juan Martín', 'González', 'TER', [], 90, 26, 'Marista de Mendoza'],
  ['Joaquín', 'Moro', 'TER', [], 85, 25, 'Argentino de Bahía Blanca'],
  ['Facundo', 'Cardozo', 'TER', [], 81, 25, 'Teqüe'],
  ['Facundo', 'Isa', 'TER', [], 87, 33, 'Santiago Lawn Tennis'],
  ['Gonzalo', 'García', 'MSC', [], 86, 27, 'Natación y Gimnasia de Tucumán'],
  ['Agustín', 'Moyano', 'MSC', [], 83, 25, 'Córdoba Athletic'],
  ['Gonzalo', 'Bertranou', 'MSC', [], 85, 33, 'Los Tordos'],
  ['Tomás', 'Albornoz', 'APE', ['CEN'], 89, 29, 'Tucumán Rugby'],
  ['Nicolás', 'Roger', 'APE', ['FUL'], 82, 26, 'Santiago Lawn Tennis'],
  ['Santiago', 'Carreras', 'APE', ['FUL', 'WIN'], 88, 28, 'Córdoba Athletic'],
  ['Santiago', 'Chocobares', 'CEN', [], 89, 27, 'Duendes'],
  ['Faustino', 'Sánchez Valarolo', 'CEN', [], 83, 22, 'Palermo Bajo'],
  ['Mateo', 'Carreras', 'WIN', [], 88, 27, 'Los Tarcos'],
  ['Rodrigo', 'Isgró', 'WIN', ['FUL'], 88, 27, 'Mendoza RC'],
  ['Mateo', 'Soler', 'FUL', ['WIN'], 82, 23, 'Tala'],
  ['Juan Cruz', 'Mallía', 'FUL', ['CEN', 'WIN'], 90, 30, 'Jockey Club de Córdoba'],
];

export interface PumasEstado {
  /** Los que siguen jugando afuera. */
  afuera: string[];
  temporada: number;
  /** Quiénes vuelven esta temporada y después de qué fecha. */
  vuelven: { clave: string; fecha: number }[];
  /** Volvieron a tu club y esperan tu respuesta. */
  esperan: { jugador: Player; clubId: string; round: number }[];
  /** Clubes que ya dirigías cuando volvió uno: el primero vuelve seguro y pronto. */
  avisados: string[];
}

/** Cuántas fechas te espera antes de quedar libre. */
export const ESPERA_PUMA = 3;
/** Vuelve a su casa: pide un poco menos de sueldo. */
const SUELDO_CASA = 0.8;
/** Llegó gratis: por venderlo te pagan menos de la mitad de lo que vale. */
const PARTE_VENTA = 0.4;

const claveDe = (p: Puma) => `${p[0]} ${p[1]}`;
const datos = (clave: string) => PUMAS.find((p) => claveDe(p) === clave);
const edadEn = (p: Puma, temporada: number) => p[5] + temporada - 2027;
const clubDe = (g: GameState, p: Puma): Club | undefined => (p[7] ? Object.values(g.clubs).find((c) => c.codigo === p[7]) : undefined);
/** Probabilidad de volver en una temporada: los grandes vuelven a terminar en su club; los pibes casi nunca. */
const ganas = (edad: number) => (edad >= 35 ? 0.7 : edad >= 33 ? 0.45 : edad >= 30 ? 0.22 : edad >= 27 ? 0.1 : 0.05);

/**
 * Luca: si dirigís Pueyrredón, Sclavi no vuelve enseguida sino cuando ya está grande, pero vuelve seguro:
 * a los 33 puede ser y a los 34 no falla (segunda o tercera temporada).
 */
const DE_GRANDE = 'Joel Sclavi';
const ganasDe = (g: GameState, p: Puma) => {
  const edad = edadEn(p, g.temporada);
  if (claveDe(p) !== DE_GRANDE || clubDe(g, p)?.id !== g.userClubId) return ganas(edad);
  return edad >= 34 ? 1 : edad >= 33 ? 0.5 : 0;
};
/** Los grandes vuelven para terminar la carrera en su club. */
export const motivoVuelta = (j: Player) => (j.edad >= 33 ? 'ya está grande y decidió volver a su club para terminar ahí la carrera' : 'dejó de jugar afuera y volvió a su club');

const nombreDe = (p: Pick<Player, 'nombre' | 'apellido'>) => `${p.nombre} ${p.apellido}`;

function estado(g: GameState): PumasEstado {
  return (g.pumas ??= { afuera: PUMAS.map(claveDe), temporada: 0, vuelven: [], esperan: [], avisados: [] });
}

/** Sortea quiénes vuelven en la temporada. */
function planear(g: GameState, e: PumasEstado, rng: Rng) {
  e.temporada = g.temporada;
  e.vuelven = [];
  // A los 38 ya colgaron los botines.
  e.afuera = e.afuera.filter((k) => datos(k) && edadEn(datos(k)!, g.temporada) < 38);
  const desde = Math.ceil(g.round);
  const hasta = (g.fechas ?? 18) - 4;
  if (desde > hasta) return;
  for (const k of e.afuera) {
    const p = datos(k)!;
    // El club de la URBA todavía no entró en esta partida: vuelve más adelante.
    if (p[7] && !clubDe(g, p)) continue;
    if (rng.chance(ganasDe(g, p))) e.vuelven.push({ clave: k, fecha: rng.int(desde, hasta) });
  }
}

function crear(g: GameState, p: Puma): Player {
  const clave = claveDe(p);
  let h = 11;
  for (const ch of clave) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const anios = g.temporada - 2027;
  const edad = edadEn(p, g.temporada);
  // Los años que pasaron afuera: los pibes crecen hasta los 27 y desde los 32 bajan.
  const crece = Math.min(anios, Math.max(0, 27 - p[5]));
  const baja = Math.max(0, edad - 31) - Math.max(0, p[5] - 31);
  const nivel = clamp(p[4] + crece - baja * 1.5, 70, 90);
  const j = generatePlayer(new Rng(h || 11), `pu${(g.nextId++).toString(36)}`, p[2], nivel, edad);
  Object.assign(j, { nombre: p[0], apellido: p[1], pos2: [...p[3]], puma: true, moral: 80 });
  ponerLadoReal(j);
  j.potencial = edad <= 25 ? Math.max(overall(j), Math.min(94, overall(j) + (26 - edad) * 2)) : overall(j);
  return j;
}

function quedaLibre(g: GameState, j: Player) {
  j.clubId = null;
  j.sueldo = wageFor(j);
  g.players[j.id] = j;
  if (!g.libres.includes(j.id)) g.libres.push(j.id);
}

function entra(g: GameState, c: Club, j: Player) {
  j.clubId = c.id;
  j.contrato = j.edad >= 32 ? 1 : 2;
  g.players[j.id] = j;
  c.plantel.push(j.id);
  assignDorsal(c, g.players, j);
}

const origen = (p: Puma) => (p[6] ? `${p[6]}, el club donde se formó, no juega este torneo` : 'Todavía no tiene club');

/** Después de cada fecha: los que vuelven. Devuelve las noticias. */
export function pumasQueVuelven(g: GameState, rng: Rng): { titulo: string; texto: string }[] {
  if (g.career?.despedido) return [];
  const e = estado(g);
  const out: { titulo: string; texto: string }[] = [];
  // Los que se cansaron de esperar tu respuesta, o su club ya no es el tuyo.
  for (const x of esperandoTodos(g)) {
    const quedan = quedanFechas(g, x);
    if (x.clubId === g.userClubId && quedan > 0) continue;
    e.esperan = e.esperan.filter((y) => y !== x);
    if (x.clubId !== g.userClubId && g.clubs[x.clubId]) {
      entra(g, g.clubs[x.clubId], x.jugador);
      continue;
    }
    quedaLibre(g, x.jugador);
    out.push({ titulo: `${x.jugador.apellido} quedó libre`, texto: `No le contestaste a ${nombreDe(x.jugador)} y se cansó de esperar. Está en Mercado > Libres.` });
  }
  if (g.phase !== 'regular') return out;
  if (e.temporada !== g.temporada) planear(g, e, rng);
  const user = g.clubs[g.userClubId];
  // El primero de tu club vuelve seguro, y pronto: el más grande.
  if (user.codigo && !e.avisados.includes(user.id)) {
    const mios = e.afuera.map((k) => datos(k)!).filter((p) => p[7] === user.codigo && claveDe(p) !== DE_GRANDE).sort((a, b) => b[5] - a[5]);
    e.avisados.push(user.id);
    if (mios.length) {
      const k = claveDe(mios[0]);
      e.vuelven = e.vuelven.filter((v) => v.clave !== k);
      e.vuelven.push({ clave: k, fecha: Math.ceil(g.round) + rng.int(0, 2) });
    }
  }
  const llegan = e.vuelven.filter((v) => v.fecha < g.round && e.afuera.includes(v.clave));
  e.vuelven = e.vuelven.filter((v) => !llegan.includes(v));
  for (const v of llegan) {
    const p = datos(v.clave)!;
    e.afuera = e.afuera.filter((k) => k !== v.clave);
    // Ya está en la partida (por ejemplo, con los Pumas 7): no se repite.
    if (Object.values(g.players).some((x) => nombreDe(x) === v.clave && x.pos === p[2])) continue;
    const j = crear(g, p);
    const c = clubDe(g, p);
    if (!c) {
      quedaLibre(g, j);
      out.push({ titulo: `🇦🇷 ${j.apellido} volvió al país`, texto: `El Puma ${nombreDe(j)} (${overall(j)} de media, ${j.edad} años) dejó de jugar afuera. ${origen(p)}: está en Mercado > Libres.` });
    } else if (c.id === user.id) {
      e.esperan.push({ jugador: j, clubId: c.id, round: Math.ceil(g.round) });
      out.push({ titulo: `🇦🇷 ${j.apellido} volvió a ${c.nombre}`, texto: `${nombreDe(j)} ${motivoVuelta(j)}. Lo tenés disponible: decidí si te lo quedás, lo vendés o lo dejás libre.` });
    } else {
      entra(g, c, j);
      out.push({ titulo: `🇦🇷 ${j.apellido} volvió a ${c.nombre}`, texto: `El Puma ${nombreDe(j)} (${overall(j)} de media, ${j.edad} años) dejó de jugar afuera y volvió a su club de origen.` });
    }
  }
  return out;
}

type Espera = PumasEstado['esperan'][number];
const esperandoTodos = (g: GameState): Espera[] => [...(g.pumas?.esperan ?? [])];
/** Los que volvieron a tu club y esperan que decidas. */
export const pumasEsperando = (g: GameState): Espera[] => esperandoTodos(g).filter((x) => x.clubId === g.userClubId);
export const quedanFechas = (g: GameState, x: Espera) => (g.phase === 'regular' ? x.round + ESPERA_PUMA - Math.ceil(g.round) : 0);

export const sueldoPuma = (g: GameState, j: Player) => Math.round((wageFor(j) * SUELDO_CASA * factorSueldo(g)) / 1000) * 1000;
export const ventaPuma = (j: Player) => Math.round((marketValue(j) * PARTE_VENTA) / 100_000) * 100_000;

function tomar(g: GameState, id: string): Espera {
  const x = pumasEsperando(g).find((y) => y.jugador.id === id);
  if (!x) throw new Error('Ya no está esperando tu respuesta.');
  return x;
}
const listo = (g: GameState, x: Espera) => (g.pumas!.esperan = g.pumas!.esperan.filter((y) => y !== x));

/** Te lo quedás: no pagás pase, solo el sueldo. */
export function quedarsePuma(g: GameState, id: string): string {
  const x = tomar(g, id);
  const user = g.clubs[g.userClubId];
  const sueldo = sueldoPuma(g, x.jugador);
  if (user.plantel.length >= MAX_SQUAD) throw new Error(`Tu plantel está lleno (máximo ${MAX_SQUAD}). Vendé, prestá o liberá a alguien y volvé a contestarle desde Inicio.`);
  if (user.presupuesto < sueldo * fechasRestantes(g)) throw new Error('No te alcanza la caja para su sueldo de lo que queda de la temporada. Juntá plata y volvé a contestarle desde Inicio.');
  listo(g, x);
  entra(g, user, x.jugador);
  x.jugador.sueldo = sueldo;
  // Si lo vendés esta misma temporada, te pagan lo mismo que si lo vendías ahora.
  x.jugador.compra = { temporada: g.temporada, precio: ventaPuma(x.jugador) };
  return `¡${nombreDe(x.jugador)} vuelve a jugar en ${user.nombre}! Ya está en el plantel, con la ${x.jugador.dorsal}.`;
}

/** Lo vendés sin que llegue a jugar: se lo lleva un club de los grandes que tenga la plata. */
export function venderPuma(g: GameState, id: string): string {
  const x = tomar(g, id);
  const j = x.jugador;
  const precio = ventaPuma(j);
  const enPuesto = (c: Club) => c.plantel.filter((i) => g.players[i]?.pos === j.pos).length;
  const c = Object.values(g.clubs)
    .filter((k) => k.id !== g.userClubId && k.division !== 'X' && k.plantel.length < MAX_SQUAD && k.presupuesto >= precio)
    .sort((a, b) => b.reputacion - enPuesto(b) * 2 - (a.reputacion - enPuesto(a) * 2))[0];
  if (!c) throw new Error('Ningún club tiene la plata para comprarlo ahora. Quedátelo o dejalo libre.');
  listo(g, x);
  entra(g, c, j);
  j.sueldo = wageFor(j);
  c.presupuesto -= precio;
  g.clubs[g.userClubId].presupuesto += precio;
  logMoney(g, `Venta de ${nombreDe(j)} (${c.corto})`, precio);
  return `Vendiste a ${nombreDe(j)} a ${c.nombre}.`;
}

/** Lo dejás: queda libre y lo puede fichar cualquiera (vos también). */
export function dejarPuma(g: GameState, id: string): string {
  const x = tomar(g, id);
  listo(g, x);
  quedaLibre(g, x.jugador);
  return `${nombreDe(x.jugador)} queda libre. Si cambiás de idea, está en Mercado > Libres.`;
}

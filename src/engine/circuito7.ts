// Los Pumas 7: jugadores libres que podés fichar, pero que se van con la Selección de seven
// cada vez que hay una etapa del Circuito Mundial, y después vuelven al club.
import { FECHAS_VIEJAS, etapasDe, type Etapa7 } from './calendario7';
import { fechaRonda, iso } from './calendario';
import { ATTR_KEYS, generatePlayer, isAvailable, overall, ratingAs, wageFor } from './players';
import { preseasonPending } from './preseason';
import { Rng } from './rng';
import { fechaClub } from './seleccion';
import type { GameState, Pos } from './types';

/** nombre, apellido, puesto, otros puestos, media estimada, edad a fin de 2026. */
type Puma7 = [string, string, Pos, Pos[], number, number];

/**
 * El plantel de fines de 2026 que no está en ningún club del juego. Las edades de Castro y Massun
 * no están publicadas; las medias (y los puestos que nadie publicó) son estimados.
 */
export const PUMAS7: Puma7[] = [
  ['Marcos', 'Moneta', 'FUL', ['WIN', 'CEN'], 87, 26],
  ['Luciano', 'González', 'WIN', ['CEN'], 86, 29],
  ['Santiago', 'Mare', 'CEN', ['APE', 'FUL'], 84, 30],
  ['Joaquín', 'Pellandini', 'APE', ['MSC'], 83, 27],
  ['Santiago', 'Vera Feld', 'FUL', ['WIN'], 83, 25],
  ['Matteo', 'Graziano', 'WIN', [], 83, 25],
  ['Gregorio', 'Pérez Pardo', 'WIN', ['CEN'], 81, 22],
  ['Santiago', 'Álvarez', 'CEN', [], 80, 32],
  ['Santino', 'Zangara', 'CEN', ['WIN'], 80, 22],
  ['Sebastián', 'Dubuc', 'WIN', ['FUL'], 80, 21],
  ['Martiniano', 'Arrieta', 'WIN', [], 79, 21],
  ['Juan Patricio', 'Batac', 'CEN', ['WIN'], 78, 21],
  ['Bautista', 'Lescano', 'WIN', [], 74, 20],
  ['Santiago', 'Castro', 'WIN', ['CEN'], 72, 21],
  ['Juan Cruz', 'Massun', 'CEN', ['WIN'], 72, 21],
];

/** Los que ya juegan en un club del Top 14: siguen en su club, pero también se van cuando hay circuito. */
const CON_CLUB = ['Francisco Calello|FUL', 'Luca Juliano|CEN', 'Pedro Addiechi|WIN', 'Pedro de Haro|CEN'];

const sinTilde = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();
const idDe = (nombre: string, apellido: string) => `s7${sinTilde(nombre + apellido)}`;

/** Marca a los Pumas 7 que ya están en los clubes de la URBA. */
export function marcarPumas7(g: GameState) {
  for (const p of Object.values(g.players)) if (!p.amigo && p.clubId && CON_CLUB.includes(`${p.nombre} ${p.apellido}|${p.pos}`)) p.pumas7 = true;
}

/** Pone a los Pumas 7 en la lista de libres (una sola vez por partida). */
export function sumarPumas7(g: GameState) {
  for (const [nombre, apellido, pos, pos2, nivel, edad] of PUMAS7) {
    const id = idDe(nombre, apellido);
    if (g.players[id]) continue;
    let h = 7;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const p = generatePlayer(new Rng(h || 7), id, pos, nivel, edad);
    // En el seven se corre mucho: son rápidos y resistentes. El resto se acomoda para que la media quede en su nivel.
    p.attrs.velocidad = Math.max(p.attrs.velocidad, Math.min(97, nivel + 7));
    p.attrs.resistencia = Math.max(p.attrs.resistencia, Math.min(95, nivel + 5));
    for (let k = 0; k < 30 && Math.round(ratingAs(p.attrs, pos)) !== nivel; k++) {
      const d = ratingAs(p.attrs, pos) < nivel ? 1 : -1;
      for (const a of ATTR_KEYS) if (a !== 'velocidad' && a !== 'resistencia' && a !== 'actitud' && a !== 'liderazgo') p.attrs[a] = Math.min(97, Math.max(25, p.attrs[a] + d));
    }
    const o = overall(p);
    Object.assign(p, {
      nombre, apellido, pos2: [...pos2], pumas7: true, clubId: null,
      attrsInicio: { ...p.attrs }, ovrInicio: o,
      potencial: edad <= 25 ? Math.min(92, Math.round(o + (26 - edad) * 1.8)) : o + 1,
    });
    p.sueldo = wageFor(p);
    g.players[id] = p;
    g.libres.push(id);
  }
  marcarPumas7(g);
}

/** La etapa que se está jugando (o para la que ya viajaron) ese día. */
const etapaEl = (y: number, dia: string): Etapa7 | undefined => etapasDe(y).find((e) => dia >= iso(e.salen) && dia <= iso(e.vuelven));

export function etapaActual(g: GameState): Etapa7 | undefined {
  return g.phase === 'fin' ? undefined : etapaEl(g.temporada, fechaClub(g));
}

/** Fechas de la liga que se pierden por el circuito esta temporada. */
export function fechasSin7(g: GameState): number[] {
  return Array.from({ length: g.fechas ?? FECHAS_VIEJAS }, (_, i) => i + 1).filter((r) => etapaEl(g.temporada, iso(fechaRonda(g.temporada, r, g.fechas))));
}

/** La próxima fecha de la liga en la que ya están de vuelta. */
export function vuelven7(g: GameState): number {
  const sin = new Set(fechasSin7(g));
  let r = preseasonPending(g) ? 1 : Math.ceil(g.round);
  while (sin.has(r)) r++;
  return r;
}

/** Con menos de estos disponibles no hay equipo: la UAR te deja a los que hagan falta. */
const MINIMO = 18;

/** Se van o vuelven según el día en que está la partida. Devuelve la noticia para tu club, si hay. */
export function actualizarCircuito7(g: GameState): { titulo: string; texto: string; viajan?: boolean } | null {
  const e = etapaActual(g);
  const sede = e?.sede;
  const mios = (g.clubs[g.userClubId]?.plantel ?? []).map((id) => g.players[id]).filter((p) => p?.pumas7);
  const antes = new Map(mios.map((p) => [p.id, p.en7]));
  for (const p of Object.values(g.players)) {
    if (p.pumas7 && sede) p.en7 = sede;
    else if (p.en7) delete p.en7;
  }
  if (sede) {
    for (const c of Object.values(g.clubs)) {
      const afuera = c.plantel.map((id) => g.players[id]).filter((p) => p?.en7 && p.lesion === 0).sort((a, b) => overall(a) - overall(b));
      let hay = c.plantel.filter((id) => isAvailable(g.players[id])).length;
      while (hay < MINIMO && afuera.length) {
        delete afuera.shift()!.en7;
        hay++;
      }
    }
  }
  const lista = (ps: typeof mios) => ps.map((p) => p.apellido).join(', ').replace(/, ([^,]*)$/, ' y $1');
  const seVan = mios.filter((p) => p.en7 && p.en7 !== antes.get(p.id));
  const volvieron = mios.filter((p) => !p.en7 && antes.get(p.id));
  if (seVan.length)
    return { viajan: true, titulo: `✈️ Circuito de seven: ${sede}`, texto: `${lista(seVan)} ${seVan.length > 1 ? 'viajan' : 'viaja'} con los Pumas 7. ${vuelta(g)}` };
  if (volvieron.length)
    return { titulo: '🛬 Volvieron los Pumas 7', texto: `${lista(volvieron)} ya ${volvieron.length > 1 ? 'están' : 'está'} de nuevo en el club y ${volvieron.length > 1 ? 'pueden' : 'puede'} jugar.` };
  return null;
}

/** "Vuelve para la fecha 7." */
export const vuelta = (g: GameState) => {
  const r = vuelven7(g);
  return r > (g.fechas ?? FECHAS_VIEJAS) ? 'Vuelve cuando termina la etapa.' : `Vuelta: fecha ${r}.`;
};

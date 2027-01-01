// Entrenador de patadas: trabaja aparte con hasta tres jugadores que elige el DT y les sube la patada.
import { staffEstrellas } from './club';
import { Rng } from './rng';
import type { AttrKey, Club, Player } from './types';

export const MAX_PATEADORES = 3;
/** Lo que enseña. El resto de los atributos no los toca. */
const PATADA: AttrKey[] = ['precision', 'potencia'];
/** Puntos de patada (precisión y potencia juntas) que gana por temporada un jugador de 22 a 29 años, según las estrellas. */
export const PUNTOS_PATEO = [0, 3, 4.5, 6, 8, 10];
/** Hasta cuánto sabe enseñar: el que ya patea mejor que esto no aprende nada más con él. */
export const TECHO_PATEO = [0, 74, 79, 84, 89, 94];

const SEMANAS = 18;
/** La técnica se aprende a cualquier edad, pero a los más grandes les cuesta un poco más. */
const edadF = (edad: number) => (edad <= 21 ? 1.25 : edad <= 29 ? 1 : edad <= 33 ? 0.75 : 0.5);

/** La patada en un solo número: la precisión pesa más que la potencia. */
export const nivelPatada = (p: Player) => Math.round(p.attrs.precision * 0.7 + p.attrs.potencia * 0.3);
/** Lo que subió (o bajó) la patada en la temporada, sumando precisión y potencia. */
export const subioPatada = (p: Player) => PATADA.reduce((s, k) => s + p.attrs[k] - (p.attrsInicio?.[k] ?? p.attrs[k]), 0);

/** Los elegidos que siguen en el club. */
export const pateadores = (c: Club) => (c.pateadores ?? []).filter((id) => c.plantel.includes(id)).slice(0, MAX_PATEADORES);

/** ¿Todavía tiene algo para enseñarle? */
export const puedeEnseniar = (estrellas: number, p: Player) => PATADA.some((k) => p.attrs[k] < TECHO_PATEO[estrellas]);

/** Suma o saca a un jugador del grupo del entrenador de patadas. */
export function elegirPateador(c: Club, id: string) {
  const xs = pateadores(c);
  if (xs.includes(id)) {
    c.pateadores = xs.filter((x) => x !== id);
    return;
  }
  if (!c.plantel.includes(id)) throw new Error('Ese jugador no está en tu club.');
  if (xs.length >= MAX_PATEADORES) throw new Error(`Trabaja con ${MAX_PATEADORES} jugadores como mucho: sacá a uno primero.`);
  c.pateadores = [...xs, id];
}

/**
 * Una semana con el entrenador de patadas. Se suma al entrenamiento de cada uno, pero si esa semana
 * la patada ya le subió con su plan, no sube otra vez: así nadie crece de golpe.
 */
export function entrenarPateadores(c: Club, players: Record<string, Player>, rng: Rng, ritmo: number, yaSubio: { playerId: string; attr: AttrKey }[]) {
  const e = staffEstrellas(c, 'pateo');
  const out: { playerId: string; attr: AttrKey }[] = [];
  if (!e || c.entrenamiento.intensidad === 'descanso') return out;
  for (const id of pateadores(c)) {
    const p = players[id];
    if (!p || p.lesion > 0 || p.en7 || p.ausente) continue;
    if (yaSubio.some((m) => m.playerId === id && PATADA.includes(m.attr))) continue;
    const ks = PATADA.filter((k) => p.attrs[k] < TECHO_PATEO[e]);
    if (!ks.length || !rng.chance((PUNTOS_PATEO[e] / SEMANAS) * edadF(p.edad) * ritmo)) continue;
    const k = rng.weighted(ks, ks.map((x) => (x === 'precision' ? 0.65 : 0.35)));
    p.attrs[k]++;
    out.push({ playerId: id, attr: k });
  }
  return out;
}

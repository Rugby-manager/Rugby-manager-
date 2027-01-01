// Psicólogo o psicóloga del plantel: cada fecha les levanta la moral a los jugadores del club.
import type { Club, GameState, Player } from './types';
import { MORAL_BIEN } from './players';

/** Puntos de moral por fecha según las estrellas. Con 5 compensa más de la mitad de una derrota común. */
export const ANIMO = [0, 1, 1, 2, 2, 3];
/** Los bajoneados (los que por eso rinden menos) son su prioridad: con ellos adelanta más. */
export const ANIMO_BAJON = [0, 2, 3, 4, 5, 6];
/** Hasta acá levanta solo: la euforia la dan los triunfos, no el consultorio. */
export const TECHO_ANIMO = 80;

// staff.psicologo guarda 0,6 por estrella, como los demás empleados.
const estrellas = (c?: Club | null) => Math.round((c?.staff?.psicologo ?? 0) / 0.6);
export const bajoneado = (p: Player) => p.moral < MORAL_BIEN;

/** El trabajo de una fecha con un jugador del club. */
export function animar(c: Club | null | undefined, p: Player) {
  const e = estrellas(c);
  if (!e || p.moral >= TECHO_ANIMO) return;
  p.moral = Math.min(TECHO_ANIMO, p.moral + (bajoneado(p) ? ANIMO_BAJON : ANIMO)[e]);
}

/** Cómo está el ánimo del plantel: promedio y quiénes están bajoneados, el peor primero. */
export function animoPlantel(g: GameState, c: Club) {
  const ps = c.plantel.map((id) => g.players[id]).filter(Boolean);
  return {
    promedio: ps.length ? Math.round(ps.reduce((s, p) => s + p.moral, 0) / ps.length) : 0,
    bajoneados: ps.filter(bajoneado).sort((a, b) => a.moral - b.moral),
  };
}

// Antes de un clásico le podés dar plata a la hinchada: el equipo juega con más empuje,
// pero con más gente eufórica también es más fácil que alguno se porte mal.
import { clamp } from './rng';
import { isDerby } from './extras';
import { logMoney } from './market';
import { userFixture } from './game';
import type { Fixture, GameState } from './types';

/** `pts` son puntos del motor, como la localía (3,6): se suman al atacar y al defender. */
export const ALIENTO = [
  { costo: 500_000, pts: 2.5, hinchada: 3, riesgo: 0.06, texto: 'Bombos y banderas' },
  { costo: 1_500_000, pts: 5, hinchada: 6, riesgo: 0.12, texto: 'Recibimiento completo' },
] as const;

/** El clásico que viene, si todavía no decidiste. */
export function alientoPendiente(g: GameState): Fixture | null {
  if (g.phase === 'fin' || g.career?.despedido) return null;
  const f = userFixture(g);
  if (!f || f.result || f.comp === 'AMISTOSO' || f.comp === 'SUPER') return null;
  if (!isDerby(g.clubs[f.home], g.clubs[f.away]) || g.aliento?.fixtureId === f.id) return null;
  return f;
}

/** nivel 0 = nada, 1 = bombos y banderas, 2 = recibimiento completo. */
export function darAliento(g: GameState, nivel: 0 | 1 | 2): string {
  const f = alientoPendiente(g);
  if (!f) throw new Error('No hay un clásico para preparar.');
  const c = g.clubs[g.userClubId];
  if (!nivel) {
    g.aliento = { fixtureId: f.id, nivel };
    return 'Esta vez la hinchada se arregla sola.';
  }
  const a = ALIENTO[nivel - 1];
  if (c.presupuesto < a.costo) throw new Error('No alcanza la plata de la caja.');
  g.aliento = { fixtureId: f.id, nivel };
  c.presupuesto -= a.costo;
  logMoney(g, `Hinchada para el clásico: ${a.texto.toLowerCase()}`, -a.costo);
  c.hinchada = clamp((c.hinchada ?? 60) + a.hinchada, 0, 100);
  return nivel === 2 ? '¡Humo, papelitos y la tribuna llena! El equipo sale a la cancha con todo.' : 'Hay bombos y banderas nuevas. En el clásico se van a hacer oír.';
}

const nivelDe = (g: GameState, f: Fixture) => (g.aliento?.fixtureId === f.id ? g.aliento.nivel : 0);
/** Lo que empuja la hinchada en ese partido, para el simulador. */
export function alientoInput(g: GameState, f: Fixture): { side: 'H' | 'A'; pts: number } | undefined {
  const n = nivelDe(g, f);
  return n ? { side: f.home === g.userClubId ? 'H' : 'A', pts: ALIENTO[n - 1].pts } : undefined;
}
export const riesgoAliento = (g: GameState, f: Fixture) => { const n = nivelDe(g, f); return n ? ALIENTO[n - 1].riesgo : 0; };

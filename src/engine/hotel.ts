// Antes de un partido importante podés concentrar en un hotel 5 estrellas:
// es caro, pero el plantel descansa mejor y llega con la moral por las nubes.
import { logMoney } from './market';
import { userFixture } from './game';
import type { Club, Fixture, GameState } from './types';

/** El nombre lo eligió Luca. */
export const HOTEL_NOMBRE = 'Nuevo Ostende';

export const HOTEL = {
  /** Energía que recupera cada jugador (hasta 100). */
  energia: 15,
  /** La moral de todos sube hasta acá (si alguno ya tiene más, no cambia). */
  moral: 95,
  /** Puntos del motor, como la localía (3,6): la moral alta sola no suma en el partido, esto sí. */
  pts: 3,
};

/** Semis, finales, reubicación y las definiciones de las copas. */
export function esImportante(f: Fixture): boolean {
  if (f.comp === 'COPA') return (f.etapa ?? 0) >= 2;
  if (f.comp === 'INTL') return f.etapa === 3;
  return ['SEMI', 'FINAL', 'PSEMI', 'PFINAL', 'PROMOP1', 'PROMOP2', 'SUPER'].includes(f.comp);
}

/** Cuesta más en las ligas con más plata. */
export const costoHotel = (c: Club) => (c.division === 'A' ? 10_000_000 : c.division === 'B' || c.division === 'P' ? 6_000_000 : 4_000_000);

/** El partido importante que viene, si todavía no decidiste. */
export function hotelPendiente(g: GameState): Fixture | null {
  if (g.phase === 'fin' || g.career?.despedido) return null;
  const f = userFixture(g);
  if (!f || f.result || !esImportante(f) || g.hotel?.fixtureId === f.id) return null;
  return f;
}

export function decidirHotel(g: GameState, va: boolean): string {
  const f = hotelPendiente(g);
  if (!f) throw new Error('No hay un partido importante para concentrar.');
  const c = g.clubs[g.userClubId];
  if (!va) {
    g.hotel = { fixtureId: f.id, va };
    return 'Cada uno duerme en su casa y se encuentran en la cancha.';
  }
  const costo = costoHotel(c);
  if (c.presupuesto < costo) throw new Error(`No alcanza la plata de la caja para el hotel ${HOTEL_NOMBRE}.`);
  g.hotel = { fixtureId: f.id, va };
  c.presupuesto -= costo;
  logMoney(g, `Hotel ${HOTEL_NOMBRE} para el plantel`, -costo);
  for (const id of c.plantel) {
    const p = g.players[id];
    // Los que están de viaje no van al hotel.
    if (p.en7 || p.ausente) continue;
    p.energia = Math.min(100, p.energia + HOTEL.energia);
    p.moral = Math.max(p.moral, HOTEL.moral);
  }
  return `Pileta, buena comida y a dormir temprano en el ${HOTEL_NOMBRE}. El plantel descansó bárbaro y está con la moral por las nubes.`;
}

/** Lo que suma haber concentrado en ese partido, para el simulador. */
export function hotelInput(g: GameState, f: Fixture): { side: 'H' | 'A'; pts: number } | undefined {
  return g.hotel?.va && g.hotel.fixtureId === f.id ? { side: f.home === g.userClubId ? 'H' : 'A', pts: HOTEL.pts } : undefined;
}

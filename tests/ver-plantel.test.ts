import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';

describe('ver el plantel antes de elegir', () => {
  it('los jugadores que se muestran son los mismos con los que arranca la partida', () => {
    const base = createGame({ seed: 77, modo: 'carrera' });
    const ids = Object.values(base.clubs).filter((c) => c.division !== 'X').map((c) => Number(c.id.slice(1)));
    for (const i of [ids[0], ids[ids.length - 1]]) for (const ayuda of ['nada', 'estrella'] as const) {
      const ver = () => {
        const g = createGame({ seed: 77, userClubIndex: i, modo: 'libre', amistosos: true, ayuda });
        const c = g.clubs[g.userClubId];
        return { xv: c.xv, plantel: c.plantel.map((id) => g.players[id]) };
      };
      const visto = ver();
      expect(ver()).toEqual(visto);
      // Sin ayuda es también el plantel con el que se calculó el puntaje de la lista.
      if (ayuda === 'nada') expect(visto.plantel.map((p) => p.id)).toEqual(base.clubs[`c${i}`].plantel);
      else expect(visto.plantel.some((p) => p.estrella)).toBe(true);
    }
  });
});

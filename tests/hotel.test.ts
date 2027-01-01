import { describe, it, expect } from 'vitest';
import { createGame, playRound, startUserMatch } from '../src/engine/game';
import { HOTEL, costoHotel, decidirHotel, esImportante, hotelInput, hotelPendiente } from '../src/engine/hotel';
import { simulateMatch } from '../src/engine/match';
import { readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import type { Fixture, GameState } from '../src/engine/types';

const nueva = (seed = 7) => {
  const g = createGame({ seed, userClubIndex: 0, modo: 'libre', amistosos: false });
  g.userClubId = Object.values(g.clubs).find((c) => c.codigo === 'U-CASI')!.id;
  return g;
};
/** Convierte el partido de esta fecha en uno importante. */
const comoFinal = (g: GameState, comp: Fixture['comp'] = 'FINAL') => {
  const f = g.fixtures.find((x) => x.round === g.round && [x.home, x.away].includes(g.userClubId))!;
  f.comp = comp;
  return f;
};

describe('hotel 5 estrellas', () => {
  it('se ofrece solo en los partidos importantes', () => {
    const g = nueva();
    expect(hotelPendiente(g)).toBeNull();
    const f = comoFinal(g);
    expect(hotelPendiente(g)!.id).toBe(f.id);
    expect(esImportante({ comp: 'COPA', etapa: 1 } as Fixture)).toBe(false);
    expect(esImportante({ comp: 'COPA', etapa: 2 } as Fixture)).toBe(true);
    expect(esImportante({ comp: 'SUPER' } as Fixture)).toBe(true);
  });

  it('se cobra una vez, descansan y sube la moral; sin plata no se puede', () => {
    const g = nueva();
    const f = comoFinal(g);
    const c = g.clubs[g.userClubId];
    const ps = c.plantel.map((id) => g.players[id]);
    for (const p of ps) { p.energia = 70; p.moral = 50; }
    const lejos = ps[ps.length - 1];
    lejos.ausente = { motivo: 'viaje' } as never;
    c.presupuesto = 100;
    expect(() => decidirHotel(g, true)).toThrow();
    expect(hotelPendiente(g)).not.toBeNull();
    expect(ps[0].moral).toBe(50);
    c.presupuesto = 20_000_000;
    decidirHotel(g, true);
    expect(c.presupuesto).toBe(20_000_000 - costoHotel(c));
    expect([ps[0].energia, ps[0].moral]).toEqual([70 + HOTEL.energia, HOTEL.moral]);
    expect([lejos.energia, lejos.moral]).toEqual([70, 50]);
    expect(hotelPendiente(g)).toBeNull();
    expect(() => decidirHotel(g, true)).toThrow();
    const lado = f.home === c.id ? 'H' : 'A';
    expect(hotelInput(g, f)).toEqual({ side: lado, pts: HOTEL.pts });
    delete lejos.ausente;
    expect((startUserMatch(g)!.live as unknown as { input: { hotel: unknown } }).input.hotel).toEqual({ side: lado, pts: HOTEL.pts });
  });

  it('si no van, no cambia nada', () => {
    const g = nueva();
    const f = comoFinal(g);
    const antes = JSON.stringify([g.players, g.clubs]);
    decidirHotel(g, false);
    expect(JSON.stringify([g.players, g.clubs])).toBe(antes);
    expect(hotelPendiente(g)).toBeNull();
    expect(hotelInput(g, f)).toBeUndefined();
  });

  it('aparece en una temporada de verdad', () => {
    const g = nueva(11);
    g.userClubId = Object.values(g.clubs).filter((c) => c.division === 'A').sort((a, b) => b.reputacion - a.reputacion)[0].id;
    let veces = 0;
    while (g.phase !== 'fin') {
      if (hotelPendiente(g)) { veces++; g.clubs[g.userClubId].presupuesto = 50_000_000; decidirHotel(g, true); }
      playRound(g);
    }
    expect(veces).toBeGreaterThan(0);
    expect(veces).toBeLessThanOrEqual(6);
  });

  it('ayuda, pero no gana solo', () => {
    const g = nueva();
    const [h, a] = ['U-CASI', 'U-SIC'].map((k) => Object.values(g.clubs).find((c) => c.codigo === k)!);
    const ps = h.plantel.map((id) => g.players[id]);
    const jugar = (hotel: boolean) => {
      for (const p of ps) p.energia = hotel ? 100 : 88;
      let gana = 0;
      const n = 600;
      for (let s = 1; s <= n; s++) {
        const r = simulateMatch({ home: h, away: a, homeXV: readyXV(h, g.players).xv, awayXV: readyXV(a, g.players).xv, players: g.players, neutral: true, hotel: hotel ? { side: 'H', pts: HOTEL.pts } : undefined }, new Rng(s * 7919));
        gana += r.ptsH > r.ptsA ? 1 : r.ptsH === r.ptsA ? 0.5 : 0;
      }
      return gana / n;
    };
    const [sin, con] = [jugar(false), jugar(true)];
    console.log('gana sin / con hotel', sin, con);
    expect(con).toBeGreaterThan(sin + 0.03);
    expect(con - sin).toBeLessThan(0.2);
  });
});

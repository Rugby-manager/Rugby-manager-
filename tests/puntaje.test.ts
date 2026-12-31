import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';
import { LiveMatch } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import { SHIRT_POS, desglose, motivosTexto, overall, slotRating } from '../src/engine/players';

const g = createGame({ seed: 11 });
const p = Object.values(g.players).find((x) => x.pos === 'APE' && overall(x) >= 80)!;
const con = (energia: number, moral: number) => ({ ...p, energia, moral });

describe('el puntaje en la cancha', () => {
  it('fresco, con moral normal y en su puesto, todos rinden justo su media', () => {
    for (const x of Object.values(g.players)) {
      for (const [e, m] of [[100, 50], [90, 65], [95, 100]]) {
        const y = { ...x, energia: e, moral: m };
        expect(Math.round(slotRating(y, SHIRT_POS.indexOf(x.pos)))).toBe(overall(x));
        expect(motivosTexto(y, SHIRT_POS.indexOf(x.pos))).toBe('');
      }
    }
  });

  it('cansado, bajoneado o fuera de puesto rinde menos y dice por qué', () => {
    expect(motivosTexto(con(60, 65), 9)).toMatch(/^−\d+ por cansancio$/);
    expect(motivosTexto(con(100, 25), 9)).toMatch(/^−\d+ por moral baja$/);
    expect(motivosTexto(con(100, 65), 0)).toMatch(/^−\d+ por jugar de pilar$/);
  });

  it('los motivos suman justo la diferencia', () => {
    for (const e of [20, 55, 77, 89, 100]) for (const m of [20, 40, 70]) for (let i = 0; i < 15; i++) {
      const d = desglose(con(e, m), i);
      expect(d.media + d.puesto + d.cansancio + d.moral).toBe(d.hoy);
    }
  });

  it('el partido arranca con el mismo número que muestra El XV', () => {
    const [home, away] = Object.values(g.clubs);
    home.plantel.forEach((id, k) => { g.players[id].energia = 60 + (k * 7) % 41; g.players[id].moral = 25 + (k * 11) % 70; });
    const live = new LiveMatch({ home, away, homeXV: home.xv, awayXV: away.xv, players: g.players }, new Rng(3));
    live.H.xv.forEach((x, i) => x && expect(live.liveRating(x, i)).toBeCloseTo(slotRating(x, i), 6));
  });
});

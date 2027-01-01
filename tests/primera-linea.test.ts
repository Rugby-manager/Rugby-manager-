import { describe, it, expect } from 'vitest';
import { createGame, startUserMatch } from '../src/engine/game';
import { TUNING, type LiveMatch, type LiveSide, type SideKey } from '../src/engine/match';
import { SHIRT_POS, familiarity } from '../src/engine/players';

type Interno = {
  amarilla(s: LiveSide, min: number, slot: number, motivo: string): void;
  pedirPrimera(s: LiveSide, slot: number, min: number, roja: boolean): void;
  vuelven(s: LiveSide, hasta: number, min: number): void;
};
const interno = (l: LiveMatch) => l as unknown as Interno;
function partido(seed = 4) {
  const g = createGame({ seed, userClubIndex: 3, modo: 'libre' });
  const { live, fixture } = startUserMatch(g)!;
  const side: SideKey = fixture.home === g.userClubId ? 'H' : 'A';
  live.resume();
  return { g, live, side, s: live.side(side), rival: live.side(side === 'H' ? 'A' : 'H') };
}
const ids = (s: LiveSide) => s.xv.map((p) => p?.id ?? null);
const enCancha = (l: LiveMatch, s: LiveSide) => s.xv.filter((p, i) => p && !l.isOff(s, i)).length;
/** Nadie repetido entre la cancha, el banco y los que salieron. */
const sinRepetidos = (s: LiveSide) => {
  const t = [...s.xv.filter(Boolean).map((p) => p!.id), ...s.bench.map((p) => p.id), ...s.salieron];
  expect(new Set(t).size).toBe(t.length);
};

describe('tarjeta a un primera línea', () => {
  it('amarilla: pide el cambio, sigue con 14 y tres primeras líneas, y a los 10 minutos se deshace', () => {
    const { live, side, s } = partido();
    const antes = ids(s);
    const banco = s.bench.map((p) => p.id);
    interno(live).amarilla(s, 10, 0, 'off-side');
    expect(live.pause?.kind).toBe('primeraLinea');
    const t = live.t;
    live.step();
    expect(live.t).toBe(t);
    expect(live.intercambiar(side, 0, 5)).not.toBeNull();
    const entran = live.primerasPara(side, 0);
    expect(entran.every((x) => familiarity(x.p, SHIRT_POS[0]) >= 0.97)).toBe(true);
    expect(live.salenPorPrimera(side).some((i) => i < 3)).toBe(false);
    expect(live.cambiarPrimera(side, entran[0].p.id, 13)).toBeNull();
    expect(live.pause).toBeNull();
    expect(s.xv[0]!.id).toBe(entran[0].p.id);
    expect([0, 1, 2].some((i) => live.isOff(s, i))).toBe(false);
    expect(live.isOff(s, 13)).toBe(true);
    expect(enCancha(live, s)).toBe(14);
    expect(live.intercambiar(side, 0, 13)).not.toBeNull();
    interno(live).vuelven(s, live.t + 10, 20);
    expect(ids(s)).toEqual(antes);
    expect(s.bench.map((p) => p.id)).toEqual(banco);
    expect(enCancha(live, s)).toBe(15);
  });

  it('roja: el cambio queda hasta el final', () => {
    const { live, side, s } = partido();
    const fuera = s.xv[2]!.id;
    s.rojas.push(2);
    interno(live).pedirPrimera(s, 2, 10, true);
    live.resume(); // decide el ayudante: sale un tercera línea
    expect(live.isOff(s, 2)).toBe(false);
    expect(s.rojas[0]).toBeGreaterThanOrEqual(5);
    expect(s.rojas[0]).toBeLessThanOrEqual(7);
    expect(s.salieron).toContain(fuera);
    interno(live).vuelven(s, 80, 80);
    expect(enCancha(live, s)).toBe(14);
    expect(live.primerasPara(side, 2).some((x) => x.p.id === fuera)).toBe(false);
  });

  it('el rival hace lo mismo sin parar el partido', () => {
    const { live, rival } = partido();
    interno(live).amarilla(rival, 10, 1, 'off-side');
    expect(live.pause).toBeNull();
    expect(live.isOff(rival, 1)).toBe(false);
    expect(enCancha(live, rival)).toBe(14);
  });

  it('sin primeras líneas en el banco puede volver uno que ya salió, y después se va de nuevo', () => {
    const { live, side, s } = partido();
    const viejo = s.xv[0]!.id;
    const nuevo = live.primerasPara(side, 0)[0].p;
    live.substitute(side, 0, nuevo.id);
    s.bench = [];
    interno(live).amarilla(s, 10, 0, 'off-side');
    const v = live.primerasPara(side, 0);
    expect(v.map((x) => [x.p.id, x.vuelve])).toEqual([[viejo, true]]);
    live.resume();
    expect(s.xv[0]!.id).toBe(viejo);
    interno(live).vuelven(s, live.t + 10, 20);
    expect(s.xv[0]!.id).toBe(nuevo.id);
    expect(s.salieron).toEqual([viejo]);
    expect(s.bench).toEqual([]);
  });

  it('si no queda ninguno, sigue sin trabarse', () => {
    const { live, s } = partido();
    s.bench = [];
    interno(live).amarilla(s, 10, 0, 'off-side');
    expect(live.pause).toBeNull();
    expect(live.isOff(s, 0)).toBe(true);
  });

  it('si al que entró también lo amonestan, el equipo se vuelve a completar bien', () => {
    for (const conBanco of [true, false]) {
      const { live, side, s } = partido();
      const antes = ids(s);
      interno(live).amarilla(s, 10, 0, 'off-side');
      live.resume();
      if (!conBanco) s.bench = [];
      live.t += 4;
      interno(live).amarilla(s, 14, 0, 'off-side');
      if (live.pause) live.resume();
      expect(enCancha(live, s)).toBe(13);
      live.t += 6;
      interno(live).vuelven(s, live.t, 20);
      expect(enCancha(live, s)).toBe(14);
      expect([0, 1, 2].some((i) => live.isOff(s, i))).toBe(false);
      expect(live.primerasPara(side, 0).length).toBeGreaterThanOrEqual(0);
      interno(live).vuelven(s, live.t + 10, 30);
      expect(ids(s)).toEqual(antes);
      sinRepetidos(s);
    }
  });

  it('con muchísimas tarjetas nunca quedan repetidos ni se traba', () => {
    const { amarilla, roja, lesion } = TUNING;
    Object.assign(TUNING, { amarilla: 0.3, roja: 0.05, lesion: 0.1 });
    let pedidos = 0;
    try {
      for (let seed = 1; seed <= 15; seed++) {
        const { live, side, s, rival } = partido(seed);
        for (let i = 0; i < 900 && !live.finished; i++) {
          if (live.pause?.kind === 'primeraLinea') {
            pedidos++;
            const e = live.primerasPara(side, live.pause.slot);
            const q = live.salenPorPrimera(side);
            expect(live.cambiarPrimera(side, e[e.length - 1].p.id, q[q.length - 1])).toBeNull();
          } else if (live.pause?.kind === 'penal') live.decidePenalty('palos');
          else if (live.pause) live.resume();
          else live.step();
          sinRepetidos(s);
          sinRepetidos(rival);
        }
        expect(live.finished).toBe(true);
      }
      expect(pedidos).toBeGreaterThan(15);
    } finally {
      Object.assign(TUNING, { amarilla, roja, lesion });
    }
  });
});

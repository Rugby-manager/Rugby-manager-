import { describe, it, expect } from 'vitest';
import { createGame, migrate, playRound, userFixture } from '../src/engine/game';
import { ALIENTO, alientoInput, alientoPendiente, darAliento } from '../src/engine/aliento';
import { PAPELON, atractivoClub, factorSponsor, moverPrestigio, prestigioClub, prestigioPorConvocados, prestigioTrasPartido, responderPapelon, riesgoPapelon } from '../src/engine/prestigio';
import { interesBase } from '../src/engine/propuesta';
import { isDerby } from '../src/engine/extras';
import { hacerTercer, tercerPendiente } from '../src/engine/tercer';
import { simulateMatch } from '../src/engine/match';
import { readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';

const nueva = (codigo = 'U-CASI', seed = 7) => {
  const g = createGame({ seed, userClubIndex: 0, modo: 'libre', amistosos: false } as Parameters<typeof createGame>[0]);
  g.userClubId = Object.values(g.clubs).find((c) => c.codigo === codigo)!.id;
  g.clubs[g.userClubId].hinchada = 60;
  return g;
};
const yo = (g: GameState) => g.clubs[g.userClubId];
/** Adelanta hasta la fecha del clásico. */
function alClasico(g: GameState) {
  const f = g.fixtures.find((x) => [x.home, x.away].includes(g.userClubId) && isDerby(g.clubs[x.home], g.clubs[x.away]))!;
  g.round = f.round;
  return f;
}

describe('prestigio del club', () => {
  it('arranca en 50, que no cambia nada, también en partidas viejas', () => {
    const g = nueva();
    delete yo(g).prestigio;
    const h = migrate(JSON.parse(JSON.stringify(g)));
    expect(prestigioClub(yo(h))).toBe(50);
    expect(atractivoClub(yo(h))).toBe(0);
    expect(factorSponsor(yo(h))).toBe(1);
  });

  it('sube con el tercer tiempo y baja si dejás plantado al rival', () => {
    for (const [op, d] of [['bueno', 2], ['extendido', 3], ['nada', -1]] as const) {
      const g = nueva();
      playRound(g);
      const f = tercerPendiente(g)!;
      yo(g).inst.quincho = 2;
      const antes = prestigioClub(yo(g));
      hacerTercer(g, op === 'bueno' ? (f.home === g.userClubId ? 'asado' : 'compartir') : op);
      expect(prestigioClub(yo(g))).toBeCloseTo(antes + d);
    }
  });

  it('sube con los convocados, con tope', () => {
    const g = nueva();
    expect(prestigioPorConvocados(g, 0)).toBe(0);
    expect(prestigioPorConvocados(g, 1)).toBe(2);
    expect(prestigioPorConvocados(g, 9)).toBe(6);
    expect(prestigioClub(yo(g))).toBe(58);
  });

  it('un papelón lo baja y podés pedir disculpas o bancar a la gente', () => {
    const g = nueva();
    const f = alClasico(g);
    f.result = { ptsH: 10, ptsA: 20 } as never;
    let n = 0;
    while (!prestigioTrasPartido(g, f, null, 1, new Rng(++n)));
    expect(prestigioClub(yo(g))).toBe(50 - PAPELON.baja);
    const h: GameState = JSON.parse(JSON.stringify(g));
    responderPapelon(g, true);
    expect(prestigioClub(yo(g))).toBe(48);
    expect(yo(g).hinchada).toBe(57);
    responderPapelon(h, false);
    expect(prestigioClub(yo(h))).toBe(44);
    expect(yo(h).hinchada).toBe(63);
    expect(() => responderPapelon(g, true)).toThrow();
  });

  it('con más prestigio los jugadores de otros clubes quieren venir más', () => {
    const g = nueva();
    const p = Object.values(g.players).find((x) => x.clubId && x.clubId !== g.userClubId)!;
    const antes = interesBase(g, p);
    moverPrestigio(g, 30, 'prueba');
    expect(interesBase(g, p)).toBe(antes + 6);
  });

  it('en una temporada se mueve sin dispararse', () => {
    const vistos: number[] = [];
    let papelones = 0;
    let sin = 0;
    const g = nueva('U-CASI', 11);
    while (g.phase !== 'fin') {
      playRound(g);
      if (g.papelon) { papelones++; responderPapelon(g, true); }
      const f = tercerPendiente(g);
      if (!f && g.fixtures.some((x) => x.result && x.round === g.round - 1 && [x.home, x.away].includes(g.userClubId))) sin++;
      if (f) hacerTercer(g, f.home === g.userClubId ? 'asado' : 'compartir');
      vistos.push(prestigioClub(yo(g)));
    }
    // Después de la copa también hay tercer tiempo en la liga (antes se cortaba).
    expect(sin).toBeLessThan(6);
    expect(papelones).toBeLessThan(8);
    expect(vistos[vistos.length - 1]).toBeGreaterThan(60);
    expect(Math.max(...vistos)).toBeLessThan(97);
  });
});

describe('plata a la hinchada para el clásico', () => {
  it('solo se ofrece antes de un clásico, una vez, y cuesta plata', () => {
    const g = nueva();
    const f = alClasico(g);
    expect(userFixture(g)!.id).toBe(f.id);
    expect(alientoPendiente(g)!.id).toBe(f.id);
    const c = yo(g);
    c.presupuesto = 100;
    expect(() => darAliento(g, 2)).toThrow();
    expect(alientoPendiente(g)).not.toBeNull();
    c.presupuesto = 5_000_000;
    darAliento(g, 2);
    expect(c.presupuesto).toBe(3_500_000);
    expect(c.hinchada).toBe(66);
    expect(alientoPendiente(g)).toBeNull();
    expect(alientoInput(g, f)).toEqual({ side: f.home === c.id ? 'H' : 'A', pts: 5 });
    expect(riesgoPapelon(g, f, c.id, ALIENTO[1].riesgo)).toBeGreaterThan(riesgoPapelon(g, f, c.id));
    const otro = g.fixtures.find((x) => !isDerby(g.clubs[x.home], g.clubs[x.away]))!;
    expect(alientoInput(g, otro)).toBeUndefined();
  });

  it('empuja de local y de visitante, pero no define el partido', () => {
    const g = nueva();
    const [h, a] = ['U-CASI', 'U-SIC'].map((k) => Object.values(g.clubs).find((c) => c.codigo === k)!);
    const jugar = (aliento?: { side: 'H' | 'A'; pts: number }, n = 600) => {
      let gana = 0, dif = 0;
      for (let s = 1; s <= n; s++) {
        const r = simulateMatch({ home: h, away: a, homeXV: readyXV(h, g.players).xv, awayXV: readyXV(a, g.players).xv, players: g.players, clasico: true, aliento }, new Rng(s * 7919));
        gana += r.ptsH > r.ptsA ? 1 : r.ptsH === r.ptsA ? 0.5 : 0;
        dif += r.ptsH - r.ptsA;
      }
      return { gana: gana / n, dif: dif / n };
    };
    const base = jugar();
    const h1 = jugar({ side: 'H', pts: ALIENTO[0].pts });
    const h2 = jugar({ side: 'H', pts: ALIENTO[1].pts });
    const a2 = jugar({ side: 'A', pts: ALIENTO[1].pts });
    expect(h1.dif).toBeGreaterThan(base.dif);
    expect(h2.dif).toBeGreaterThan(h1.dif);
    expect(a2.dif).toBeLessThan(base.dif - 1);
    expect(h2.gana - base.gana).toBeLessThan(0.16);
  });
});

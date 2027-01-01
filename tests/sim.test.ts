import { describe, it, expect } from 'vitest';
import { createGame, playRound, startNextSeason, standings, matchWinner, divisionClubs, ultimaRonda } from '../src/engine/game';
import { teamAverage } from '../src/engine/players';
import type { GameState } from '../src/engine/types';

function playSeason(g: GameState) {
  while (g.phase !== 'fin') playRound(g);
}

// Simula muchas temporadas una sola vez y reutiliza los datos en todas las pruebas.
// Con 26 fechas y 44 clubes, 20 temporadas son los mismos partidos que antes 40.
const SEASONS = 20;
const matches: { pts: number; tries: number; diffStrength: number; strongerWon: boolean | null; homeWon: boolean | null; yellows: number }[] = [];
const games: GameState[] = [];
{
  for (let run = 0; run < 4; run++) {
    const g = createGame({ seed: 1000 + run, userClubIndex: run });
    for (let s = 0; s < SEASONS / 4; s++) {
      // Fuerza de cada club al empezar la temporada.
      const strength: Record<string, number> = {};
      for (const c of Object.values(g.clubs)) strength[c.id] = teamAverage(c, g.players);
      playSeason(g);
      for (const f of g.fixtures) {
        const r = f.result!;
        const d = strength[f.home] - strength[f.away];
        const w = matchWinner(f);
        matches.push({
          pts: r.ptsH + r.ptsA,
          tries: r.triesH + r.triesA,
          diffStrength: Math.abs(d),
          strongerWon: w === null ? null : (w === f.home) === d > 0,
          homeWon: f.comp === 'A' || f.comp === 'P' || f.comp === 'Q' ? (w === null ? null : w === f.home) : null,
          yellows: r.amarillasH + r.amarillasA,
        });
      }
      startNextSeason(g);
    }
    games.push(g);
  }
}

const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe('motor de simulación: muchas temporadas', () => {
  it('juega todas las temporadas sin errores', () => {
    expect(matches.length).toBeGreaterThan(SEASONS * 180);
  });

  it('promedia entre 35 y 50 puntos por partido', () => {
    const m = avg(matches.map((x) => x.pts));
    console.log('Puntos por partido:', m.toFixed(1));
    expect(m).toBeGreaterThanOrEqual(35);
    expect(m).toBeLessThanOrEqual(50);
  });

  it('promedia entre 4 y 6 tries por partido', () => {
    const t = avg(matches.map((x) => x.tries));
    console.log('Tries por partido:', t.toFixed(2));
    expect(t).toBeGreaterThanOrEqual(4);
    expect(t).toBeLessThanOrEqual(6);
  });

  it('el más fuerte gana más seguido, pero no siempre', () => {
    const decided = matches.filter((x) => x.strongerWon !== null && x.diffStrength >= 1);
    const rate = avg(decided.map((x) => (x.strongerWon ? 1 : 0)));
    const big = matches.filter((x) => x.strongerWon !== null && x.diffStrength >= 5);
    const bigRate = avg(big.map((x) => (x.strongerWon ? 1 : 0)));
    console.log(`Gana el más fuerte: ${(rate * 100).toFixed(1)}% (con diferencia grande: ${(bigRate * 100).toFixed(1)}%)`);
    expect(rate).toBeGreaterThan(0.58);
    expect(rate).toBeLessThan(0.85);
    expect(bigRate).toBeGreaterThan(rate);
    expect(bigRate).toBeLessThan(0.97);
  });

  it('la localía pesa un poco', () => {
    const h = matches.filter((x) => x.homeWon !== null);
    const rate = avg(h.map((x) => (x.homeWon ? 1 : 0)));
    console.log('Gana el local:', (rate * 100).toFixed(1) + '%');
    expect(rate).toBeGreaterThan(0.52);
    expect(rate).toBeLessThan(0.68);
  });

  it('hay variedad de resultados: empates poco frecuentes y algunas goleadas', () => {
    const draws = matches.filter((x) => x.strongerWon === null).length / matches.length;
    console.log('Empates:', (draws * 100).toFixed(1) + '%');
    expect(draws).toBeLessThan(0.08);
    expect(matches.some((x) => x.pts >= 70)).toBe(true);
    expect(matches.some((x) => x.pts <= 20)).toBe(true);
  });

  it('las amarillas existen pero no son constantes', () => {
    const y = avg(matches.map((x) => x.yellows));
    console.log('Amarillas por partido:', y.toFixed(2));
    expect(y).toBeGreaterThan(0.3);
    expect(y).toBeLessThan(2);
  });

  it('los planteles se mantienen sanos con los años', () => {
    for (const g of games) {
      for (const c of Object.values(g.clubs).filter((x) => x.division !== 'X')) {
        expect(c.plantel.length).toBeGreaterThanOrEqual(26);
        expect(c.plantel.length).toBeLessThanOrEqual(34);
        const a = teamAverage(c, g.players);
        expect(a).toBeGreaterThan(50); // el más flojo del Pampeano B ronda 51 a 55
        expect(a).toBeLessThan(88);
      }
      expect(divisionClubs(g, 'A').length).toBe(14);
      expect(divisionClubs(g, 'P').length).toBe(8);
      expect(divisionClubs(g, 'Q').length).toBe(10);
    }
  });
});

describe('temporada', () => {
  it('cada club juega 26 fechas y la tabla suma bien', () => {
    const g = createGame({ seed: 7 });
    while (g.round <= 26) playRound(g);
    for (const [d, clubes, fechas] of [['A', 14, 26], ['P', 8, 14], ['Q', 10, 14]] as const) {
      const t = standings(g, d);
      expect(t).toHaveLength(clubes);
      for (const r of t) {
        expect(r.pj).toBe(fechas);
        expect(r.pg + r.pe + r.pp).toBe(fechas);
        expect(r.pts).toBe(r.pg * 4 + r.pe * 2 + r.bo + r.bd);
      }
    }
  });

  it('playoffs: semis 1 vs 4 y 2 vs 3, final en la cancha del mejor ubicado', () => {
    const g = createGame({ seed: 99 });
    while (g.round <= 26) playRound(g);
    const t = standings(g, 'A').map((r) => r.clubId);
    const semis = g.fixtures.filter((f) => f.comp === 'SEMI');
    expect(semis.map((f) => [f.home, f.away])).toEqual([[t[0], t[3]], [t[1], t[2]]]);
    playRound(g);
    const fin = g.fixtures.find((f) => f.comp === 'FINAL')!;
    expect(t.indexOf(fin.home)).toBeLessThan(t.indexOf(fin.away));
    expect(g.fixtures.some((f) => f.comp === 'SUPER')).toBe(false);
    playRound(g);
    // Falta la Final de Campeones.
    expect(g.phase).toBe('playoffs');
    const sup = g.fixtures.filter((f) => f.comp === 'SUPER');
    expect(sup).toHaveLength(1);
    const pfin = g.fixtures.find((f) => f.comp === 'PFINAL')!;
    expect([sup[0].home, sup[0].away].sort()).toEqual([matchWinner(fin), matchWinner(pfin)].sort());
    playRound(g);
    expect(g.round).toBe(ultimaRonda(g) + 1);
    expect(g.phase).toBe('fin');
    expect(g.history[0].superfinal!.ganador).toBe(matchWinner(sup[0]));
    expect([g.history[0].campeonA, g.history[0].campeonP]).toEqual([matchWinner(fin), matchWinner(pfin)]);
  });

  it('el Top 14 y el Pampeano son ligas separadas: nadie pasa de una a la otra', () => {
    const g = createGame({ seed: 5 });
    const top = divisionClubs(g, 'A').map((c) => c.id).sort();
    for (let t = 0; t < 2; t++) {
      playSeason(g);
      const rec = g.history[t];
      expect([rec.asciende, rec.desciende, rec.campeonB, rec.campeonC]).toEqual([[], [], undefined, undefined]);
      startNextSeason(g);
      expect(divisionClubs(g, 'A').map((c) => c.id).sort()).toEqual(top);
      expect([divisionClubs(g, 'P').length, divisionClubs(g, 'Q').length]).toEqual([8, 10]);
      for (const id of rec.ascP!) expect(g.clubs[id].division).toBe('P');
      // La copa: los 14 del Top 14 y los dos finalistas del Pampeano.
      const copa = g.fixtures.filter((f) => f.comp === 'COPA').flatMap((f) => [f.home, f.away]);
      expect(copa.sort()).toEqual([...top, rec.campeonP, rec.subcampeonP].sort());
    }
  });

  it('es reproducible con la misma semilla', () => {
    const a = createGame({ seed: 42 });
    const b = createGame({ seed: 42 });
    playRound(a);
    playRound(b);
    expect(JSON.stringify(a.fixtures)).toBe(JSON.stringify(b.fixtures));
  });

  it('el relato del partido del usuario tiene inicio, entretiempo y final', () => {
    const g = createGame({ seed: 3 });
    const rep = playRound(g);
    const ev = rep.userFixture!.result!.events!;
    expect(ev[0].kind).toBe('inicio');
    expect(ev.some((e) => e.kind === 'entretiempo')).toBe(true);
    expect(ev[ev.length - 1].kind).toBe('final');
    const last = ev[ev.length - 1];
    expect(last.scoreH).toBe(rep.userFixture!.result!.ptsH);
    expect(last.scoreA).toBe(rep.userFixture!.result!.ptsA);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, migrate, playRound, startNextSeason } from '../src/engine/game';
import { trabajoRivales } from '../src/engine/training';
import { overall, teamAverage } from '../src/engine/players';

describe('los rivales también mejoran', () => {
  it('reparte el trabajo: cuatro fuertes, una revelación y dos flojos en el Top 14, nunca tu club', () => {
    const g = createGame({ seed: 5, userClubIndex: 4, modo: 'libre' });
    const t = trabajoRivales(g);
    const A = [...t].filter(([id]) => g.clubs[id].division === 'A').map(([, v]) => v);
    expect(A.filter((v) => v === 'fuerte')).toHaveLength(4);
    expect(A.filter((v) => v === 'revelacion')).toHaveLength(1);
    expect(A.filter((v) => v === 'flojo')).toHaveLength(2);
    expect(t.has(g.userClubId)).toBe(false);
    expect([...trabajoRivales(g)]).toEqual([...t]);
  });

  it('en una partida guardada los pibes crecen, sale la noticia y la liga no se infla', () => {
    let g = createGame({ seed: 6, userClubIndex: 4, modo: 'libre' });
    for (let i = 0; i < 4; i++) playRound(g);
    g = migrate(JSON.parse(JSON.stringify(g)));
    const pibes = Object.values(g.players).filter((p) => p.clubId && p.clubId !== g.userClubId && p.edad <= 23 && g.clubs[p.clubId]?.division === 'A');
    const antes = new Map(pibes.map((p) => [p.id, overall(p)]));
    while (g.phase !== 'fin') playRound(g);
    const suba = pibes.filter((p) => g.players[p.id]).reduce((a, p) => a + overall(g.players[p.id]) - antes.get(p.id)!, 0) / pibes.length;
    expect(suba).toBeGreaterThan(1);
    expect(g.news.some((n) => n.titulo.includes('Los rivales también mejoran'))).toBe(true);
    for (let s = 0; s < 3; s++) {
      startNextSeason(g);
      while (g.phase !== 'fin') playRound(g);
    }
    const A = Object.values(g.clubs).filter((c) => c.division === 'A' && c.id !== g.userClubId).map((c) => teamAverage(c, g.players));
    const prom = A.reduce((a, b) => a + b, 0) / A.length;
    expect(Math.max(...A)).toBeGreaterThan(82);
    expect(prom).toBeLessThan(83);
  });
});

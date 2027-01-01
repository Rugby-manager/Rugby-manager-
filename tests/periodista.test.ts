import { describe, it, expect } from 'vitest';
import { createGame, playRound, userFixture } from '../src/engine/game';
import { Rng } from '../src/engine/rng';
import { bancoEfectivo, bestXV, readyXV, teamAverage } from '../src/engine/players';
import { describirEvento, resolverEvento } from '../src/engine/vestuario';
import { multaDe, notaPeriodista } from '../src/engine/periodista';

/** Juega hasta que Almejun publique algo. */
function conNota(seed = 61) {
  const g = createGame({ seed, userClubIndex: 2, modo: 'libre' });
  for (let i = 0; i < 6; i++) { g.vestuario = null; playRound(g); }
  g.vestuario = null;
  g.ultimaNota = undefined;
  for (let s = 1; s < 500 && !g.vestuario; s++) notaPeriodista(g, new Rng(s));
  const e = g.vestuario!;
  expect(e.tipo).toBe('periodista');
  return { g, club: g.clubs[g.userClubId], p: g.players[e.players[0]] };
}

describe('Federico Almejun', () => {
  it('publica la nota en el diario y te deja elegir', () => {
    const { g, p } = conNota();
    const d = describirEvento(g, g.vestuario!);
    expect(d.texto).toContain('Federico Almejun');
    expect(d.opciones.map((o) => o.texto)).toEqual(['Dejarlo en el banco', 'Perdonarlo', 'Hacerle una multa']);
    expect(g.diario![0].titulares.some((t) => t.titulo.startsWith(p.apellido) && t.bajada.includes('Federico Almejun'))).toBe(true);
  });

  it('al banco: no es titular el próximo partido, está entre los suplentes y después vuelve', () => {
    const { g, club, p } = conNota();
    const slot = club.xv.indexOf(p.id);
    const nivel = teamAverage(club, g.players);
    resolverEvento(g, 0);
    expect(teamAverage(club, g.players)).toBe(nivel);
    expect(club.xv).not.toContain(p.id);
    expect(club.xv.every(Boolean)).toBe(true);
    expect(bestXV(club, g.players)).not.toContain(p.id);
    club.xv[slot] = p.id; // aunque quede puesto a la fuerza
    expect(readyXV(club, g.players).xv).not.toContain(p.id);
    club.xv[slot] = club.alBanco!.reemplazo;
    expect(bancoEfectivo(club, g.players, club.xv).map((l) => l.id)).toContain(p.id);
    let guard = 0;
    while (!userFixture(g) && guard++ < 5) playRound(g);
    playRound(g);
    expect(club.alBanco).toBeUndefined();
    if (p.lesion === 0 && !p.en7) expect(club.xv[slot]).toBe(p.id);
  });

  it('la multa va a la caja y el perdón se recuerda', () => {
    const a = conNota();
    const antes = a.club.presupuesto;
    resolverEvento(a.g, 2);
    expect(a.club.presupuesto).toBe(antes + multaDe(a.p));
    const b = conNota();
    resolverEvento(b.g, 1);
    expect(b.p.perdones).toBe(1);
  });

  it('en una temporada aparece algunas veces, sin cansar', () => {
    const n: number[] = [];
    for (const seed of [71, 72, 73]) {
      const g = createGame({ seed, userClubIndex: 1, modo: 'libre' });
      let c = 0;
      let guard = 0;
      while (g.phase !== 'fin' && guard++ < 60) {
        if (g.vestuario) { if (g.vestuario.tipo === 'periodista') c++; resolverEvento(g, guard % 3); }
        playRound(g);
      }
      n.push(c);
    }
    expect(Math.max(...n)).toBeGreaterThan(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(9);
  });
});

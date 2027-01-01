import { resolverVida } from '../src/engine/vida';
import { describe, it, expect } from 'vitest';
import { createGame, formacionPrevia, playRound, startUserMatch, userFixture } from '../src/engine/game';

describe('formaciones antes del partido', () => {
  it('los 23 que se muestran de cada equipo son los que salen a la cancha', () => {
    const g = createGame({ seed: 5, modo: 'libre', amistosos: false });
    let vistos = 0;
    for (let i = 0; i < 8; i++) {
      // Si alguien avisó que no viene y no le contestás, recién se va al salir a la cancha.
      if (g.vida?.evento) resolverVida(g, 0);
      const f = userFixture(g);
      if (f) {
        const antes = JSON.stringify(g);
        const ver = { H: formacionPrevia(g, f.home), A: formacionPrevia(g, f.away) };
        expect(JSON.stringify(g)).toBe(antes);
        const { live } = startUserMatch(g)!;
        for (const k of ['H', 'A'] as const) {
          const s = live.side(k);
          expect(ver[k].xv).toEqual(s.xv.map((p) => p?.id ?? null));
          expect(ver[k].banco).toEqual(s.bench.map((p) => p.id));
          expect(new Set([...ver[k].xv, ...ver[k].banco]).size).toBe(23);
        }
        vistos++;
      }
      playRound(g);
    }
    expect(vistos).toBeGreaterThan(5);
  });
});

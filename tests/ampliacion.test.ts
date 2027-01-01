import { describe, expect, it } from 'vitest';
import { createGame, playRound } from '../src/engine/game';
import { INST, INST_CONTACTOS, build, canBuild, gastosFecha, nivelInst, saldarGastos } from '../src/engine/club';
import { freeAgents } from '../src/engine/market';
import { contactos, costoBen, cupos, nivelMax, trabaBen } from '../src/engine/propuesta';

describe('ampliación del club', () => {
  it('sin trabajos disponibles, ampliar la bolsa de trabajo da lugares en el momento', () => {
    const g = createGame({ seed: 4, userClubIndex: 31 });
    const c = g.clubs[g.userClubId];
    c.presupuesto = 2e8;
    const n = cupos(c, 'trabajo');
    for (const id of c.plantel.slice(0, n)) g.players[id].beneficios = { trabajo: 1 };
    const libre = freeAgents(g)[0];
    expect(trabaBen(g, libre, 'trabajo', 1)).toBe('No quedan lugares');
    build(g, 'bolsa');
    expect(c.presupuesto).toBe(2e8 - INST.bolsa.costo(1));
    expect(cupos(c, 'trabajo')).toBe(n + 3);
    expect(trabaBen(g, libre, 'trabajo', 1)).toBeNull();
  });

  it('un club chico llega a ofrecer lo mejor, y los deptos y becas salen menos', () => {
    const g = createGame({ seed: 5, userClubIndex: 0 });
    const c = g.clubs[g.userClubId];
    c.reputacion = 50;
    c.presupuesto = 1e9;
    const depto = costoBen(c, 'depto', 3);
    const lugares = cupos(c, 'marca');
    build(g, 'casa');
    expect(nivelInst(c, 'casa')).toBe(0); // la casa es una obra
    for (let i = 0; i < 4; i++) playRound(g);
    expect(nivelInst(c, 'casa')).toBe(1);
    expect(costoBen(c, 'depto', 3)).toBeLessThan(depto);
    for (const k of ['bolsa', 'convenio', 'marcas'] as const) {
      while (nivelInst(c, k) < INST[k].max) build(g, k);
      expect(canBuild(g, k).ok).toBe(false);
    }
    for (const k of ['trabajo', 'facultad', 'marca'] as const) expect(nivelMax(c, k)).toBe(3);
    expect(contactos(c, 'trabajo')).toBe(5);
    expect(cupos(c, 'marca')).toBe(lugares + 6);
  });

  it('las partidas viejas, sin estas ampliaciones, siguen andando', () => {
    const g = createGame({ seed: 6 });
    const c = g.clubs[g.userClubId];
    for (const k of INST_CONTACTOS) expect(c.inst[k]).toBeUndefined();
    expect(Number.isFinite(gastosFecha(g, c).total)).toBe(true);
    c.presupuesto = 1e8;
    c.obras = [{ tipo: 'casa', fechas: 1, total: 4 }];
    playRound(g);
    saldarGastos(g);
    expect(c.inst.casa).toBe(1);
    expect(Number.isFinite(c.presupuesto)).toBe(true);
  });
});

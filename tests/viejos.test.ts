import { describe, expect, it } from 'vitest';
import { createGame, playRound } from '../src/engine/game';
import { VIEJOS, INST, build, canBuild, costoObra, ingresoViejos, nivelInst, weeklyFinances } from '../src/engine/club';
import { olvidarPrestigio, prestigioClub } from '../src/engine/prestigio';
import { Rng } from '../src/engine/rng';

describe('lugar de los viejos del club', () => {
  it('se construye con ICH, sube el prestigio al inaugurar y deja plata en cada fecha', () => {
    const g = createGame({ seed: 4 });
    const c = g.clubs[g.userClubId];
    c.presupuesto = 1e9;
    expect(nivelInst(c, 'viejos')).toBe(0);
    build(g, 'viejos');
    expect(c.presupuesto).toBe(1e9 - costoObra(c, 'viejos', 1));
    for (let i = 0; i < 3; i++) playRound(g);
    expect(nivelInst(c, 'viejos')).toBe(1);
    expect(c.prestigioMotivos?.some((m) => m.motivo.includes('tinglado'))).toBe(true);
    expect(g.news.some((n) => n.texto.includes('tinglado con bancos de madera'))).toBe(true);
    playRound(g);
    expect(g.caja.some((m) => m.concepto === 'Los viejos del club: tinglado' && m.monto > 0)).toBe(true);
  });

  it('tiene 4 niveles y cada uno deja más plata y más socios', () => {
    const g = createGame({ seed: 5 });
    const c = g.clubs[g.userClubId];
    expect(INST.viejos.max).toBe(VIEJOS.length - 1);
    for (let n = 1; n <= 4; n++) expect(ingresoViejos(c, n)).toBeGreaterThan(ingresoViejos(c, n - 1));
    const socios = (n: number) => {
      const h = structuredClone(g);
      const d = h.clubs[h.userClubId];
      d.socios = 3000;
      d.inst.viejos = n;
      for (let i = 0; i < 20; i++) weeklyFinances(h, undefined, new Rng(i + 1));
      return d.socios;
    };
    expect(socios(4)).toBeGreaterThan(socios(0) * 1.05);
    c.inst.viejos = 4;
    expect(canBuild(g, 'viejos').ok).toBe(false);
  });

  it('el prestigio vuelve a un piso más alto', () => {
    const g = createGame({ seed: 6 });
    const c = g.clubs[g.userClubId];
    const tras = () => { c.prestigio = 50; for (let i = 0; i < 100; i++) olvidarPrestigio(c); return prestigioClub(c); };
    expect(tras()).toBe(50);
    c.inst.viejos = 4;
    expect(tras()).toBeGreaterThan(63);
    expect(tras()).toBeLessThanOrEqual(66);
  });
});

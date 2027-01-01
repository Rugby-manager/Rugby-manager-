import { describe, expect, it } from 'vitest';
import { avisarCircuito7, createGame, migrate, playRound } from '../src/engine/game';
import { PUMAS7, etapaActual, fechasSin7, vuelven7 } from '../src/engine/circuito7';
import { etapasDe } from '../src/engine/calendario7';
import { iso } from '../src/engine/calendario';
import { buyPlayer, LIBRES, refreshFreeAgents } from '../src/engine/market';
import { isAvailable, overall, readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';

const siete = (g: ReturnType<typeof createGame>) => Object.values(g.players).filter((p) => p.pumas7);

describe('Pumas 7', () => {
  it('las etapas de 2027 caen en las fechas reales', () => {
    expect(etapasDe(2027).map((e) => iso(e.fecha))).toEqual(['2027-01-30', '2027-02-06', '2027-03-06', '2027-03-13', '2027-04-10', '2027-05-22', '2027-05-29', '2027-11-27', '2027-12-04']);
  });

  it('están libres, con su nivel, y además de los libres de siempre', () => {
    const g = createGame({ seed: 3 });
    const libres = g.libres.map((id) => g.players[id]);
    expect(libres.filter((p) => p.pumas7).length).toBe(PUMAS7.length);
    expect(libres.filter((p) => !p.pumas7).length).toBe(LIBRES);
    for (const [n, a, , , nivel] of PUMAS7) expect(Math.abs(overall(libres.find((p) => p.nombre === n && p.apellido === a)!) - nivel)).toBeLessThanOrEqual(1);
    // Calello, Juliano, Addiechi y de Haro siguen en su club, una sola vez.
    expect(siete(g).filter((p) => p.clubId).length).toBe(4);
    refreshFreeAgents(g, new Rng(5));
    expect(g.libres.filter((id) => g.players[id].pumas7).length).toBe(PUMAS7.length);
  });

  it('se van en cada etapa, no juegan, y después vuelven a su lugar', () => {
    const g = createGame({ seed: 4 });
    const u = g.clubs[g.userClubId];
    u.presupuesto = 5e9;
    const moneta = siete(g).find((p) => p.apellido === 'Moneta')!;
    buyPlayer(g, moneta.id);
    u.xv[14] = moneta.id;
    const sin = fechasSin7(g);
    expect(sin).toEqual([1, 5, 6, 10, 16, 17]);
    const jugo: number[] = [];
    let noticias = 0;
    while (g.round <= 11) {
      const afuera = !!etapaActual(g);
      expect(!!moneta.en7).toBe(afuera);
      if (Number.isInteger(g.round)) expect(afuera).toBe(sin.includes(g.round));
      if (afuera) expect(sin).not.toContain(vuelven7(g));
      expect(readyXV(u, g.players).xv.includes(moneta.id)).toBe(isAvailable(moneta));
      const r = playRound(g);
      if (r.fixtures.some((f) => f.result?.jugaron.includes(moneta.id))) jugo.push(r.round);
      expect(u.xv[14]).toBe(moneta.id);
      noticias = Math.max(noticias, g.news.filter((n) => /Circuito de seven|Volvieron/.test(n.titulo) && n.texto.includes('Moneta')).length);
    }
    expect(jugo.length).toBeGreaterThan(2);
    for (const r of jugo) expect(sin).not.toContain(r);
    expect(noticias).toBeGreaterThan(2);
  });

  it('aunque contrates a todos, siempre te queda equipo', () => {
    const g = createGame({ seed: 6 });
    const u = g.clubs[g.userClubId];
    u.presupuesto = 5e10;
    const ids = g.libres.filter((id) => g.players[id].pumas7);
    while (u.plantel.length > 9) { const id = u.plantel.pop()!; g.players[id].clubId = null; g.libres.push(id); }
    // Convencer a los 15 a la vez no se puede: se los suma a mano.
    ids.forEach((id) => { g.libres = g.libres.filter((x) => x !== id); g.players[id].clubId = u.id; u.plantel.push(id); });
    avisarCircuito7(g);
    expect(u.plantel.filter((id) => isAvailable(g.players[id])).length).toBe(18);
    expect(readyXV(u, g.players).xv.every(Boolean)).toBe(true);
  });

  it('una partida guardada los recibe una sola vez', () => {
    const g = createGame({ seed: 7 });
    for (const p of siete(g)) {
      delete p.pumas7;
      delete p.en7;
      if (!p.clubId) { delete g.players[p.id]; g.libres = g.libres.filter((x) => x !== p.id); }
    }
    g.version = 33;
    migrate(g);
    migrate(g);
    expect(siete(g).length).toBe(PUMAS7.length + 4);
    expect(new Set(g.libres).size).toBe(g.libres.length);
  });
});

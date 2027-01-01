import { describe, it, expect } from 'vitest';
import { createGame, playRound } from '../src/engine/game';
import { COSTO_EXTENDIDO, CANSANCIO_EXTENDIDO, TERCER_LOCAL, avisoQuincho, hacerTercer, opcionesTercer, tercerPendiente } from '../src/engine/tercer';

describe('tercer tiempo', () => {
  it('aparece después de un partido oficial y se resuelve una vez', () => {
    const g = createGame({ seed: 81, userClubIndex: 2 });
    expect(tercerPendiente(g)).toBeNull();
    let f = null;
    for (let i = 0; i < 4 && !f; i++) {
      playRound(g);
      f = tercerPendiente(g);
    }
    expect(f).not.toBeNull();
    const c = g.clubs[g.userClubId];
    const plata = c.presupuesto;
    hacerTercer(g, f!.home === c.id ? 'asado' : 'compartir');
    expect(c.presupuesto).toBeLessThan(plata);
    expect(tercerPendiente(g)).toBeNull();
  });

  it.each([true, false])('el extendido cuesta más, da más moral y cansa a parte del plantel (local: %s)', (local) => {
    const g = createGame({ seed: 81, userClubIndex: 2 });
    let f = null;
    for (let i = 0; i < 8 && !f; i++) {
      playRound(g);
      const x = tercerPendiente(g);
      if (x && (x.home === g.userClubId) === local) f = x;
    }
    expect(f).not.toBeNull();
    g.clubs[g.userClubId].inst.quincho = 2;
    expect(opcionesTercer(g, f!).map((o) => o.id)).toContain('extendido');
    const c = g.clubs[g.userClubId];
    const ps = c.plantel.map((id) => g.players[id]);
    ps.forEach((p) => { p.moral = 60; p.energia = 90; p.lesion = 0; });
    ps[0].lesion = 3;
    ps[1].energia = 20;
    const plata = c.presupuesto;
    hacerTercer(g, 'extendido');
    expect(plata - c.presupuesto).toBe(local ? COSTO_EXTENDIDO.local : COSTO_EXTENDIDO.visitante);
    expect(ps.every((p) => p.moral === (local ? 67 : 66))).toBe(true);
    expect(ps[0].energia).toBe(90);
    expect(ps[1].energia).toBe(20);
    const bajas = ps.slice(2).map((p) => 90 - p.energia).filter((d) => d > 0);
    expect(bajas.length).toBeGreaterThan(ps.length * 0.3);
    expect(bajas.length).toBeLessThan(ps.length - 2);
    expect(Math.min(...bajas)).toBeGreaterThanOrEqual(CANSANCIO_EXTENDIDO.min);
    expect(Math.max(...bajas)).toBeLessThanOrEqual(CANSANCIO_EXTENDIDO.max);
    expect(tercerPendiente(g)).toBeNull();
  });

  it('de local, el nivel del quincho decide hasta dónde podés llegar', () => {
    const base = createGame({ seed: 81, userClubIndex: 2 });
    let f = null;
    for (let i = 0; i < 8 && !f; i++) {
      playRound(base);
      const x = tercerPendiente(base);
      if (x && x.home === base.userClubId) f = x;
    }
    for (let n = 0; n <= 3; n++) {
      const g: typeof base = JSON.parse(JSON.stringify(base));
      const c = g.clubs[g.userClubId];
      c.inst.quincho = n;
      c.obras = [];
      c.prestigio = 50;
      const ids = opcionesTercer(g, f!).map((o) => o.id);
      expect(ids).toEqual([...TERCER_LOCAL.slice(n ? 1 : 0, n + 1).map((t) => t.id).reverse(), 'chori', 'nada']);
      if (n < 3) {
        expect(avisoQuincho(g, f!)).toContain(TERCER_LOCAL[n + 1].texto);
        expect(() => hacerTercer(g, TERCER_LOCAL[n + 1].id)).toThrow(/quincho/);
        expect(tercerPendiente(g)).not.toBeNull();
      } else expect(avisoQuincho(g, f!)).toBeNull();
      const plata = c.presupuesto;
      hacerTercer(g, TERCER_LOCAL[n].id);
      expect(plata - c.presupuesto).toBe(TERCER_LOCAL[n].costo);
      expect(c.prestigio).toBe(50 + TERCER_LOCAL[n].prestigio);
      // Cerca del tope sube lo que falta; por encima no cambia.
      for (const [antes, despues] of [[TERCER_LOCAL[n].tope - 0.5, TERCER_LOCAL[n].tope], [100, 100]]) {
        c.prestigio = antes;
        g.tercerTiempo = undefined;
        hacerTercer(g, TERCER_LOCAL[n].id);
        expect(c.prestigio).toBe(despues);
      }
    }
    // En cancha neutral no cuenta tu quincho.
    expect(opcionesTercer(base, { ...f!, comp: 'SUPER' }).map((o) => o.id)).toEqual(['compartir', 'extendido', 'nada']);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, playRound, startNextSeason } from '../src/engine/game';
import { MARCAS, MERCH, MERCH_ORDER, TIENDAS, animo, cuentaMerch, marcaDe, marcaPorPrestigio, mejorarTienda, pedido, pedir, ponerPrecio, rematarCamisetas, renovarMarca, stockDe, venderMerch, ventaEstimada } from '../src/engine/merch';
import { Rng } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';

const nueva = (codigo = 'U-CASI', seed = 7) => {
  const g = createGame({ seed, userClubIndex: 0, modo: 'libre', amistosos: false });
  g.userClubId = Object.values(g.clubs).find((c) => c.codigo === codigo)!.id;
  return g;
};
const user = (g: GameState) => g.clubs[g.userClubId];

describe('merchandising', () => {
  it('el pedido se paga al momento y sin plata no se puede', () => {
    const g = nueva();
    const c = user(g);
    c.presupuesto = 0;
    expect(() => pedir(g, ['camiseta'], 0)).toThrow();
    expect(c.merch).toBeUndefined();
    c.presupuesto = 10_000_000;
    const p = pedido(g, 'camiseta', 0);
    pedir(g, ['camiseta'], 0);
    expect(c.presupuesto).toBe(10_000_000 - p.costo);
    expect(stockDe(c, 'camiseta')).toBe(p.unidades);
  });

  it('vende en los partidos, nunca más de lo que hay, y avisa cuando se agota', () => {
    const g = nueva();
    const c = user(g);
    c.presupuesto = 10_000_000;
    pedir(g, ['gorra'], 0);
    c.merch!.stock.gorra = 1;
    playRound(g);
    const f = g.fixtures.find((x) => x.result && [x.home, x.away].includes(c.id))!;
    c.merch!.stock.gorra = 1;
    const antes = c.presupuesto;
    expect(venderMerch(g, f, new Rng(3))).toContain('gorras');
    expect(c.presupuesto).toBe(antes + MERCH.gorra.precio);
    expect(c.merch!.agotados).toEqual(['gorra']);
    expect(venderMerch(g, f, new Rng(3))).toBeNull();
    expect(venderMerch(g, undefined, new Rng(3))).toBeNull();
    c.presupuesto = 10_000_000;
    pedir(g, ['gorra'], 0);
    expect(c.merch!.agotados).toEqual([]);
  });

  it('con la gente contenta se vende más, y el precio caro conviene solo ahí', () => {
    const g = nueva();
    const c = user(g);
    const margen = () => {
      const r: Record<string, number> = {};
      for (const p of ['barato', 'normal', 'caro'] as const) {
        ponerPrecio(g, p);
        r[p] = ventaEstimada(g, c, 'camiseta') * (MERCH.camiseta.precio * { barato: 0.85, normal: 1, caro: 1.25 }[p] - MERCH.camiseta.costo);
      }
      return Object.entries(r).sort((a, b) => b[1] - a[1])[0][0];
    };
    c.hinchada = 10;
    c.prestigio = 30;
    const mal = animo(g, c);
    expect(margen()).toBe('barato');
    c.hinchada = 95;
    c.prestigio = 80;
    expect(animo(g, c)).toBeGreaterThan(mal * 1.3);
    expect(margen()).toBe('caro');
  });

  it('las camisetas que sobran se rematan al cambiar de año; lo demás queda', () => {
    const g = nueva();
    const c = user(g);
    c.presupuesto = 50_000_000;
    pedir(g, MERCH_ORDER, 2);
    const n = stockDe(c, 'camiseta');
    const buzos = stockDe(c, 'buzo');
    const antes = c.presupuesto;
    rematarCamisetas(g);
    expect(c.presupuesto).toBe(antes + n * MERCH.camiseta.costo * 0.5);
    expect([stockDe(c, 'camiseta'), stockDe(c, 'buzo')]).toEqual([0, buzos]);
    expect(rematarCamisetas(g)).toBeNull();
  });

  it('la marca depende del prestigio, dura toda la temporada y una mejor vende más', () => {
    expect([0, 34, 35, 50, 60, 90].map((p) => marcaPorPrestigio(p).nombre)).toEqual(['El Rayo', 'El Rayo', 'Las Tres Tiras', 'Los Pajaritos', 'San Martin', 'Revoked']);
    for (let i = 1; i < MARCAS.length; i++) expect(MARCAS[i].ventas).toBeGreaterThan(MARCAS[i - 1].ventas);
    const g = nueva();
    const c = user(g);
    playRound(g);
    expect(marcaDe(g, c).id).toBe('pajaritos');
    c.prestigio = 85;
    expect(marcaDe(g, c).id).toBe('pajaritos');
    g.temporada++;
    expect(renovarMarca(g)).toContain('Revoked reemplaza a Los Pajaritos');
    expect(renovarMarca(g)).toBeNull();
    c.prestigio = 10;
    g.temporada++;
    expect(renovarMarca(g)).toContain('El Rayo');
  });

  it('deja una ganancia razonable, más cuanto mejor te va', () => {
    const temporada = (codigo: string, tienda: number, h: number) => {
      const g = nueva(codigo, 11);
      const c = user(g);
      c.presupuesto = 200_000_000;
      c.prestigio = h;
      for (let i = 0; i < tienda; i++) mejorarTienda(g);
      ponerPrecio(g, h > 80 ? 'caro' : 'normal');
      while (g.phase !== 'fin') {
        c.hinchada = h;
        for (const k of MERCH_ORDER) if (stockDe(c, k) < 15) pedir(g, [k], 0);
        playRound(g);
      }
      const cta = cuentaMerch(g, c)!;
      const gana = cta.ventas - cta.ropa + MERCH_ORDER.reduce((s, k) => s + stockDe(c, k) * MERCH[k].costo, 0);
      startNextSeason(g);
      expect(stockDe(c, 'camiseta')).toBe(0);
      console.log(codigo, 'rep', c.reputacion, 'tienda', tienda, 'hinchada', h, 'ventas', (cta.ventas / 1e6).toFixed(1), 'ganancia', (gana / 1e6).toFixed(1), 'vendidas', cta.vendidas);
      return gana;
    };
    const g = nueva();
    const chico = Object.values(g.clubs).filter((c) => c.division === 'Q').sort((a, b) => a.reputacion - b.reputacion)[0].codigo!;
    const mal = temporada('U-CASI', 0, 25);
    const bien = temporada('U-CASI', TIENDAS.length - 1, 95);
    const pam = temporada(chico, 1, 60);
    expect(mal).toBeGreaterThan(1_000_000);
    expect(bien).toBeGreaterThan(mal * 1.8);
    expect(bien).toBeLessThan(14_500_000);
    expect(pam).toBeGreaterThan(400_000);
    expect(pam).toBeLessThan(4_000_000);
  });
});

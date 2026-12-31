import { describe, expect, it } from 'vitest';
import { createGame, playRound, startNextSeason } from '../src/engine/game';
import { PUMAS, dejarPuma, pumasEsperando, quedarsePuma, sueldoPuma, venderPuma, ventaPuma } from '../src/engine/pumas';
import { CLUB_SEEDS, CLUB_SEEDS_C, CLUB_SEEDS_URBA } from '../src/engine/names';
import { PLANTELES_URBA } from '../src/engine/urba';
import { PUMAS7 } from '../src/engine/circuito7';
import { salePrice } from '../src/engine/market';
import { overall } from '../src/engine/players';
import type { GameState } from '../src/engine/types';

const idx = (codigo: string) => CLUB_SEEDS.length + CLUB_SEEDS_C.length + CLUB_SEEDS_URBA.findIndex((s) => s.codigo === codigo);
const hastaQueVuelva = (seed: number, codigo = 'U-ALU') => {
  const g = createGame({ seed, userClubIndex: idx(codigo) });
  while (!pumasEsperando(g).length && g.round < 10) playRound(g);
  return g;
};
const veces = (g: GameState, ap: string) => Object.values(g.players).filter((p) => p.apellido === ap && p.puma).length;

describe('Pumas que vuelven a su club', () => {
  it('nadie está repetido y los clubes existen', () => {
    const otros = new Set([...Object.values(PLANTELES_URBA).flat(), ...PUMAS7].map((p) => `${p[0]} ${p[1]}`));
    for (const p of PUMAS) {
      expect(otros.has(`${p[0]} ${p[1]}`)).toBe(false);
      if (p[7]) expect(CLUB_SEEDS_URBA.some((s) => s.codigo === p[7])).toBe(true);
    }
    expect(new Set(PUMAS.map((p) => `${p[0]} ${p[1]}`)).size).toBe(PUMAS.length);
  });

  it('con Alumni vuelve Matera en las primeras fechas y te lo podés quedar', () => {
    const g = hastaQueVuelva(1);
    expect(g.round).toBeLessThanOrEqual(5);
    const m = pumasEsperando(g)[0].jugador;
    expect([m.apellido, m.edad]).toEqual(['Matera', 33]);
    expect(Math.abs(overall(m) - 89)).toBeLessThanOrEqual(3);
    const u = g.clubs[g.userClubId];
    // Sobrevive a guardar y cargar.
    const g2: GameState = JSON.parse(JSON.stringify(g));
    expect(pumasEsperando(g2)[0].jugador.id).toBe(m.id);
    u.presupuesto = 0;
    expect(() => quedarsePuma(g, m.id)).toThrow(/sueldo/);
    u.presupuesto = 5e8;
    const sueldo = sueldoPuma(g, m);
    quedarsePuma(g, m.id);
    expect(u.plantel).toContain(m.id);
    expect(g.players[m.id].sueldo).toBe(sueldo);
    expect(salePrice(m, g)).toBeLessThanOrEqual(ventaPuma(m));
    expect(pumasEsperando(g)).toEqual([]);
    playRound(g);
    expect(veces(g, 'Matera')).toBe(1);
  });

  it('lo podés vender o dejar libre, y si no contestás queda libre', () => {
    const v = hastaQueVuelva(2);
    const id = pumasEsperando(v)[0].jugador.id;
    const caja = v.clubs[v.userClubId].presupuesto;
    const precio = ventaPuma(pumasEsperando(v)[0].jugador);
    venderPuma(v, id);
    expect(v.clubs[v.userClubId].presupuesto).toBe(caja + precio);
    expect(v.clubs[v.players[id].clubId!].plantel).toContain(id);
    expect(v.players[id].clubId).not.toBe(v.userClubId);

    const d = hastaQueVuelva(3);
    const id2 = pumasEsperando(d)[0].jugador.id;
    dejarPuma(d, id2);
    expect(d.libres).toContain(id2);

    const n = hastaQueVuelva(4);
    const id3 = pumasEsperando(n)[0].jugador.id;
    const r = Math.ceil(n.round);
    while (n.round < r + 3) playRound(n);
    expect(pumasEsperando(n).some((x) => x.jugador.id === id3)).toBe(false);
    expect(n.libres).toContain(id3);
  });

  it('en tres temporadas vuelven varios, cada uno a su club o libre, sin repetirse', () => {
    const g = createGame({ seed: 5, userClubIndex: 10 });
    const vistos: string[] = [];
    for (let t = 0; t < 3; t++) {
      while (g.phase !== 'fin') {
        const antes = new Set(Object.keys(g.players));
        playRound(g);
        for (const p of Object.values(g.players)) {
          if (!p.puma || antes.has(p.id)) continue;
          vistos.push(p.apellido + p.nombre);
          const d = PUMAS.find((x) => x[0] === p.nombre && x[1] === p.apellido)!;
          if (d[7]) expect(g.clubs[p.clubId!].codigo).toBe(d[7]);
          else expect(g.libres).toContain(p.id);
        }
        expect(pumasEsperando(g)).toEqual([]);
      }
      if (g.career.despedido) break;
      startNextSeason(g);
    }
    expect(new Set(vistos).size).toBe(vistos.length);
    expect(vistos.length).toBeGreaterThan(3);
    expect(vistos.length).toBeLessThan(35);
    for (const c of Object.values(g.clubs)) for (const id of c.plantel) expect(g.players[id]?.clubId).toBe(c.id);
    console.log('volvieron', vistos.length);
  }, 60000);
});

import { describe, it, expect } from 'vitest';
import { createGame, migrate } from '../src/engine/game';
import { LiveMatch } from '../src/engine/match';
import { Rng } from '../src/engine/rng';
import { bestXV, camisetaDe, encaje, encajeTipo, ladoDe, marketValue, overall, posText, slotRating } from '../src/engine/players';
import { filtrar, SIN_FILTROS } from '../src/engine/buscar';
import type { GameState, Player } from '../src/engine/types';

const pilares = (g: GameState) => Object.values(g.players).filter((p) => p.pos === 'PIL');
const buscar = (g: GameState, n: string) => pilares(g).find((p) => `${p.nombre} ${p.apellido}` === n)!;
const puede = (p: Player, l: 'I' | 'D') => p.ambos || ladoDe(p) === l;

describe('pilares izquierdos y derechos', () => {
  const g = createGame({ seed: 5 });

  it('todos tienen lado y cada club puede armar la primera línea con uno de cada lado', () => {
    expect(pilares(g).every((p) => p.lado)).toBe(true);
    for (const c of Object.values(g.clubs)) {
      const ps = c.plantel.map((id) => g.players[id]).filter((p) => p.pos === 'PIL');
      for (const l of ['I', 'D'] as const) expect(ps.filter((p) => puede(p, l)).length, c.nombre).toBeGreaterThanOrEqual(2);
      expect(encajeTipo(g.players[c.xv[0]!], 0), c.nombre).not.toBe('fuera');
      expect(encajeTipo(g.players[c.xv[2]!], 2), c.nombre).not.toBe('fuera');
    }
  });

  it('los reales tienen el lado con el que juegan', () => {
    expect(buscar(g, 'Franco Diviesti').lado).toBe('I');
    expect(buscar(g, 'Ramiro Herrera').lado).toBe('D');
    expect(buscar(g, 'Iñaki Azcoitía').lado).toBe('I');
    expect(buscar(g, 'Ignacio Lance').lado).toBe('D');
    expect(buscar(g, 'Felipe Galli').ambos).toBe(true);
    expect(posText(buscar(g, 'Ignacio Noel'))).toContain('hooker');
  });

  it('del otro lado rinde menos, salvo los que juegan de los dos, que valen más', () => {
    const p = { ...buscar(g, 'Nicolás Leiva'), ambos: undefined };
    expect(camisetaDe(p)).toBe(2);
    expect(slotRating(p, 0)).toBeLessThan(slotRating(p, 2));
    const dos = { ...p, ambos: true };
    expect(encaje(dos, 0)).toBe(1);
    expect(encaje(dos, 2)).toBe(1);
    expect(marketValue(dos)).toBeGreaterThan(marketValue(p));
    const hoo = Object.values(g.players).find((x) => x.pos === 'HOO' && overall(x) > 75)!;
    expect(marketValue({ ...hoo, pos2: ['PIL'] })).toBeGreaterThan(marketValue({ ...hoo, pos2: [] }));
  });

  it('el ayudante pone al que juega de los dos lados donde hace falta', () => {
    const h = createGame({ seed: 6 });
    const c = h.clubs[h.userClubId];
    const ps = c.plantel.map((id) => h.players[id]).filter((p) => p.pos === 'PIL');
    ps.forEach((p, i) => Object.assign(p, { lado: 'I', ambos: i === 0 || undefined }));
    for (const id of c.plantel) h.players[id].pos2 = [];
    const xv = bestXV(c, h.players);
    expect(xv[2]).toBe(ps[0].id);
    expect(h.players[xv[0]!].pos).toBe('PIL');
  });

  it('el mercado busca por lado', () => {
    const r = filtrar(pilares(g), { ...SIN_FILTROS, pos: 'PIL-D' });
    expect(r.length).toBeGreaterThan(20);
    expect(r.every((p) => puede(p, 'D'))).toBe(true);
  });

  it('se cansan más que los demás en el partido', () => {
    const [home, away] = Object.values(g.clubs);
    // Varios partidos, sin contar las camisetas que cambiaron de jugador (lesiones).
    const pil: number[] = [];
    const resto: number[] = [];
    for (let k = 1; k <= 20; k++) {
      const live = new LiveMatch({ home, away, homeXV: home.xv, awayXV: away.xv, players: g.players }, new Rng(k));
      const antes = live.H.xv.map((p) => ({ id: p!.id, e: live.energia.get(p!.id)! }));
      while (live.t < 35) live.step();
      antes.forEach((x, i) => live.H.xv[i]?.id === x.id && (i === 0 || i === 2 ? pil : resto).push(x.e - live.energia.get(x.id)!));
    }
    const prom = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(prom(pil)).toBeGreaterThan(prom(resto) * 1.15);
  });

  it('una partida guardada recibe los lados sin desarmar tu XV, una sola vez', () => {
    const v = createGame({ seed: 8 });
    for (const p of pilares(v)) { delete p.lado; delete p.ambos; }
    const m = migrate(JSON.parse(JSON.stringify(v)) as GameState);
    expect(pilares(m).every((p) => p.lado)).toBe(true);
    const c = m.clubs[m.userClubId];
    expect([...c.xv].sort()).toEqual([...v.clubs[v.userClubId].xv].sort());
    for (const i of [0, 2]) if (m.players[c.xv[i]!].pos === 'PIL') expect(encajeTipo(m.players[c.xv[i]!], i)).toBe('natural');
    expect(buscar(m, 'Ramiro Herrera').lado).toBe('D');
    const avisos = (x: GameState) => x.news.filter((n) => n.titulo.includes('Pilares')).length;
    expect(avisos(m)).toBe(1);
    expect(avisos(migrate(JSON.parse(JSON.stringify(m)) as GameState))).toBe(1);
  });
});

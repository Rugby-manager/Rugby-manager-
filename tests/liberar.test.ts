import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';
import { fechasRestantes, saldarGastos } from '../src/engine/club';
import { MIN_SQUAD, canRelease, refreshFreeAgents, releasePlayer, sellPlayer } from '../src/engine/market';
import { toggleListaPrestamo, toggleTransferible } from '../src/engine/loans';
import { Rng } from '../src/engine/rng';

describe('liberar jugadores', () => {
  it('queda libre, pagás la mitad del sueldo que quedaba y el XV se completa', () => {
    const g = createGame({ seed: 31, userClubIndex: 2, modo: 'libre' });
    const c = g.clubs[g.userClubId];
    saldarGastos(g);
    const id = c.xv[9]!;
    const p = g.players[id];
    c.capitan = id;
    toggleTransferible(g, id);
    toggleListaPrestamo(g, id);
    const queda = p.sueldo * fechasRestantes(g);
    expect(queda).toBeGreaterThan(0);
    const antes = c.presupuesto;
    releasePlayer(g, id);
    saldarGastos(g);
    expect(Math.abs(c.presupuesto - (antes + queda / 2))).toBeLessThanOrEqual(1);
    expect(p.clubId).toBeNull();
    expect(g.libres).toContain(id);
    expect(c.plantel).not.toContain(id);
    expect(c.xv.every((x) => x && c.plantel.includes(x))).toBe(true);
    expect([c.capitan, p.transferible, p.listaPrestamo]).toEqual([null, false, false]);
  });

  it('respeta el mínimo de 23 y no deja liberar a un prestado', () => {
    const g = createGame({ seed: 32, userClubIndex: 2, modo: 'libre' });
    const c = g.clubs[g.userClubId];
    const p = g.players[c.plantel[0]];
    p.prestamo = { clubId: 'c1', temporada: g.temporada };
    expect(canRelease(g, p.id).ok).toBe(false);
    delete p.prestamo;
    while (c.plantel.length > MIN_SQUAD) releasePlayer(g, c.plantel[0]);
    expect(() => releasePlayer(g, c.plantel[0])).toThrow('23');
  });

  it('un amigo liberado no desaparece, y al vender se sale de transferibles', () => {
    const g = createGame({ seed: 33, userClubIndex: 2, modo: 'libre' });
    const c = g.clubs[g.userClubId];
    const p = g.players[c.plantel[0]];
    p.amigo = 'Prueba';
    releasePlayer(g, p.id);
    for (let i = 0; i < 12; i++) refreshFreeAgents(g, new Rng(i));
    expect(g.libres).toContain(p.id);
    const v = g.players[c.plantel[0]];
    toggleTransferible(g, v.id);
    sellPlayer(g, v.id, new Rng(1));
    expect(v.transferible).toBe(false);
  });
});

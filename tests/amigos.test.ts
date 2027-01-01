import { describe, expect, it } from 'vitest';
import { partidaConByC } from './vieja';
import { createGame, migrate } from '../src/engine/game';
import { AMIGOS } from '../src/engine/amigos';

describe('amigos de Luca', () => {
  it('en una partida nueva no están ellos, ni Galera RC ni Deportivo Camet', () => {
    const g = createGame({ seed: 1 });
    expect(Object.values(g.clubs).some((c) => c.codigo === 'LAG' || c.codigo === 'MIS')).toBe(false);
    const nombres = new Set(AMIGOS.map((a) => `${a.nombre} ${a.apellido}`));
    expect(Object.values(g.players).filter((p) => p.amigo || nombres.has(`${p.nombre} ${p.apellido}`))).toEqual([]);
  });
  it('una partida vieja los recibe una sola vez', () => {
    const g = partidaConByC(5, 26); // Galera RC: al dirigirla siguen ella y Camet
    for (const p of Object.values(g.players)) delete p.amigo;
    g.version = 22;
    migrate(g);
    migrate(g);
    expect(Object.values(g.players).filter((p) => p.amigo).length).toBe(AMIGOS.length);
  });
});

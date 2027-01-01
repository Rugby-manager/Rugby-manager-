import { describe, expect, it } from 'vitest';
import { createGame, divisionClubs, migrate, playRound, startNextSeason, startUserMatch, SAVE_VERSION } from '../src/engine/game';
import { AMIGOS } from '../src/engine/amigos';
import { loanOut } from '../src/engine/loans';
import { Rng } from '../src/engine/rng';
import { partidaConByC } from './vieja';
import type { GameState } from '../src/engine/types';

const copia = (g: GameState): GameState => JSON.parse(JSON.stringify(g));
const cant = (g: GameState) => (['A', 'B', 'C', 'P', 'Q'] as const).map((d) => divisionClubs(g, d).length);

/** Nadie queda colgado de un club que no existe, ni repetido. */
function sana(g: GameState) {
  const vistos = new Set<string>();
  for (const c of Object.values(g.clubs)) {
    if (c.disuelto) expect(c.plantel).toEqual([]);
    for (const id of c.plantel) {
      expect(g.players[id]?.clubId).toBe(c.id);
      expect(vistos.has(id)).toBe(false);
      vistos.add(id);
    }
    for (const id of c.xv) if (id) expect(c.plantel).toContain(id);
  }
  for (const p of Object.values(g.players)) {
    if (p.clubId) expect(g.clubs[p.clubId].disuelto).toBeFalsy();
    if (p.prestamo) expect(g.clubs[p.prestamo.clubId].disuelto).toBeFalsy();
  }
  expect(Object.values(g.players).filter((p) => p.amigo).length).toBe(AMIGOS.length);
}

describe('se van la Primera B y la C', () => {
  it('temporada sin empezar: Galera RC pasa al Pampeano A en el momento, con su plantel y su plata', () => {
    const v = partidaConByC(5, 26);
    const antes = copia(v);
    const m = migrate(v);
    const u = m.userClubId;
    expect(m.version).toBe(SAVE_VERSION);
    expect(cant(m)).toEqual([14, 0, 0, 10, 8]);
    expect([m.clubs[u].nombre, m.clubs[u].division]).toEqual(['Galera RC', 'P']);
    expect([...m.clubs[u].plantel].sort()).toEqual([...antes.clubs[u].plantel].sort());
    expect(Object.values(m.clubs).find((c) => c.codigo === 'LAG')!.division).toBe('P');
    sana(m);
    playRound(m);
    expect(cant(migrate(copia(m)))).toEqual([14, 0, 0, 10, 8]);
  });

  it('temporada en marcha: termina como arrancó y el cambio llega con la siguiente, también con préstamos', () => {
    const g = partidaConByC(6, 11);
    const user = g.clubs.c11;
    while (g.round < 3) playRound(g);
    // Uno tuyo está a préstamo por dos temporadas en un club que desaparece.
    const mio = user.plantel.find((id) => !user.xv.includes(id))!;
    loanOut(g, mio, new Rng(1), 2, 'c5');
    const m = migrate(copia(g));
    expect(cant(m)).toEqual([14, 14, 16, 8, 8]);
    expect(m.fixtures).toEqual(g.fixtures);
    while (m.phase !== 'fin') playRound(m);
    expect([m.history[0].campeonB, m.history[0].campeonC].every(Boolean)).toBe(true);
    startNextSeason(m);
    // Mataderos es un club inventado, pero es el tuyo: sigue, con un rival para que sean pares.
    expect(cant(m)).toEqual([14, 0, 0, 12, 8]);
    expect(m.clubs.c11.division).toBe('P');
    if (m.players[mio]) expect(m.players[mio].clubId).toBe('c11');
    sana(m);
    // El historial sigue sabiendo quién salió campeón.
    expect(m.clubs[m.history[0].campeonC!].nombre).toBeTruthy();
    while (m.phase !== 'fin') playRound(m);
    startNextSeason(m);
    expect(cant(m)).toEqual([14, 0, 0, 12, 8]);
    sana(m);
  }, 60_000);

  it('si dirigís a un campeón, jugás la Final de Campeones en cancha neutral y cobrás aparte', () => {
    const g = createGame({ seed: 9, userClubIndex: 26, modo: 'libre' });
    while (g.round <= 28) {
      // Se fuerza que Galera gane la final del Pampeano.
      playRound(g);
      if (g.round === 28) {
        const f = g.fixtures.find((x) => x.comp === 'PFINAL')!;
        if (![f.home, f.away].includes(g.userClubId)) f.home = g.userClubId;
      }
      if (g.round === 29) break;
    }
    const sup = g.fixtures.find((f) => f.comp === 'SUPER')!;
    const jugas = [sup.home, sup.away].includes(g.userClubId);
    expect(!!startUserMatch(g)).toBe(jugas);
    const entradas = g.caja.filter((m) => m.concepto.startsWith('Entradas')).length;
    playRound(g);
    expect(g.phase).toBe('fin');
    expect(g.caja.filter((m) => m.concepto.startsWith('Entradas')).length).toBe(entradas);
    expect(g.caja.some((m) => m.concepto.includes('Final de Campeones'))).toBe(jugas);
  }, 60_000);
});

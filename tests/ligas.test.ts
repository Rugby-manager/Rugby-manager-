import { describe, expect, it } from 'vitest';
import { createGame, TODOS_LOS_CLUBES, divisionClubs, migrate, playRound, startNextSeason, startUserMatch, SAVE_VERSION } from '../src/engine/game';
import { buyPlayer, canBuy } from '../src/engine/market';
import { generateOffers } from '../src/engine/offers';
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
}

describe('la URBA contrata jugadores del Pampeano', () => {
  it('entre clubes de la computadora pasa varias veces por temporada, y deja los planteles sanos', () => {
    let pases = 0;
    for (const seed of [1, 2, 3]) {
      const g = createGame({ seed, userClubIndex: 2 });
      const de: Record<string, string> = {};
      for (const p of Object.values(g.players)) if (p.clubId) de[p.id] = g.clubs[p.clubId].division;
      while (g.phase !== 'fin') playRound(g);
      pases += Object.values(g.players).filter((p) => p.clubId && p.clubId !== g.userClubId && 'PQ'.includes(de[p.id] ?? '-') && g.clubs[p.clubId].division === 'A').length;
      expect(Object.values(g.players).some((p) => p.clubId && p.clubId !== g.userClubId && de[p.id] === 'A' && 'PQ'.includes(g.clubs[p.clubId].division))).toBe(false);
      sana(g);
    }
    console.log('pases del Pampeano al Top 14 por temporada', pases / 3);
    expect(pases).toBeGreaterThanOrEqual(4);
  });
  it('si dirigís en el Top 14 podés comprar en el Pampeano, y si dirigís en el Pampeano te ofertan del Top 14', () => {
    const g = createGame({ seed: 4, userClubIndex: 2 });
    expect(g.clubs[g.userClubId].division).toBe('A');
    g.clubs[g.userClubId].presupuesto = 2e8;
    const de = Object.values(g.players).filter((p) => p.clubId && 'PQ'.includes(g.clubs[p.clubId].division));
    const ok = de.filter((p) => canBuy(g, p.id).ok);
    console.log('del Pampeano que aceptan ir', ok.length, 'de', de.length);
    expect(ok.length).toBeGreaterThan(de.length / 4);
    buyPlayer(g, ok[0].id);
    expect(g.players[ok[0].id].clubId).toBe(g.userClubId);
    sana(g);
    const v = createGame({ seed: 4, userClubIndex: 2 });
    v.userClubId = divisionClubs(v, 'P')[0].id;
    const de2: Record<string, number> = {};
    for (let i = 0; i < 150; i++) {
      for (const o of generateOffers(v, new Rng(i))) if (!o.exterior && !o.prestamo) de2[v.clubs[o.clubId].division] = (de2[v.clubs[o.clubId].division] ?? 0) + 1;
      v.ofertas = [];
    }
    console.log('ofertas a un club del Pampeano A por división', de2);
    expect(de2.A).toBeGreaterThan(5);
  });
});

describe('se van la Primera B y la C', () => {
  it('temporada sin empezar: Galera RC pasa al Pampeano B en el momento, con su plantel y su plata', () => {
    const v = partidaConByC(5, 26);
    const antes = copia(v);
    const m = migrate(v);
    const u = m.userClubId;
    expect(m.version).toBe(SAVE_VERSION);
    expect(cant(m)).toEqual([14, 0, 0, 8, 10]);
    expect([m.clubs[u].nombre, m.clubs[u].division]).toEqual(['Galera RC', 'Q']);
    expect([...m.clubs[u].plantel].sort()).toEqual([...antes.clubs[u].plantel].sort());
    expect(Object.values(m.clubs).find((c) => c.codigo === 'LAG')!.division).toBe('Q'); // el clásico rival, para que sean pares
    sana(m);
    playRound(m);
    expect(cant(migrate(copia(m)))).toEqual([14, 0, 0, 8, 10]);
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
    expect(cant(m)).toEqual([14, 0, 0, 10, 8]);
    expect(m.clubs.c11.division).toBe('P');
    if (m.players[mio]) expect(m.players[mio].clubId).toBe('c11');
    sana(m);
    // El historial sigue sabiendo quién salió campeón.
    expect(m.clubs[m.history[0].campeonC!].nombre).toBeTruthy();
    while (m.phase !== 'fin') playRound(m);
    startNextSeason(m);
    expect(cant(m)).toEqual([14, 0, 0, 10, 8]);
    sana(m);
  }, 60_000);

  it('si dirigís a un campeón, jugás la Final de Campeones en cancha neutral y cobrás aparte', () => {
    const g = createGame({ seed: 9, userClubIndex: TODOS_LOS_CLUBES.findIndex((c) => c.codigo === 'P-MDP'), modo: 'libre' });
    while (g.round <= 28) {
      // Se fuerza que tu club juegue la final del Pampeano.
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

  it('Galera RC y Camet dejan de existir en las partidas guardadas, salvo que los dirijas', () => {
    // Como quedaba una partida de la versión 92: los dos en el Pampeano B.
    const v92 = (idx: number) => {
      const g = migrate(partidaConByC(7, 26));
      g.version = 40;
      g.userClubId = `c${idx}`;
      g.clubs[g.userClubId].hinchada ??= 50;
      return g;
    };
    const otro = TODOS_LOS_CLUBES.findIndex((c) => c.codigo === 'P-SPO');
    const g = v92(otro);
    const empezada = copia(g);
    const m = migrate(g);
    expect(cant(m)).toEqual([14, 0, 0, 8, 8]);
    expect(Object.values(m.players).some((p) => p.amigo)).toBe(false);
    sana(m);
    while (m.phase !== 'fin') playRound(m);

    playRound(empezada);
    const e = migrate(copia(empezada));
    expect(cant(e)).toEqual([14, 0, 0, 8, 10]);
    expect(e.fixtures).toEqual(empezada.fixtures);
    while (e.phase !== 'fin') playRound(e);
    startNextSeason(e);
    expect(cant(e)).toEqual([14, 0, 0, 8, 8]);
    sana(e);

    const gal = migrate(v92(26));
    while (gal.phase !== 'fin') playRound(gal);
    startNextSeason(gal);
    expect(gal.clubs.c26.disuelto).toBeFalsy();
    expect(cant(gal)).toEqual([14, 0, 0, 8, 10]);
    sana(gal);
  }, 60_000);
});

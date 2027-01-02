import { describe, it, expect } from 'vitest';
import { createGame, matchWinner, migrate, playRound, startNextSeason } from '../src/engine/game';
import { copaTrasPartido, copasViejas, sumarCopa } from '../src/engine/copas';
import type { GameState } from '../src/engine/types';

/** Un club muy superior, para que gane cosas. */
function partidaGanadora(): GameState {
  const g = createGame({ seed: 5, userClubIndex: 0 });
  for (const id of g.clubs[g.userClubId].plantel) for (const k of Object.keys(g.players[id].attrs)) (g.players[id].attrs as unknown as Record<string, number>)[k] = 97;
  return g;
}

describe('vitrina de copas', () => {
  it('guarda lo que ganás, una vez por temporada, y coincide con el historial', () => {
    const g = partidaGanadora();
    expect(g.copas).toEqual([]);
    for (let t = 0; t < 2; t++) {
      while (g.phase !== 'fin') playRound(g);
      const rec = g.history[g.history.length - 1];
      const me = g.userClubId;
      const tiene = (tipo: string) => g.copas!.some((c) => c.tipo === tipo && c.temporada === rec.temporada && c.clubId === me);
      expect(tiene('top14')).toBe(rec.campeonA === me);
      expect(tiene('copa')).toBe(rec.campeonCopa === me);
      expect(tiene('super')).toBe(rec.superfinal?.ganador === me);
      expect(tiene('intl')).toBe(rec.campeonIntl === g.clubs[me].nombre);
      if (t === 0) startNextSeason(g);
    }
    expect(g.copas!.length).toBeGreaterThan(1);
    // Una partida vieja, sin vitrina, recupera las mismas copas del historial.
    const claves = (cs: { tipo: string; temporada: number }[]) => cs.map((c) => `${c.tipo}${c.temporada}`).sort();
    const vieja = JSON.parse(JSON.stringify(g)) as GameState;
    delete vieja.copas;
    expect(claves(migrate(vieja).copas!)).toEqual(claves(g.copas!));
  }, 60_000);

  it('perder la final no suma, y la misma copa no entra dos veces', () => {
    const g = createGame({ seed: 5, userClubIndex: 0 });
    const f = { ...g.fixtures.find((x) => x.home === g.userClubId)!, comp: 'FINAL' as const, result: { ptsH: 10, ptsA: 20, triesH: 1, triesA: 2 } as never };
    copaTrasPartido(g, f, matchWinner(f));
    expect(g.copas).toHaveLength(0);
    for (let i = 0; i < 2; i++) sumarCopa(g, { tipo: 'seven', temporada: g.temporada, clubId: g.userClubId });
    expect(g.copas).toHaveLength(1);
  });

  it('recupera las copas con el club y la selección que dirigías en cada momento', () => {
    const g = createGame({ seed: 5, userClubIndex: 0 });
    const otro = Object.keys(g.clubs).find((id) => id !== g.userClubId)!;
    g.career.historial.push({ temporada: 2020, clubId: otro, division: 'A', puesto: 1, objetivo: '', cumplido: true });
    g.history.push({ temporada: 2020, campeonA: otro, subcampeonA: g.userClubId, asciende: [], desciende: [], posicionUsuario: { division: 'A', puesto: 1 } });
    const n = g.nacional!;
    n.mundiales.push({ temporada: 2019, campeon: 'ARG', sub: 'NZL', tuyo: 'Argentina: campeón' }, { temporada: 2015, campeon: 'NZL', sub: 'ARG', tuyo: 'Argentina: subcampeón' });
    n.torneos = [{ temporada: 2018, nombre: 'Seis Naciones 2018', campeon: 'FRA' }, { temporada: 2017, nombre: 'Rugby Championship 2017', campeon: 'ARG' }];
    n.historial.push({ temporada: 2017, texto: 'Campeón del Rugby Championship 2017 con Argentina 🏆' });
    expect(copasViejas(g).map((c) => [c.tipo, c.temporada, c.clubId ?? c.paisId])).toEqual([['rc', 2017, 'ARG'], ['mundial', 2019, 'ARG'], ['top14', 2020, otro]]);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, playRound, startNextSeason } from '../src/engine/game';
import { aceptarPropuesta, propuestasVigentes, rechazarPropuesta } from '../src/engine/career';
import { tercerPendiente } from '../src/engine/tercer';
import type { GameState } from '../src/engine/types';

const casi = (seed: number) => createGame({ seed, modo: 'libre', userClubIndex: 31, ayuda: 'estrella' });
function hastaPropuesta(g: GameState) {
  while (g.phase === 'regular' && !propuestasVigentes(g).length) playRound(g);
  return propuestasVigentes(g)[0];
}

describe('ofertas para el entrenador', () => {
  it('llegan durante la temporada aunque hayas elegido el club, y se puede aceptar', () => {
    const g = casi(1);
    expect(g.clubs[g.userClubId].nombre).toBe('CASI');
    const o = hastaPropuesta(g);
    expect(o).toBeTruthy();
    const viejo = g.clubs[g.userClubId];
    const figura = viejo.plantel.find((id) => g.players[id].estrella)!;
    const round = g.round;
    aceptarPropuesta(g, o.clubId);
    expect(g.userClubId).toBe(o.clubId);
    expect(g.round).toBe(round);
    // La estrella de la ayuda inicial se queda en el club viejo.
    expect(viejo.plantel).toContain(figura);
    expect(g.players[figura].estrella).toBe(false);
    expect(g.clubs[g.userClubId].presupuesto).toBeGreaterThanOrEqual(20_000_000);
    expect(tercerPendiente(g)).toBeNull();
    expect(g.career.historial[g.career.historial.length - 1].seFue).toBe(true);
    while (g.phase !== 'fin') {
      expect(propuestasVigentes(g).some((x) => x.clubId === viejo.id)).toBe(false);
      playRound(g);
    }
    startNextSeason(g);
    playRound(g);
    expect(g.userClubId).toBe(o.clubId);
  });

  it('si la rechazás te quedás, y si no contestás se vence', () => {
    const g = casi(2);
    const o = hastaPropuesta(g);
    const yo = g.userClubId;
    rechazarPropuesta(g, o.clubId);
    expect(g.userClubId).toBe(yo);
    expect(propuestasVigentes(g)).toHaveLength(0);
    expect(() => aceptarPropuesta(g, o.clubId)).toThrow();
    g.career.propuestas = [{ clubId: 'c30', fecha: g.round - 4 }];
    expect(propuestasVigentes(g)).toHaveLength(0);
  });
});

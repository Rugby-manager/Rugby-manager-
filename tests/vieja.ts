import { createGame, makeLeagueFixtures } from '../src/engine/game';
import { drawCup } from '../src/engine/cup';
import { Rng } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';

const EX_A = ['ÑAN', 'OMB', 'MOL', 'SAU', 'CDS', 'CAL', 'PQU', 'MED', 'ARH', 'MIS'];
const EX_B = ['LAG', 'QUE', 'ESP', 'CER', 'PMO', 'CHA', 'PAH', 'JUN', 'BRR', 'ALG'];
const esUrba = (c: { codigo?: string }) => /^[UP]-/.test(c.codigo ?? '');

/** Una partida como las guardadas antes del Top 14: 30 clubes, 10 por categoría y 18 fechas. */
export function partidaVieja(seed: number, idx: number): GameState {
  const g = createGame({ seed, userClubIndex: idx, manager: 'Luca' });
  for (const c of Object.values(g.clubs).filter(esUrba)) {
    for (const id of c.plantel) delete g.players[id];
    delete g.clubs[c.id];
  }
  for (const c of Object.values(g.clubs)) c.division = EX_A.includes(c.codigo!) ? 'A' : EX_B.includes(c.codigo!) ? 'B' : 'C';
  delete g.fechas;
  const rng = new Rng(seed);
  g.fixtures = makeLeagueFixtures(g, rng);
  drawCup(g, rng);
  g.m19!.tabla = [];
  g.version = 29;
  return JSON.parse(JSON.stringify(g));
}


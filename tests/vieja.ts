import { addClub, createGame, makeLeagueFixtures, TODOS_LOS_CLUBES } from '../src/engine/game';
import { sumarAmigos } from '../src/engine/amigos';
import { drawCup } from '../src/engine/cup';
import { Rng } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';

const EX_A = ['ÑAN', 'OMB', 'MOL', 'SAU', 'CDS', 'CAL', 'PQU', 'MED', 'ARH', 'MIS'];
const EX_B = ['LAG', 'QUE', 'ESP', 'CER', 'PMO', 'CHA', 'PAH', 'JUN', 'BRR', 'ALG'];
const esReal = (c: { codigo?: string }) => /^[UP]-/.test(c.codigo ?? '');
const copia = (g: GameState): GameState => JSON.parse(JSON.stringify(g));

/** Como las partidas de la versión 88: con la Primera B (14 clubes) y la C (16), además del Top 14 y el Pampeano. */
export function partidaConByC(seed: number, idx: number): GameState {
  const g = createGame({ seed, manager: 'Luca', modo: 'libre' });
  const rng = new Rng(seed);
  // En esas partidas los amigos jugaban en Camet y en Galera.
  TODOS_LOS_CLUBES.forEach((s, i) => {
    if (!g.clubs[`c${i}`]) addClub(g, rng, `c${i}`, s, s.division === 'B' ? 58 + (i % 9) : 48 + (i % 9));
  });
  for (const c of Object.values(g.clubs)) if (c.codigo === 'LAG' || c.codigo === 'MIS') c.division = 'B';
  sumarAmigos(g);
  g.userClubId = `c${idx}`;
  delete g.m19;
  delete g.directiva;
  g.fixtures = makeLeagueFixtures(g, rng, ['A', 'B', 'C', 'P', 'Q']);
  drawCup(g, rng);
  g.version = 38;
  return copia(g);
}

/** Una partida como las guardadas antes del Top 14: 30 clubes, 10 por categoría y 18 fechas. */
export function partidaVieja(seed: number, idx: number): GameState {
  const g = partidaConByC(seed, idx);
  for (const c of Object.values(g.clubs).filter(esReal)) {
    for (const id of c.plantel) delete g.players[id];
    delete g.clubs[c.id];
  }
  for (const c of Object.values(g.clubs)) c.division = EX_A.includes(c.codigo!) ? 'A' : EX_B.includes(c.codigo!) ? 'B' : 'C';
  delete g.fechas;
  const rng = new Rng(seed);
  g.fixtures = makeLeagueFixtures(g, rng, ['A', 'B', 'C']);
  drawCup(g, rng);
  g.version = 29;
  return copia(g);
}

import { describe, expect, it } from 'vitest';
import { createGame, migrate } from '../src/engine/game';
import { ATTR_KEYS, bestXV, overall } from '../src/engine/players';
import { AJUSTE_CASI, XV_CASI } from '../src/engine/urba';
import type { GameState } from '../src/engine/types';

const casi = (g: GameState) => Object.values(g.clubs).find((c) => c.codigo === 'U-CASI')!;
const nombre = (g: GameState, id: string | null) => `${g.players[id!].nombre} ${g.players[id!].apellido}`;
function revisar(g: GameState) {
  const c = casi(g);
  const suyos = c.plantel.map((id) => g.players[id]);
  const de = (n: string) => suyos.find((p) => `${p.nombre} ${p.apellido}` === n)!;
  expect(c.xv.map((id) => nombre(g, id))).toEqual(XV_CASI);
  // Nadie quedó repetido.
  expect(new Set(suyos.map((p) => `${p.nombre} ${p.apellido}`)).size).toBe(suyos.length);
  const dom = de('Joaquín Domínguez Perdigón');
  for (const p of suyos) if (p.pos === 'PIL' && p !== dom) expect(overall(dom)).toBeGreaterThan(overall(p));
  const och = de('Salvador Ochoa');
  for (const n of XV_CASI) if (n !== 'Salvador Ochoa') expect(och.attrs.salto).toBeGreaterThanOrEqual(de(n).attrs.salto);
  expect(overall(de('Eliseo Roger'))).toBeGreaterThan(overall(de('Joaquín Sánchez')));
  for (const n of XV_CASI) expect(overall(de(n))).toBeLessThanOrEqual(90);
}

describe('el CASI de Luca', () => {
  it('arranca con sus 15, sin repetidos, y la máquina los elige sola', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const g = createGame({ seed, userClubIndex: 3 });
      revisar(g);
      const auto = bestXV(casi(g), g.players).map((id) => nombre(g, id));
      expect(XV_CASI.filter((n) => !auto.includes(n)).length).toBeLessThanOrEqual(2);
      if (seed === 1) console.log(casi(g).xv.map((id, i) => `${i + 1} ${g.players[id!].apellido} ${overall(g.players[id!])}`).join(', '));
    }
  });

  it('llega a una partida guardada sin borrar lo que progresaron, y no se suma dos veces', () => {
    const g = createGame({ seed: 4, userClubIndex: 3 });
    const c = casi(g);
    for (const id of c.plantel.filter((id) => /Lavayén|Castillo$/.test(g.players[id].apellido))) {
      c.plantel = c.plantel.filter((x) => x !== id);
      delete g.players[id];
    }
    c.xv = bestXV(c, g.players);
    const ph = Object.values(g.players).find((p) => p.nombre === 'Tomás' && p.apellido === 'Phelan')!;
    Object.assign(ph, { pos: 'WIN', pos2: [] });
    // Como estaban antes de la suba.
    for (const p of c.plantel.map((id) => g.players[id])) {
      const d = AJUSTE_CASI[`${p.nombre} ${p.apellido}`] ?? 0;
      for (const k of ATTR_KEYS) if (k !== 'actitud') p.attrs[k] -= d;
    }
    const v: GameState = JSON.parse(JSON.stringify(g));
    v.version = 40;
    const antes = new Map(Object.values(v.players).map((p) => [p.id, overall(p)]));
    const m = migrate(v);
    revisar(m);
    for (const p of Object.values(m.players)) {
      if (!antes.has(p.id)) continue;
      expect(overall(p)).toBeGreaterThanOrEqual(antes.get(p.id)!);
      if (p.clubId !== casi(m).id && !AJUSTE_CASI[`${p.nombre} ${p.apellido}`]) expect(overall(p)).toBe(antes.get(p.id));
    }
    const otra = migrate(JSON.parse(JSON.stringify(m)));
    expect(Object.values(otra.players).map(overall)).toEqual(Object.values(m.players).map(overall));
  });
});

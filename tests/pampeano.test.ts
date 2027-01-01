import { EDADES_PAMPEANO, EDADES_PAMPEANO_DEDUCIDAS, EDADES_PAMPEANO_ESTIMADAS, EDADES_PAMPEANO_POR_ANIO, edadPampeano } from '../src/engine/edadesPampeano';
import { describe, expect, it } from 'vitest';
import { createGame, divisionClubs, migrate, playRound, standings, startNextSeason, tablaDe, torneoDe } from '../src/engine/game';
import { PLANTELES_PAMPEANO, SUMADOS_V89 } from '../src/engine/pampeano';
import { clubesZona, FECHAS_CLASIF, hayRegional } from '../src/engine/regional';
import { makeObjective } from '../src/engine/career';
import {POS_ORDER, MIN_BY_POS, teamAverage, encajeTipo, overall, ratingAs } from '../src/engine/players';
import { partidaConByC } from './vieja';
import type { GameState } from '../src/engine/types';

const copia = (g: GameState): GameState => JSON.parse(JSON.stringify(g));
const jugados = (g: GameState, id: string, comp: string) => g.fixtures.filter((f) => f.comp === comp && (f.home === id || f.away === id)).length;
const idDe = (g: GameState, codigo: string) => Object.values(g.clubs).find((c) => c.codigo === codigo)!.id;
/** Como quedaba una partida antes de que existiera el Pampeano. */
function sinPampeano(g: GameState): GameState {
  const v = copia(g);
  for (const c of Object.values(v.clubs)) if (c.division === 'P' || c.division === 'Q') {
    for (const id of c.plantel) delete v.players[id];
    delete v.clubs[c.id];
  }
  v.fixtures = v.fixtures.filter((f) => !['P', 'Q', 'CLA'].includes(f.comp));
  v.version = 36;
  return v;
}

describe('Regional Pampeano', () => {
  it('16 clubes con sus jugadores publicados y planteles completos; los más fuertes, en el A', () => {
    const g = createGame({ seed: 3, userClubIndex: 10 });
    expect(['A', 'B', 'C', 'P', 'Q'].map((d) => divisionClubs(g, d as 'P').length)).toEqual([14, 0, 0, 8, 8]);
    expect([clubesZona(g, 'mdp').length, clubesZona(g, 'interior').length]).toEqual([8, 8]);
    for (const [k, lista] of Object.entries(PLANTELES_PAMPEANO)) {
      const c = g.clubs[idDe(g, `P-${k}`)];
      const nombres = c.plantel.map((id) => `${g.players[id].nombre} ${g.players[id].apellido}`);
      expect(new Set(lista.map(([n, a]) => `${n} ${a}`)).size).toBe(lista.length);
      for (const [n, a] of lista) expect(nombres).toContain(`${n} ${a}`);
    }
    for (const d of ['P', 'Q'] as const) for (const c of divisionClubs(g, d)) {
      expect(c.plantel.length).toBeGreaterThanOrEqual(28);
      expect(c.plantel.length).toBeLessThanOrEqual(36);
      for (const pos of POS_ORDER) expect(c.plantel.filter((id) => g.players[id].pos === pos).length).toBeGreaterThanOrEqual(MIN_BY_POS[pos]);
      expect([jugados(g, c.id, 'CLA'), jugados(g, c.id, d)]).toEqual([12, 14]);
    }
    const prom = (d: 'A' | 'P' | 'Q') => divisionClubs(g, d).reduce((s, c) => s + teamAverage(c, g.players), 0) / divisionClubs(g, d).length;
    expect(prom('A')).toBeGreaterThan(prom('P'));
    expect(prom('P')).toBeGreaterThan(prom('Q'));
  });

  for (const codigo of ['P-SPO', 'P-L50']) it(`dos temporadas enteras dirigiendo a ${codigo}`, () => {
    const previa = createGame({ seed: 8 });
    const g = createGame({ seed: 8, userClubIndex: Number(idDe(previa, codigo).slice(1)) });
    const u = g.userClubId;
    for (let t = 0; t < 2; t++) {
      expect(torneoDe(g, g.clubs[u])).toContain('Clasificatorio');
      expect([8, 10]).toContain(tablaDe(g, g.clubs[u]).length);
      expect(makeObjective(g, g.clubs[u]).puesto).toBeLessThanOrEqual(8);
      while (g.round <= FECHAS_CLASIF) playRound(g);
      expect(torneoDe(g, g.clubs[u])).toContain('Pampeano');
      // Un partido por fecha, sin fechas libres.
      for (let r = 1; r <= 26; r++) expect(g.fixtures.filter((f) => f.round === r && (f.home === u || f.away === u)).length).toBe(1);
      while (g.phase !== 'fin') playRound(g);
      expect(standings(g, 'P').every((r) => r.pj === 14)).toBe(true);
      const rec = g.history[t];
      expect(standings(g, 'P').slice(0, 4).map((r) => r.clubId)).toEqual(expect.arrayContaining([rec.campeonP, rec.subcampeonP]));
      expect(rec.campeonP).not.toBe(rec.subcampeonP);
      expect(rec.repechajes!.filter((x) => x.cual === 'P').length).toBe(2);
      expect(rec.ascP!.length).toBe(rec.descP!.length);
      startNextSeason(g);
      for (const id of rec.ascP!) expect(g.clubs[id].division).toBe('P');
      for (const id of rec.descP!) expect(g.clubs[id].division).toBe('Q');
      expect([divisionClubs(g, 'P').length, divisionClubs(g, 'Q').length]).toEqual([8, 8]);
    }
  }, 60_000);

  it('partidas guardadas: entra en el momento que corresponde y no cambia lo que ya había', () => {
    for (const [fechas, clasif, liga] of [[0, true, true], [6, false, true], [20, false, false]] as const) {
      const g = sinPampeano(partidaConByC(12, 26));
      while (g.round <= fechas) playRound(g);
      const antes = copia(g);
      const m = migrate(copia(g));
      expect([m.fixtures.some((f) => f.comp === 'CLA'), hayRegional(m)]).toEqual([clasif, liga]);
      for (const c of Object.values(antes.clubs)) {
        if (fechas) expect([m.clubs[c.id].nombre, m.clubs[c.id].division, m.clubs[c.id].plantel]).toEqual([c.nombre, c.division, c.plantel]);
      }
      if (fechas) expect(m.fixtures.slice(0, antes.fixtures.length)).toEqual(antes.fixtures);
      expect(m.round).toBe(antes.round);
      expect(Object.keys(migrate(copia(m)).clubs).length).toBe(Object.keys(m.clubs).length);
      while (m.phase !== 'fin') playRound(m);
      expect(!!m.history[0].campeonP).toBe(liga);
      startNextSeason(m);
      expect(divisionClubs(m, 'P').length).toBe(8);
      expect(m.fixtures.filter((f) => f.comp === 'CLA').length).toBe(108);
      playRound(m);
    }
  }, 60_000);

  it('las partidas de la versión 37 reciben las camisetas corregidas', () => {
    const g = createGame({ seed: 4, userClubIndex: 10 });
    const v = copia(g);
    for (const c of Object.values(v.clubs)) if (c.codigo?.startsWith('P-')) Object.assign(c, { colores: ['#000000', '#000000'], color3: undefined, patron: 'cuartos' });
    v.version = 37;
    const m = migrate(v);
    const ropa = (x: GameState) => Object.values(x.clubs).map((c) => [c.nombre, c.colores, c.color3, c.patron]);
    expect(ropa(m)).toEqual(ropa(g));
  });

  it('las partidas de la versión 38 reciben los jugadores reales en el lugar de los inventados', () => {
    const g = createGame({ seed: 4, userClubIndex: 10 });
    const v = copia(g);
    // Como en la 88: los sumados todavía eran inventados.
    const nombre = (p: { nombre: string; apellido: string }) => `${p.nombre} ${p.apellido}`;
    let n = 0;
    for (const [k, l] of Object.entries(SUMADOS_V89)) for (const id of v.clubs[idDe(v, `P-${k}`)].plantel) if (l.includes(nombre(v.players[id]))) Object.assign(v.players[id], { nombre: 'Inventado', apellido: `${++n}` });
    v.version = 38;
    const m = migrate(v);
    for (const k of Object.keys(SUMADOS_V89)) {
      const c = m.clubs[idDe(m, `P-${k}`)];
      expect(c.plantel.length).toBe(g.clubs[c.id].plantel.length);
      const nombres = c.plantel.map((id) => nombre(m.players[id]));
      for (const [a, b] of PLANTELES_PAMPEANO[k]) expect(nombres.filter((x) => x === `${a} ${b}`)).toHaveLength(1);
    }
  });

  it('el Pampeano A tiene la edad de cada jugador, y las partidas de la versión 42 también la reciben', () => {
    const g = createGame({ seed: 4, userClubIndex: 10 });
    const A = ['SPO', 'MDP', 'SPR', 'UMP', 'COM', 'CAR', 'SIG', 'BIG'];
    const edades = (x: GameState) => A.map((k) => PLANTELES_PAMPEANO[k].map(([a, b, pos]) => x.clubs[idDe(x, `P-${k}`)].plantel.map((id) => x.players[id]).find((p) => p.nombre === a && p.apellido === b && p.pos === pos)?.edad));
    const reales = A.map((k) => PLANTELES_PAMPEANO[k].map(([a, b]) => edadPampeano(k, `${a} ${b}`)));
    expect(reales.flat().every((e) => e! >= 18 && e! <= 36)).toBe(true);
    expect(edades(g)).toEqual(reales);
    // Ningún nombre de las tablas quedó mal escrito.
    for (const t of [EDADES_PAMPEANO, EDADES_PAMPEANO_POR_ANIO, EDADES_PAMPEANO_DEDUCIDAS, EDADES_PAMPEANO_ESTIMADAS])
      for (const [k, l] of Object.entries(t)) for (const n of Object.keys(l)) expect(PLANTELES_PAMPEANO[k].map(([a, b]) => `${a} ${b}`)).toContain(n);
    const v = copia(g);
    for (const k of A) for (const id of v.clubs[idDe(v, `P-${k}`)].plantel) v.players[id].edad = 26;
    v.version = 42;
    expect(edades(migrate(v))).toEqual(reales);
  });

  it('Josué Ballesteros es el mejor pilar de Sporting y juega de los dos lados, también en las partidas de la versión 43', () => {
    const revisar = (x: GameState) => {
      const pil = x.clubs[idDe(x, 'P-SPR')].plantel.map((id) => x.players[id]).filter((p) => p.pos === 'PIL');
      const josue = pil.filter((p) => p.nombre === 'Josué');
      expect(josue).toHaveLength(1);
      expect([josue[0].ambos, josue[0].edad]).toEqual([true, 27]);
      for (const o of pil) if (o !== josue[0]) expect(overall(o)).toBeLessThan(overall(josue[0]));
      expect(encajeTipo(josue[0], 0)).toBe('natural');
      expect(encajeTipo(josue[0], 2)).toBe('natural');
      return josue[0];
    };
    for (const seed of [1, 4, 9]) {
      const g = createGame({ seed, userClubIndex: 10 });
      const id = revisar(g).id;
      for (const mio of [false, true]) {
        const v = copia(g);
        const c = v.clubs[idDe(v, 'P-SPR')];
        c.plantel = c.plantel.filter((x) => x !== id);
        c.xv = c.xv.map((x) => (x === id ? null : x));
        delete v.players[id];
        if (mio) v.userClubId = c.id;
        v.version = 43;
        const m = migrate(v);
        revisar(m);
        expect(migrate(copia(m)).clubs[c.id].plantel).toEqual(m.clubs[c.id].plantel);
      }
    }
  });

  it('Tomás García Fierro tiene nivel de Top 14 y juega de segunda y tercera línea, también en las partidas de la versión 44', () => {
    const el = (x: GameState) => x.clubs[idDe(x, 'P-SPR')].plantel.map((id) => x.players[id]).filter((p) => p.apellido === 'García Fierro');
    for (const seed of [1, 2, 3, 4, 9]) {
      const g = createGame({ seed, userClubIndex: 10 });
      const v = copia(g);
      const viejo = el(v)[0];
      viejo.pos2 = [];
      for (const a of [viejo.attrs, viejo.attrsInicio]) if (a) for (const k of Object.keys(a) as (keyof typeof a)[]) a[k] = Math.max(25, a[k] - 10);
      v.version = 44;
      for (const x of [g, migrate(v)]) {
        expect(el(x)).toHaveLength(1);
        const p = el(x)[0];
        expect([p.pos, p.pos2]).toEqual(['SEG', ['TER']]);
        expect(overall(p)).toBeGreaterThanOrEqual(79);
        expect(overall(p)).toBeLessThanOrEqual(80);
        expect(ratingAs(p.attrs, 'TER')).toBeGreaterThanOrEqual(76);
        expect(x.clubs[p.clubId!].xv).toContain(p.id);
      }
    }
  });
});

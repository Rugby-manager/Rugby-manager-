import { Rng } from '../src/engine/rng';
import { EDADES_PAMPEANO, EDADES_PAMPEANO_DEDUCIDAS, EDADES_PAMPEANO_ESTIMADAS, EDADES_PAMPEANO_POR_ANIO, edadPampeano } from '../src/engine/edadesPampeano';
import { describe, expect, it } from 'vitest';
import { createGame, divisionClubs, makeLeagueFixtures, migrate, playRound, standings, startNextSeason, tablaDe, torneoDe } from '../src/engine/game';
import { PLANTELES_PAMPEANO, SUMADOS_V89 } from '../src/engine/pampeano';
import { clubesZona, hayRegional } from '../src/engine/regional';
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
      expect([jugados(g, c.id, 'CLA'), jugados(g, c.id, d)]).toEqual([0, 26]);
      const mios = g.fixtures.filter((f) => f.comp === d && (f.home === c.id || f.away === c.id));
      // Solo contra los de su campeonato: 3 o 4 veces a cada uno, mitad de local y mitad de visitante.
      for (const r of divisionClubs(g, d)) if (r !== c) expect([3, 4]).toContain(mios.filter((f) => f.home === r.id || f.away === r.id).length);
      expect(Math.abs(mios.filter((f) => f.home === c.id).length - 13)).toBeLessThanOrEqual(1);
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
      expect(torneoDe(g, g.clubs[u])).toContain('Pampeano');
      expect(tablaDe(g, g.clubs[u]).length).toBe(8);
      expect(makeObjective(g, g.clubs[u]).puesto).toBeLessThanOrEqual(8);
      // Un partido por fecha, sin fechas libres.
      for (let r = 1; r <= 26; r++) expect(g.fixtures.filter((f) => f.round === r && (f.home === u || f.away === u)).length).toBe(1);
      while (g.phase !== 'fin') playRound(g);
      expect(standings(g, 'P').every((r) => r.pj === 26)).toBe(true);
      const [tP, tQ] = (['P', 'Q'] as const).map((d) => standings(g, d).map((r) => r.clubId));
      const rec = g.history[t];
      expect(standings(g, 'P').slice(0, 4).map((r) => r.clubId)).toEqual(expect.arrayContaining([rec.campeonP, rec.subcampeonP]));
      expect(rec.campeonP).not.toBe(rec.subcampeonP);
      // Luca: los dos primeros del B suben y los dos últimos del A bajan, directo.
      expect(g.fixtures.some((f) => f.comp.startsWith('PROMOP') || f.comp === 'CLA')).toBe(false);
      expect([rec.ascP, rec.descP, rec.campeonQ]).toEqual([tQ.slice(0, 2), tP.slice(-2), tQ[0]]);
      startNextSeason(g);
      for (const id of rec.ascP!) expect(g.clubs[id].division).toBe('P');
      for (const id of rec.descP!) expect(g.clubs[id].division).toBe('Q');
      expect([divisionClubs(g, 'P').length, divisionClubs(g, 'Q').length]).toEqual([8, 8]);
    }
  }, 60_000);

  it('partidas guardadas: entra en el momento que corresponde y no cambia lo que ya había', () => {
    for (const [fechas, desde, liga] of [[0, 1, true], [6, 7, true], [20, 0, false]] as const) {
      const g = sinPampeano(partidaConByC(12, 26));
      while (g.round <= fechas) playRound(g);
      const antes = copia(g);
      const m = migrate(copia(g));
      expect([m.fixtures.some((f) => f.comp === 'CLA'), hayRegional(m)]).toEqual([false, liga]);
      if (liga) expect(Math.min(...m.fixtures.filter((f) => f.comp === 'P').map((f) => f.round))).toBe(desde);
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
      expect(m.fixtures.filter((f) => f.comp === 'P').length).toBe(104);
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

  /** El fixture de la versión 52: Clasificatorio por zonas hasta la fecha 12, y desde la 13 el A y el B. */
  function conClasificatorio(g: GameState): GameState {
    const v = copia(g);
    v.fixtures = v.fixtures.filter((f) => f.comp !== 'P' && f.comp !== 'Q');
    const real = Object.fromEntries(Object.values(v.clubs).map((c) => [c.id, c.division]));
    for (const z of ['mdp', 'interior'] as const) for (const c of clubesZona(g, z)) v.clubs[c.id].division = z === 'mdp' ? 'P' : 'Q';
    v.fixtures.push(...makeLeagueFixtures(v, new Rng(5), ['P', 'Q']).filter((f) => f.round <= 12).map((f) => ({ ...f, comp: 'CLA' as const })));
    for (const c of Object.values(v.clubs)) c.division = real[c.id];
    v.fixtures.push(...makeLeagueFixtures(v, new Rng(6), ['P', 'Q'], 13));
    v.version = 52;
    return v;
  }

  it('partidas con el Clasificatorio: se corta y cada uno sigue en su campeonato, sin perder lo jugado', () => {
    const idx = Number(idDe(createGame({ seed: 8 }), 'P-SPR').slice(1));
    for (const jugadas of [0, 5, 12, 15]) {
      const v = conClasificatorio(createGame({ seed: 8, userClubIndex: idx }));
      // Las fechas ya jugadas, con las reglas de antes.
      while (Math.ceil(v.round) <= jugadas) playRound(v);
      const antes = copia(v);
      const m = migrate(copia(v));
      const jug = (x: GameState) => x.fixtures.filter((f) => f.result);
      expect(jug(m)).toEqual(jug(antes));
      expect(m.fixtures.some((f) => f.comp === 'CLA' && !f.result)).toBe(false);
      expect(new Set(m.fixtures.map((f) => f.id)).size).toBe(m.fixtures.length);
      for (let r = 1; r <= 26; r++) for (const c of [...divisionClubs(m, 'P'), ...divisionClubs(m, 'Q')]) expect(m.fixtures.filter((f) => f.round === r && (f.home === c.id || f.away === c.id)).length).toBe(1);
      if (jugadas >= 12) expect(m.fixtures.length).toBe(antes.fixtures.length);
      while (m.phase !== 'fin') playRound(m);
      expect([m.history[0].ascP!.length, m.history[0].descP!.length]).toEqual([2, 2]);
      startNextSeason(m);
      expect(divisionClubs(m, 'P').length).toBe(8);
    }
  }, 60_000);

  it('partidas que ya estaban jugando la reubicación: la terminan', () => {
    const g = createGame({ seed: 8 });
    while (g.round <= 26) playRound(g);
    const [tP, tQ] = (['P', 'Q'] as const).map((d) => standings(g, d).map((r) => r.clubId));
    g.fixtures.push({ id: 'z1', round: 27, comp: 'PROMOP1', serie: 0, home: tQ[0], away: tP[7] }, { id: 'z2', round: 27, comp: 'PROMOP1', serie: 1, home: tQ[1], away: tP[6] });
    g.version = 52;
    const m = migrate(copia(g));
    while (m.phase !== 'fin') playRound(m);
    const rec = m.history[0];
    expect(rec.repechajes!.length).toBe(2);
    expect(rec.ascP).toEqual(rec.repechajes!.filter((r) => r.ganador === r.ascenso).map((r) => r.ascenso));
  }, 60_000);
});

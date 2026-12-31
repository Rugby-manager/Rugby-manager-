import { overall, teamAverage } from '../src/engine/players';
import { describe, it, expect } from 'vitest';
import { createGame, divisionClubs, fechasLiga, migrate, playRound, standings, startNextSeason } from '../src/engine/game';
import { AMIGOS } from '../src/engine/amigos';
import { CLUB_SEEDS, CLUB_SEEDS_C, CLUB_SEEDS_URBA } from '../src/engine/names';
import { MIN_BY_POS, POS_ORDER } from '../src/engine/players';
import { AJUSTE_TRAYECTORIA, edadUrba, PLANTELES_URBA } from '../src/engine/urba';
import { partidaVieja } from './vieja';
import type { GameState } from '../src/engine/types';

const esUrba = (c: { codigo?: string }) => !!c.codigo?.startsWith('U-');

function revisar(g: GameState) {
  expect([divisionClubs(g, 'A').length, divisionClubs(g, 'B').length, divisionClubs(g, 'C').length]).toEqual([14, 14, 16]);
  expect(Object.values(g.players).filter((p) => p.amigo).length).toBe(AMIGOS.length);
  expect(fechasLiga(g)).toBe(26);
  expect(g.fixtures.filter((f) => f.comp === 'COPA' && f.etapa === 0).length).toBe(8);
  for (const d of ['A', 'B', 'C'] as const) for (const c of divisionClubs(g, d)) expect(g.fixtures.filter((f) => f.comp === d && (f.home === c.id || f.away === c.id)).length).toBe(26);
}

describe('Top 14 de la URBA', () => {
  it('la primera división son los 14 de la URBA con sus jugadores, y planteles completos', () => {
    const g = createGame({ seed: 1, userClubIndex: 30 });
    revisar(g);
    expect(divisionClubs(g, 'A').every(esUrba)).toBe(true);
    for (const s of CLUB_SEEDS_URBA) {
      const c = Object.values(g.clubs).find((x) => x.codigo === s.codigo)!;
      const nombres = c.plantel.map((id) => `${g.players[id].nombre} ${g.players[id].apellido}`);
      for (const [n, a] of PLANTELES_URBA[s.corto]) expect(nombres).toContain(`${n} ${a}`);
      expect(c.plantel.length).toBeLessThanOrEqual(34);
      for (const pos of POS_ORDER) expect(c.plantel.filter((id) => g.players[id].pos === pos).length).toBeGreaterThanOrEqual(MIN_BY_POS[pos]);
    }
    const todos = [...CLUB_SEEDS, ...CLUB_SEEDS_C, ...CLUB_SEEDS_URBA].map((s) => s.codigo ?? s.corto);
    expect(new Set(todos).size).toBe(44);
  });

  it('una partida vieja sin empezar pasa al Top 14 en el momento', () => {
    const v = partidaVieja(2, 10);
    const m = migrate(v);
    revisar(m);
    expect(divisionClubs(m, 'A').every(esUrba)).toBe(true);
    expect(m.clubs[m.userClubId].division).toBe('B');
    expect(Object.values(m.clubs).find((c) => c.codigo === 'MIS')!.division).toBe('B');
    playRound(m);
    expect(migrate(JSON.parse(JSON.stringify(m))).fechas).toBe(26);
  });

  for (const [nombre, idx] of [['Primera', 1 + 1], ['la B', 10], ['la C', 20]] as const) {
    it(`una partida vieja empezada en ${nombre} termina sus 18 fechas y el Top 14 entra en la siguiente`, () => {
      const v = partidaVieja(3 + idx, idx);
      const m0 = v;
      playRound(m0);
      const m = migrate(JSON.parse(JSON.stringify(m0)));
      expect(m.fechas).toBeUndefined();
      expect(divisionClubs(m, 'A').some(esUrba)).toBe(false);
      while (m.phase !== 'fin') playRound(m);
      expect(standings(m, 'A').every((r) => r.pj === 18)).toBe(true);
      const rec = m.history[0];
      const u = m.userClubId;
      const antes = m.clubs[u].division;
      const esperada = rec.asciende.includes(u) ? 'A' : rec.ascC?.includes(u) || rec.desciende.includes(u) ? 'B' : rec.descB?.includes(u) ? 'C' : antes;
      startNextSeason(m);
      revisar(m);
      expect(m.clubs[u].division).toBe(esperada);
      expect(divisionClubs(m, 'A').filter((c) => !esUrba(c)).map((c) => c.id)).toEqual(esperada === 'A' ? [u] : []);
      while (m.phase !== 'fin') playRound(m);
      startNextSeason(m);
      revisar(m);
    });
  }
});

it('el puntaje que se ve al elegir club es el que tiene el club en la partida', () => {
  const previa = createGame({ seed: 77, modo: 'carrera' });
  for (const i of [0, 12, 25, 30, 43]) {
    const g = createGame({ seed: 77, modo: 'libre', userClubIndex: i, amistosos: true });
    expect(teamAverage(g.clubs[`c${i}`], g.players)).toBe(teamAverage(previa.clubs[`c${i}`], previa.players));
  }
});

it('los jugadores de la URBA tienen su edad real, también en las partidas guardadas', () => {
  const reales = (g: GameState, mas = 0) => {
    for (const s of CLUB_SEEDS_URBA) {
      const c = Object.values(g.clubs).find((x) => x.codigo === s.codigo)!;
      for (const [nombre, apellido] of PLANTELES_URBA[s.codigo!.slice(2)]) {
        const n = `${nombre} ${apellido}`;
        const edad = edadUrba(s.codigo!.slice(2), n);
        if (!edad) continue;
        const p = c.plantel.map((id) => g.players[id]).find((x) => `${x.nombre} ${x.apellido}` === n)!;
        expect([n, p.edad]).toEqual([n, edad + mas]);
      }
    }
  };
  const g = createGame({ seed: 5, userClubIndex: 30 });
  reales(g);
  for (const mas of [0, 2]) {
    const v: GameState = JSON.parse(JSON.stringify(g));
    v.version = mas ? 31 : 30;
    for (const p of Object.values(v.players)) {
      if (!p.amigo) p.edad = 27;
      if (mas) p.historia = Array.from({ length: mas }, (_, i) => ({ temporada: 2027 + i, ovr: 70, partidos: 0, tries: 0, clubId: p.clubId! }));
    }
    const bcr = Object.values(v.clubs).find((c) => c.codigo === 'U-BCR')!;
    Object.assign(bcr, { colores: ['#1b2a5c', '#ffffff'], patron: 'aros' });
    const m = migrate(v);
    reales(m, mas);
    if (!mas) expect(m.clubs[bcr.id].patron).toBe('lisa');
    for (const p of Object.values(m.players)) expect(p.potencial).toBeGreaterThanOrEqual(overall(p) - 1);
  }
});

it('los puntajes por trayectoria y los otros puestos llegan a la partida guardada sin borrar lo que progresaron', () => {
  const g = createGame({ seed: 5, userClubIndex: 30 });
  const v: GameState = JSON.parse(JSON.stringify(g));
  v.version = 32;
  for (const p of Object.values(v.players)) if (!p.amigo) p.pos2 = [];
  const buscar = (x: GameState, n: string) => Object.values(x.players).find((p) => `${p.nombre} ${p.apellido}` === n)!;
  buscar(v, 'Santiago Cordero').pos2 = ['CEN'];
  const antes = new Map(Object.values(v.players).map((p) => [p.id, overall(p)]));
  const m = migrate(v);
  const ajuste = new Map(Object.entries(PLANTELES_URBA).flatMap(([k, l]) => l.map(([n, a, pos]) => [`${n} ${a}|${pos}`, AJUSTE_TRAYECTORIA[k]?.[`${n} ${a}`] ?? 0] as const)));
  for (const p of Object.values(m.players)) {
    if (p.joya) continue; // la joya de la M19 llega con la v35: antes no existía
    const d = p.amigo ? 0 : (ajuste.get(`${p.nombre} ${p.apellido}|${p.pos}`) ?? 0);
    const cambio = overall(p) - antes.get(p.id)!;
    if (!d) expect(cambio).toBe(0);
    else if (antes.get(p.id)! + d < 84) expect(Math.abs(cambio - d)).toBeLessThanOrEqual(1);
    expect(p.potencial).toBeGreaterThanOrEqual(overall(p) - 1);
  }
  expect(buscar(m, 'Santiago Cordero').pos2).toEqual(['CEN', 'WIN']);
  expect(buscar(m, 'Santiago González Iglesias').pos2).toEqual(['APE']);
  // Volver a abrirla no suma dos veces.
  const otra = migrate(JSON.parse(JSON.stringify(m)));
  expect(overall(buscar(otra, 'Santiago Cordero'))).toBe(overall(buscar(m, 'Santiago Cordero')));
});

it('los que tienen más trayectoria son los mejores del Top 14', () => {
  const g = createGame({ seed: 9, userClubIndex: 30 });
  const de = (n: string) => overall(Object.values(g.players).find((p) => `${p.nombre} ${p.apellido}` === n)!);
  const media = Object.values(g.players).filter((p) => p.clubId && esUrba(g.clubs[p.clubId])).reduce((s, p, _, a) => s + overall(p) / a.length, 0);
  for (const n of ['Santiago Cordero', 'Sebastián Cancelliere', 'Felipe Ezcurra', 'Joaquín Tuculet', 'Santiago González Iglesias']) expect(de(n)).toBeGreaterThan(media + 7);
});

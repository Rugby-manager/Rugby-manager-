import { describe, it, expect } from 'vitest';
import { createGame, playRound, startNextSeason, startUserMatch } from '../src/engine/game';
import { bancoEfectivo, isAvailable, readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { carreraDe, describirVida, generarVida, resolverVida, type TipoVida, type VidaEvento } from '../src/engine/vida';
import type { GameState } from '../src/engine/types';

const nueva = (seed = 5) => {
  const g = createGame({ seed, userClubIndex: 2 });
  playRound(g);
  while (!Number.isInteger(g.round)) playRound(g);
  g.vestuario = null;
  return g;
};
const poner = (g: GameState, tipo: TipoVida, ids: string[], extra: Partial<VidaEvento> = {}) => {
  g.vida = { evento: { id: 'vida1', tipo, players: ids, round: g.round, ...extra } };
  return describirVida(g, g.vida.evento!);
};
const club = (g: GameState) => g.clubs[g.userClubId];
const sanos = (g: GameState) => club(g).xv.filter((id): id is string => !!id && isAvailable(g.players[id]));

describe('vida afuera de la cancha', () => {
  it('casamiento: si van no juegan, si vienen igual llegan cansados', () => {
    const g = nueva();
    const [a, b] = sanos(g);
    poner(g, 'casamiento', [a, b]);
    const antes = g.players[a].energia;
    resolverVida(g, 1);
    expect(isAvailable(g.players[a])).toBe(true);
    expect(g.players[a].energia).toBeLessThanOrEqual(antes - 14);
    poner(g, 'casamiento', [a, b]);
    resolverVida(g, 0);
    const { xv } = readyXV(club(g), g.players);
    expect(xv).not.toContain(a);
    expect(xv).not.toContain(b);
    const f = playRound(g).userFixture!;
    expect(f.result!.jugaron).not.toContain(a);
    expect(g.players[a].ausente).toBeUndefined();
  });

  it('el que se casa falta 2 fechas de fin de semana (las de copa no descuentan)', () => {
    const g = nueva();
    const [a, b] = sanos(g);
    poner(g, 'casamiento', [a, b], { propio: true });
    resolverVida(g, 0);
    let findes = 0;
    while (g.players[a].ausente && findes < 9) {
      if (Number.isInteger(g.round)) findes++;
      expect(playRound(g).userFixture?.result?.jugaron ?? []).not.toContain(a);
    }
    expect(findes).toBe(2);
  });

  it('final: llega para el segundo tiempo, está en el banco y no entra antes', () => {
    const g = nueva();
    const [a] = sanos(g);
    club(g).banco = bancoEfectivo(club(g), g.players, club(g).xv).map((l) => l.id);
    poner(g, 'final', [a]);
    resolverVida(g, 1);
    const m = startUserMatch(g)!;
    const k = m.fixture.home === g.userClubId ? 'H' : 'A';
    const s = m.live.side(k);
    expect(s.xv.map((p) => p?.id)).not.toContain(a);
    expect(s.bench.map((p) => p.id)).toContain(a);
    expect(s.bench).toHaveLength(8);
    m.live.resume();
    expect(m.live.substitute(k, 5, a)).toContain('segundo tiempo');
    m.live.setTactics(k, { preguntar: 'nunca', penales: { propias: 'line', mitad: 'palos', rival22: 'palos', rival5: 'palos' } });
    for (let i = 0; i < 200 && m.live.pause?.kind !== 'entretiempo'; i++) {
      if (m.live.pause?.kind === 'lesion' || m.live.pause?.kind === 'primeraLinea') m.live.resume();
      m.live.step();
    }
    expect(m.live.events.some((e) => e.text.includes('rindió el final'))).toBe(true);
    const slot = s.xv.findIndex((_, i) => !m.live.isOff(s, i));
    expect(m.live.substitute(k, slot, a)).toBeNull();
    m.live.runToEnd();
    playRound(g, m.live.result());
    expect(g.players[a].llegaTarde).toBeUndefined();
    expect(g.news.some((n) => n.texto.includes(carreraDe(g.players[a])))).toBe(true);
  });

  it('macanas: la lesión rara ya está, y el de las copas puede ir al banco o quedar afuera', () => {
    const g = nueva();
    const [a, b] = sanos(g);
    g.players[a].lesion = 2;
    expect(poner(g, 'macana', [a], { macana: 'futbol', fechas: 2 }).texto).toContain('2 fechas');
    const act = g.players[a].attrs.actitud;
    resolverVida(g, 0);
    expect(g.players[a].attrs.actitud).toBe(Math.min(99, act + 2));
    expect(g.players[a].lesion).toBe(2);
    poner(g, 'macana', [b], { macana: 'copas' });
    resolverVida(g, 0);
    expect(readyXV(club(g), g.players).xv).not.toContain(b);
    expect(bancoEfectivo(club(g), g.players, readyXV(club(g), g.players).xv).map((l) => l.id)).toContain(b);
    delete g.players[b].llegaTarde;
    poner(g, 'macana', [b], { macana: 'copas' });
    resolverVida(g, 2);
    expect(isAvailable(g.players[b])).toBe(false);
  });

  it('si no contestás antes del partido, se va igual', () => {
    const g = nueva();
    const [a] = sanos(g);
    poner(g, 'viaje', [a], { fechas: 1 });
    expect(playRound(g).userFixture!.result!.jugaron).not.toContain(a);
    expect(g.news.some((n) => n.texto.startsWith('No contestaste'))).toBe(true);
  });

  it('despedida en Río: van todos, vuelven cansados o viaja solo el novio', () => {
    for (const op of [0, 1, 2]) {
      const g = nueva();
      const ids = sanos(g).slice(0, 3);
      const antes = ids.map((id) => g.players[id].energia);
      expect(poner(g, 'despedida', ids).opciones).toHaveLength(3);
      resolverVida(g, op);
      expect(ids.map((id) => isAvailable(g.players[id]))).toEqual(op === 0 ? [false, false, false] : op === 1 ? [true, true, true] : [false, true, true]);
      if (op === 1) ids.forEach((id, i) => expect(g.players[id].energia).toBeLessThanOrEqual(antes[i] - 16));
    }
  });

  it('pasa cada tanto, nunca te deja sin equipo y no se arrastra a la otra temporada', () => {
    const vistos: Record<string, number> = {};
    const macanas: Record<string, number> = {};
    let total = 0;
    const T = 6;
    for (let s = 0; s < T; s++) {
      const g = createGame({ seed: 140 + s, userClubIndex: 2 });
      while (g.phase !== 'fin') {
        const e = g.vida?.evento;
        if (e) {
          total++;
          if (e.macana) macanas[e.macana] = (macanas[e.macana] ?? 0) + 1;
          vistos[e.tipo] = (vistos[e.tipo] ?? 0) + 1;
          const d = describirVida(g, e);
          expect(d.texto).not.toMatch(/undefined|NaN/);
          resolverVida(g, total % d.opciones.length);
          expect(club(g).plantel.filter((id) => isAvailable(g.players[id])).length).toBeGreaterThanOrEqual(18);
        }
        playRound(g);
      }
      expect(Object.values(g.players).some((p) => p.ausente || p.llegaTarde)).toBe(false);
      if (!s) startNextSeason(g);
    }
    console.log('eventos por temporada', total / T, vistos, macanas);
    expect(total / T).toBeGreaterThan(3);
    expect(total / T).toBeLessThan(10);
  });

  it('salen todos los tipos', () => {
    const vistos = new Set<string>();
    let esqui = 0;
    const g = createGame({ seed: 140, userClubIndex: 2 });
    while (g.round < 2) playRound(g);
    // Cada intento arranca con el plantel entero (las macanas lesionan).
    const sanar = () => club(g).plantel.forEach((id) => (g.players[id].lesion = 0));
    for (let s = 1; s < 300; s++) {
      sanar();
      g.vida = {};
      delete g.vestuario;
      const e = generarVida(g, new Rng(s), 26);
      if (e) vistos.add(e.tipo);
      if (e?.esqui) {
        esqui++;
        expect(describirVida(g, e).titulo).toContain('esquiar');
      }
    }
    expect(esqui).toBeGreaterThan(10);
    // En marzo y abril no se esquía y hay despedidas; en mayo casi no hay.
    const contar = (round: number) => {
      g.round = round;
      let d = 0;
      for (let s = 1; s < 300; s++) {
        sanar();
        g.vida = {};
        const e = generarVida(g, new Rng(s), 26);
        expect(e?.esqui).toBeFalsy();
        if (e?.tipo !== 'despedida') continue;
        vistos.add(e.tipo);
        d++;
        expect(e.players.length).toBeGreaterThanOrEqual(3);
      }
      return d;
    };
    expect(contar(8)).toBeGreaterThan(4 * Math.max(1, contar(16)));
    expect([...vistos].sort()).toEqual(['casamiento', 'despedida', 'final', 'macana', 'recibida', 'viaje']);
  });
});

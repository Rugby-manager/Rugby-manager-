import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';
import { LiveMatch, simulateMatch } from '../src/engine/match';
import { readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { MOMENTOS, SITUACION, ZONAS, conIA, lineJuegoDe, opcionesPenal } from '../src/engine/situaciones';
import type { Attrs, Tactics } from '../src/engine/types';

/** Juega muchos partidos con el local (del usuario) usando esas opciones. `mejora` sube o baja atributos de sus forwards. */
function correr(t: Partial<Tactics>, o: { mejora?: Partial<Record<keyof Attrs, number>>; rival?: Partial<Tactics>; n?: number } = {}) {
  const g = createGame({ seed: 61, userClubIndex: 0, modo: 'libre' });
  const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
  home.tactica = { ataque: 'equilibrado', pie: 'medio', defensa: 'equilibrada', ...t };
  away.tactica = { ataque: 'equilibrado', pie: 'medio', defensa: 'equilibrada', scrum: 'normal', scrumDef: 'bancar', lineJuego: 'normal', lineDef: 'saltar', ruckDef: 'marcar', maulDef: 'detener', ...o.rival };
  const homeXV = readyXV(home, g.players).xv;
  const awayXV = readyXV(away, g.players).xv;
  for (const id of homeXV.slice(0, 8)) for (const [k, v] of Object.entries(o.mejora ?? {})) g.players[id!].attrs[k as keyof Attrs] += v;
  const rng = new Rng(99);
  const n = o.n ?? 300;
  const r = { dif: 0, robos: 0, penContra: 0, penRival: 0, linesRobados: 0, total: 0 };
  for (let i = 0; i < n; i++) {
    const x = simulateMatch({ home, away, homeXV, awayXV, players: g.players, neutral: true, detailed: true, usuario: home.id }, rng);
    r.dif += x.ptsH - x.ptsA;
    r.total += x.ptsH + x.ptsA;
    r.robos += x.stats!.H.robos!;
    r.penContra += x.stats!.H.penales;
    r.penRival += x.stats!.A.penales;
    r.linesRobados += x.stats!.A.linesP;
  }
  for (const k of Object.keys(r) as (keyof typeof r)[]) r[k] /= n;
  return r;
}

describe('opciones por situación', () => {
  it('forzar penal en el scrum conviene solo si tu scrum es mejor', () => {
    const fuerte = { scrum: 14 };
    const debil = { scrum: -14 };
    expect(correr({ scrum: 'penal', scrumDef: 'penal' }, { mejora: fuerte }).penRival).toBeGreaterThan(correr({}, { mejora: fuerte }).penRival + 0.5);
    expect(correr({ scrum: 'penal', scrumDef: 'penal' }, { mejora: debil }).penContra).toBeGreaterThan(correr({}, { mejora: debil }).penContra + 0.5);
  });

  it('comprometer gente en el ruck roba más pelotas y hace más penales', () => {
    const a = correr({ ruckDef: 'comprometer' });
    const b = correr({ ruckDef: 'marcar' });
    expect(a.robos).toBeGreaterThan(b.robos * 1.8);
    expect(a.penContra).toBeGreaterThan(b.penContra);
  });

  it('saltar en el line rival roba más que esperar el maul', () => {
    expect(correr({ lineDef: 'saltar' }).linesRobados).toBeGreaterThan(correr({ lineDef: 'maul' }).linesRobados * 1.2);
  });

  it('ninguna opción gana sola: con equipos parejos la diferencia es chica', () => {
    const base = correr({}).dif;
    const ops: Partial<Tactics>[] = [
      { scrum: 'empujar' }, { scrum: 'rapida' }, { scrum: 'penal' }, { scrum: 'despejar' }, { lineJuego: 'despejar' }, { lineJuego: 'maul' }, { lineJuego: 'abrir' }, { lineJuego: 'jugada' },
      { scrumDef: 'empujar' }, { scrumDef: 'penal' }, { lineDef: 'maul' }, { ruckDef: 'comprometer' }, { maulDef: 'meter' }, { maulDef: 'desarmar' },
      { ataque22: 'pick' }, { ataque22: 'abrir' }, { ataque22: 'cruzada' }, { ataque22: 'drop' }, { salida22: 'patear' }, { salida22: 'alta' }, { salida22: 'jugar' },
      ...ZONAS.flatMap((z) => opcionesPenal(z).map((o) => ({ penales: { [z]: o } }))),
    ];
    for (const o of ops) {
      const d = correr(o).dif - base;
      expect(Math.abs(d), JSON.stringify(o)).toBeLessThan(5);
    }
  });

  it('en vivo pregunta por zona, y lo que dejaste elegido no lo pregunta', () => {
    const g = createGame({ seed: 5, userClubIndex: 0, modo: 'libre' });
    const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
    const vistas = new Set<string>();
    for (let s = 1; s < 60; s++) {
      home.tactica = { ...home.tactica, penales: { rival22: 'palos' } };
      const live = new LiveMatch({ home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'H', usuario: home.id }, new Rng(s));
      let siempre = '';
      while (!live.finished) {
        const p = live.pause;
        if (p?.kind === 'penal') {
          expect(p.zona).not.toBe('rival22');
          expect(p.zona).not.toBe(siempre);
          vistas.add(p.zona);
          const ops = opcionesPenal(p.zona);
          for (const o of ops) {
            const c = live.chancePenal('H', o, p.zona, p.dist);
            expect(c).toBeGreaterThan(0);
            expect(c).toBeLessThan(1);
          }
          live.decidePenalty(ops[s % ops.length], !siempre);
          siempre ||= p.zona;
        } else if (p) live.resume();
        live.step();
      }
      // Lo elegido en vivo no toca la táctica guardada del club.
      expect(home.tactica.penales).toEqual({ rival22: 'palos' });
    }
    expect([...vistas].sort()).toEqual(['mitad', 'propias', 'rival5']);
  });

  it('en vivo pregunta en los scrums, lines, rucks y mauls, y vale solo para esa jugada', () => {
    const g = createGame({ seed: 5, userClubIndex: 0, modo: 'libre' });
    const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
    const contar = (preguntar: Tactics['preguntar']) => {
      home.tactica = { ...home.tactica, lineJuego: 'maul', preguntar };
      const tipos = new Map<string, number>();
      for (let s = 1; s <= 40; s++) {
        const live = new LiveMatch({ home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'A', usuario: away.id }, new Rng(s));
        live.setTactics('A', { preguntar });
        while (!live.finished) {
          const p = live.pause;
          if (p?.kind === 'situacion') {
            tipos.set(p.tipo, (tipos.get(p.tipo) ?? 0) + 1);
            expect(p.side).toBe('A');
            const antes = live.A.tactics;
            const n = live.events.length;
            const ops = SITUACION[p.tipo].ops;
            live.decideSituacion(ops[s % ops.length].v);
            expect(live.A.tactics).toEqual(antes);
            // Siempre se cuenta qué pasó (o viene un penal para decidir).
            expect(live.events.length > n || live.pause?.kind === 'penal').toBe(true);
          } else if (p?.kind === 'penal') live.decidePenalty('line');
          else if (p) live.resume();
          live.step();
        }
      }
      return { tipos, total: [...tipos.values()].reduce((a, b) => a + b, 0) / 40 };
    };
    const imp = contar(undefined);
    expect([...imp.tipos.keys()].sort()).toEqual(['ataque22', 'lineDef', 'lineJuego', 'maulDef', 'ruckDef', 'salida22', 'scrum', 'scrumDef']);
    expect(imp.total).toBeGreaterThan(12);
    expect(imp.total).toBeLessThan(22);
    expect(contar('pocas').total).toBeLessThan(8);
    expect(contar('todas').total).toBeGreaterThan(24);
    expect(contar('nunca').total).toBe(0);
  });

  it('los momentos del partido se preguntan una vez, con su efecto, y nunca traban el partido', () => {
    const g = createGame({ seed: 5, userClubIndex: 0, modo: 'libre' });
    const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
    const vistos = new Set<string>();
    for (let s = 1; s <= 80; s++) {
      const live = new LiveMatch({ home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'H', usuario: home.id }, new Rng(s));
      const deEste: string[] = [];
      let pasos = 0;
      while (!live.finished && pasos++ < 400) {
        const p = live.pause;
        if (p?.kind === 'momento') {
          deEste.push(p.tipo);
          vistos.add(p.tipo);
          const ops = MOMENTOS[p.tipo].ops;
          const o = ops[s % ops.length];
          live.decideMomento(o.v);
          if (o.tactica) expect(live.H.tactics).toMatchObject(o.tactica);
        } else if (p?.kind === 'penal') live.decidePenalty('line');
        else if (p) live.resume();
        live.step();
      }
      expect(live.finished).toBe(true);
      expect(deEste.filter((x) => x.startsWith('final')).length).toBeLessThanOrEqual(1);
      expect(deEste.filter((x) => x === 'rumbo').length).toBeLessThanOrEqual(2);
    }
    expect([...vistos].sort()).toEqual(['finalAbajo', 'finalArriba', 'finalIgual', 'rumbo', 'unoMas', 'unoMenos']);
  });

  it('las partidas viejas con line al maul lo siguen usando, y la computadora respeta lo ya elegido', () => {
    const t: Tactics = { ataque: 'abrir', pie: 'medio', defensa: 'agresiva', line: 'maul', ruckDef: 'marcar' };
    expect(lineJuegoDe(t)).toBe('maul');
    const f = { scrum: 70, line: 70, F: 70, ruck: 70 };
    const ia = conIA(t, { ...f, scrum: 80 }, f);
    expect(ia).toMatchObject({ lineJuego: 'maul', ruckDef: 'marcar', scrum: 'penal', maulDef: 'desarmar' });
  });
});

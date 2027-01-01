import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';
import { LiveMatch, simulateMatch, type Pause } from '../src/engine/match';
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
  const r = { dif: 0, robos: 0, penContra: 0, penRival: 0, linesRobados: 0, linesPropios: 0, total: 0 };
  for (let i = 0; i < n; i++) {
    const x = simulateMatch({ home, away, homeXV, awayXV, players: g.players, neutral: true, detailed: true, usuario: home.id }, rng);
    r.dif += x.ptsH - x.ptsA;
    r.total += x.ptsH + x.ptsA;
    r.robos += x.stats!.H.robos!;
    r.penContra += x.stats!.H.penales;
    r.penRival += x.stats!.A.penales;
    r.linesRobados += x.stats!.A.linesP;
    r.linesPropios += x.stats!.H.linesP / (x.stats!.H.linesP + x.stats!.H.linesG || 1);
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
      { ataque22: 'pick' }, { ataque22: 'abrir' }, { ataque22: 'cruzada' }, { ataque22: 'drop' }, { salida22: 'patear' }, { salida22: 'alta' }, { salida22: 'jugar' }, { salida22: 'cajon' }, { lineDef: 'torre' },
      { juego: 'bomba' }, { juego: 'pick' }, { juego: 'abrir' }, { salida: 'corta' }, { salida: 'alta' }, { line: 'corto' }, { line: 'fondo' },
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
    expect([...imp.tipos.keys()].sort()).toEqual(['ataque22', 'juego', 'lineDef', 'lineJuego', 'maulDef', 'ruckDef', 'salida22', 'scrum', 'scrumDef']);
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

  /** Juega `n` partidos en vivo con el local. En cada pausa llama a `f`; si devuelve false, se sigue con el plan. */
  const enVivo = (n: number, f: (live: LiveMatch, k: number) => boolean | void, mejora = 0) => {
    const g = createGame({ seed: 5, userClubIndex: 0, modo: 'libre' });
    const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
    home.tactica = { ...home.tactica, preguntar: 'todas' };
    const homeXV = readyXV(home, g.players).xv;
    for (const id of homeXV.slice(0, 8)) for (const k of ['ruck', 'scrum', 'salto', 'dureza'] as const) g.players[id!].attrs[k] += mejora;
    for (let s = 1; s <= n; s++) {
      const live = new LiveMatch({ home, away, homeXV, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'H', usuario: home.id }, new Rng(s));
      for (let i = 0; i < 1500 && !live.finished; i++) {
        if (live.pause) {
          if (!f(live, s)) live.pause?.kind === 'penal' ? live.decidePenalty('palos') : live.resume();
        } else live.step();
      }
      expect(live.finished).toBe(true);
    }
  };

  it('contra ruck: siempre la roba, es penal a favor o penal en contra, y los penales acumulados traen amarilla', () => {
    const probar = (mejora: number) => {
      const r = { robo: 0, favor: 0, contra: 0, amarillas: 0 };
      enVivo(40, (live) => {
        if (live.pause?.kind !== 'situacion' || live.pause.tipo !== 'ruckDef') return false;
        const n = live.events.length;
        const am = live.H.amarillas;
        live.decideSituacion('contra');
        const txt = live.events.slice(n).map((e) => e.text).join(' ');
        if (/recupera la pelota/.test(txt)) r.robo++;
        else if (/no suelta la pelota/.test(txt)) r.favor++;
        else {
          expect(txt).toMatch(/penal en contra/);
          r.contra++;
        }
        if (live.H.amarillas > am) r.amarillas++;
        return true;
      }, mejora);
      return { ...r, bien: (r.robo + r.favor) / (r.robo + r.favor + r.contra) };
    };
    const par = probar(0);
    const fuerte = probar(16);
    expect(Math.min(par.robo, par.favor, par.contra, par.amarillas)).toBeGreaterThan(0);
    expect(par.bien).toBeLessThan(0.5);
    expect(fuerte.bien).toBeGreaterThan(par.bien + 0.1);
  });

  it('cruzar la torre y la patada al cajón: salen todos los desenlaces, y la pelota que sigue es la que corresponde', () => {
    const vistos = new Set<string>();
    enVivo(60, (live) => {
      const p = live.pause;
      if (p?.kind !== 'situacion' || (p.tipo !== 'lineDef' && p.tipo !== 'salida22')) return false;
      const n = live.events.length;
      live.decideSituacion(p.tipo === 'lineDef' ? 'torre' : 'cajon');
      const txt = live.events.slice(n).map((e) => e.text).join(' ');
      const caso = /le roba el line/.test(txt) ? 'torre bien' : /choca al saltador/.test(txt) ? 'torre mal' : /la recupera/.test(txt) ? 'sigue' : /Gran patada/.test(txt) ? 'buena' : /despeja el peligro/.test(txt) ? 'comun' : /ahí nomás/.test(txt) ? 'mala' : '';
      // Antes de patear, el rival puede robarla o hacer un penal en el ruck.
      if (caso) vistos.add(caso);
      // Con una mala patada, lo que viene es el line de ellos cerca de tu ingoal.
      if (caso === 'mala' && !live.pause && live.t < 36) {
        live.step();
        const q = (live as { pause: Pause | null }).pause;
        if (q?.kind === 'situacion') expect(q).toMatchObject({ cerca: true, tipo: expect.stringMatching(/lineDef|maulDef/) });
      }
      return true;
    });
    expect([...vistos].sort()).toEqual(['buena', 'comun', 'mala', 'sigue', 'torre bien', 'torre mal']);
  });

  it('salir de las 22 con el pie depende del pateador, y una mala patada al touch le queda viva al rival', () => {
    const probar = (pie: number, v: 'patear' | 'cajon' | 'alta') => {
      let bien = 0, mal = 0, chance = 0;
      enVivo(60, (live) => {
        const p = live.pause;
        if (p?.kind !== 'situacion' || p.tipo !== 'salida22') return false;
        for (const x of live.H.xv) if (x) Object.assign(x.attrs, { precision: pie, potencia: pie });
        const n = live.events.length;
        const c = live.pateador('H', v === 'patear' ? 'touch' : 'nueve').chance;
        live.decideSituacion(v);
        const txt = live.events.slice(n).map((e) => e.text).join(' ');
        const mala = /queda viva|ahí nomás|Le sale corta/.test(txt);
        if (!mala && !/encuentra el touch|Qué patada|al cajón|^Bomba/.test(txt)) return true; // se la robaron antes de patear
        chance += c;
        if (mala) mal++;
        else bien++;
        if (v === 'patear' && mala && !live.pause && live.t < 36) {
          const pos = live.A.posesiones;
          live.step();
          // La pelota quedó viva: la juega el rival.
          const q = (live as { pause: Pause | null }).pause;
          if (q?.kind !== 'momento' && q?.kind !== 'lesion') expect(live.A.posesiones).toBe(pos + 1);
        }
        return true;
      });
      return { salen: bien / (bien + mal), chance: chance / (bien + mal) };
    };
    for (const v of ['patear', 'cajon', 'alta'] as const) {
      const malo = probar(45, v);
      const bueno = probar(88, v);
      expect(malo.salen, v).toBeLessThan(0.6);
      expect(bueno.salen, v).toBeGreaterThan(0.8);
      // La chance que se muestra es la que se usa.
      expect(Math.abs(malo.salen - malo.chance), v).toBeLessThan(0.12);
      expect(Math.abs(bueno.salen - bueno.chance), v).toBeLessThan(0.12);
    }
  });

  it('bomba arriba: la bajás, se les cae o se la quedan', () => {
    const vistos = new Set<string>();
    enVivo(30, (live) => {
      if (live.pause?.kind !== 'situacion' || live.pause.tipo !== 'juego') return false;
      const n = live.events.length;
      live.decideSituacion('bomba');
      const txt = live.events[n]?.text ?? '';
      // Antes de patear, el rival puede robarla o hacer un penal en el ruck.
      if (/^Bomba/.test(txt)) vistos.add(/la baja/.test(txt) ? 'baja' : /Knock-on/.test(txt) ? 'knock-on' : /La agarra bien/.test(txt) ? 'rival' : txt);
      return true;
    });
    expect([...vistos].sort()).toEqual(['baja', 'knock-on', 'rival']);
  });

  it('las salidas: saca el que recibió el tanto, se pregunta en cada una, y salen todos los desenlaces', () => {
    const vistos = new Set<string>();
    enVivo(80, (live, s) => {
      const p = live.pause;
      if (p?.kind !== 'salida') return false;
      // Después de un tanto saca el que lo recibió.
      const tanto = [...live.events].reverse().find((e) => ['try', 'penal', 'drop', 'entretiempo'].includes(e.kind));
      if (tanto && tanto.kind !== 'entretiempo') expect(tanto.side).toBe('A');
      const n = live.events.length;
      live.decideSalida(s % 2 ? 'corta' : 'larga');
      const t = live.events[n].text;
      vistos.add(/recupera/.test(t) ? 'recupera' : /Scrum para .* en mitad/.test(t) ? 'scrum 50' : /Line para .* en mitad/.test(t) ? 'line 50' : /la agarra/.test(t) ? 'rival' : /50\/22/.test(t) ? '50/22' : /se le cae/.test(t) ? 'knock-on' : /tranquilo/.test(t) ? 'tranquilos' : t);
      return true;
    });
    expect([...vistos].sort()).toEqual(['50/22', 'knock-on', 'line 50', 'rival', 'recupera', 'scrum 50', 'tranquilos'].sort());
  });

  it('dónde tirás el line: adelante conviene para el maul, atrás para abrirla, al medio se pierde menos', () => {
    const pts = (line: Tactics['line'], lineJuego: Tactics['lineJuego']) => correr({ line, lineJuego }, { n: 2500 });
    const [am, fm, aa, fa, ma] = [pts('corto', 'maul'), pts('fondo', 'maul'), pts('corto', 'abrir'), pts('fondo', 'abrir'), pts('medio', 'abrir')];
    expect(am.dif).toBeGreaterThan(fm.dif);
    expect(fa.dif).toBeGreaterThan(aa.dif);
    expect(ma.linesPropios).toBeLessThan(aa.linesPropios);
    expect(aa.linesPropios).toBeLessThan(fa.linesPropios);
  }, 60000);

  it('los jugadores pueden elegir en cualquier pregunta', () => {
    const tipos = new Set<string>();
    enVivo(40, (live) => {
      const p = live.pause!;
      // El rival tiene que armar mauls para que aparezca esa pregunta.
      const a = live.side('A');
      a.tactics = { ...a.tactics, lineJuego: 'maul' };
      if (p.kind === 'previa' || p.kind === 'entretiempo' || p.kind === 'lesion' || p.kind === 'primeraLinea') return false;
      const d = live.delegar()!;
      tipos.add(p.kind === 'situacion' ? p.tipo : p.kind);
      expect(d.l).toBeTruthy();
      if (p.kind === 'penal') {
        expect(opcionesPenal(p.zona) as string[]).toContain(d.v);
        live.decidePenalty(d.v as 'line');
      } else if (p.kind === 'salida') live.decideSalida(d.v as 'larga');
      else if (p.kind === 'momento') live.decideMomento(d.v);
      else {
        expect(SITUACION[p.tipo].ops.map((o) => o.v)).toContain(d.v);
        live.decideSituacion(d.v, d.tiro);
      }
      return true;
    });
    expect(tipos.size).toBe(12);
  });

  it('jugar rápido el penal cerca del ingoal rival multiplica la chance de try por 1,5; lejos o sin apuro, no', () => {
    const r = { rapido: [0, 0, 0], normal: [0, 0, 0] };
    for (const modo of ['rapido', 'normal'] as const) enVivo(250, (live) => {
      const p = live.pause;
      if (p?.kind !== 'penal') return false;
      const c = (rapido: boolean) => live.chancePenal('H', 'jugar', p.zona, p.dist, undefined, rapido);
      const cerca = p.zona === 'rival22' || p.zona === 'rival5';
      expect(c(true)).toBeCloseTo(cerca ? Math.min(0.95, c(false) * 1.5) : c(false));
      expect(live.chancePenal('H', 'line', p.zona, p.dist, undefined, true)).toBe(live.chancePenal('H', 'line', p.zona, p.dist));
      const chance = c(modo === 'rapido');
      const n = live.events.length;
      live.decidePenalty('jugar', false, undefined, modo === 'rapido');
      if (!cerca) return true;
      r[modo][0]++;
      r[modo][1] += chance;
      if (/al toque|agarra mal parado/.test(live.events[n].text)) r[modo][2]++;
      return true;
    });
    for (const [n, chance, salieron] of Object.values(r)) {
      expect(n).toBeGreaterThan(150);
      expect(Math.abs(salieron / n - chance / n)).toBeLessThan(0.08);
    }
  });

  it('dos titulares se cambian el puesto en vivo, también con un expulsado o un lesionado', () => {
    const g = createGame({ seed: 5, userClubIndex: 0, modo: 'libre' });
    const [home, away] = Object.values(g.clubs).filter((c) => c.division === 'P');
    const live = new LiveMatch({ home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'H', usuario: home.id }, new Rng(3));
    const [a, b] = [live.H.xv[11]!, live.H.xv[13]!];
    const banco = live.H.bench.length;
    expect(live.intercambiar('H', 11, 13)).toBeNull();
    expect([live.H.xv[11]!.id, live.H.xv[13]!.id]).toEqual([b.id, a.id]);
    expect(live.H.bench.length).toBe(banco);
    expect(live.H.salieron).toEqual([]);
    // El hueco de la roja pasa a la otra camiseta.
    const [roja, ala] = [live.H.xv[0]!, live.H.xv[5]!];
    live.H.rojas.push(0);
    expect(live.intercambiar('H', 5, 0)).toBeNull();
    expect(live.H.xv[0]!.id).toBe(ala.id);
    expect(live.H.xv[5]!.id).toBe(roja.id);
    expect(live.H.rojas).toEqual([5]);
    expect(live.substitute('H', 5, live.H.bench[0].id)).not.toBeNull();
    // Un lesionado que pide el cambio: lo sigue pidiendo desde el puesto nuevo.
    for (let s = 1; s < 60; s++) {
      const m = new LiveMatch({ home, away, homeXV: readyXV(home, g.players).xv, awayXV: readyXV(away, g.players).xv, players: g.players, interactive: 'H', usuario: home.id }, new Rng(s));
      for (let i = 0; i < 800 && !m.finished && m.pause?.kind !== 'lesion'; i++) {
        if (m.pause?.kind === 'penal') m.decidePenalty('palos');
        else if (m.pause) m.resume();
        else m.step();
      }
      const l = m.pause;
      if (l?.kind !== 'lesion') continue;
      const otro = l.slot === 12 ? 11 : 12;
      const entra = m.H.xv[otro]!;
      const viejo = l.slot;
      expect(m.intercambiar('H', otro, viejo)).toBeNull();
      expect(l.slot).toBe(otro);
      expect(m.H.xv[viejo]!.id).toBe(entra.id);
      expect(m.substitute('H', l.slot, m.suplentesPara('H', l.slot)[0].id)).toBeNull();
      expect(m.pause?.kind).not.toBe('lesion');
      return;
    }
    throw new Error('No se lesionó nadie');
  });

  it('las partidas viejas con line al maul lo siguen usando, y la computadora respeta lo ya elegido', () => {
    const t: Tactics = { ataque: 'abrir', pie: 'medio', defensa: 'agresiva', line: 'maul', ruckDef: 'marcar' };
    expect(lineJuegoDe(t)).toBe('maul');
    const f = { scrum: 70, line: 70, F: 70, ruck: 70 };
    const ia = conIA(t, { ...f, scrum: 80 }, f);
    expect(ia).toMatchObject({ lineJuego: 'maul', ruckDef: 'marcar', scrum: 'penal', maulDef: 'desarmar' });
  });
});

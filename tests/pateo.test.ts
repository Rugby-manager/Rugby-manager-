import { describe, it, expect } from 'vitest';
import { createGame, migrate, playRound } from '../src/engine/game';
import { candidatosStaff, contratarStaff, despedirStaff, efectoEstrellas, staffEstrellas } from '../src/engine/club';
import { MAX_PATEADORES, PUNTOS_PATEO, TECHO_PATEO, elegirPateador, entrenarPateadores, pateadores } from '../src/engine/pateo';
import { Rng } from '../src/engine/rng';

const nuevo = () => {
  const g = createGame({ seed: 77, modo: 'libre' });
  const c = g.clubs[g.userClubId];
  return { g, c };
};
const poner = (c: ReturnType<typeof nuevo>['c'], estrellas: number) => {
  c.staffPersonas = { ...(c.staffPersonas ?? {}), pateo: { nombre: 'Tito Gómez', estrellas } };
  c.staff.pateo = efectoEstrellas(estrellas);
};
/** Puntos promedio que gana uno por temporada de 26 fechas. */
const temporada = (estrellas: number, patada = 50, edad = 25) => {
  const { g, c } = nuevo();
  poner(c, estrellas);
  const p = g.players[c.plantel[0]];
  p.edad = edad;
  c.pateadores = [p.id];
  const rng = new Rng(5);
  let t = 0;
  for (let n = 0; n < 200; n++) {
    p.attrs.precision = p.attrs.potencia = patada;
    for (let f = 0; f < 26; f++) entrenarPateadores(c, g.players, rng, 18 / 26, []);
    t += p.attrs.precision + p.attrs.potencia - 2 * patada;
  }
  return t / 200;
};

describe('entrenador de patadas', () => {
  it('se contrata como los demás y se eligen hasta tres', () => {
    const { g, c } = nuevo();
    expect(staffEstrellas(c, 'pateo')).toBe(0);
    c.presupuesto = 1e9;
    contratarStaff(g, 'pateo', candidatosStaff(g, 'pateo')[0]);
    expect(staffEstrellas(c, 'pateo')).toBeGreaterThan(0);
    for (const id of c.plantel.slice(0, 3)) elegirPateador(c, id);
    expect(pateadores(c)).toHaveLength(MAX_PATEADORES);
    expect(() => elegirPateador(c, c.plantel[3])).toThrow();
    elegirPateador(c, c.plantel[0]);
    elegirPateador(c, c.plantel[3]);
    expect(pateadores(c)).toEqual(c.plantel.slice(1, 4));
    // El que se va del club deja su lugar.
    c.plantel = c.plantel.filter((id) => id !== c.pateadores![0]);
    expect(pateadores(c)).toHaveLength(2);
  });

  it('con más estrellas mejoran más rápido', () => {
    const r = [1, 2, 3, 4, 5].map((e) => temporada(e));
    r.forEach((x, i) => expect(Math.abs(x - PUNTOS_PATEO[i + 1])).toBeLessThan(0.7));
    expect(temporada(5, 50, 20)).toBeGreaterThan(temporada(5, 50, 35));
  });

  it('no pasa de lo que sabe enseñar', () => {
    expect(temporada(1, TECHO_PATEO[1])).toBe(0);
    expect(temporada(5, TECHO_PATEO[5] - 1)).toBeLessThanOrEqual(2);
  });

  it('no trabaja con lesionados, en semana de descanso, sin entrenador, ni si la patada ya subió con su plan', () => {
    const { g, c } = nuevo();
    poner(c, 5);
    const p = g.players[c.plantel[0]];
    p.attrs.precision = p.attrs.potencia = 40;
    c.pateadores = [p.id];
    const rng = new Rng(1);
    const semanas = (ya: Parameters<typeof entrenarPateadores>[4] = []) => Array.from({ length: 40 }, () => entrenarPateadores(c, g.players, rng, 1, ya)).flat().length;
    expect(semanas([{ playerId: p.id, attr: 'potencia' }])).toBe(0);
    p.lesion = 2;
    expect(semanas()).toBe(0);
    p.lesion = 0;
    c.entrenamiento.intensidad = 'descanso';
    expect(semanas()).toBe(0);
    c.entrenamiento.intensidad = 'normal';
    expect(semanas()).toBeGreaterThan(0);
    despedirStaff(g, 'pateo');
    expect(semanas()).toBe(0);
  });

  it('anda en una partida guardada de antes y jugando fechas', () => {
    const { g } = nuevo();
    for (const c of Object.values(g.clubs)) delete (c.staff as Partial<typeof c.staff>).pateo;
    const v = migrate(JSON.parse(JSON.stringify(g)));
    const c = v.clubs[v.userClubId];
    expect(c.staff.pateo).toBe(0);
    poner(c, 5);
    const ids = c.plantel.slice(0, 3);
    for (const id of ids) {
      v.players[id].attrs.precision = v.players[id].attrs.potencia = 40;
      elegirPateador(c, id);
    }
    for (let i = 0; i < 6; i++) playRound(v);
    expect(ids.reduce((s, id) => s + v.players[id].attrs.precision + v.players[id].attrs.potencia - 80, 0)).toBeGreaterThan(2);
  });
});

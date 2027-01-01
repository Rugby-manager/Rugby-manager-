import { describe, it, expect } from 'vitest';
import { createGame, developPlayer, migrate, playRound, startNextSeason } from '../src/engine/game';
import { candidatosStaff, contratarStaff, despedirStaff, efectoEstrellas, nombreStaff, staffEstrellas } from '../src/engine/club';
import { simulateMatch } from '../src/engine/match';
import { readyXV } from '../src/engine/players';
import { cierre, cuidadoVeteranos } from '../src/engine/preparador';
import { Rng } from '../src/engine/rng';

const nuevo = () => {
  const g = createGame({ seed: 78, modo: 'libre' });
  return { g, c: g.clubs[g.userClubId] };
};

describe('preparador físico', () => {
  it('solo pesa desde el minuto 60, y más con más estrellas', () => {
    const { c } = nuevo();
    expect(cierre(c, 70)).toBe(0);
    c.staff.fisico = efectoEstrellas(5);
    expect(cierre(c, 59)).toBe(0);
    expect(cierre(c, 60)).toBeCloseTo(3);
    c.staff.fisico = efectoEstrellas(2);
    expect(cierre(c, 60)).toBeCloseTo(1.2);
  });

  it('ayuda a ganar, pero no demasiado', () => {
    const { g, c } = nuevo();
    const r = Object.values(g.clubs).find((x) => x.division === c.division && x.id !== c.id)!;
    const N = 600;
    const hx = readyXV(c, g.players).xv, ax = readyXV(r, g.players).xv;
    const jugar = (nivel: number) => {
      c.staff.fisico = nivel;
      let dif = 0;
      for (let i = 0; i < N; i++) {
        const m = simulateMatch({ home: c, away: r, homeXV: hx, awayXV: ax, players: g.players, neutral: true }, new Rng(i + 1));
        dif += m.ptsH - m.ptsA;
      }
      return dif / N;
    };
    const suma = jugar(efectoEstrellas(5)) - jugar(0);
    expect(suma).toBeGreaterThan(0.2);
    expect(suma).toBeLessThan(4);
  });

  it('los veteranos pierden menos físico, los jóvenes siguen igual', () => {
    const { g, c } = nuevo();
    c.staff.fisico = efectoEstrellas(5);
    expect(cuidadoVeteranos(c)).toBeCloseTo(0.5);
    const base = g.players[c.plantel[0]];
    const prueba = (edad: number, cuidado: number) => {
      const rng = new Rng(9);
      let t = 0;
      for (let i = 0; i < 400; i++) {
        const p = { ...base, edad, attrs: { ...base.attrs, velocidad: 70, resistencia: 70, dureza: 70 } };
        developPlayer(p, rng, cuidado);
        t += p.attrs.velocidad + p.attrs.resistencia + p.attrs.dureza - 210;
      }
      return t / 400;
    };
    expect(prueba(33, 0.5)).toBeGreaterThan(prueba(33, 0) * 0.65);
    expect(prueba(33, 0.5)).toBeLessThan(0);
    expect(prueba(24, 0.5)).toBe(prueba(24, 0));
  });

  it('anda en una partida guardada de antes, se contrata y sigue la temporada que viene', () => {
    const { g } = nuevo();
    for (const c of Object.values(g.clubs)) delete (c.staff as Partial<typeof c.staff>).fisico;
    const v = migrate(JSON.parse(JSON.stringify(g)));
    const c = v.clubs[v.userClubId];
    expect(staffEstrellas(c, 'fisico')).toBe(0);
    c.presupuesto = 1e9;
    contratarStaff(v, 'fisico', candidatosStaff(v, 'fisico')[0]);
    expect(nombreStaff(c, 'fisico')).toBe('Sergio Magnani');
    while (v.phase !== 'fin') playRound(v);
    startNextSeason(v);
    expect(staffEstrellas(v.clubs[v.userClubId], 'fisico')).toBe(5);
    despedirStaff(v, 'fisico');
    expect(c.staff.fisico).toBe(0);
  });
});

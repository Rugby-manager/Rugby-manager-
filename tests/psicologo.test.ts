import { describe, it, expect } from 'vitest';
import { createGame, migrate, playRound, startNextSeason } from '../src/engine/game';
import { candidatosStaff, contratarStaff, despedirStaff, efectoEstrellas, nombreStaff, puestoStaff, staffEstrellas } from '../src/engine/club';
import { TECHO_ANIMO, animar, animoPlantel } from '../src/engine/psicologo';

const nuevo = (seed = 78) => {
  const g = createGame({ seed, modo: 'libre' });
  return { g, c: g.clubs[g.userClubId] };
};

describe('psicólogo o psicóloga', () => {
  it('sube la moral, más a los bajoneados, y tiene techo', () => {
    const { g, c } = nuevo();
    const sube = (moral: number, e: number) => {
      c.staff.psicologo = efectoEstrellas(e);
      const p = { ...g.players[c.plantel[0]], moral };
      animar(c, p);
      return p.moral - moral;
    };
    expect([0, 1, 2, 3, 4, 5].map((e) => sube(60, e))).toEqual([0, 1, 1, 2, 2, 3]);
    expect([0, 1, 2, 3, 4, 5].map((e) => sube(40, e))).toEqual([0, 2, 3, 4, 5, 6]);
    expect(sube(79, 5)).toBe(1);
    expect(sube(TECHO_ANIMO + 10, 5)).toBe(0);
  });

  it('a un equipo que pierde seguido lo mantiene de pie, sin llevarlo a la euforia', () => {
    const jugar = (e: number) => {
      const { g } = nuevo();
      const c = Object.values(g.clubs).filter((x) => x.division === 'A').sort((a, b) => a.reputacion - b.reputacion)[0];
      c.staff.psicologo = efectoEstrellas(e);
      let t = 0;
      for (let i = 0; i < 12; i++) {
        playRound(g);
        t += animoPlantel(g, c).promedio;
      }
      return t / 12;
    };
    const xs = [0, 3, 5].map(jugar);
    console.log('moral promedio', xs);
    expect(xs[1]).toBeGreaterThan(xs[0] + 3);
    expect(xs[2]).toBeGreaterThan(xs[1]);
    expect(xs[2]).toBeLessThan(85);
  });

  it('hay hombres y mujeres, y el puesto se dice bien', () => {
    const { g } = nuevo();
    const vistos = new Set<string>();
    for (let f = 1; f < 12; f++) {
      g.round = f;
      for (const x of candidatosStaff(g, 'psicologo')) vistos.add(puestoStaff('psicologo', x.nombre));
    }
    expect([...vistos].sort()).toEqual(['Psicóloga', 'Psicólogo']);
    expect(puestoStaff('psicologo', 'Lucía Funes')).toBe('Psicóloga');
    expect(puestoStaff('psicologo', 'Lucas Funes')).toBe('Psicólogo');
    expect(puestoStaff('medico', 'Lucía Funes')).toBe('Médico');
  });

  it('anda en una partida guardada de antes, se contrata y sigue la temporada que viene', () => {
    const { g } = nuevo();
    for (const c of Object.values(g.clubs)) delete (c.staff as Partial<typeof c.staff>).psicologo;
    const v = migrate(JSON.parse(JSON.stringify(g)));
    const c = v.clubs[v.userClubId];
    expect(staffEstrellas(c, 'psicologo')).toBe(0);
    c.presupuesto = 1e9;
    const cand = candidatosStaff(v, 'psicologo')[0];
    contratarStaff(v, 'psicologo', cand);
    while (v.phase !== 'fin') playRound(v);
    startNextSeason(v);
    expect(nombreStaff(c, 'psicologo')).toBe(cand.nombre);
    expect(staffEstrellas(c, 'psicologo')).toBe(cand.estrellas);
    despedirStaff(v, 'psicologo');
    expect(c.staff.psicologo).toBe(0);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame, playRound } from '../src/engine/game';
import { STAFF_CON_NOMBRE, candidatosStaff, contratarStaff, despedirStaff, nombreStaff, staffEstrellas } from '../src/engine/club';
import type { StaffKey } from '../src/engine/types';

const todos = (Object.entries(STAFF_CON_NOMBRE) as [StaffKey, Record<number, string>][])
  .flatMap(([k, m]) => Object.entries(m).map(([e, nombre]) => ({ k, e: Number(e), nombre })));

describe('los empleados con nombre propio', () => {
  it('son los que eligió Luca', () => {
    expect(STAFF_CON_NOMBRE).toMatchObject({
      nutricionista: { 5: 'Luca Satti' },
      kinesiologo: { 5: 'Ignacio Belaunzarán', 4: 'Luca Gravelloni' },
      medico: { 5: 'Franco Porini' },
      ojeador: { 5: 'Tomás Oliveti' },
      juveniles: { 5: 'Hugo Cecive' },
      pateo: { 5: 'Marcos Agustín García' },
      fisico: { 5: 'Sergio Magnani' },
    });
  });

  for (const { k, e, nombre } of todos) {
    it(`${nombre}: aparece seguido, es el único con ${e} estrellas y se lo puede contratar`, () => {
      const g = createGame({ seed: 51, modo: 'libre' });
      const c = g.clubs[g.userClubId];
      const inicio = g.round;
      c.presupuesto = 1e9;
      despedirStaff(g, k);
      const mirar = (esta: boolean) => {
        let sinVerlo = 0;
        for (let f = 0; f < 30; f++) {
          g.round = inicio + f;
          const cs = candidatosStaff(g, k);
          expect(new Set(cs.map((x) => x.nombre)).size).toBe(3);
          for (const x of cs) expect(x.estrellas === e).toBe(x.nombre === nombre);
          const visto = cs.some((x) => x.nombre === nombre);
          if (!esta) expect(visto).toBe(false);
          sinVerlo = visto ? 0 : sinVerlo + 1;
          if (esta) expect(sinVerlo).toBeLessThan(3);
        }
        g.round = inicio;
      };
      mirar(true);
      // Al empezar la partida ya está disponible.
      contratarStaff(g, k, candidatosStaff(g, k).find((x) => x.nombre === nombre)!);
      expect(nombreStaff(c, k)).toBe(nombre);
      expect(staffEstrellas(c, k)).toBe(e);
      mirar(false);
      playRound(g);
      expect(nombreStaff(c, k)).toBe(nombre);
    });
  }

  it('en una partida vieja, el que ya tenías con esas estrellas pasa a ser él', () => {
    const g = createGame({ seed: 52, modo: 'libre' });
    const c = g.clubs[g.userClubId];
    c.staffPersonas = { nutricionista: { nombre: 'Pedro Gómez', estrellas: 5 }, medico: { nombre: 'Juan Pérez', estrellas: 4 } };
    expect(nombreStaff(c, 'nutricionista')).toBe('Luca Satti');
    expect(nombreStaff(c, 'medico')).toBe('Juan Pérez');
  });
});

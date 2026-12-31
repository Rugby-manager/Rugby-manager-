import { describe, it, expect } from 'vitest';
import { createGame, playRound, startNextSeason } from '../src/engine/game';
import { calcularPrestamo, cancelarPrestamo, costoCancelar, deudaBanco, pedirPrestamo, topeBanco } from '../src/engine/banco';
import { switchClub } from '../src/engine/career';

const terminar = (g: ReturnType<typeof createGame>) => {
  while (g.phase !== 'fin') playRound(g);
};

describe('préstamo del banco', () => {
  it('entra la plata, hay un solo préstamo por vez y respeta el tope', () => {
    const g = createGame({ seed: 71, userClubIndex: 25 });
    const c = g.clubs[g.userClubId];
    const antes = c.presupuesto;
    expect(() => pedirPrestamo(g, topeBanco(c) + 5_000_000, 1)).toThrow();
    pedirPrestamo(g, 20_000_000, 2);
    expect(c.presupuesto).toBe(antes + 20_000_000);
    expect(deudaBanco(c)).toBe(24_000_000);
    expect(() => pedirPrestamo(g, 5_000_000, 1)).toThrow();
  });

  it('se devuelve con interés, una cuota al arrancar cada temporada y nada en el medio', () => {
    const g = createGame({ seed: 72, userClubIndex: 25 });
    const c = g.clubs[g.userClubId];
    pedirPrestamo(g, 20_000_000, 2);
    for (const quedan of [1, 0]) {
      terminar(g);
      startNextSeason(g);
      const cuotas = g.caja.filter((m) => m.temporada === g.temporada && m.concepto.startsWith('Cuota ') && m.concepto.includes('banco'));
      expect(cuotas.map((m) => m.monto)).toEqual([-12_000_000]);
      expect(c.cuentaAnual?.banco).toBe(12_000_000);
      expect(c.credito?.quedan ?? 0).toBe(quedan);
    }
    expect(c.credito).toBeUndefined();
  });

  it('cancelar antes cobra solo el interés de la temporada que corre', () => {
    const g = createGame({ seed: 73, userClubIndex: 25 });
    const c = g.clubs[g.userClubId];
    const antes = c.presupuesto;
    pedirPrestamo(g, 30_000_000, 3);
    expect(calcularPrestamo(30_000_000, 3).total).toBe(39_000_000);
    expect(costoCancelar(c)).toBe(33_000_000);
    cancelarPrestamo(g);
    expect(c.presupuesto).toBe(antes - 3_000_000);
    expect(c.credito).toBeUndefined();
  });

  it('si cambiás de club, la deuda queda en el club viejo', () => {
    const g = createGame({ seed: 74, userClubIndex: 25 });
    const viejo = g.clubs[g.userClubId];
    pedirPrestamo(g, 20_000_000, 1);
    switchClub(g, Object.values(g.clubs).find((x) => x.id !== viejo.id && x.division === 'C')!.id);
    expect(g.clubs[g.userClubId].credito).toBeUndefined();
    expect(viejo.credito?.cuota).toBe(22_000_000);
  });
});

import { expect, it } from 'vitest';
import { COMP_NAME, SAVE_VERSION, createGame, migrate } from '../src/engine/game';
import { COPA_NOMBRE } from '../src/engine/cup';

it('la copa se llama Juan Manuel Durán, también en las partidas viejas', () => {
  expect(COPA_NOMBRE).toBe('Copa Juan Manuel Durán');
  expect(COMP_NAME.COPA).toBe(COPA_NOMBRE);
  const g = createGame({ seed: 77, modo: 'libre' });
  g.version = 46;
  g.news[0].titulo = '¡Hindú gana la Copa del Ñandubay!';
  g.caja.unshift({ temporada: g.temporada, round: 1, concepto: 'Copa del Ñandubay: premio por salir campeón', monto: 1 });
  const m = migrate(JSON.parse(JSON.stringify(g)));
  expect(m.version).toBe(SAVE_VERSION);
  expect(JSON.stringify(m)).not.toContain('Ñandubay');
  expect(JSON.stringify(m.news)).toContain('¡Hindú gana la Copa Juan Manuel Durán!');
  expect(m.caja.some((x) => x.concepto === 'Copa Juan Manuel Durán: premio por salir campeón')).toBe(true);
});

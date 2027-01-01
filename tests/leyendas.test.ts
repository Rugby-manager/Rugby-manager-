import { describe, expect, it } from 'vitest';
import { createGame } from '../src/engine/game';
import { LEYENDAS, attrsLeyenda, leyendaDe, leyendaPara } from '../src/engine/leyendas';
import { POS_ORDER, SHIRT_POS, encajeTipo, overall, ratingAs } from '../src/engine/players';
import { PAISES, aceptarSeleccion, poolSeleccion } from '../src/engine/seleccion';

const nueva = (leyenda?: string, i = 31) => createGame({ seed: 5, userClubIndex: i, ayuda: 'estrella', leyenda });
const estrella = (g: ReturnType<typeof createGame>) => g.clubs[g.userClubId].plantel.map((id) => g.players[id]).find((p) => p.estrella)!;

describe('leyendas', () => {
  it('la lista está bien armada y todas valen parecido', () => {
    expect(new Set(LEYENDAS.map((x) => x.id)).size).toBe(LEYENDAS.length);
    for (const pos of POS_ORDER) expect(LEYENDAS.filter((x) => x.pos === pos).length).toBeGreaterThanOrEqual(3);
    for (const x of LEYENDAS) {
      expect(PAISES.some((p) => p.id === x.pais), x.apellido).toBe(true);
      const a = attrsLeyenda(x);
      expect(Math.round(ratingAs(a, x.pos)), x.apellido).toBe(90);
      expect(Math.max(...Object.values(a))).toBeLessThanOrEqual(97);
    }
    SHIRT_POS.forEach((pos, i) => [0, 0.5, 0.999].forEach((r) => expect(leyendaPara(i, r).pos).toBe(pos)));
  });

  it('llega la que elegiste, de titular y en su puesto', () => {
    for (const x of LEYENDAS) {
      const g = nueva(x.id, x.pos === 'PIL' ? 31 : 2);
      const p = estrella(g);
      expect([p.nombre, p.apellido, p.pos, overall(p)]).toEqual([x.nombre, x.apellido, x.pos, 90]);
      expect(encajeTipo(p, g.clubs[g.userClubId].xv.indexOf(p.id))).toBe('natural');
      expect(g.ayudaAviso?.texto).toContain(x.apellido);
    }
  });

  it('sin elegir llega una sorpresa', () => {
    expect(leyendaDe(estrella(nueva()).leyenda)).toBeTruthy();
  });

  it('a Los Pumas solo van las argentinas', () => {
    const va = (id: string) => {
      const g = nueva(id);
      aceptarSeleccion(g, 'ARG');
      return poolSeleccion(g).some((p) => p.leyenda === id);
    };
    expect(va('bryan-habana')).toBe(false);
    expect(va('juan-martin-hernandez')).toBe(true);
  });
});

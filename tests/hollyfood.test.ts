import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, createGame, migrate, playRound, startNextSeason } from '../src/engine/game';
import { cambiarSponsor, gastoPlantel, saldarGastos, signSponsor } from '../src/engine/club';
import { COCINA, comidaGratis } from '../src/engine/convenios';
import { switchClub } from '../src/engine/career';
import { hacerTercer, opcionesTercer, tercerPendiente } from '../src/engine/tercer';
import type { GameState } from '../src/engine/types';

const mio = (g: GameState) => g.clubs[g.userClubId];
const i = (g: GameState) => g.sponsorOfertas.findIndex((o) => o.nombre === COCINA);

describe('Hollyfood, sponsor de la camiseta', () => {
  it('siempre se ofrece, paga menos plata, y los terceros tiempos y comidas salen gratis', () => {
    const g = createGame({ seed: 81, userClubIndex: 2 });
    const c = mio(g);
    c.inst.quincho = 3;
    expect(i(g)).toBe(4);
    expect(g.sponsorOfertas[4].fijo).toBeLessThan(g.sponsorOfertas[2].fijo);
    expect(g.sponsorOfertas[4].fijo).toBeGreaterThan(0);
    const gasto = gastoPlantel(c);
    signSponsor(g, 4);
    expect(comidaGratis(c)).toBe(true);
    expect(gastoPlantel(c)).toBeLessThan(gasto);
    const vistos = new Set<string>();
    for (let k = 0; k < 10; k++) {
      playRound(g);
      const f = tercerPendiente(g);
      if (!f) continue;
      const local = f.home === c.id;
      for (const id of local ? (['fiesta', 'extendido', 'asado'] as const) : (['extendido', 'compartir'] as const)) {
        g.tercerTiempo = undefined;
        expect(opcionesTercer(g, f).find((o) => o.id === id)!.efecto).toMatch(/^(Hasta que salga el sol\. )?Gratis: lo pone Hollyfood/);
        const plata = c.presupuesto;
        hacerTercer(g, id);
        expect(c.presupuesto).toBe(plata);
        vistos.add(`${local}-${id}`);
      }
    }
    expect(vistos.size).toBe(5);
  });

  it('el quincho sigue mandando', () => {
    const g = createGame({ seed: 81, userClubIndex: 2 });
    signSponsor(g, i(g));
    mio(g).inst.quincho = 1;
    for (let f = null; !f; ) {
      playRound(g);
      f = tercerPendiente(g);
      if (f?.home !== g.userClubId) f = null;
    }
    expect(() => hacerTercer(g, 'fiesta')).toThrow(/quincho/);
  });

  it('una partida vieja recibe la oferta: cambia de sponsor sin cobrar dos veces', () => {
    const g = createGame({ seed: 8, userClubIndex: 5 });
    for (let k = 0; k < 4; k++) playRound(g);
    const antes = mio(g).sponsor!;
    expect(antes).toBeTruthy();
    saldarGastos(g);
    g.version = 47;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(m.version).toBe(SAVE_VERSION);
    expect(mio(m).sponsor).toEqual(antes);
    expect(m.cambioSponsor!.oferta.nombre).toBe(COCINA);
    // Con un sponsor común, lo único que cambia es el ahorro de las comidas: no entra plata por firmar.
    mio(m).sponsor = { nombre: 'X', tipo: 'fijo', fijo: 5, porVictoria: 0 };
    saldarGastos(m);
    const plata = mio(m).presupuesto;
    const porFecha = gastoPlantel(mio(m));
    cambiarSponsor(m);
    const ahorro = (porFecha - gastoPlantel(mio(m)));
    expect(mio(m).presupuesto - plata).toBeGreaterThan(0);
    expect((mio(m).presupuesto - plata) % ahorro).toBe(0);
    expect(m.cambioSponsor).toBeUndefined();
    expect(() => cambiarSponsor(m)).toThrow();
    // La temporada que viene se puede volver a elegir.
    for (let k = 0; k < 80 && m.phase !== 'fin'; k++) playRound(m);
    startNextSeason(m);
    expect(comidaGratis(mio(m))).toBe(false);
    expect(i(m)).toBe(4);
  });

  it('partida vieja sin sponsor elegido: se suma a la lista; y si cambiás de club, la oferta se va', () => {
    const g = createGame({ seed: 8, userClubIndex: 5 });
    g.sponsorOfertas = g.sponsorOfertas.slice(0, 4);
    g.version = 47;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(i(m)).toBe(4);
    expect(m.cambioSponsor).toBeUndefined();
    m.cambioSponsor = { oferta: m.sponsorOfertas[4] };
    switchClub(m, Object.keys(m.clubs).find((k) => k !== m.userClubId)!);
    expect(m.cambioSponsor).toBeUndefined();
  });
});

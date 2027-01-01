import { describe, expect, it } from 'vitest';
import { createGame, migrate, playRound, startNextSeason } from '../src/engine/game';
import { baseSponsor, cambiarSponsor, signSponsor } from '../src/engine/club';
import type { GameState } from '../src/engine/types';

const mio = (g: GameState) => g.clubs[g.userClubId];
const grandes = (g: GameState) => g.sponsorOfertas.filter((o) => o.grande);

describe('sponsors enormes para el campeón del Top 14', () => {
  it('llegan a la temporada siguiente solo si saliste campeón, también en partidas empezadas', () => {
    const g = createGame({ seed: 4, userClubIndex: 0 });
    expect(grandes(g)).toHaveLength(0);
    for (let k = 0; k < 80 && g.phase !== 'fin'; k++) playRound(g);
    const rec = g.history[g.history.length - 1];
    const otro = Object.keys(g.clubs).find((id) => id !== g.userClubId)!;
    const no = structuredClone(g);
    no.history[no.history.length - 1].campeonA = otro;
    startNextSeason(no);
    expect(grandes(no)).toHaveLength(0);

    rec.campeonA = g.userClubId;
    startNextSeason(g);
    const base = baseSponsor(mio(g));
    expect(grandes(g)).toHaveLength(3);
    expect(g.sponsorOfertas[0].fijo / base).toBeCloseTo(3, 1);
    expect(Math.max(...g.sponsorOfertas.filter((o) => !o.grande).map((o) => o.fijo))).toBeLessThan(Math.min(...grandes(g).map((o) => o.fijo)));

    // Ya había firmado con uno común: el grande pone la diferencia, una sola vez.
    const v = structuredClone(g);
    v.sponsorOfertas = v.sponsorOfertas.filter((o) => !o.grande);
    signSponsor(v, 0);
    const antes = mio(v).sponsor!.fijo;
    v.version = 51;
    const m = migrate(v);
    const o = m.cambioSponsor!.oferta;
    expect(o.grande).toBe(true);
    const caja = mio(m).presupuesto;
    cambiarSponsor(m);
    expect(mio(m).presupuesto - caja).toBe(o.fijo - antes);
    expect(migrate(m).cambioSponsor).toBeUndefined();

    // Si todavía no había firmado, se suman a la lista.
    const w = structuredClone(g);
    w.sponsorOfertas = w.sponsorOfertas.filter((x) => !x.grande);
    w.version = 51;
    expect(grandes(migrate(w))).toHaveLength(3);
  }, 60000);
});

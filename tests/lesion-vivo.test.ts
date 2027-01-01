import { describe, it, expect } from 'vitest';
import { createGame, playRound, startUserMatch } from '../src/engine/game';
import { TUNING, type LiveMatch, type Pause, type SideKey } from '../src/engine/match';
import { isAvailable } from '../src/engine/players';

/** Juega hasta que un jugador tuyo pide el cambio (o termina). */
function hastaLesion(live: LiveMatch) {
  for (let i = 0; i < 500 && !live.finished; i++) {
    if (live.pause?.kind === 'lesion') return live.pause;
    if (live.pause?.kind === 'penal') live.decidePenalty('palos');
    else if (live.pause) live.resume();
    else live.step();
  }
  return null;
}
function conLesion() {
  for (let seed = 1; seed < 200; seed++) {
    const g = createGame({ seed, userClubIndex: 3, modo: 'libre' });
    const m = startUserMatch(g)!;
    const side: SideKey = m.fixture.home === g.userClubId ? 'H' : 'A';
    const l = hastaLesion(m.live);
    if (l) return { g, ...m, side, l };
  }
  throw new Error('No se lesionó nadie');
}

describe('lesiones en el partido en vivo', () => {
  it('pide el cambio, elegís quién entra y se pierde las fechas que dice', () => {
    const { g, live, side, l } = conLesion();
    const antes = live.t;
    live.step();
    expect(live.t).toBe(antes); // el partido espera
    const subs = live.suplentesPara(side, l.slot);
    const entra = subs[subs.length - 1];
    expect(live.substitute(side, l.slot, entra.id)).toBeNull();
    expect(live.pause?.kind).not.toBe('lesion');
    expect(live.side(side).xv[l.slot]!.id).toBe(entra.id);
    live.runToEnd();
    for (const c of Object.values(g.clubs)) if (c.staff) c.staff.kinesiologo = 0;
    playRound(g, live.result());
    const p = g.players[l.pid];
    expect(p.lesion).toBe(l.semanas);
    expect(p.lesionTipo).toBe(l.tipo);
    expect(isAvailable(p)).toBe(false);
    expect(g.news.some((n) => n.titulo.includes('lesionado') && n.texto.includes(p.apellido))).toBe(true);
    for (let i = 0; i < l.semanas; i++) {
      expect(playRound(g).userFixture!.result!.jugaron).not.toContain(p.id);
    }
  });

  it('sin suplentes se sigue con uno menos', () => {
    const { live, side, l } = conLesion();
    live.side(side).bench.length = 0;
    live.resume();
    expect(live.side(side).xv[l.slot]).toBeNull();
    live.runToEnd();
    expect(live.finished).toBe(true);
  });

  it('si coincide con un penal, pide el cambio apenas lo decidís', () => {
    const vieja = TUNING.lesion;
    TUNING.lesion = 1;
    try {
      const g = createGame({ seed: 5, userClubIndex: 3, modo: 'libre' });
      const { live } = startUserMatch(g)!;
      let vistos = 0;
      for (let i = 0; i < 800 && !live.finished && !vistos; i++) {
        if (live.pause?.kind === 'penal') {
          live.decidePenalty('palos');
          live.step();
          if ((live.pause as Pause | null)?.kind === 'lesion') vistos++;
        } else if (live.pause) live.resume();
        else live.step();
      }
      expect(vistos).toBe(1);
    } finally {
      TUNING.lesion = vieja;
    }
  });

  it('hay una lesión tuya cada 2 o 3 partidos y el plantel aguanta la temporada', () => {
    let partidos = 0;
    let les = 0;
    let fuera = 0;
    // Ocho temporadas: con dos la tasa salta demasiado por azar.
    for (const seed of [31, 32, 33, 34, 35, 36, 37, 38]) {
      const g = createGame({ seed, userClubIndex: 3, modo: 'libre' });
      for (let i = 0; i < 26 && g.phase !== 'fin'; i++) {
        const r = playRound(g).userFixture?.result;
        const c = g.clubs[g.userClubId];
        if (!r) continue;
        partidos++;
        les += r.lesionados.filter((l) => c.plantel.includes(l.playerId)).length;
        fuera += c.plantel.filter((id) => g.players[id].lesion > 0).length;
        expect(c.plantel.filter((id) => isAvailable(g.players[id])).length).toBeGreaterThanOrEqual(18);
      }
    }
    expect(les / partidos).toBeGreaterThan(0.2);
    expect(les / partidos).toBeLessThan(0.7);
  });
});

import { describe, it, expect } from 'vitest';
import { createGame } from '../src/engine/game';
import { simulateMatch } from '../src/engine/match';
import { readyXV } from '../src/engine/players';
import { Rng } from '../src/engine/rng';
import { avisosLocalia, localiaDeZona } from '../src/engine/viajes';

const g = createGame({ seed: 5, userClubIndex: 0 });
const club = (cod: string) => Object.values(g.clubs).find((c) => c.codigo === cod)!;

/** Mismos dos planteles y mismos azares: solo cambia de qué zona es cada uno. */
function jugar(codH: string, codA: string, n = 600, neutral = false) {
  const h = { ...club('U-BAC'), codigo: codH };
  const a = { ...club('U-RBV'), codigo: codA };
  let gana = 0;
  let dif = 0;
  let pts = 0;
  for (let s = 1; s <= n; s++) {
    const r = simulateMatch({ home: h, away: a, homeXV: readyXV(h, g.players).xv, awayXV: readyXV(a, g.players).xv, players: g.players, neutral }, new Rng(s * 7919));
    gana += r.ptsH > r.ptsA ? 1 : r.ptsH === r.ptsA ? 0.5 : 0;
    dif += r.ptsH - r.ptsA;
    pts += r.ptsH + r.ptsA;
  }
  return { gana: gana / n, dif: dif / n, pts: pts / n };
}

describe('localía y viajes', () => {
  it('Rosario y La Plata: más fuertes en casa y algo más flojos de visitante', () => {
    const base = jugar('U-BAC', 'U-RBV');
    const rosCasa = jugar('U-ROS', 'U-RBV');
    const lpCasa = jugar('U-LPR', 'U-RBV');
    const rosViaja = jugar('U-BAC', 'U-ROS');
    const lpViaja = jugar('U-BAC', 'U-TIL');
    
    expect(rosCasa.dif).toBeGreaterThan(base.dif + 1);
    expect(lpCasa.dif).toBeGreaterThan(base.dif + 0.5);
    expect(rosViaja.dif).toBeGreaterThan(base.dif + 0.5);
    expect(lpViaja.dif).toBeGreaterThan(base.dif);
    // Pesa, pero no define: el visitante sigue ganando seguido.
    expect(rosCasa.gana - base.gana).toBeLessThan(0.15);
  });

  it('entre los de La Plata no hay viaje, y en cancha neutral no cambia nada', () => {
    expect(localiaDeZona(club('U-LPR'), club('U-SLU'))).toEqual({ casa: 0, viaje: 0 });
    expect(localiaDeZona(club('U-ROS'), club('U-TIL')).viaje).toBeGreaterThan(0);
    expect(avisosLocalia(club('U-CASI'), club('U-SIC'), 'x')).toEqual([]);
    expect(avisosLocalia(club('U-ROS'), club('U-SIC'), club('U-SIC').id)).toHaveLength(1);
    expect(jugar('U-ROS', 'U-LPR', 20, true)).toEqual(jugar('U-BAC', 'U-RBV', 20, true));
  });
});

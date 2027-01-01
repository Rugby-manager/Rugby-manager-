import { describe, expect, it } from 'vitest';
import { createGame, migrate, playRound, startNextSeason } from '../src/engine/game';
import { fechasRestantes, gastosFecha, propuestaRenovar, renew, saldarGastos } from '../src/engine/club';
import { buyPlayer, canBuy, freeAgents, sellPlayer } from '../src/engine/market';
import { rejectOffer, tentado } from '../src/engine/offers';
import { resolverEvento } from '../src/engine/vestuario';
import { overall } from '../src/engine/players';
import { BEN_KEYS, CONVENCIDO, contactos, costoBenFecha, costoPropuesta, cupos, gustos, interes, interesMaximo, mejorarAcuerdo, nivelMax, proximaMejora, sugerir, trabaBen, usados } from '../src/engine/propuesta';
import { Rng } from '../src/engine/rng';
import type { GameState } from '../src/engine/types';

const CASI = 31;
const CUBA = 38;
const deOtros = (g: GameState) => Object.values(g.players).filter((p) => p.clubId && p.clubId !== g.userClubId && g.clubs[p.clubId].division !== 'X');

describe('fichar ofreciendo trabajo, depto, facultad o marca', () => {
  it('según el club, tenés mejor una cosa u otra', () => {
    const g = createGame({ seed: 1, userClubIndex: CASI });
    const casi = g.clubs[g.userClubId];
    const cuba = g.clubs[`c${CUBA}`];
    expect([casi.nombre, cuba.nombre]).toEqual(['CASI', 'CUBA']);
    expect(contactos(casi, 'trabajo')).toBeGreaterThan(contactos(casi, 'marca'));
    expect(contactos(cuba, 'facultad')).toBeGreaterThan(contactos(cuba, 'trabajo'));
    const chico = Object.values(g.clubs).sort((a, b) => a.reputacion - b.reputacion)[0];
    expect(nivelMax(chico, 'trabajo')).toBeLessThan(nivelMax(casi, 'trabajo'));
  });

  it('cada jugador busca cosas distintas, y los grandes no quieren facultad', () => {
    const g = createGame({ seed: 2 });
    const cuenta = { trabajo: 0, depto: 0, facultad: 0, marca: 0 };
    for (const p of deOtros(g)) {
      const q = gustos(p);
      const cuatro = BEN_KEYS.filter((k) => k !== 'salud') as (keyof typeof cuenta)[];
      expect(cuatro.filter((k) => q[k] === 3).length).toBe(1);
      expect([1, 2]).toContain(q.salud);
      cuenta[cuatro.find((k) => q[k] === 3)!]++;
      if (p.edad > 27) expect(q.facultad).toBe(0);
    }
    for (const n of Object.values(cuenta)) expect(n).toBeGreaterThan(50);
  });

  it('solo viene si está convencido, y al fichar queda lo que le ofreciste', () => {
    const g = createGame({ seed: 3, userClubIndex: CASI });
    const c = g.clubs[g.userClubId];
    c.presupuesto = 2e8;
    const p = deOtros(g).find((x) => canBuy(g, x.id).ok && interes(g, x, { ben: {}, viatico: 3 }) < CONVENCIDO)!;
    // Solo con plata no alcanza.
    expect(canBuy(g, p.id, { ben: {}, viatico: 3 }).ok).toBe(false);
    const x = sugerir(g, p);
    expect(interes(g, p, x)).toBeGreaterThanOrEqual(CONVENCIDO);
    const antes = c.presupuesto;
    const { price } = canBuy(g, p.id, x);
    const porFecha = costoPropuesta(g, p, x);
    buyPlayer(g, p.id, x);
    saldarGastos(g);
    expect(c.presupuesto).toBe(antes - price - porFecha * fechasRestantes(g));
    for (const k of BEN_KEYS) expect(p.beneficios?.[k] ?? 0).toBe(x.ben[k]);
    // Si se va, el club recupera el lugar y la plata de lo que queda.
    const a2 = c.presupuesto;
    const total = gastosFecha(g, c).total;
    sellPlayer(g, p.id, new Rng(1));
    saldarGastos(g);
    expect(p.beneficios).toBeUndefined();
    expect(gastosFecha(g, c).total).toBe(total - porFecha);
    expect(c.presupuesto).toBeGreaterThanOrEqual(a2 + porFecha * fechasRestantes(g));
  });

  it('los puestos de trabajo y las marcas se terminan', () => {
    const g = createGame({ seed: 4, userClubIndex: CASI });
    const c = g.clubs[g.userClubId];
    const n = cupos(c, 'trabajo');
    for (const id of c.plantel.slice(0, n)) g.players[id].beneficios = { trabajo: 1 };
    expect(usados(g, c, 'trabajo')).toBe(n);
    expect(trabaBen(g, freeAgents(g)[0], 'trabajo', 1)).toBe('No quedan lugares');
    expect(trabaBen(g, g.players[c.plantel[0]], 'trabajo', 2)).toBeNull();
  });

  it('el mercado sigue siendo accesible: hay a quién fichar en todas las categorías', () => {
    for (const i of [CASI, 43, 0, 26, 13, 21]) {
      const g = createGame({ seed: 6, userClubIndex: i });
      const c = g.clubs[g.userClubId];
      const xv = c.xv.map((id) => overall(g.players[id!])).sort((a, b) => a - b);
      const refuerzos = [...deOtros(g), ...freeAgents(g)].filter((p) => overall(p) > xv[7] && canBuy(g, p.id).ok);
      console.log(c.nombre, c.division, 'XV medio', xv[7], 'caja', Math.round(c.presupuesto / 1e6), 'refuerzos', refuerzos.length, 'el mejor', Math.max(0, ...refuerzos.map(overall)), 'quieren', deOtros(g).filter((p) => interesMaximo(g, p) >= CONVENCIDO).length);
      expect(refuerzos.length).toBeGreaterThan(3);
    }
  });

  it('casi todo el plantel renueva sin pedir nada nuevo; a los bajoneados hay que convencerlos', () => {
    const g = createGame({ seed: 7, userClubIndex: CASI });
    const ps = g.clubs[g.userClubId].plantel.map((id) => g.players[id]);
    let faciles = 0;
    let total = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const x = createGame({ seed, userClubIndex: CASI });
      const suyos = x.clubs[x.userClubId].plantel.map((id) => x.players[id]);
      faciles += suyos.filter((p) => !BEN_KEYS.some((k) => propuestaRenovar(x, p).ben[k])).length;
      total += suyos.length;
    }
    console.log('renuevan fácil', faciles / total);
    expect(faciles / total).toBeGreaterThan(0.4);
    const p = ps.find((x) => !x.amigo && x.personalidad !== 'declub')!;
    p.moral = 30;
    expect(interes(g, p, { ben: {}, viatico: 2 })).toBeLessThan(CONVENCIDO);
    expect(() => renew(g, p.id, 1, { ben: {}, viatico: 2 })).toThrow(/convencido/);
  });

  it('mejorarle lo que tiene sube la moral y puede frenar a otro club', () => {
    const g = createGame({ seed: 8, userClubIndex: CASI });
    const c = g.clubs[g.userClubId];
    c.presupuesto = 2e8;
    const p = c.plantel.map((id) => g.players[id]).find((x) => !x.amigo && x.personalidad !== 'declub' && proximaMejora(g, x)?.n === 1)!;
    p.moral = 55;
    const rival = Object.values(g.clubs).find((x) => x.division === 'A' && x.id !== c.id)!;
    const o = { id: 'z', playerId: p.id, clubId: rival.id, monto: 5e6, max: 5e6, fecha: g.round, contra: false, ofrece: { trabajo: 3, depto: 3 } };
    g.ofertas = [o];
    expect(tentado(g, o)).toBe(true);
    const x = { ben: Object.fromEntries(BEN_KEYS.map((k) => [k, Math.max(0, ...[1, 2, 3].filter((n) => !trabaBen(g, p, k, n)))])), viatico: 3 };
    const m = p.moral;
    mejorarAcuerdo(g, p.id, x);
    expect(p.moral).toBeGreaterThan(m);
    expect(tentado(g, o)).toBe(false);
    // Sacárselo le duele más de lo que lo alegró.
    mejorarAcuerdo(g, p.id, { ben: {}, viatico: 2 });
    expect(p.moral).toBeLessThan(m);
    const m2 = p.moral;
    rejectOffer(g, 'z');
    expect(p.moral).toBe(Math.max(20, m2 - 12));
  });

  it('si pide una mano, le conseguís lo que busca', () => {
    const g = createGame({ seed: 9, userClubIndex: CASI });
    const p = g.clubs[g.userClubId].plantel.map((id) => g.players[id]).find((x) => proximaMejora(g, x))!;
    const m = proximaMejora(g, p)!;
    g.vestuario = { id: 'v', tipo: 'aumento', players: [p.id], round: g.round };
    resolverEvento(g, 0);
    expect(p.beneficios?.[m.k]).toBe(m.n);
  });
});

describe('partidas guardadas de antes de lo amateur', () => {
  it('bajan los viáticos, no se toca la caja y la temporada sigue', () => {
    const g = createGame({ seed: 10, userClubIndex: CASI });
    for (let i = 0; i < 5; i++) playRound(g);
    const old: GameState = JSON.parse(JSON.stringify(g));
    old.version = 35;
    const c = old.clubs[old.userClubId];
    for (const p of Object.values(old.players)) p.sueldo *= 4;
    const sueldos = c.plantel.reduce((s, id) => s + old.players[id].sueldo, 0);
    c.pagadoFecha = sueldos + 3_000_000;
    c.cuentaAnual = { temporada: old.temporada, fechas: 18, socios: 8e7, tv: 2e7, sueldos: sueldos * 18, empleados: 2e7, mant: 1e7 };
    const caja = c.presupuesto;
    const p0 = old.players[c.plantel[0]].sueldo;
    const m = migrate(old);
    const y = m.clubs[m.userClubId];
    expect(m.version).toBe(47);
    expect(m.players[y.plantel[0]].sueldo).toBeLessThan(p0 * 0.3);
    expect(y.presupuesto).toBe(caja);
    saldarGastos(m);
    expect(y.presupuesto).toBe(caja);
    expect(y.cuentaAnual!.sueldos).toBe(sueldos * 18);
    // Un gasto nuevo se cobra una sola vez y aparece en las cuentas.
    y.presupuesto = 1e8;
    const p = m.players[y.plantel[3]];
    p.beneficios = { depto: 2 };
    saldarGastos(m);
    const pago = costoBenFecha(y, p.beneficios) * fechasRestantes(m);
    expect(y.presupuesto).toBe(1e8 - pago);
    expect(y.cuentaAnual!.beneficios).toBe(pago);
    // Migrar de nuevo no vuelve a bajar nada.
    const s = p.sueldo;
    expect(migrate(m).players[p.id].sueldo).toBe(s);
    while (m.phase !== 'fin') playRound(m);
    if (!m.career?.despedido) startNextSeason(m);
    expect(m.clubs[m.userClubId].cuentaAnual?.plantel ?? 1).toBeGreaterThan(0);
  });
});

describe('la caja con poca plata', () => {
  it('jugando sin fichar, el club llega a fin de año sin fundirse ni hacerse millonario', () => {
    for (const i of [CASI, 43, 2, 16]) {
      const g = createGame({ seed: 14, userClubIndex: i, modo: 'libre' });
      const c = g.clubs[g.userClubId];
      const out: number[] = [Math.round(c.presupuesto / 1e6)];
      for (let t = 0; t < 2; t++) {
        while (g.phase !== 'fin') playRound(g);
        out.push(Math.round(c.presupuesto / 1e6));
        startNextSeason(g);
        out.push(Math.round(c.presupuesto / 1e6));
      }
      console.log('caja', c.nombre, c.division, out.join(' → '));
      expect(out[1]).toBeGreaterThan(0);
      // Newman, si gana todo dos años seguidos, llega a 590 (medido en 10 partidas, igual antes y después de la v93).
      expect(out[3]).toBeLessThan(650);
    }
  }, 60000);
});

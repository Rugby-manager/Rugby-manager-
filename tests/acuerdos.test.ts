import { describe, expect, it } from 'vitest';
import { createGame, migrate, startNextSeason, playRound, SAVE_VERSION } from '../src/engine/game';
import { acuerdosTrasPartido, firmarAcuerdo, interesEmpresas, iniciarAcuerdos, lugaresConvenio, lugaresSponsor, CONVENIOS } from '../src/engine/acuerdos';
import { baseSponsor, canBuild, gastosFecha, INST, ofertaClinica, ofertaCriminal, ofertaInmobiliaria, saldarGastos, signSponsor } from '../src/engine/club';
import { ICH, KAMPA, CRIMINAL, nivelClinica, nivelConvenio, nivelGimnasio, nivelKampa } from '../src/engine/convenios';
import { contactos, costoBen, cupos, interes, saludParaTodos, sugerir, trabaBen } from '../src/engine/propuesta';
import { switchClub } from '../src/engine/career';
import { describirEvento, resolverEvento } from '../src/engine/vestuario';
import { Rng } from '../src/engine/rng';
import type { ConvenioTipo, Fixture, GameState } from '../src/engine/types';

const nueva = (seed = 3) => createGame({ seed, userClubIndex: 31 });
const mio = (g: GameState) => g.clubs[g.userClubId];
const conConvenio = (g: GameState, tipo: ConvenioTipo, nivel: number, obra?: 'quincho') => {
  g.acuerdos = { ofertas: [{ id: 'x', hasta: 9, convenio: { tipo, nombre: 'Prueba', nivel, hasta: g.temporada + 1 }, obra }] };
  return firmarAcuerdo(g, 'x');
};
const partido = (g: GameState, gano: boolean) => ({ result: {}, comp: 'A', home: g.userClubId, away: Object.keys(g.clubs).find((k) => k !== g.userClubId), _: gano }) as unknown as Fixture;
const terminar = (g: GameState) => {
  for (let i = 0; i < 80 && g.phase !== 'fin'; i++) playRound(g);
  expect(g.phase).toBe('fin');
};

describe('varios sponsors y convenios', () => {
  it('ganando se abren más lugares y llegan propuestas; perdiendo, no', () => {
    const probar = (gano: boolean) => {
      const g = nueva();
      for (let i = 0; i < 20; i++) acuerdosTrasPartido(g, partido(g, gano), gano ? g.userClubId : 'otro', new Rng(i + 1));
      return g;
    };
    const bien = mio(probar(true));
    const mal = mio(probar(false));
    expect(interesEmpresas(bien)).toBeGreaterThan(interesEmpresas(mal) + 30);
    expect(lugaresSponsor(bien)).toBeGreaterThan(lugaresSponsor(mal));
    expect(lugaresConvenio(bien)).toBeGreaterThan(lugaresConvenio(mal));
  });

  it('se firman varios a la vez, sin perder el principal y sin pasarse de plata', () => {
    const g = nueva();
    const c = mio(g);
    c.sponsor = g.sponsorOfertas[0];
    g.sponsorOfertas = [];
    c.interes = 95;
    const base = baseSponsor(c);
    g.acuerdos = { ofertas: [] };
    for (let i = 0; i < 60; i++) {
      for (const k of ['sponsor', 'convenio'] as const) {
        const o = g.acuerdos!.ofertas.find((x) => x[k] && !x.mejora);
        if (o) firmarAcuerdo(g, o.id);
      }
      c.interes = 95;
      acuerdosTrasPartido(g, partido(g, true), g.userClubId, new Rng(i + 1));
    }
    expect(c.sponsor).toBeTruthy();
    expect(c.sponsorsChicos!.map((s) => s.lugar)).toEqual(['manga', 'short', 'cartel']);
    expect(new Set(c.sponsorsChicos!.map((s) => s.nombre)).size).toBe(3);
    expect(c.convenios).toHaveLength(4);
    expect(new Set(c.convenios!.map((x) => x.tipo)).size).toBe(4);
    expect(c.sponsorsChicos!.reduce((s, x) => s + x.fijo, 0)).toBeLessThan(base * 0.65);
  });

  it('cada convenio mejora lo suyo', () => {
    const g = nueva();
    const c = mio(g);
    c.presupuesto = 2e8;
    const gym = nivelGimnasio(c);
    conConvenio(g, 'gimnasio', 2);
    expect(nivelGimnasio(c)).toBe(gym + 2);
    const beca = costoBen(c, 'facultad', 3);
    const est = contactos(c, 'facultad');
    conConvenio(g, 'universidad', 3);
    expect(costoBen(c, 'facultad', 3)).toBeLessThan(beca);
    expect(contactos(c, 'facultad')).toBe(Math.min(5, est + 2));
    const gasto = gastosFecha(g, c).plantel;
    const caja = c.presupuesto;
    conConvenio(g, 'micros', 3);
    expect(gastosFecha(g, c).plantel).toBeLessThan(gasto);
    expect(c.presupuesto).toBeGreaterThan(caja); // devuelve la diferencia de lo ya pagado
    c.inst.quincho = 0;
    c.obras = [];
    const antes = canBuild(g, 'tribunas').costo;
    conConvenio(g, 'constructora', 3, 'quincho');
    expect(c.obras).toEqual([{ tipo: 'quincho', fechas: INST.quincho.fechas - 2, total: INST.quincho.fechas - 2 }]);
    expect(canBuild(g, 'tribunas').costo).toBeLessThan(antes);
    for (const t of Object.keys(CONVENIOS) as ConvenioTipo[]) for (const n of [1, 2, 3]) expect(CONVENIOS[t].efecto(n, c)).not.toMatch(/undefined|NaN/);
  });

  it('ICH siempre se ofrece de sponsor, y mientras dura abarata las obras', () => {
    for (let s = 1; s < 8; s++) {
      const g = nueva(s);
      const c = mio(g);
      c.presupuesto = 5e8;
      const i = g.sponsorOfertas.findIndex((o) => o.nombre === ICH);
      const o = g.sponsorOfertas[i];
      const gratis = o.extra!.inst;
      // No rinde más del doble que el que paga todo en plata.
      const valor = o.fijo + (gratis ? canBuild(g, gratis).costo : 0);
      expect(valor).toBeLessThan(g.sponsorOfertas[0].fijo * 2.2);
      const k = gratis === 'campo' ? 'quincho' : 'campo';
      const antes = canBuild(g, k).costo;
      const caja = c.presupuesto;
      signSponsor(g, i);
      expect(c.presupuesto).toBe(caja + o.fijo);
      if (gratis) expect(c.obras.map((x) => x.tipo)).toEqual([gratis]);
      expect(canBuild(g, k).costo).toBe(Math.round((antes * 0.75) / 1e5) * 1e5);
      // El convenio no se suma al sponsor: vale el mejor.
      c.convenios = [{ tipo: 'constructora', nombre: ICH, nivel: 3, hasta: g.temporada }];
      expect(canBuild(g, k).costo).toBe(Math.round((antes * 0.75) / 1e5) * 1e5);
      c.convenios = [];
      c.sponsor = null;
      expect(canBuild(g, k).costo).toBe(antes);
    }
  });

  it('Kampa siempre se ofrece, y con la comida saludable llegan con más energía', () => {
    const g = nueva(4);
    const i = g.sponsorOfertas.findIndex((o) => o.nombre === KAMPA);
    expect(g.sponsorOfertas[i].fijo).toBeLessThan(g.sponsorOfertas[0].fijo * 0.5);
    const media = (con: number) => {
      const h = structuredClone(g);
      mio(h).entrenamiento.intensidad = 'intenso';
      mio(h).staff.nutricionista = 0;
      if (con === 1) mio(h).sponsorsChicos = [{ nombre: KAMPA, lugar: 'manga', fijo: 0, extra: { tipo: 'sano', texto: '' } }];
      signSponsor(h, con === 2 ? i : 0);
      expect(nivelKampa(mio(h))).toBe(con);
      for (const id of mio(h).plantel) h.players[id].energia = 30;
      playRound(h);
      const xs = mio(h).plantel.map((id) => h.players[id].energia);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    const [a, b, c] = [media(0), media(1), media(2)];
    expect(b).toBeGreaterThan(a + 1);
    expect(c).toBeGreaterThan(b + 1);
    expect(c).toBeLessThan(a + 8);
  });

  it('las inmobiliarias: una abarata más los deptos, la otra consigue mejores', () => {
    const g = nueva(4);
    const c = mio(g);
    c.reputacion = 60;
    expect(g.sponsorOfertas.filter((o) => o.extra?.tipo === 'deptos')).toHaveLength(1);
    const p = g.players[g.libres[0]];
    const con = (k: 'rigueiro' | 'sosa' | null) => {
      c.sponsor = k ? ofertaInmobiliaria(k, 1e7) : null;
      return { costo: costoBen(c, 'depto', 3), est: contactos(c, 'depto'), ganas: interes(g, p, { ben: { depto: 2 }, viatico: 0 }) };
    };
    const [nada, r, s] = [con(null), con('rigueiro'), con('sosa')];
    expect(r.costo).toBe(nada.costo / 2);
    expect(s.costo).toBeGreaterThan(r.costo);
    expect(s.costo).toBeLessThan(nada.costo);
    expect(r.est).toBe(nada.est);
    expect(s.est).toBeGreaterThan(nada.est);
    expect(r.ganas).toBe(nada.ganas);
    expect(s.ganas).toBeGreaterThanOrEqual(nada.ganas);
    // Partida empezada: se ofrecen las dos, sin sacar lo que ya había.
    c.sponsor = null;
    signSponsor(g, 0);
    c.interes = 90;
    const antes = g.acuerdos!.ofertas.map((o) => o.id);
    g.version = 50;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(m.acuerdos!.ofertas.map((o) => o.id)).toEqual(expect.arrayContaining(antes));
    const os = m.acuerdos!.ofertas.filter((o) => o.sponsor?.extra?.tipo === 'deptos');
    expect(os.map((o) => o.sponsor!.nombre).sort()).toEqual(['Matías Sosa Propiedades', 'Rigueiro Propiedades']);
    const sin = costoBen(mio(m), 'depto', 3);
    firmarAcuerdo(m, os.find((o) => o.sponsor!.nombre.startsWith('Rig'))!.id);
    expect(costoBen(mio(m), 'depto', 3)).toBe(sin * 0.75);
  });

  it('el pedido de una mano nombra a la inmobiliaria firmada y el viático cuesta lo que dice', () => {
    const g = nueva(4);
    const c = mio(g);
    const p = g.players[c.xv[0]!];
    c.presupuesto = 5e8;
    c.reputacion = 95;
    const pedir = () => describirEvento(g, (g.vestuario = { id: 'v', tipo: 'aumento', players: [p.id], round: g.round })).opciones;
    // Busca un jugador al que lo que más le sirve sea el depto.
    const id = c.plantel.find((x) => { g.vestuario = { id: 'v', tipo: 'aumento', players: [x], round: g.round }; return /depto|monoambiente/i.test(describirEvento(g, g.vestuario).opciones[0].texto); })!;
    expect(id).toBeTruthy();
    const pide = () => describirEvento(g, { id: 'v', tipo: 'aumento', players: [id], round: g.round }).opciones[0];
    c.sponsor = null;
    expect(pide().texto).not.toContain('Propiedades');
    c.sponsor = ofertaInmobiliaria('rigueiro', 1e7);
    expect(pide().texto).toContain('Rigueiro Propiedades');
    c.sponsor = ofertaInmobiliaria('sosa', 1e7);
    expect(pide().texto).toContain('Matías Sosa Propiedades');
    for (const sueldo of [0, 4000, 200_000]) {
      p.sueldo = sueldo;
      const txt = pedir()[1].efecto;
      const plata = Number(txt.match(/\$([\d.]+)/)![1].replace(/\./g, ''));
      resolverEvento(g, 1);
      expect(plata).toBeGreaterThan(0);
      expect((p.sueldo - sueldo) * g.fechas!).toBe(plata);
    }
  });

  it('una clínica u hospital de sponsor: cuida al plantel y paga parte del equipo médico y de la obra social', () => {
    const g = nueva(4);
    const c = mio(g);
    expect(g.sponsorOfertas.filter((o) => o.extra?.tipo === 'clinica')).toHaveLength(1);
    c.sponsor = null;
    c.staff.medico = 3; c.staff.kinesiologo = 3;
    const sin = { emp: gastosFecha(g, c).empleados, salud: costoBen(c, 'salud', 2) };
    expect(nivelClinica(c)).toBe(0);
    c.sponsor = ofertaClinica('Hospital', 1e7);
    expect(nivelClinica(c)).toBe(2);
    // Médico y kinesiólogo de 5 estrellas: cobran 380.000 por fecha cada uno y la clínica paga la mitad.
    expect(sin.emp - gastosFecha(g, c).empleados).toBe(380_000);
    expect(costoBen(c, 'salud', 2)).toBe(sin.salud / 2);
    conConvenio(g, 'clinica', 3);
    expect(nivelClinica(c)).toBe(3);
    // Partida empezada: llega como sponsor chico y su ayuda se devuelve en la caja al firmar.
    c.convenios = [];
    signSponsor(g, 0);
    c.interes = 90;
    g.version = 53;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    const o = m.acuerdos!.ofertas.find((x) => x.sponsor?.extra?.tipo === 'clinica')!;
    const caja = mio(m).presupuesto;
    firmarAcuerdo(m, o.id);
    expect(nivelClinica(mio(m))).toBe(1);
    expect(mio(m).presupuesto).toBeGreaterThan(caja + o.sponsor!.fijo);
  });

  it('el gimnasio Criminal: presta niveles como sponsor y no se suma al convenio', () => {
    const g = nueva(4);
    const c = mio(g);
    expect(g.sponsorOfertas.filter((o) => o.nombre === CRIMINAL)).toHaveLength(1);
    c.sponsor = null;
    const base = nivelGimnasio(c);
    c.sponsor = ofertaCriminal(1e7);
    expect(nivelGimnasio(c)).toBe(base + 2);
    conConvenio(g, 'gimnasio', 1);
    expect(nivelGimnasio(c)).toBe(base + 2);
    conConvenio(g, 'gimnasio', 3);
    expect(nivelGimnasio(c)).toBe(base + 3);
    // Partida empezada: cambia el nombre del convenio viejo y llega la oferta.
    signSponsor(g, 0);
    c.interes = 90;
    c.convenios!.find((x) => x.tipo === 'gimnasio')!.nombre = 'Fuerza Norte';
    g.version = 50;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(mio(m).convenios!.find((x) => x.tipo === 'gimnasio')!.nombre).toBe(CRIMINAL);
    expect(m.acuerdos!.ofertas.some((o) => o.sponsor?.nombre === CRIMINAL)).toBe(true);
  });

  it('una partida empezada recibe la oferta de Kampa', () => {
    const g = nueva(4);
    signSponsor(g, 0);
    mio(g).interes = 90;
    g.acuerdos = { ofertas: [] };
    g.version = 49;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    const o = m.acuerdos!.ofertas.find((x) => x.sponsor?.nombre === KAMPA)!;
    firmarAcuerdo(m, o.id);
    expect(nivelKampa(mio(m))).toBe(1);
  });

  it('en una partida guardada, la constructora pasa a ser ICH', () => {
    const g = nueva(2);
    mio(g).convenios = [{ tipo: 'constructora', nombre: 'Hormigones El Tala', nivel: 2, hasta: 2028 }];
    expect(mio(migrate(JSON.parse(JSON.stringify(g)))).convenios![0].nombre).toBe(ICH);
    // Y con la temporada en marcha, ICH se presenta con un convenio.
    signSponsor(g, 0);
    mio(g).convenios = [];
    g.acuerdos = { ofertas: [] };
    g.version = 48;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(m.acuerdos!.ofertas.filter((o) => o.convenio).map((o) => o.convenio!.nombre)).toEqual([ICH]);
    expect(m.acuerdos!.vista).toBe(false);
  });

  it('con la clínica, los lesionados vuelven antes', () => {
    const fechas = (con: boolean) => {
      let total = 0;
      for (let s = 1; s <= 4; s++) {
        const g = nueva(s);
        if (con) conConvenio(g, 'clinica', 3);
        for (const id of mio(g).plantel.slice(25)) g.players[id].lesion = 8;
        const ids = mio(g).plantel.slice(25);
        for (let i = 0; i < 3; i++) playRound(g);
        total += ids.reduce((x, id) => x + (g.players[id]?.lesion ?? 0), 0);
      }
      return total;
    };
    expect(fechas(true)).toBeLessThan(fechas(false));
  });

  it('obra social: cuesta plata, y con ese sponsor es gratis para todos', () => {
    const g = nueva();
    const c = mio(g);
    expect(costoBen(c, 'salud', 1)).toBeGreaterThan(0);
    expect(() => saludParaTodos(g, 1)).toThrow();
    g.acuerdos = { ofertas: [{ id: 'x', hasta: 9, sponsor: { nombre: 'Salud del Plata', lugar: 'manga', fijo: 1e6, extra: { tipo: 'salud', texto: '' } } }] };
    firmarAcuerdo(g, 'x');
    expect(costoBen(c, 'salud', 3)).toBe(0);
    const caja = c.presupuesto;
    saludParaTodos(g, 3);
    saldarGastos(g);
    expect(c.presupuesto).toBe(caja);
    expect(c.plantel.every((id) => g.players[id].prestamo || g.players[id].beneficios?.salud === 3)).toBe(true);
    const libre = g.players[g.libres[0]];
    expect(trabaBen(g, libre, 'salud', 3)).toBeNull();
    expect(sugerir(g, libre).ben.salud).toBeDefined();
  });

  it('cambio de temporada: se renueva la obra social, los convenios duran dos y las cuentas cierran', () => {
    const g = nueva(5);
    const c = mio(g);
    conConvenio(g, 'mutual', 2);
    g.acuerdos = { ofertas: [{ id: 'x', hasta: 9, sponsor: { nombre: 'Salud del Plata', lugar: 'manga', fijo: 1e6, extra: { tipo: 'salud', texto: '' } } }] };
    firmarAcuerdo(g, 'x');
    saludParaTodos(g, 3);
    terminar(g);
    startNextSeason(g);
    expect(nivelConvenio(c, 'mutual')).toBe(2);
    expect(c.sponsorsChicos).toBeUndefined();
    expect(c.saludGracia).toBe(true);
    expect(costoBen(c, 'salud', 3)).toBe(0);
    const o = g.acuerdos!.ofertas.find((x) => x.renueva)!;
    expect(o.sponsor!.nombre).toBe('Salud del Plata');
    const pagado = c.pagadoFecha;
    // Sin renovar, después de la fecha 3 la paga el club.
    const h = structuredClone(g);
    for (let i = 0; i < 10 && h.round <= 4; i++) { h.sponsorOfertas = h.sponsorOfertas.filter((x) => x.extra?.tipo !== 'salud'); h.acuerdos = { ofertas: [] }; playRound(h); }
    expect(mio(h).saludGracia).toBeUndefined();
    expect(mio(h).pagadoFecha!).toBeGreaterThan(pagado!);
    firmarAcuerdo(g, o.id);
    terminar(g);
    startNextSeason(g);
    expect(nivelConvenio(c, 'mutual')).toBe(0);
    expect(Number.isFinite(c.presupuesto)).toBe(true);
  });

  it('una partida vieja sigue con su sponsor y recibe propuestas', () => {
    const g = nueva(8);
    for (let i = 0; i < 6; i++) playRound(g);
    const c = mio(g);
    const s = structuredClone(c.sponsor);
    delete c.interes; delete c.convenios; delete c.sponsorsChicos; delete g.acuerdos;
    saldarGastos(g);
    const caja = c.presupuesto;
    g.version = 45;
    const m = migrate(JSON.parse(JSON.stringify(g)));
    expect(m.version).toBe(SAVE_VERSION);
    expect(mio(m).sponsor).toEqual(s);
    expect(mio(m).presupuesto).toBe(caja);
    expect(m.acuerdos!.ofertas.length).toBeGreaterThan(0);
  });

  it('si cambiás de club, los acuerdos quedan atrás', () => {
    const g = nueva();
    const viejo = mio(g);
    conConvenio(g, 'clinica', 3);
    switchClub(g, Object.keys(g.clubs).find((k) => k !== g.userClubId)!);
    expect(viejo.convenios).toBeUndefined();
    expect(mio(g).convenios ?? []).toHaveLength(0);
    expect(g.acuerdos).toBeTruthy();
    iniciarAcuerdos(g, new Rng(1));
    expect(cupos(mio(g), 'trabajo')).toBeGreaterThan(0);
  });
});

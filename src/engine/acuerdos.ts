// Más de un sponsor y convenios (Luca): cuanto mejor anda el equipo, más empresas se acercan, y no todo es plata.
import { INST, INST_ESTADIO, costoDiv, enFrase, fechasObra, fechasRestantes, nivelInst, ofertaClinica, ofertaCriminal, ofertaICH, ofertaInmobiliaria, ofertaKampa, saldarGastos, SPONSOR_NOMBRES, baseSponsor } from './club';
import { EFECTO, ICH, ICH_SPONSOR, KAMPA, ichSponsor, nivelConvenio, nivelKampa, textoKampa, INMOBILIARIAS, LAS_INMOBILIARIAS, textoInmobiliaria, type Inmobiliaria, CRIMINAL, nivelCriminal, textoGimnasio, CLINICAS, clinicaSponsor, textoClinica } from './convenios';
import { isDerby } from './extras';
import { addNews } from './game';
import { logMoney } from './market';
import { Rng, clamp } from './rng';
import type { Club, Convenio, ConvenioTipo, Fixture, GameState, InstKey, OfertaAcuerdo, SponsorChico, SponsorDeal } from './types';

// ---------- Interés de las empresas ----------

/** Punto de partida según el tamaño del club: con los resultados sube o baja desde acá. */
export const interesBase = (c: Club) => clamp(c.reputacion - 30, 18, 48);
export const interesEmpresas = (c: Club) => c.interes ?? interesBase(c);
/** De 1 a 5 estrellas. */
export const estrellasInteres = (c: Club) => {
  const v = interesEmpresas(c);
  return v >= 75 ? 5 : v >= 60 ? 4 : v >= 45 ? 3 : v >= 30 ? 2 : 1;
};
/** Con cuánto interés se abre cada lugar. */
export const ABRE_SPONSOR = [0, 30, 50, 70];
export const ABRE_CONVENIO = [0, 40, 60, 75];
const abiertos = (xs: number[], v: number) => xs.filter((x) => v >= x).length;
/** Cuántos sponsors podés tener (contando el principal). */
export const lugaresSponsor = (c: Club) => abiertos(ABRE_SPONSOR, interesEmpresas(c));
export const lugaresConvenio = (c: Club) => abiertos(ABRE_CONVENIO, interesEmpresas(c));

const GANAR = 3;
const PERDER = 2;
function moverInteres(c: Club, gano: boolean | null, clasico: boolean) {
  const v = interesEmpresas(c);
  const d = gano === null ? 0.5 : gano ? GANAR + (clasico ? 2 : 0) : -PERDER;
  // Lo de hace rato se va olvidando: cuenta cómo venís ahora.
  c.interes = Math.round(clamp(v + d + (interesBase(c) - v) * 0.04, 0, 100) * 10) / 10;
}

// ---------- Sponsors chicos ----------

export const LUGARES: { id: SponsorChico['lugar']; nombre: string; parte: number }[] = [
  { id: 'manga', nombre: 'Manga', parte: 0.25 },
  { id: 'short', nombre: 'Short', parte: 0.18 },
  { id: 'cartel', nombre: 'Cartel de la cancha', parte: 0.12 },
];
export const nombreLugar = (id: SponsorChico['lugar']) => LUGARES.find((l) => l.id === id)!.nombre;
const OBRAS_SOCIALES = ['Obra Social Sanarte', 'Salud del Plata', 'Prevenir Salud', 'Obra Social Buen Pulso'];
export const nombreObraSocial = (rng: Rng) => rng.pick(OBRAS_SOCIALES);
export const TEXTO_SALUD = 'Es una obra social: la de todos tus jugadores te sale gratis.';

const lugarLibre = (c: Club) => LUGARES.find((l) => !c.sponsorsChicos?.some((s) => s.lugar === l.id));
const cientos = (x: number) => Math.round(x / 100_000) * 100_000;

/** Regalos de los sponsors chicos: menos plata, pero suman otra cosa. */
function regalo(c: Club, rng: Rng, conSalud: boolean, conICH: boolean, conKampa: boolean, inmob: Inmobiliaria[], conCriminal: boolean, conClinica: boolean): NonNullable<SponsorChico['extra']> {
  const socios = Math.round((c.socios * 0.04) / 10) * 10;
  return rng.pick<NonNullable<SponsorChico['extra']>>([
    ...(conSalud ? [{ tipo: 'salud' as const, texto: TEXTO_SALUD }] : []),
    ...(conKampa ? Array.from({ length: 2 }, () => ({ tipo: 'sano' as const, texto: textoKampa(1) })) : []),
    // Dos veces en la lista: ICH y Kampa se ofrecen más seguido que los demás.
    ...(conICH ? Array.from({ length: 2 }, () => ({ tipo: 'obras' as const, texto: `Es la constructora del club: las obras te salen ${Math.round(ICH_SPONSOR.chico * 100)}% menos y tardan una fecha menos.` })) : []),
    ...inmob.map((k) => ({ tipo: 'deptos' as const, texto: textoInmobiliaria(k, 1) })),
    ...(conCriminal ? [{ tipo: 'gimnasio' as const, texto: textoGimnasio(1) }] : []),
    ...(conClinica ? Array.from({ length: 2 }, () => ({ tipo: 'clinica' as const, texto: textoClinica(1) })) : []),
    { tipo: 'trabajo', monto: 3, texto: 'Da 3 puestos de trabajo para ofrecerles a los jugadores.' },
    { tipo: 'ropa', monto: 6, texto: 'Ropa y botines nuevos para todo el plantel: la moral sube 6.' },
    { tipo: 'hinchada', monto: 8, texto: 'Regala banderas y entradas: la hinchada sube 8.' },
    { tipo: 'socios', monto: socios, texto: `Hace una promo con su marca: se suman ${socios.toLocaleString('es-AR')} socios.` },
  ]);
}

function ofertasSponsor(g: GameState, rng: Rng, renueva?: string): OfertaAcuerdo[] {
  const c = g.clubs[g.userClubId];
  const l = lugarLibre(c);
  if (!l) return [];
  // Si falta menos temporada, pagan menos.
  const resto = Math.max(0.3, fechasRestantes(g) / 18);
  const plata = (f: number) => cientos(baseSponsor(c) * l.parte * resto * f);
  const usados = new Set([c.sponsor?.nombre, ...(c.sponsorsChicos ?? []).map((s) => s.nombre), ...g.sponsorOfertas.map((s) => s.nombre)]);
  const [a, b] = rng.shuffle(SPONSOR_NOMBRES.filter((n) => !usados.has(n)));
  const tieneSalud = c.sponsor?.extra?.tipo === 'salud' || !!c.sponsorsChicos?.some((s) => s.extra?.tipo === 'salud') || g.sponsorOfertas.some((s) => s.extra?.tipo === 'salud');
  const extra = renueva ? { tipo: 'salud' as const, texto: TEXTO_SALUD } : regalo(c, rng, !tieneSalud, !ichSponsor(c) && !usados.has(ICH), !nivelKampa(c) && !usados.has(KAMPA), LAS_INMOBILIARIAS.filter((k) => !usados.has(INMOBILIARIAS[k].nombre)), !nivelCriminal(c) && !usados.has(CRIMINAL), !clinicaSponsor(c) && !g.sponsorOfertas.some((s) => s.extra?.tipo === 'clinica'));
  const nombre = renueva ?? (extra.tipo === 'salud' ? nombreObraSocial(rng) : extra.tipo === 'obras' ? ICH : extra.tipo === 'sano' ? KAMPA : extra.tipo === 'clinica' ? rng.pick(CLINICAS) : extra.tipo === 'gimnasio' ? CRIMINAL : extra.tipo === 'deptos' ? INMOBILIARIAS[LAS_INMOBILIARIAS.find((k) => textoInmobiliaria(k, 1) === extra.texto)!].nombre : b);
  return [
    { sponsor: { nombre: a, lugar: l.id, fijo: plata(1 + rng.next() * 0.1) } },
    { sponsor: { nombre, lugar: l.id, fijo: plata(0.55), extra }, renueva: !!renueva },
  ].map((o) => ({ ...o, id: `ac${g.nextId++}`, hasta: Math.ceil(g.round) + DURA_OFERTA }));
}

// ---------- Convenios ----------

/** Fechas que esperan la respuesta. */
export const DURA_OFERTA = 4;
/** Temporadas que dura un convenio, contando la que está en marcha. */
export const DURA_CONVENIO = 2;

const pct = (x: number) => `${Math.round(x * 100)}%`;
const mill = (n: number) => `$${(n / 1_000_000).toLocaleString('es-AR')} M`;

export const CONVENIOS: Record<ConvenioTipo, { icono: string; nombre: string; empresas: string[]; efecto: (n: number, c: Club) => string }> = {
  clinica: {
    icono: '🏥', nombre: 'Clínica', empresas: ['Clínica Los Aromos', 'Sanatorio del Parque', 'Centro Médico La Loma'],
    efecto: (n) => `Los lesionados vuelven antes (${pct(EFECTO.clinicaCura[n])} de chance por fecha de ganar una) y hay ${pct(EFECTO.clinicaLesion[n])} menos de lesiones.`,
  },
  gimnasio: {
    icono: '🏋️', nombre: 'Gimnasio', empresas: [CRIMINAL],
    efecto: textoGimnasio,
  },
  constructora: {
    icono: '🏗️', nombre: 'Constructora', empresas: [ICH],
    efecto: (n) => `Las obras te salen ${pct(EFECTO.obraDescuento[n])} menos${EFECTO.obraFechas[n] ? ` y tardan ${EFECTO.obraFechas[n]} ${EFECTO.obraFechas[n] === 1 ? 'fecha' : 'fechas'} menos` : ''}.`,
  },
  universidad: {
    icono: '🎓', nombre: 'Universidad', empresas: ['Universidad del Litoral Alto', 'Universidad San Telmo Mártir', 'Universidad de las Sierras'],
    efecto: (n) => `Podés ofrecer una facultad mejor: convence más a los que estudian, suma ${n >= 3 ? 'dos estrellas' : 'una estrella'} y cada beca te cuesta ${pct(EFECTO.beca[n])} menos.`,
  },
  mutual: {
    icono: '🏦', nombre: 'Mutual (ayuda financiera)', empresas: ['Mutual La Unión', 'Cooperativa de Crédito El Ceibo', 'Mutual 12 de Octubre'],
    efecto: (n, c) => `Aporta ${mill(aporteMutual(c, n))} por temporada y el banco te cobra ${Math.round((0.1 - EFECTO.mutualInteres[n]) * 100)}% de interés en vez de 10%.`,
  },
  micros: {
    icono: '🚌', nombre: 'Empresa de micros', empresas: ['Micros El Chasqui', 'Viajes Ruta Larga', 'Micros La Golondrina'],
    efecto: (n) => `Viajan mejor: los gastos de viajes y plantel bajan ${pct(EFECTO.viajes[n])} y todos recuperan ${n} de energía más por fecha.`,
  },
  colegio: {
    icono: '🏫', nombre: 'Colegios', empresas: ['Colegio San Ceferino', 'Instituto Los Robles', 'Colegio Almirante Sur'],
    efecto: (n) => `Arriman más pibes: el ojeador encuentra ${n} más por temporada y la M19 entrena mejor.`,
  },
};
const TIPOS = Object.keys(CONVENIOS) as ConvenioTipo[];
export const aporteMutual = (c: Club, n: number) => cientos(EFECTO.mutual[n] * costoDiv(c));

/** Qué obra puede hacer gratis la constructora. */
function obraPosible(c: Club, tope: number, rng: Rng, antes?: InstKey): InstKey | undefined {
  const xs = ([...INST_ESTADIO, 'casa'] as InstKey[]).filter((k) => nivelInst(c, k) < INST[k].max && !c.obras.some((o) => o.tipo === k) && INST[k].costo(nivelInst(c, k) + 1) <= tope);
  return antes && xs.includes(antes) ? antes : xs.length ? rng.pick(xs) : undefined;
}

const nivelQueOfrecen = (c: Club, rng: Rng) => {
  const v = interesEmpresas(c);
  return Math.min(3, (v >= 70 ? 3 : v >= 45 ? 2 : 1) + (rng.chance(0.2) ? 1 : 0));
};

function ofertaConvenio(g: GameState, rng: Rng, tipo: ConvenioTipo, nivel: number, mejora = false): OfertaAcuerdo {
  const c = g.clubs[g.userClubId];
  const viejo = c.convenios?.find((x) => x.tipo === tipo);
  const convenio: Convenio = { tipo, nombre: viejo?.nombre ?? rng.pick(CONVENIOS[tipo].empresas), nivel, hasta: g.temporada + DURA_CONVENIO - 1 };
  const obra = tipo === 'constructora' ? obraPosible(c, EFECTO.obraGratis[nivel], rng) : undefined;
  return { id: `ac${g.nextId++}`, hasta: Math.ceil(g.round) + DURA_OFERTA, convenio, obra, mejora };
}

/** Lo que dice la oferta, con el regalo de la firma si lo hay. */
export function textoConvenio(c: Club, o: { convenio?: Convenio; obra?: InstKey }): string {
  const x = o.convenio!;
  return `${CONVENIOS[x.tipo].efecto(x.nivel, c)}${o.obra ? ` Al firmar te hacen gratis una obra: ${enFrase(o.obra)}.` : ''}`;
}

// ---------- Cuándo llegan ----------

/** Llegan propuestas si hay lugar. Devuelve cuántas. `siempre` = al arrancar la temporada. */
function buscarOfertas(g: GameState, rng: Rng, siempre: boolean, renueva?: string): number {
  const c = g.clubs[g.userClubId];
  const ac = (g.acuerdos ??= { ofertas: [] });
  const nuevas: OfertaAcuerdo[] = [];
  const chicos = c.sponsorsChicos ?? [];
  if (!ac.ofertas.some((o) => o.sponsor) && (renueva || (chicos.length + 1 < lugaresSponsor(c) && (siempre || rng.chance(0.4))))) nuevas.push(...ofertasSponsor(g, rng, renueva));
  if (!ac.ofertas.some((o) => o.convenio)) {
    const tengo = c.convenios ?? [];
    if (tengo.length < lugaresConvenio(c)) {
      if (siempre || rng.chance(0.4)) {
        const tipos = rng.shuffle(TIPOS.filter((t) => !tengo.some((x) => x.tipo === t))).slice(0, siempre ? 3 : 2);
        nuevas.push(...tipos.map((t) => ofertaConvenio(g, rng, t, nivelQueOfrecen(c, rng))));
      }
    } else if (rng.chance(0.25)) {
      // Con el equipo mejor que cuando firmaste, te mejoran uno de los que tenés (menos los que dan algo al firmar).
      const n = Math.min(3, interesEmpresas(c) >= 70 ? 3 : interesEmpresas(c) >= 45 ? 2 : 1);
      const x = tengo.find((y) => y.nivel < n && y.tipo !== 'constructora' && y.tipo !== 'mutual');
      if (x) nuevas.push(ofertaConvenio(g, rng, x.tipo, x.nivel + 1, true));
    }
  }
  ac.ofertas.push(...nuevas);
  if (nuevas.length) ac.vista = siempre;
  return nuevas.length;
}

/** Después de cada partido oficial tuyo: el interés sube o baja, y pueden llegar propuestas. */
export function acuerdosTrasPartido(g: GameState, f: Fixture, ganador: string | null, rng: Rng) {
  if (!f.result || f.comp === 'AMISTOSO') return;
  const c = g.clubs[g.userClubId];
  const antes = [lugaresSponsor(c), lugaresConvenio(c)];
  moverInteres(c, ganador === null ? null : ganador === c.id, isDerby(g.clubs[f.home], g.clubs[f.away]));
  const ac = (g.acuerdos ??= { ofertas: [] });
  ac.ofertas = ac.ofertas.filter((o) => o.hasta >= g.round + 1);
  if (g.phase !== 'regular') return;
  const tope = (ac.avisado ??= [antes[0], antes[1]]);
  const s = lugaresSponsor(c);
  const v = lugaresConvenio(c);
  if (s > tope[0] || v > tope[1]) {
    const que = [s > tope[0] ? `hasta ${s} sponsors` : '', v > tope[1] ? `hasta ${v} ${v === 1 ? 'convenio' : 'convenios'}` : ''].filter(Boolean).join(' y ');
    addNews(g, '📈 Más empresas miran al club', `El equipo viene bien y se nota: ahora podés tener ${que}.`);
    ac.avisado = [Math.max(s, tope[0]), Math.max(v, tope[1])];
  }
  if (buscarOfertas(g, rng, false)) addNews(g, '📝 Propuestas para el club', 'Hay empresas que quieren trabajar con vos. Miralas en Club > Sponsors.');
}

/** Partida nueva, club nuevo o partida vieja: arranca según cómo le fue al club en esta temporada. */
export function iniciarAcuerdos(g: GameState, rng: Rng) {
  const c = g.clubs[g.userClubId];
  c.interes = interesBase(c);
  for (const f of g.fixtures) {
    if (!f.result || f.comp === 'AMISTOSO' || (f.home !== c.id && f.away !== c.id)) continue;
    const d = (f.result.ptsH - f.result.ptsA) * (f.home === c.id ? 1 : -1);
    moverInteres(c, d === 0 ? null : d > 0, isDerby(g.clubs[f.home], g.clubs[f.away]));
  }
  g.acuerdos = { ofertas: [], avisado: [lugaresSponsor(c), lugaresConvenio(c)] };
  if (g.phase === 'regular') buscarOfertas(g, rng, true);
}

/** Partidas ya empezadas: ICH se presenta ahora, de sponsor si todavía no elegiste o con un convenio si tenés lugar. */
export function presentarICH(g: GameState, rng: Rng) {
  const c = g.clubs[g.userClubId];
  if (g.phase !== 'regular' || g.career?.despedido) return;
  if (g.sponsorOfertas.length) {
    if (!g.sponsorOfertas.some((o) => o.nombre === ICH)) g.sponsorOfertas.push(ofertaICH(c, baseSponsor(c), rng));
    return;
  }
  const ac = (g.acuerdos ??= { ofertas: [] });
  if (nivelConvenio(c, 'constructora') || (c.convenios?.length ?? 0) >= lugaresConvenio(c)) return;
  ac.ofertas = ac.ofertas.filter((o) => o.convenio?.tipo !== 'constructora');
  ac.ofertas.push(ofertaConvenio(g, rng, 'constructora', nivelQueOfrecen(c, rng)));
  ac.vista = false;
}

/** Partidas ya empezadas: Kampa se ofrece ahora, de principal si todavía no elegiste o en el próximo lugar libre de la camiseta. */
export function presentarKampa(g: GameState, rng: Rng) {
  const c = g.clubs[g.userClubId];
  if (g.phase !== 'regular' || g.career?.despedido) return;
  if (g.sponsorOfertas.length) {
    if (!g.sponsorOfertas.some((o) => o.nombre === KAMPA)) g.sponsorOfertas.push(ofertaKampa(baseSponsor(c)));
    return;
  }
  if ((c.sponsorsChicos?.length ?? 0) + 1 >= lugaresSponsor(c)) return;
  const ac = (g.acuerdos ??= { ofertas: [] });
  if (!ac.ofertas.some((o) => o.sponsor)) ac.ofertas.push(...ofertasSponsor(g, rng));
  const o = ac.ofertas.find((x) => x.sponsor?.extra && !x.renueva);
  if (!o) return;
  o.sponsor = { ...o.sponsor!, nombre: KAMPA, extra: { tipo: 'sano', texto: textoKampa(1) } };
  ac.vista = false;
}

type Regalo = NonNullable<SponsorChico['extra']>;
/** Partidas ya empezadas: las dos inmobiliarias y Criminal se ofrecen ahora. */
export function presentarNuevos(g: GameState, rng: Rng) {
  const base = baseSponsor(g.clubs[g.userClubId]);
  ofrecerAhora(g, rng, [...LAS_INMOBILIARIAS.map((k) => ofertaInmobiliaria(k, base)), ofertaCriminal(base)], [
    ...LAS_INMOBILIARIAS.map((k): [string, Regalo] => [INMOBILIARIAS[k].nombre, { tipo: 'deptos', texto: textoInmobiliaria(k, 1) }]),
    [CRIMINAL, { tipo: 'gimnasio', texto: textoGimnasio(1) }],
  ]);
}
/** Partidas ya empezadas: una clínica u hospital se ofrece ahora. */
export function presentarClinica(g: GameState, rng: Rng) {
  const nombre = rng.pick(CLINICAS);
  ofrecerAhora(g, rng, [ofertaClinica(nombre, baseSponsor(g.clubs[g.userClubId]))], [[nombre, { tipo: 'clinica', texto: textoClinica(1) }]]);
}
/** Suma empresas con la temporada empezada, sin sacar las propuestas que ya tenías: de principal si todavía no elegiste, o de sponsor chico si hay lugar. */
function ofrecerAhora(g: GameState, rng: Rng, principales: SponsorDeal[], nuevos: [string, Regalo][]) {
  const c = g.clubs[g.userClubId];
  if (g.phase !== 'regular' || g.career?.despedido) return;
  if (g.sponsorOfertas.length) {
    g.sponsorOfertas.push(...principales);
    return;
  }
  if ((c.sponsorsChicos?.length ?? 0) + 1 >= lugaresSponsor(c)) return;
  const ac = (g.acuerdos ??= { ofertas: [] });
  if (!ac.ofertas.some((o) => o.sponsor)) ac.ofertas.push(...ofertasSponsor(g, rng));
  const plata = ac.ofertas.find((o) => o.sponsor && !o.sponsor.extra);
  if (!plata) return;
  for (const [nombre, extra] of nuevos) {
    if (ac.ofertas.some((o) => o.sponsor?.nombre === nombre || (extra.tipo === 'clinica' && o.sponsor?.extra?.tipo === 'clinica'))) continue;
    ac.ofertas.push({ id: `ac${g.nextId++}`, hasta: plata.hasta, sponsor: { nombre, lugar: plata.sponsor!.lugar, fijo: cientos(plata.sponsor!.fijo * 0.55), extra } });
  }
  ac.vista = false;
}

/** El club que dejás: las empresas ya no tratan con vos. */
export function dejarAcuerdos(g: GameState, c: Club) {
  delete c.sponsorsChicos;
  delete c.convenios;
  delete c.saludGracia;
  delete g.acuerdos;
}

/** Cambio de temporada: se van los sponsors chicos, se vencen convenios y llegan propuestas nuevas. Va antes de cobrar el año. */
export function nuevaTemporadaAcuerdos(g: GameState, rng: Rng, bonus: number, eraObraSocial: string | undefined): string {
  const c = g.clubs[g.userClubId];
  const v = interesEmpresas(c);
  c.interes = Math.round(clamp(v + (interesBase(c) - v) * 0.4 + bonus, 0, 100));
  const chica = c.sponsorsChicos?.find((s) => s.extra?.tipo === 'salud')?.nombre;
  delete c.sponsorsChicos;
  // La obra social sigue cubriendo unas fechas, para dar tiempo a renovarla sin que te la cobren.
  c.saludGracia = !!(chica || eraObraSocial);
  const vencidos = (c.convenios ?? []).filter((x) => x.hasta < g.temporada);
  c.convenios = (c.convenios ?? []).filter((x) => x.hasta >= g.temporada);
  const m = nivelConvenio(c, 'mutual');
  if (m) {
    c.presupuesto += aporteMutual(c, m);
    logMoney(g, `Aporte de ${c.convenios.find((x) => x.tipo === 'mutual')!.nombre}`, aporteMutual(c, m));
  }
  g.acuerdos = { ofertas: [], avisado: [lugaresSponsor(c), lugaresConvenio(c)] };
  buscarOfertas(g, rng, true, chica);
  return vencidos.length ? `Se terminaron los convenios con ${vencidos.map((x) => x.nombre).join(', ')}.` : '';
}

/** Hasta qué fecha sigue gratis la obra social si el sponsor era una y todavía no firmaste otra. */
export const GRACIA_SALUD = 3;
export function vencerGracia(g: GameState) {
  const c = g.clubs[g.userClubId];
  if (!c.saludGracia || g.round <= GRACIA_SALUD) return;
  delete c.saludGracia;
}

// ---------- Firmar ----------

export function firmarAcuerdo(g: GameState, id: string): string {
  const ac = g.acuerdos;
  const o = ac?.ofertas.find((x) => x.id === id);
  if (!ac || !o) throw new Error('Esa propuesta ya no está.');
  const c = g.clubs[g.userClubId];
  let msg = '';
  if (o.sponsor) {
    const s = o.sponsor;
    if (c.sponsorsChicos?.some((x) => x.lugar === s.lugar)) throw new Error('Ese lugar ya está ocupado.');
    c.sponsorsChicos = [...(c.sponsorsChicos ?? []), s];
    c.presupuesto += s.fijo;
    logMoney(g, `Sponsor (${nombreLugar(s.lugar).toLowerCase()}): ${s.nombre}`, s.fijo);
    const x = s.extra;
    if (x?.tipo === 'ropa') for (const pid of c.plantel) g.players[pid].moral = clamp(g.players[pid].moral + x.monto!, 0, 100);
    if (x?.tipo === 'hinchada') c.hinchada = clamp((c.hinchada ?? 60) + x.monto!, 0, 100);
    if (x?.tipo === 'socios') c.socios += x.monto!;
    ac.ofertas = ac.ofertas.filter((y) => !y.sponsor);
    msg = `Firmaste con ${s.nombre}.${x ? ` ${x.texto}` : ''}`;
  } else {
    const x = o.convenio!;
    if (!o.mejora && (c.convenios?.length ?? 0) >= LIMITE_CONVENIOS) throw new Error('No hay lugar para otro convenio.');
    c.convenios = [...(c.convenios ?? []).filter((y) => y.tipo !== x.tipo), x];
    ac.ofertas = ac.ofertas.filter((y) => !y.convenio);
    msg = `Firmaste con ${x.nombre}.`;
    if (x.tipo === 'mutual') {
      c.presupuesto += aporteMutual(c, x.nivel);
      logMoney(g, `Aporte de ${x.nombre}`, aporteMutual(c, x.nivel));
    }
    if (o.obra) {
      const k = obraPosible(c, EFECTO.obraGratis[x.nivel], new Rng(g.rng || 1), o.obra);
      if (k) {
        const fechas = fechasObra(c, k);
        c.obras.push({ tipo: k, fechas, total: fechas });
        msg += ` Arrancó la obra de ${enFrase(k)}, y la pagan ellos.`;
      }
    }
  }
  // Lo que se abarata (becas, viajes, obra social) se devuelve en el momento.
  saldarGastos(g);
  return msg;
}
const LIMITE_CONVENIOS = ABRE_CONVENIO.length;

/** Le decís que no a las de un tipo: pueden llegar otras más adelante. */
export function rechazarAcuerdos(g: GameState, que: 'sponsor' | 'convenio') {
  if (g.acuerdos) g.acuerdos.ofertas = g.acuerdos.ofertas.filter((o) => !o[que]);
}

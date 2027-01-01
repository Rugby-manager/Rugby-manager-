import { isDerby } from './extras';
import { artDiv, bajo, categoria, esRegional, fechaTorneo, hayRegional, subio } from './regional';
import { Rng, clamp } from './rng';
import { saldarGastos, sponsorOffers } from './club';
import { tercerPendiente } from './tercer';
import { DIV_NAME, addNews, divisionClubs, isLeague, matchWinner, tablaDe } from './game';
import type { Club, DivId, Fixture, GameState, SeasonRecord } from './types';
import { logMoney } from './market';
import { ajusteObjetivo, cierreDirectiva, directivaDe, factorConfianza } from './elecciones';

export type ObjetivoTipo = 'campeon' | 'playoffs' | 'mitad' | 'salvarse' | 'ascenso' | 'promocion' | 'tranquila';

export interface Objetivo {
  tipo: ObjetivoTipo;
  /** Puesto máximo en la tabla para cumplirlo (en "campeon" y "ascenso" se mira el título). */
  puesto: number;
  texto: string;
}

export interface Offer {
  clubId: string;
  texto: string;
}

export interface CareerSeason {
  temporada: number;
  clubId: string;
  division: DivId;
  puesto: number;
  objetivo: string;
  cumplido: boolean;
  logro?: string;
  despedido?: boolean;
  /** Te fuiste a otro club a mitad de temporada. */
  seFue?: boolean;
}

/** Un club te quiere como entrenador en medio de la temporada. */
export interface Propuesta {
  clubId: string;
  /** Fecha en que llegó. */
  fecha: number;
  /** Dijiste que lo ibas a pensar: no salta más la ventana, queda el aviso en Inicio. */
  vista?: boolean;
  /** Tocaste aceptar y falta confirmar. */
  confirmar?: boolean;
}

export interface Career {
  prestigio: number; // 0-100
  confianza: number; // 0-100, la de la comisión directiva
  objetivo: Objetivo;
  historial: CareerSeason[];
  ofertas: Offer[];
  despedido: boolean;
  /** Clubes que te quieren ahora, con la temporada en marcha. */
  propuestas?: Propuesta[];
  /** Fecha de la última propuesta de esta temporada. */
  ultimaPropuesta?: number;
  /** Clubes que ya te llamaron esta temporada: no insisten. */
  llamaron?: string[];
  /** Clubes que dejaste esta temporada: no te vuelven a llamar hasta la próxima. */
  dejados?: string[];
  /** Veredicto de la directiva al terminar la temporada. */
  veredicto?: string;
}

export const PRESTIGIO_INICIAL = 5;

export function prestigioTexto(p: number) {
  if (p < 15) return 'Desconocido';
  if (p < 30) return 'Prometedor';
  if (p < 45) return 'Respetado';
  if (p < 60) return 'Reconocido';
  if (p < 75) return 'Prestigioso';
  return 'Leyenda';
}

/** El club más grande que te puede llamar según tu prestigio. */
export const repMax = (prestigio: number) => 58 + prestigio * 0.24;

function repRank(g: GameState, club: Club) {
  const peers = divisionClubs(g, club.division).sort((a, b) => b.reputacion - a.reputacion);
  return peers.indexOf(club) + 1;
}

export function makeObjective(g: GameState, club: Club): Objetivo {
  // La comisión exitista pide más; la paciente, menos.
  if (esRegional(club.division)) return objetivoRegional(g, club);
  const n = Math.max(10, divisionClubs(g, club.division).length);
  const r = clamp(repRank(g, club) + ajusteObjetivo(g, club.id), 1, n);
  const mitad = Math.round(n / 2);
  const arribaDe = Math.round(n * 0.7);
  if (club.division === 'A') {
    if (r <= 2) return { tipo: 'campeon', puesto: 1, texto: 'Salir campeón del Top 14' };
    if (r <= mitad) return { tipo: 'playoffs', puesto: 4, texto: 'Meterse en los playoffs (los 4 primeros)' };
    if (r <= arribaDe) return { tipo: 'mitad', puesto: mitad, texto: `Terminar en la mitad de arriba (${mitad}.º o mejor)` };
    return { tipo: 'salvarse', puesto: n - 4, texto: `Salvarse: evitar el descenso y el repechaje (${n - 4}.º o mejor)` };
  }
  const arriba = club.division === 'B' ? 'el Top 14' : 'la Primera B';
  if (r <= 2) return { tipo: 'ascenso', puesto: 2, texto: `Ascender a ${arriba}`.replace('a el', 'al') };
  if (r <= mitad) return { tipo: 'promocion', puesto: 4, texto: 'Pelear el ascenso: terminar 4.º o mejor (repechaje)' };
  if (r <= arribaDe) return { tipo: 'mitad', puesto: mitad, texto: `Terminar en la mitad de arriba (${mitad}.º o mejor)` };
  return { tipo: 'tranquila', puesto: club.division === 'B' ? n - 4 : n - 2, texto: club.division === 'B' ? `Una temporada tranquila: evitar el descenso y el repechaje (${n - 4}.º o mejor)` : `Una temporada tranquila (${n - 2}.º o mejor)` };
}

/** Regional Pampeano: 8 clubes, los 4 primeros del A van a semis y los 2 últimos juegan la reubicación con los 2 primeros del B. */
function objetivoRegional(g: GameState, club: Club): Objetivo {
  const r = clamp(repRank(g, club) + ajusteObjetivo(g, club.id), 1, 8);
  if (club.division === 'P') {
    if (r <= 2) return { tipo: 'campeon', puesto: 1, texto: 'Salir campeón del Regional Pampeano' };
    if (r <= 5) return { tipo: 'playoffs', puesto: 4, texto: 'Meterse en las semifinales (los 4 primeros)' };
    return { tipo: 'salvarse', puesto: 6, texto: 'Salvarse: evitar la reubicación (6.º o mejor)' };
  }
  if (r <= 3) return { tipo: 'promocion', puesto: 2, texto: 'Pelear el ascenso: terminar 1.º o 2.º y jugar la reubicación' };
  if (r <= 5) return { tipo: 'mitad', puesto: 4, texto: 'Terminar en la mitad de arriba (4.º o mejor)' };
  return { tipo: 'tranquila', puesto: 6, texto: 'Una temporada tranquila (6.º o mejor)' };
}

export function newCareer(g: GameState): Career {
  return {
    prestigio: PRESTIGIO_INICIAL,
    confianza: 60,
    objetivo: makeObjective(g, g.clubs[g.userClubId]),
    historial: [],
    ofertas: [],
    despedido: false,
  };
}

/** Los 3 clubes más chicos de la última categoría: los únicos que llaman a un desconocido. */
export function firstOffers(g: GameState): string[] {
  const ultima = divisionClubs(g, 'C').length ? 'C' : 'B';
  return divisionClubs(g, ultima)
    .sort((a, b) => a.reputacion - b.reputacion)
    .slice(0, 3)
    .map((c) => c.id);
}

const isCareer = (g: GameState) => g.modo === 'carrera' && !!g.career;

/** Después de cada partido la directiva ajusta su confianza. */
export function afterUserMatch(g: GameState, f: Fixture, rng: Rng) {
  if (!g.career) return;
  const c = g.career;
  const antes = c.confianza;
  const me = g.userClubId;
  const rival = g.clubs[f.home === me ? f.away : f.home];
  const diff = rival.reputacion - g.clubs[me].reputacion; // >0: el rival es más grande
  const w = matchWinner(f);
  // Perder con uno más grande se perdona; perder con uno más chico, no.
  if (w === me) c.confianza += diff > 3 ? 5 : diff < -3 ? 2 : 3;
  else if (w === null) c.confianza += diff > 0 ? 1 : -1;
  else c.confianza -= diff > 3 ? 1 : diff < -3 ? 6 : 3;
  // El clásico vale doble para la comisión directiva.
  if (isDerby(g.clubs[me], rival) && w !== null) c.confianza += w === me ? 3 : -3;
  // Cómo va en la tabla contra lo que se pidió.
  if (isLeague(f.comp) && f.comp !== 'CLA') {
    const t = tablaDe(g, g.clubs[me]);
    const pos = t.findIndex((r) => r.clubId === me) + 1;
    if (fechaTorneo(f) >= (esRegional(f.comp) ? 4 : 6)) {
      if (pos > c.objetivo.puesto + 2) c.confianza -= 2;
      else if (pos <= c.objetivo.puesto) c.confianza += 1;
    }
  }
  // Una comisión exitista se mueve más con cada resultado; una paciente, menos.
  c.confianza = antes + (c.confianza - antes) * factorConfianza(g);
  c.confianza = clamp(Math.round(c.confianza), 0, 100);
  const limite = g.directiva?.clubId === me && g.directiva.estilo === 'paciente' ? 4 : 8;
  if (isCareer(g) && !c.despedido && c.confianza <= limite && g.round <= (g.fechas ?? 18) - 2) {
    fire(g, rng, 'La comisión directiva perdió la paciencia con los malos resultados y decidió echarte.');
  }
}

function fire(g: GameState, rng: Rng, motivo: string) {
  const c = g.career!;
  const club = g.clubs[g.userClubId];
  c.despedido = true;
  c.prestigio = clamp(c.prestigio - 6, 0, 100);
  c.veredicto = motivo;
  c.historial.push({
    temporada: g.temporada,
    clubId: club.id,
    division: club.division,
    puesto: tablaDe(g, club).findIndex((r) => r.clubId === club.id) + 1,
    objetivo: c.objetivo.texto,
    cumplido: false,
    despedido: true,
  });
  c.propuestas = [];
  c.dejados = [...(c.dejados ?? []), club.id];
  c.ofertas = makeOffers(g, rng, { fired: true });
  addNews(g, 'Te echaron', `${club.nombre} despidió a ${g.manager}. ${motivo}`);
}

/** Hasta qué tamaño de club te puede llamar: por tu prestigio, o por el lugar que ya ocupás. */
const techo = (g: GameState) => {
  const p = g.career!.prestigio;
  return Math.max(repMax(p), g.clubs[g.userClubId].reputacion + 2 + p / 25);
};

/** Cuántas fechas esperan tu respuesta. */
export const PROPUESTA_FECHAS = 3;
const PRIMERA_FECHA = 4;

export function propuestasVigentes(g: GameState): Propuesta[] {
  if (g.phase !== 'regular' || !g.career || g.career.despedido) return [];
  return (g.career.propuestas ?? []).filter((o) => g.clubs[o.clubId] && o.clubId !== g.userClubId && g.round - o.fecha <= PROPUESTA_FECHAS);
}

/** Después de cada fecha de la liga, otro club te puede querer como entrenador (en los dos modos). Si andás bien, llaman más. */
export function generarPropuesta(g: GameState, rng: Rng): Propuesta | null {
  const c = g.career;
  if (!c || c.despedido || g.phase !== 'regular') return null;
  c.propuestas = propuestasVigentes(g);
  const F = g.fechas ?? 18;
  // Tiene que quedar torneo para jugar, y llega de a una.
  if (!Number.isInteger(g.round) || g.round < PRIMERA_FECHA || g.round > F - 5 || c.propuestas.length) return null;
  if (c.ultimaPropuesta != null && g.round - c.ultimaPropuesta < PROPUESTA_FECHAS + 2) return null;
  const yo = g.clubs[g.userClubId];
  const pos = tablaDe(g, yo).findIndex((r) => r.clubId === yo.id) + 1;
  const bien = pos <= c.objetivo.puesto;
  const mal = pos > c.objetivo.puesto + 3;
  // La primera del año llega casi seguro si andás bien; las otras, cada tanto.
  if (!rng.chance((c.ultimaPropuesta == null ? 0.3 : 0.15) * (bien ? 1 : mal ? 0.25 : 0.6))) return null;
  const max = techo(g) - (mal ? 4 : 0);
  const pool = Object.values(g.clubs).filter((x) => x.id !== yo.id && x.division !== 'X' && (!esRegional(x.division) || hayRegional(g)) && !c.dejados?.includes(x.id) && !c.llamaron?.includes(x.id) && x.reputacion <= max && x.reputacion >= yo.reputacion - 5);
  if (!pool.length) return null;
  // Tientan más los clubes grandes.
  const club = rng.weighted(pool, pool.map((x) => (bien ? 1.3 : 1.1) ** (x.reputacion - yo.reputacion)));
  const o: Propuesta = { clubId: club.id, fecha: g.round };
  c.propuestas.push(o);
  c.ultimaPropuesta = g.round;
  c.llamaron = [...(c.llamaron ?? []), club.id];
  addNews(g, '🤝 Te quieren como entrenador', `${club.nombre} (${DIV_NAME[club.division]}) quiere que dirijas a su equipo. Tenés ${PROPUESTA_FECHAS} fechas para contestar.`);
  return o;
}

export function rechazarPropuesta(g: GameState, clubId: string): string {
  const c = g.career!;
  c.propuestas = (c.propuestas ?? []).filter((o) => o.clubId !== clubId);
  c.confianza = clamp(c.confianza + 3, 0, 100);
  return `Le dijiste que no a ${g.clubs[clubId].nombre} y te quedás en ${g.clubs[g.userClubId].nombre}. La comisión directiva lo valora (+3 de confianza).`;
}

/** Aceptás: dejás tu club y seguís la temporada en el nuevo, desde la misma fecha. */
export function aceptarPropuesta(g: GameState, clubId: string): string {
  if (!propuestasVigentes(g).some((o) => o.clubId === clubId)) throw new Error('Esa propuesta ya no está.');
  const c = g.career!;
  const viejo = g.clubs[g.userClubId];
  c.historial.push({
    temporada: g.temporada,
    clubId: viejo.id,
    division: viejo.division,
    puesto: tablaDe(g, viejo).findIndex((r) => r.clubId === viejo.id) + 1,
    objetivo: c.objetivo.texto,
    cumplido: false,
    seFue: true,
  });
  c.dejados = [...(c.dejados ?? []), viejo.id];
  switchClub(g, clubId);
  return `¡Sos el nuevo entrenador de ${g.clubs[clubId].nombre}! Objetivo: ${c.objetivo.texto.toLowerCase()}.`;
}

/** Clubes que te ofrecen trabajo. */
export function makeOffers(g: GameState, rng: Rng, opts: { fired: boolean; good?: boolean }): Offer[] {
  const c = g.career!;
  const current = g.clubs[g.userClubId];
  const max = opts.fired ? repMax(c.prestigio) : techo(g);
  let pool = Object.values(g.clubs).filter((x) => x.id !== current.id && !c.dejados?.includes(x.id) && x.division !== 'X' && x.reputacion <= max);
  if (!opts.fired) pool = pool.filter((x) => x.reputacion >= current.reputacion - 1);
  else pool = pool.filter((x) => x.reputacion <= Math.max(current.reputacion + 1, 60));
  if (!pool.length && opts.fired) pool = Object.values(g.clubs).filter((x) => x.id !== current.id && x.division !== 'X').sort((a, b) => a.reputacion - b.reputacion).slice(0, 3);
  rng.shuffle(pool);
  pool.sort((a, b) => b.reputacion - a.reputacion);
  let n = opts.fired ? 2 + (rng.chance(0.4) ? 1 : 0) : opts.good ? rng.int(1, 3) : rng.chance(0.35) ? 1 : 0;
  n = Math.min(n, pool.length);
  // Mezcla un poco para que no siempre sean los mismos.
  const picked = rng.shuffle(pool.slice(0, n + 2)).slice(0, n);
  return picked.map((x) => ({
    clubId: x.id,
    texto:
      x.division !== current.division && (esRegional(x.division) || esRegional(current.division))
        ? `${x.nombre} te ofrece dirigir en ${artDiv(x.division)} ${DIV_NAME[x.division]}.`
        : x.division !== current.division
        ? x.division < current.division
          ? `${x.nombre} te quiere para dar el salto a ${DIV_NAME[x.division]}.`
          : `${x.nombre}, de ${DIV_NAME[x.division]}, te ofrece un proyecto para volver a empezar.`
        : `${x.nombre} te ofrece dirigir al equipo la próxima temporada.`,
  }));
}

/** Al terminar la temporada: veredicto de la directiva, prestigio y ofertas. */
export function closeCareerSeason(g: GameState, rec: SeasonRecord, rng: Rng) {
  if (!g.career) return;
  const c = g.career;
  if (c.despedido) return;
  const me = g.userClubId;
  const club = g.clubs[me];
  const puesto = rec.posicionUsuario.puesto;
  const o = c.objetivo;
  const campeon = rec.campeonA === me || rec.campeonP === me;
  const asciende = subio(rec, me);
  const desciende = bajo(rec, me);
  let cumplido: boolean;
  if (o.tipo === 'campeon') cumplido = campeon;
  else if (o.tipo === 'ascenso') cumplido = asciende;
  else cumplido = puesto <= o.puesto && !desciende;

  let logro: string | undefined;
  let dp = cumplido ? 8 : -8;
  if (rec.campeonP === me) {
    dp += 16;
    logro = `Campeón del Regional Pampeano A ${g.temporada}`;
  } else if (rec.subcampeonP === me) {
    dp += 6;
    logro = `Subcampeón del Regional Pampeano A ${g.temporada}`;
  } else if (campeon) {
    dp += 25;
    logro = `Campeón del Top 14 ${g.temporada}`;
  } else if (rec.subcampeonA === me) {
    dp += 10;
    logro = `Subcampeón del Top 14 ${g.temporada}`;
  } else if (rec.campeonB === me) {
    dp += 15;
    logro = `Campeón de Primera B ${g.temporada}`;
  } else if (rec.campeonC === me) {
    dp += 12;
    logro = `Campeón de Primera C ${g.temporada}`;
  } else if (rec.campeonQ === me) {
    dp += asciende ? 14 : 8;
    logro = `Campeón del Regional Pampeano B ${g.temporada}`;
  } else if (asciende) {
    dp += 12;
    logro = `Ascenso ${g.temporada}`;
  }
  if (desciende) dp -= 12;
  if (club.division === 'A' && puesto <= 4 && !campeon) dp += 4;
  if (rec.campeonCopa === me) {
    dp += 6;
    logro = logro ? `${logro} y Copa del Ñandubay` : `Campeón de la Copa del Ñandubay ${g.temporada}`;
  }
  c.prestigio = clamp(c.prestigio + dp, 0, 100);
  c.confianza = clamp(c.confianza + (cumplido ? 20 : -25), 0, 100);
  c.historial.push({ temporada: g.temporada, clubId: me, division: rec.posicionUsuario.division, puesto, objetivo: o.texto, cumplido, logro });
  // Lo que pedía de más la comisión, y las elecciones si tocan este año.
  const dir = cierreDirectiva(g, cumplido, rng);
  for (const t of dir.texto) addNews(g, '🗳 Comisión directiva', t);

  if (g.modo === 'carrera' && ((!cumplido && (c.confianza < 35 || desciende)) || dir.echar)) {
    c.despedido = true;
    c.historial[c.historial.length - 1].despedido = true;
    c.veredicto = dir.echar ?? `No cumpliste el objetivo (${o.texto.toLowerCase()}). La comisión directiva decidió no renovarte.`;
    c.ofertas = makeOffers(g, rng, { fired: true });
    addNews(g, 'No te renuevan', `${club.nombre} no sigue con ${g.manager}. ${c.veredicto}`);
  } else {
    c.veredicto = cumplido
      ? campeon || asciende
        ? '¡La comisión directiva está feliz! Cumpliste de sobra.'
        : 'Objetivo cumplido. La comisión directiva confía en vos.'
      : 'No cumpliste el objetivo, pero la comisión directiva te da otra oportunidad. Ojo el año que viene.';
    c.ofertas = makeOffers(g, rng, { fired: false, good: cumplido });
    if (c.ofertas.length) addNews(g, 'Te llegaron ofertas', `${c.ofertas.map((x) => g.clubs[x.clubId].nombre).join(', ')} ${c.ofertas.length > 1 ? 'quieren' : 'quiere'} que dirijas a su equipo.`);
  }
}

/** Lo mínimo que hay en caja cuando agarrás un club. */
const CAJA_MINIMA: Partial<Record<DivId, number>> = { A: 25_000_000, B: 18_000_000, C: 12_000_000, X: 12_000_000 };

/** Cambiás de club (por una oferta). */
export function switchClub(g: GameState, clubId: string) {
  const c = g.career!;
  const old = g.clubs[g.userClubId];
  old.entrenamiento = { foco: 'auto', intensidad: 'normal' };
  for (const id of old.plantel) g.players[id].entreno = null;
  delete old.hinchada;
  // Luca: la estrella de la ayuda inicial es del club. Si te vas, se queda ahí como un jugador más.
  for (const id of old.plantel) {
    const p = g.players[id];
    if (!p?.estrella) continue;
    p.estrella = false;
    addNews(g, 'Tu figura se queda', `${p.nombre} ${p.apellido} sigue en ${old.nombre}: la estrella es del club.`);
  }
  // Los asuntos pendientes quedan en el club viejo.
  old.pagadoFecha = undefined;
  old.cuentaAnual = undefined;
  g.ofertas = [];
  g.vestuario = null;
  if (g.vida) g.vida.evento = null;
  g.promesas = [];
  g.userClubId = clubId;
  g.clubs[clubId].hinchada ??= 55;
  g.caja = [];
  g.ultimasMejoras = [];
  c.despedido = false;
  c.ofertas = [];
  c.propuestas = [];
  c.veredicto = undefined;
  c.confianza = 55;
  directivaDe(g);
  c.objetivo = makeObjective(g, g.clubs[clubId]);
  const nuevo = g.clubs[clubId];
  if (!nuevo.sponsor) {
    const rng = new Rng(g.rng);
    g.sponsorOfertas = sponsorOffers(nuevo.reputacion, rng, nuevo);
    g.rng = rng.s;
  } else g.sponsorOfertas = [];
  // El último partido de tu club nuevo no lo dirigiste vos: ese tercer tiempo ya pasó.
  const tercer = tercerPendiente(g);
  if (tercer) g.tercerTiempo = { fixtureId: tercer.id };
  if (g.phase !== 'fin') {
    // Se arma el presupuesto de lo que queda del año, y nadie arranca sin plata.
    nuevo.pagadoFecha = undefined;
    saldarGastos(g);
    const piso = CAJA_MINIMA[categoria(nuevo.division)] ?? 12_000_000;
    if (nuevo.presupuesto < piso) {
      logMoney(g, 'Aporte de la comisión directiva para arrancar', piso - nuevo.presupuesto);
      nuevo.presupuesto = piso;
    }
  }
  addNews(g, `Nuevo club: ${g.clubs[clubId].nombre}`, `${g.manager} es el nuevo entrenador de ${g.clubs[clubId].nombre}. Objetivo: ${c.objetivo.texto.toLowerCase()}.`);
}

/** Al empezar la temporada, la directiva pone el objetivo nuevo. */
export function startCareerSeason(g: GameState) {
  if (!g.career) return;
  const c = g.career;
  c.ofertas = [];
  c.propuestas = [];
  c.ultimaPropuesta = undefined;
  c.dejados = [];
  c.llamaron = [];
  c.veredicto = undefined;
  const d = directivaDe(g);
  d.cajaInicio = g.clubs[g.userClubId].presupuesto;
  c.objetivo = makeObjective(g, g.clubs[g.userClubId]);
  c.confianza = clamp(Math.max(c.confianza, 45), 0, 100);
  addNews(g, 'La directiva te marca el objetivo', `Para esta temporada en ${DIV_NAME[g.clubs[g.userClubId].division]}: ${c.objetivo.texto.toLowerCase()}.`);
}

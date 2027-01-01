import { categoria } from './regional';
import { isDerby } from './extras';
import { AHORRO_COMIDAS, COCINA, EFECTO, ICH, ICH_SPONSOR, KAMPA, ahorroFechas, comidaGratis, descuentoObras, nivelConvenio, textoKampa, INMOBILIARIAS, LAS_INMOBILIARIAS, textoInmobiliaria, type Inmobiliaria, CRIMINAL, textoGimnasio, CLINICAS, CLINICA_PAGA, EQUIPO_MEDICO, clinicaSponsor, textoClinica } from './convenios';
import { TEXTO_SALUD, nombreObraSocial } from './acuerdos';
import { PRESTIGIO_VIEJOS, factorSponsor, moverPrestigio, sociosPrestigio } from './prestigio';
import { Rng, clamp } from './rng';
import { overall } from './players';
import { BEN_KEYS, CONVENCIDO, costoBenFecha, costoPropuesta, firmarPropuesta, interes, interesMaximo, limpiarBeneficios, revisar, sugerir, type Propuesta } from './propuesta';
import { logMoney } from './market';
import { APELLIDOS, NOMBRES, NOMBRES_MUJER } from './names';
import { costoCantera } from './m19';
import type { Club, Fixture, GameState, InstContacto, InstKey, Instalaciones, Player, SponsorDeal, SponsorExtra, Staff, StaffKey } from './types';

// ---------- Instalaciones ----------

export interface InstInfo {
  nombre: string;
  max: number;
  /** Cuánto sale subir al nivel n. */
  costo: (n: number) => number;
  /** Fechas que tarda la obra (0 = es un acuerdo y sirve en el momento). */
  fechas: number;
  /** Mantenimiento por fecha y por nivel. */
  mant: number;
  efecto: string;
}

export const INST: Record<InstKey, InstInfo> = {
  tribunas: {
    nombre: 'Tribunas',
    max: 8,
    costo: (n) => 9_000_000 * n,
    fechas: 6,
    mant: 50_000,
    efecto: 'Cada nivel suma 1.500 lugares. Más gente en la cancha, más plata de entradas y del quincho.',
  },
  gimnasio: {
    nombre: `Gimnasio ${CRIMINAL}`,
    max: 5,
    costo: (n) => 7_000_000 * n,
    fechas: 4,
    mant: 60_000,
    efecto: 'Los jugadores ganan físico y velocidad más rápido, se recuperan mejor entre partidos y se lesionan menos entrenando.',
  },
  campo: {
    nombre: 'Cancha de entrenamiento',
    max: 5,
    costo: (n) => 8_000_000 * n,
    fechas: 5,
    mant: 50_000,
    efecto: 'Con mejores canchas y elementos, todos los entrenamientos rinden más.',
  },
  quincho: {
    nombre: 'Quincho del tercer tiempo',
    max: 3,
    costo: (n) => 4_000_000 * n,
    fechas: 3,
    mant: 30_000,
    efecto: 'Cada nivel te deja hacer un tercer tiempo más grande cuando jugás de local. Además deja plata por cada persona que va a la cancha y suma socios.',
  },
  viejos: {
    nombre: 'Lugar de los viejos',
    max: 4,
    costo: (n) => 3_000_000 * n,
    fechas: 3,
    mant: 30_000,
    efecto: 'Un lugar para los viejos del club, los que están siempre. Suma prestigio, trae socios y deja plata en cada fecha, juegues de local o de visitante.',
  },
  bolsa: {
    nombre: 'Bolsa de trabajo',
    max: 5,
    costo: (n) => 5_000_000 * n,
    fechas: 0,
    mant: 30_000,
    efecto: 'Una oficina que consigue empleo con empresas amigas. Cada nivel suma 3 puestos de trabajo y una estrella, así podés ofrecer puestos mejores.',
  },
  casa: {
    nombre: 'Casa del club',
    max: 3,
    costo: (n) => 6_000_000 * n,
    fechas: 4,
    mant: 40_000,
    efecto: 'Departamentos propios para el plantel. Cada nivel hace que cada depto te cueste un 20% menos y suma una estrella, así podés ofrecer deptos mejores.',
  },
  convenio: {
    nombre: 'Convenio con facultades',
    max: 3,
    costo: (n) => 4_000_000 * n,
    fechas: 0,
    mant: 20_000,
    efecto: 'Acuerdos con universidades. Cada nivel hace que cada beca te cueste un 20% menos y suma una estrella, así podés ofrecer becas mejores.',
  },
  marcas: {
    nombre: 'Área de marcas',
    max: 3,
    costo: (n) => 4_000_000 * n,
    fechas: 0,
    mant: 20_000,
    efecto: 'Alguien que consigue marcas de ropa para los jugadores. Cada nivel suma 2 lugares y una estrella, así podés ofrecer contratos mejores.',
  },
};

/** El estadio y dónde se entrena: son obras de verdad y todas le sirven a un sponsor. */
/** El nombre de la obra en medio de una frase, sin tocar los nombres propios. */
export const enFrase = (k: InstKey) => INST[k].nombre.charAt(0).toLowerCase() + INST[k].nombre.slice(1);
export const INST_ESTADIO: InstKey[] = ['tribunas', 'gimnasio', 'campo', 'quincho', 'viejos'];
/** Lo que te deja ofrecer más cosas para fichar. */
export const INST_CONTACTOS: InstContacto[] = ['bolsa', 'casa', 'convenio', 'marcas'];
export const INST_ORDER: InstKey[] = [...INST_CONTACTOS, ...INST_ESTADIO];
export const nivelInst = (c: Club, k: InstKey) => c.inst?.[k] ?? 0;

/** Cómo es el lugar de los viejos en cada nivel (textos de Luca). */
export const VIEJOS = ['', 'Tinglado con bancos de madera', 'Buffet con salamandra', 'Cantina con hogar y reserva de whiskeys', 'Living con sillones de cuero y servicio de mesa'];
/** Lo que dejan los viejos en cada partido oficial: cuantos más socios, más consumen. */
export const ingresoViejos = (c: Club, n = nivelInst(c, 'viejos')) => Math.round((c.socios * 60 * n) / 1000) * 1000;
/** Lo que crecen los socios por fecha con cada nivel (0,1%). */
export const SOCIOS_VIEJOS = 0.001;

export const capacidad = (c: Club) => 2_000 + 1_500 * (c.inst?.tribunas ?? 0);

/** Instalaciones con las que arranca un club según su tamaño. */
export function instInicial(rep: number): Instalaciones {
  const t = clamp(Math.round((rep - 50) / 4), 0, 6);
  return { tribunas: t, gimnasio: clamp(Math.round((rep - 52) / 7), 0, 3), campo: clamp(Math.round((rep - 52) / 7), 0, 3), quincho: rep >= 62 ? 1 : 0 };
}

/** Lo que te sale subirla al nivel n: con ICH de sponsor o con su convenio, las obras cuestan menos y tardan menos. */
export function costoObra(c: Club, k: InstKey, n: number): number {
  const x = INST[k].costo(n);
  return INST[k].fechas ? Math.round((x * (1 - descuentoObras(c))) / 100_000) * 100_000 : x;
}
export const fechasObra = (c: Club, k: InstKey) => (INST[k].fechas ? Math.max(1, INST[k].fechas - ahorroFechas(c)) : 0);

export function canBuild(g: GameState, k: InstKey): { ok: boolean; reason?: string; costo: number } {
  const c = g.clubs[g.userClubId];
  const n = nivelInst(c, k) + 1;
  const info = INST[k];
  const costo = costoObra(c, k, n);
  if (n > info.max) return { ok: false, reason: 'Ya está al máximo.', costo };
  if (c.obras.some((o) => o.tipo === k)) return { ok: false, reason: 'Ya hay una obra en marcha.', costo };
  if (info.fechas && c.obras.length >= 2) return { ok: false, reason: 'Hay dos obras en marcha: esperá que termine una.', costo };
  if (c.presupuesto < costo) return { ok: false, reason: 'No alcanza la plata.', costo };
  return { ok: true, costo };
}

export function build(g: GameState, k: InstKey): string {
  const chk = canBuild(g, k);
  if (!chk.ok) throw new Error(chk.reason);
  const c = g.clubs[g.userClubId];
  const n = nivelInst(c, k) + 1;
  c.presupuesto -= chk.costo;
  if (!INST[k].fechas) {
    c.inst[k] = n;
    logMoney(g, `Ampliación: ${enFrase(k)} nivel ${n}`, -chk.costo);
    return `¡Listo! ${INST[k].nombre} nivel ${n}: ya podés ofrecer más.`;
  }
  const fechas = fechasObra(c, k);
  c.obras.push({ tipo: k, fechas, total: fechas });
  logMoney(g, `Obra de ${ICH}: ${enFrase(k)} nivel ${n}`, -chk.costo);
  return `${ICH} arrancó la obra: ${enFrase(k)} nivel ${n}. Tarda ${fechas} ${fechas === 1 ? 'fecha' : 'fechas'}.`;
}

// ---------- Empleados ----------

export interface StaffInfo {
  nombre: string;
  efecto: string;
}
export const STAFF: Record<StaffKey, StaffInfo> = {
  nutricionista: { nombre: 'Nutricionista', efecto: 'Los jugadores se cansan menos durante el partido y recuperan más energía en la semana.' },
  kinesiologo: { nombre: 'Kinesiólogo', efecto: 'Los lesionados se recuperan más rápido.' },
  medico: { nombre: 'Médico', efecto: 'Menos lesiones en los partidos y en los entrenamientos, y las lesiones son más cortas.' },
  ayudante: { nombre: 'Ayudante de campo', efecto: 'Estudia al rival: el equipo juega un poco mejor y en el entretiempo te da consejos.' },
  ojeador: { nombre: 'Ojeador de juveniles', efecto: 'Recorre los clubes del interior buscando pibes. Cuanto mejor, más juveniles encuentra cada temporada y con más futuro.' },
  juveniles: { nombre: 'Entrenador de juveniles', efecto: 'Dirige la M19: los pibes mejoran más rápido, la M19 gana más partidos y de Infantiles suben chicos mejores.' },
  fisico: { nombre: 'Preparador físico', efecto: 'El equipo termina más fuerte: rinde más en los últimos 20 minutos. Y los de 30 años para arriba pierden menos velocidad, resistencia y dureza de una temporada a la otra.' },
  psicologo: { nombre: 'Psicólogo o psicóloga', efecto: 'Cada fecha les sube la moral a los jugadores, y más todavía a los bajoneados, que por eso rinden menos. Con la moral bien también es más fácil que quieran renovar.' },
  pateo: { nombre: 'Entrenador de patadas', efecto: 'Trabaja aparte con tres jugadores que elegís vos y les sube la precisión y la potencia de la patada.' },
};
export const STAFF_ORDER: StaffKey[] = ['nutricionista', 'kinesiologo', 'medico', 'psicologo', 'fisico', 'ayudante', 'pateo', 'ojeador', 'juveniles'];
/** El puesto como se dice para esa persona: "psicóloga" si es mujer. */
export function puestoStaff(k: StaffKey, nombre: string): string {
  if (k !== 'psicologo') return STAFF[k].nombre;
  return NOMBRES_MUJER.some((n) => nombre.startsWith(`${n} `)) ? 'Psicóloga' : 'Psicólogo';
}
/** Nombres de pila para un puesto: en psicología hay tantos hombres como mujeres. */
const nombrePila = (k: StaffKey, rng: Rng) => rng.pick(k === 'psicologo' && rng.chance(0.5) ? NOMBRES_MUJER : NOMBRES);
/** Una persona cualquiera para el puesto. */
export const personaStaff = (k: StaffKey, rng: Rng) => `${nombrePila(k, rng)} ${rng.pick(APELLIDOS)}`;
/** Sueldo por fecha según las estrellas (1 a 5). */
export const SUELDO_ESTRELLAS = [0, 50_000, 90_000, 150_000, 230_000, 380_000];
// Los niveles viejos (bueno, muy bueno, excelente) equivalen a 2, 4 y 5 estrellas.
const ESTRELLAS_VIEJAS = [0, 2, 4, 5];
/** Cuánto rinde un empleado según sus estrellas (5 estrellas = lo que antes era "excelente"). */
export const efectoEstrellas = (e: number) => Math.round(e * 0.6 * 10) / 10;

export function staffEstrellas(c: Club, k: StaffKey): number {
  const p = c.staffPersonas?.[k];
  if (p) return p.estrellas;
  const n = c.staff?.[k] ?? 0;
  return ESTRELLAS_VIEJAS[Math.max(0, Math.min(3, Math.round(n)))];
}
/** En las categorías chicas todo sale menos: empleados y mantenimiento (A 100%, B 75%, C 50%). */
export const COSTO_DIVISION: Record<string, number> = { A: 1, B: 0.75, C: 0.5 };
export const costoDiv = (c: Club) => COSTO_DIVISION[categoria(c.division)] ?? 1;
export const staffSueldo = (estrellas: number, c?: Club) => Math.round(((SUELDO_ESTRELLAS[estrellas] ?? 0) * (c ? costoDiv(c) : 1)) / 1000) * 1000;

/** Qué parte del sueldo de un empleado paga el club: el sponsor puede pagar todo, o una clínica parte del equipo médico. */
export const parteStaff = (c: Club, k: StaffKey) => (c.sponsor?.extra?.tipo === 'sueldos' ? 0 : EQUIPO_MEDICO.includes(k) ? 1 - CLINICA_PAGA[clinicaSponsor(c)] : 1);

function hashStr(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/**
 * Empleados con nombre propio, por puesto y estrellas (los elige Luca). Cada uno es el ÚNICO con esas estrellas en su puesto.
 * Para sumar otro alcanza con agregarlo acá: también vale para partidas guardadas.
 */
export const STAFF_CON_NOMBRE: Partial<Record<StaffKey, Record<number, string>>> = {
  nutricionista: { 5: 'Luca Satti' },
  kinesiologo: { 5: 'Ignacio Belaunzarán', 4: 'Luca Gravelloni' },
  medico: { 5: 'Franco Porini' },
  ojeador: { 5: 'Tomás Oliveti' },
  juveniles: { 5: 'Hugo Cecive' },
  pateo: { 5: 'Marcos Agustín García' },
  fisico: { 5: 'Sergio Magnani' },
};
/** Aunque la suerte no los traiga, se ofrecen por lo menos una vez cada tantas fechas (y al empezar la temporada). */
const CADA_CON_NOMBRE = 3;

/** Nombre del empleado (los que ya estaban en el club también tienen uno). */
export function nombreStaff(c: Club, k: StaffKey): string {
  const p = c.staffPersonas?.[k];
  const fijo = p?.idolo ? undefined : STAFF_CON_NOMBRE[k]?.[staffEstrellas(c, k)];
  if (fijo) return fijo;
  if (p) return p.nombre;
  const rng = new Rng(hashStr(`${c.id}|${k}|staff`));
  return personaStaff(k, rng);
}

export interface CandidatoStaff {
  nombre: string;
  estrellas: number;
  sueldo: number;
  prima: number;
}

/** Tres candidatos para el puesto. Cambian cada fecha. */
export function candidatosStaff(g: GameState, k: StaffKey): CandidatoStaff[] {
  const rng = new Rng(hashStr(`${g.userClubId}|${k}|${g.temporada}|${Math.floor(g.round)}`));
  const club = g.clubs[g.userClubId];
  const actual = staffEstrellas(club, k) > 0 ? nombreStaff(club, k) : null;
  const conNombre = STAFF_CON_NOMBRE[k] ?? {};
  const leToca = Math.floor(g.round) % CADA_CON_NOMBRE === 1; // la temporada arranca en la fecha 1
  const rangos: [number, number][] = [[1, 2], [2, 4], [3, 5]];
  const usados = new Set<string>(actual ? [actual] : []);
  return rangos.map(([a, b]) => {
    let nombre = '';
    do nombre = personaStaff(k, rng);
    while (usados.has(nombre));
    let estrellas = rng.int(a, b);
    if (leToca && conNombre[b] && !usados.has(conNombre[b])) estrellas = b;
    // Si el que tiene esas estrellas ya está en el club o en la lista, este vale una menos.
    while (estrellas > 1 && usados.has(conNombre[estrellas])) estrellas--;
    if (conNombre[estrellas]) nombre = conNombre[estrellas];
    usados.add(nombre);
    const entero = staffSueldo(estrellas, club);
    const sueldo = Math.round(entero * parteStaff(club, k));
    return { nombre, estrellas, sueldo, prima: entero * 2 };
  }).sort((x, y) => y.estrellas - x.estrellas);
}

/** Contratás a un candidato: paga dos fechas de sueldo de entrada. Si ya había alguien, se va. */
export function contratarStaff(g: GameState, k: StaffKey, cand: CandidatoStaff): string {
  const c = g.clubs[g.userClubId];
  if (c.presupuesto < cand.prima + cand.sueldo * fechasRestantes(g)) throw new Error('No alcanza la plata para la prima y su sueldo de lo que queda de la temporada.');
  c.presupuesto -= cand.prima;
  logMoney(g, `Contratación: ${cand.nombre} (${puestoStaff(k, cand.nombre).toLowerCase()}, ${cand.estrellas}★)`, -cand.prima);
  c.staffPersonas = { ...(c.staffPersonas ?? {}), [k]: { nombre: cand.nombre, estrellas: cand.estrellas } };
  c.staff[k] = efectoEstrellas(cand.estrellas);
  return `Contrataste a ${cand.nombre} como ${puestoStaff(k, cand.nombre).toLowerCase()} (${cand.estrellas} ${cand.estrellas === 1 ? 'estrella' : 'estrellas'}).`;
}

export function despedirStaff(g: GameState, k: StaffKey): string {
  const c = g.clubs[g.userClubId];
  const quien = nombreStaff(c, k);
  if (c.staffPersonas) delete c.staffPersonas[k];
  c.staff[k] = 0;
  return quien ? `${quien} dejó el club.` : `Se fue el ${STAFF[k].nombre.toLowerCase()}.`;
}

export function staffInicial(rep: number): Staff {
  const n = rep >= 72 ? 2 : rep >= 62 ? 1 : 0;
  return { nutricionista: n, kinesiologo: n, medico: rep >= 58 ? Math.max(1, n) : 0, ayudante: n, ojeador: rep >= 66 ? 1 : 0, juveniles: rep >= 70 ? 1 : 0, pateo: 0, fisico: 0, psicologo: 0 };
}


// ---------- Socios, entradas y plata por fecha ----------

export const cuotaSocio = (rep: number) => Math.round((700 + (rep - 40) * 25) / 50) * 50;
export const precioReferencia = (rep: number) => Math.round((1500 + (rep - 40) * 50) / 100) * 100;
export const sociosIniciales = (rep: number) => Math.round(((rep - 35) * 70) / 10) * 10;
export const tv = (c: Club) => (c.division === 'A' ? 350_000 : categoria(c.division) === 'B' ? 200_000 : 150_000);

/** Cómo viene el equipo en los últimos partidos (-1 a 1). */
export function racha(g: GameState, clubId: string) {
  const last = g.fixtures.filter((f) => f.result && (f.home === clubId || f.away === clubId)).slice(-4);
  if (!last.length) return 0;
  let s = 0;
  for (const f of last) {
    const r = f.result!;
    const mine = f.home === clubId ? r.ptsH - r.ptsA : r.ptsA - r.ptsH;
    s += mine > 0 ? 1 : mine < 0 ? -1 : 0;
  }
  return s / last.length;
}

export interface Asistencia {
  socios: number;
  publico: number;
  total: number;
  capacidad: number;
  recaudacion: number;
  quincho: number;
  lleno: boolean;
}

/** Lo que le queda al club de cada entrada: la otra mitad paga la seguridad, la ambulancia y los árbitros. */
export const PARTE_ENTRADAS = 0.5;

/** Cuánta gente va a la cancha y cuánto se recauda. */
export function asistencia(g: GameState, home: Club, away: Club, playoff: boolean, precio = home.precioEntrada): Asistencia {
  const cap = capacidad(home);
  const socios = Math.min(cap, Math.round(home.socios * 0.55));
  const ref = precioReferencia(home.reputacion);
  const form = 1 + racha(g, home.id) * 0.18;
  const rival = 1 + (away.reputacion - 60) / 50;
  const precioF = Math.pow(ref / Math.max(200, precio), 1.5);
  let demanda = (home.reputacion - 30) * 50 * form * rival * precioF * (playoff ? 1.7 : 1);
  if (home.division === 'A') demanda *= 1.15;
  if (isDerby(home, away)) demanda *= 1.5;
  // La hinchada: contenta viene más, enojada viene menos (solo el club del usuario).
  if (home.hinchada != null) demanda *= 0.75 + home.hinchada / 200;
  const publico = Math.max(0, Math.min(cap - socios, Math.round(demanda)));
  const total = socios + publico;
  return {
    socios,
    publico,
    total,
    capacidad: cap,
    recaudacion: Math.round((publico * precio * PARTE_ENTRADAS) / 1000) * 1000,
    quincho: Math.round((total * 220 * (home.inst?.quincho ?? 0) * (home.hinchada != null ? 0.6 + home.hinchada / 125 : 1)) / 1000) * 1000,
    lleno: total >= cap,
  };
}

/** Viajes, seguro médico, ropa, árbitros y comida del plantel, por fecha: en un club amateur es el gasto más grande. */
export const gastoPlantel = (c: Club) => Math.round((Math.max(4, c.reputacion - 40) * 115_000 * (c.division === 'A' ? 1.3 : 1) * (1 - EFECTO.viajes[nivelConvenio(c, 'micros')]) * (comidaGratis(c) ? 1 - AHORRO_COMIDAS : 1)) / 1000) * 1000;

/** Gastos fijos del club por fecha. */
export function gastosFecha(g: GameState, c: Club) {
  const sueldos = c.plantel.reduce((s, id) => s + (g.players[id]?.sueldo ?? 0), 0);
  // Si el sponsor paga los sueldos de los empleados, al club no le cuestan nada.
  // Un ídolo del club que vuelve como empleado cobra un 30% menos.
  const empleados = STAFF_ORDER.reduce((s, k) => s + Math.round(staffSueldo(staffEstrellas(c, k), c) * parteStaff(c, k) * (c.staffPersonas?.[k]?.idolo ? 0.7 : 1)), 0);
  const mant = Math.round(INST_ORDER.reduce((s, k) => s + INST[k].mant * nivelInst(c, k), 0) * costoDiv(c));
  const cantera = c.id === g.userClubId ? costoCantera(g) : 0;
  const beneficios = c.plantel.reduce((s, id) => s + costoBenFecha(c, g.players[id]?.beneficios), 0);
  const plantel = gastoPlantel(c);
  return { sueldos, empleados, mant, cantera, beneficios, plantel, total: sueldos + empleados + mant + cantera + beneficios + plantel };
}

/** Ingresos fijos por fecha (sin las entradas). */
export function ingresosFecha(c: Club) {
  const socios = c.socios * cuotaSocio(c.reputacion);
  return { socios, tv: tv(c), total: socios + tv(c) };
}


// ---------- Presupuesto anual ----------
// La plata fija se mueve una vez por temporada: al arrancar entran las cuotas y la tele del año
// y se pagan todos los sueldos y gastos del año. Así lo que queda en caja es plata que podés usar.

/** El presupuesto del año se reparte en 18 cuotas, tenga 18 o 26 fechas la liga: así un año cuesta siempre lo mismo. */
export const FECHAS_TEMPORADA = 18;

/** Fechas de la liga que faltan jugar. */
export function fechasPorJugar(g: GameState): number {
  const F = g.fechas ?? 18;
  return g.phase === 'regular' ? Math.max(0, Math.min(F, F + 1 - Math.ceil(g.round))) : 0;
}

/** Cuotas del presupuesto anual que faltan (las que todavía cubre lo pagado). */
export function fechasRestantes(g: GameState): number {
  return Math.round((fechasPorJugar(g) * FECHAS_TEMPORADA) / (g.fechas ?? 18));
}

const partes = (x: ReturnType<typeof gastosFecha>) => ({ sueldos: x.sueldos, empleados: x.empleados, mant: x.mant + x.cantera, plantel: x.plantel, beneficios: x.beneficios });
/** Las cuentas del año con n cuotas por delante. */
function cuenta(g: GameState, ing: ReturnType<typeof ingresosFecha>, gas: ReturnType<typeof gastosFecha>, n: number): NonNullable<Club['cuentaAnual']> {
  const p = partes(gas);
  return { temporada: g.temporada, fechas: n, socios: ing.socios * n, tv: ing.tv * n, sueldos: p.sueldos * n, empleados: p.empleados * n, mant: p.mant * n, plantel: p.plantel * n, beneficios: p.beneficios * n, porFecha: p };
}

/** Partidas viejas: los gastos de esta temporada ya se pagaron con los montos de antes, así que ni se cobra ni se devuelve la diferencia. */
export function pasarAAmateur(g: GameState) {
  const c = g.clubs[g.userClubId];
  if (!c || c.pagadoFecha == null) return;
  const gas = gastosFecha(g, c);
  c.pagadoFecha = gas.total;
  if (c.cuentaAnual) c.cuentaAnual.porFecha = partes(gas);
}

/** Al arrancar la temporada: entra la plata fija del año y se pagan los gastos del año. */
export function cobrarTemporada(g: GameState) {
  const c = g.clubs[g.userClubId];
  const n = FECHAS_TEMPORADA;
  const ing = ingresosFecha(c);
  const gas = gastosFecha(g, c);
  c.cuentaAnual = cuenta(g, ing, gas, n);
  c.presupuesto += (ing.total - gas.total) * n;
  logMoney(g, `Cuotas de ${c.socios.toLocaleString('es-AR')} socios (toda la temporada)`, ing.socios * n);
  logMoney(g, 'Derechos de TV (toda la temporada)', ing.tv * n);
  logMoney(g, 'Viajes, seguro médico, ropa y comida del plantel (toda la temporada)', -gas.plantel * n);
  logMoney(g, 'Viáticos del plantel (toda la temporada)', -gas.sueldos * n);
  if (gas.beneficios) logMoney(g, 'Departamentos, becas y obra social de los jugadores (toda la temporada)', -gas.beneficios * n);
  if (gas.empleados) logMoney(g, 'Sueldos de empleados (toda la temporada)', -gas.empleados * n);
  if (gas.mant) logMoney(g, 'Mantenimiento de instalaciones (toda la temporada)', -gas.mant * n);
  if (gas.cantera) logMoney(g, 'Inversión en la cantera M19 (toda la temporada)', -gas.cantera * n);
  c.pagadoFecha = gas.total;
}

/** Cuánto cuesta sumar (o te ahorrás sacando) un gasto por fecha por lo que queda de la temporada. */
export const costoRestante = (g: GameState, porFecha: number) => porFecha * fechasRestantes(g);

/**
 * Si cambió lo que se gasta por fecha (fichaste, vendiste, contrataste, terminó una obra),
 * se paga o se devuelve la diferencia por las fechas que faltan. Nunca hay descuentos sorpresa.
 */
export function saldarGastos(g: GameState) {
  const c = g.clubs[g.userClubId];
  if (!c) return;
  limpiarBeneficios(g);
  const total = gastosFecha(g, c).total;
  if (c.pagadoFecha == null) {
    // Partida vieja o club nuevo a mitad de año: se arma el presupuesto de lo que queda.
    const n = fechasRestantes(g);
    const ing = ingresosFecha(c);
    const gas = gastosFecha(g, c);
    c.pagadoFecha = total;
    if (!n) return;
    c.cuentaAnual = cuenta(g, ing, gas, n);
    c.presupuesto += (ing.total - gas.total) * n;
    logMoney(g, `Presupuesto de las ${fechasPorJugar(g)} fechas que quedan (cuotas y tele menos viáticos y gastos)`, (ing.total - gas.total) * n);
    return;
  }
  const diff = total - c.pagadoFecha;
  if (!diff) return;
  const n = fechasRestantes(g);
  c.pagadoFecha = total;
  if (!n) return;
  c.presupuesto -= diff * n;
  logMoney(g, diff > 0 ? `Gastos nuevos por las ${fechasPorJugar(g)} fechas que quedan` : `Te ahorrás gastos de las ${fechasPorJugar(g)} fechas que quedan`, -diff * n);
  if (c.cuentaAnual?.temporada === g.temporada) {
    // Lo ya pagado queda; se suma (o se resta) solo lo que cambió, por las cuotas que faltan.
    const ant = c.cuentaAnual;
    const p = partes(gastosFecha(g, c));
    const v = ant.porFecha ?? p;
    const suma = (k: keyof typeof p) => (ant[k] ?? 0) + (p[k] - v[k]) * n;
    c.cuentaAnual = { ...ant, sueldos: suma('sueldos'), empleados: suma('empleados'), mant: suma('mant'), plantel: suma('plantel'), beneficios: suma('beneficios'), porFecha: p };
  }
}

/** Después de cada fecha: socios, obras y premios del sponsor (solo el club del usuario). Los gastos fijos ya están pagados. */
export function weeklyFinances(g: GameState, userFixture: Fixture | undefined, rng: Rng) {
  const c = g.clubs[g.userClubId];

  // Socios: suben si se gana, bajan si se pierde o si la entrada está muy cara.
  let d = 0;
  if (userFixture?.result) {
    const r = userFixture.result;
    const mine = userFixture.home === c.id ? r.ptsH - r.ptsA : r.ptsA - r.ptsH;
    d += mine > 0 ? 0.006 : mine < 0 ? -0.005 : 0.001;
    if (mine > 0 && c.sponsor?.porVictoria) {
      c.presupuesto += c.sponsor.porVictoria;
      logMoney(g, `Premio de ${c.sponsor.nombre} por ganar`, c.sponsor.porVictoria);
    }
  }
  if (c.precioEntrada > precioReferencia(c.reputacion) * 1.6) d -= 0.004;
  d += 0.0015 * (c.inst.quincho ?? 0) + SOCIOS_VIEJOS * nivelInst(c, 'viejos') + sociosPrestigio(c);
  c.socios = Math.max(200, Math.round(c.socios * (1 + d + rng.normal(0, 0.002))));

  // Lo que consumen los viejos del club (en los partidos oficiales).
  const viejos = userFixture?.result && userFixture.comp !== 'AMISTOSO' ? ingresoViejos(c) : 0;
  if (viejos) {
    c.presupuesto += viejos;
    logMoney(g, `Los viejos del club: ${VIEJOS[nivelInst(c, 'viejos')].split(' ')[0].toLowerCase()}`, viejos);
  }

  // Obras.
  for (const o of c.obras) o.fechas--;
  for (const o of c.obras.filter((x) => x.fechas <= 0)) {
    c.inst[o.tipo] = nivelInst(c, o.tipo) + 1;
    if (o.tipo === 'viejos') {
      const lugar = VIEJOS[nivelInst(c, 'viejos')];
      moverPrestigio(g, PRESTIGIO_VIEJOS.inaugurar, `Los viejos estrenan: ${lugar.toLowerCase()}`);
      addNewsLocal(g, '🥃 Los viejos del club están de estreno', `${ICH} terminó la obra: ${lugar.toLowerCase()}. El prestigio del club sube ${PRESTIGIO_VIEJOS.inaugurar}.`);
      continue;
    }
    addNewsLocal(g, `¡Obra terminada!`, `${ICH} terminó la obra: ${enFrase(o.tipo)} nivel ${c.inst[o.tipo]}.`);
  }
  c.obras = c.obras.filter((x) => x.fechas > 0);
}

function addNewsLocal(g: GameState, titulo: string, texto: string) {
  g.news.unshift({ id: `n${g.nextId++}`, temporada: g.temporada, round: g.round, titulo, texto });
  g.news = g.news.slice(0, 80);
}

// ---------- Sponsors ----------

export const SPONSOR_NOMBRES = [
  'Yerbas Don Tito', 'Frigorífico La Pampita', 'Seguros El Ombú', 'Transportes Ruta Cinco', 'Lácteos Las Tres Vacas',
  'Ferretería El Tornillo', 'Panificadora La Espiga', 'Agro San Cayetano', 'Bodega Cerro Chato', 'Corralón El Ladrillo',
  'Cooperativa Eléctrica del Sur', 'Pinturerías Arcoíris',
];

/** Lo que paga Hollyfood en plata, comparado con un sponsor común: poco, porque lo suyo es la comida. */
const PARTE_COCINA = 0.3;
const TEXTO_COCINA = `Organizan y pagan todos tus terceros tiempos, de local y de visitante, y las comidas después de los partidos (viajes y gastos del plantel: ${Math.round(AHORRO_COMIDAS * 100)}% menos). De local, el tamaño de la fiesta depende de tu quincho.`;
export const ofertaCocina = (fijo: number): SponsorDeal => ({ nombre: COCINA, tipo: 'fijo', fijo, porVictoria: 0, extra: { tipo: 'comida', texto: TEXTO_COCINA } });

/** Lo que vale la camiseta del club por temporada. */
export const baseSponsor = (c: Club, rep = c.reputacion) => Math.max(5_000_000, (rep - 45) * 700_000) * factorSponsor(c);

export function sponsorOffers(rep: number, rng: Rng, club?: Club, renuevaSalud?: string): SponsorDeal[] {
  const base = club ? baseSponsor(club, rep) : Math.max(5_000_000, (rep - 45) * 700_000);
  const names = rng.shuffle([...SPONSOR_NOMBRES]).slice(0, 4);
  const r = (x: number) => Math.round(x / 100_000) * 100_000;
  // Además de plata, algunos ofrecen otra cosa: pagan menos al firmar pero suman algo al club.
  const extras: SponsorExtra[] = [];
  extras.push({ tipo: 'sueldos', texto: 'Paga los sueldos de todos tus empleados durante la temporada.' });
  const premio = r(base * 1.2);
  extras.push({ tipo: 'titulo', monto: premio, texto: `Si salís campeón o ascendés, te da un premio extra de ${Math.round(premio / 1_000_000)} millones.` });
  const socios = club ? Math.round((club.socios * 0.08) / 10) * 10 : 0;
  if (socios > 0) extras.push({ tipo: 'socios', monto: socios, texto: `Camiseta nueva con su marca: se hacen socios ${socios.toLocaleString('es-AR')} hinchas más.` });
  extras.push({ tipo: 'salud', texto: TEXTO_SALUD });
  const [e1, x2] = rng.shuffle(extras);
  // Si tu sponsor era una obra social, siempre quiere seguir.
  const e2 = renuevaSalud && e1.tipo !== 'salud' ? extras[extras.length - 1] : x2;
  const nombre = (i: number, e: SponsorExtra) => (e.tipo === 'salud' ? renuevaSalud ?? nombreObraSocial(rng) : names[i]);
  return [
    { nombre: names[0], tipo: 'fijo', fijo: r(base * (1 + rng.next() * 0.1)), porVictoria: 0 },
    { nombre: names[1], tipo: 'victoria', fijo: r(base * 0.55), porVictoria: r(base * 0.075) },
    { nombre: nombre(2, e1), tipo: 'fijo', fijo: r(base * 0.6), porVictoria: 0, extra: e1 },
    { nombre: nombre(3, e2), tipo: 'victoria', fijo: r(base * 0.5), porVictoria: r(base * 0.03), extra: e2 },
    // Hollyfood siempre está entre las opciones.
    ofertaCocina(r(base * PARTE_COCINA)),
    ...(club ? [ofertaICH(club, base, rng)] : []),
    ofertaKampa(base),
    // Una de las dos inmobiliarias; la otra puede llegar como sponsor chico.
    ofertaInmobiliaria(rng.pick(LAS_INMOBILIARIAS), base),
    ofertaCriminal(base),
    // Con su propio azar, para no cambiar el resto de la temporada.
    ofertaClinica(new Rng((rng.s ^ 0xc11c11c1) >>> 0 || 11).pick(CLINICAS), base),
  ];
}

/** Las empresas más grandes del país: solo se acercan al campeón del Top 14 (idea de Luca, nombres inventados). */
export const SPONSOR_GRANDES = ['Banco Puma Dorado', 'Aerolíneas Gran Cóndor', 'Motores Tehuelche', 'Petrolera Viento Sur', 'Telefonía Ñandú', 'Supermercados El Gigante'];
/** ¿El club ganó el último Top 14? */
export const esCampeonTop14 = (g: GameState, c: Club) => g.history[g.history.length - 1]?.campeonA === c.id;
/** Tres ofertas enormes, comparadas con un sponsor común: todo en plata (el triple), por ganar, o con los sueldos pagos. */
export function ofertasGrandes(c: Club, rng: Rng): SponsorDeal[] {
  const base = baseSponsor(c);
  const r = (x: number) => Math.round(x / 100_000) * 100_000;
  const n = rng.shuffle([...SPONSOR_GRANDES]);
  const premio = r(base);
  return [
    { nombre: n[0], tipo: 'fijo', fijo: r(base * 3), porVictoria: 0, grande: true },
    { nombre: n[1], tipo: 'victoria', fijo: r(base * 1.5), porVictoria: r(base * 0.1), grande: true, extra: { tipo: 'titulo', monto: premio, texto: `Si volvés a salir campeón, te da un premio extra de ${Math.round(premio / 1_000_000)} millones.` } },
    { nombre: n[2], tipo: 'fijo', fijo: r(base * 2), porVictoria: 0, grande: true, extra: { tipo: 'sueldos', texto: 'Paga los sueldos de todos tus empleados durante la temporada.' } },
  ];
}
/** Suma las ofertas enormes adelante de las demás si el club es el campeón del Top 14. */
export function sumarGrandes(g: GameState, c: Club, rng: Rng) {
  delete g.grandesVistas;
  if (esCampeonTop14(g, c)) g.sponsorOfertas = [...ofertasGrandes(c, rng), ...g.sponsorOfertas];
}
/** Partidas con la temporada en marcha: el campeón recibe ahora a las empresas grandes. */
export function presentarGrandes(g: GameState, rng: Rng): boolean {
  const c = g.clubs[g.userClubId];
  if (g.phase === 'fin' || g.career?.despedido || !esCampeonTop14(g, c)) return false;
  if (g.sponsorOfertas.length) sumarGrandes(g, c, rng);
  else if (c.sponsor && !g.cambioSponsor) {
    const o = ofertasGrandes(c, rng)[0];
    if (o.fijo <= c.sponsor.fijo) return false;
    g.cambioSponsor = { oferta: o };
  } else return false;
  return true;
}
/** Lo que pone una empresa grande si entra con la temporada empezada: la diferencia con lo que ya pagó el sponsor anterior. */
export const plataCambio = (c: Club, o: SponsorDeal) => (o.grande ? Math.max(0, o.fijo - (c.sponsor?.fijo ?? 0)) : 0);

export const ofertaInmobiliaria = (k: Inmobiliaria, base: number): SponsorDeal => ({ nombre: INMOBILIARIAS[k].nombre, tipo: 'fijo', fijo: Math.round((base * 0.5) / 100_000) * 100_000, porVictoria: 0, extra: { tipo: 'deptos', texto: textoInmobiliaria(k, 2) } });

/** El gimnasio Criminal siempre se ofrece: presta dos niveles de gimnasio mientras sea tu sponsor. */
export const ofertaCriminal = (base: number): SponsorDeal => ({ nombre: CRIMINAL, tipo: 'fijo', fijo: Math.round((base * 0.5) / 100_000) * 100_000, porVictoria: 0, extra: { tipo: 'gimnasio', texto: textoGimnasio(2) } });

/** Siempre se ofrece una clínica u hospital: menos plata, pero atienden al plantel y pagan parte del equipo médico. */
export const ofertaClinica = (nombre: string, base: number): SponsorDeal => ({ nombre, tipo: 'fijo', fijo: Math.round((base * 0.4) / 100_000) * 100_000, porVictoria: 0, extra: { tipo: 'clinica', texto: textoClinica(2) } });

/** Kampa siempre se ofrece: menos plata, pero el plantel come sano y llega mejor físicamente. */
export const ofertaKampa = (base: number): SponsorDeal => ({ nombre: KAMPA, tipo: 'fijo', fijo: Math.round((base * 0.4) / 100_000) * 100_000, porVictoria: 0, extra: { tipo: 'sano', texto: textoKampa(2) } });

/** ICH siempre se ofrece de sponsor: pone poca plata, pero abarata todas las obras y hace una gratis si no vale más que la camiseta. */
export function ofertaICH(c: Club, base: number, rng: Rng): SponsorDeal {
  const costo = (k: InstKey) => INST[k].costo(nivelInst(c, k) + 1);
  const gratis = INST_ESTADIO.filter((k) => nivelInst(c, k) < INST[k].max && !c.obras?.some((o) => o.tipo === k) && costo(k) <= Math.max(base, 12_000_000));
  const inst = gratis.length ? rng.pick(gratis) : undefined;
  const todo = `las obras te salen ${Math.round(ICH_SPONSOR.principal * 100)}% menos y tardan una fecha menos`;
  return {
    nombre: ICH,
    tipo: 'fijo',
    fijo: Math.round((base * (inst ? 0.3 : 0.55)) / 100_000) * 100_000,
    porVictoria: 0,
    extra: {
      tipo: 'obra',
      inst,
      texto: inst
        ? `Es la constructora del club: te hace gratis la obra de ${enFrase(inst)} (nivel ${nivelInst(c, inst) + 1}, vale ${Math.round(costo(inst) / 1_000_000)} millones) y toda la temporada ${todo}.`
        : `Es la constructora del club: toda la temporada ${todo}.`,
    },
  };
}

export function signSponsor(g: GameState, i: number): string {
  const c = g.clubs[g.userClubId];
  const d = g.sponsorOfertas[i];
  if (!d) throw new Error('Esa oferta ya no está.');
  c.sponsor = d;
  c.presupuesto += d.fijo;
  g.sponsorOfertas = [];
  logMoney(g, `Sponsor: ${d.nombre}`, d.fijo);
  delete g.cambioSponsor;
  const x = d.extra;
  if (x?.tipo === 'comida') {
    saldarGastos(g);
    return `¡Firmaste con ${d.nombre}! Desde hoy ellos ponen los terceros tiempos y las comidas.`;
  }
  if (x?.tipo === 'obra' && x.inst && nivelInst(c, x.inst) < INST[x.inst].max && !c.obras.some((o) => o.tipo === x.inst)) {
    const fechas = fechasObra(c, x.inst);
    c.obras.push({ tipo: x.inst, fechas, total: fechas });
    return `Firmaste con ${d.nombre}. Arrancó la obra de ${enFrase(x.inst)}, y la paga el sponsor.`;
  }
  if (x?.tipo === 'socios' && x.monto) {
    c.socios += x.monto;
    return `Firmaste con ${d.nombre}. Con la camiseta nueva se sumaron ${x.monto.toLocaleString('es-AR')} socios.`;
  }
  return `Firmaste con ${d.nombre}.`;
}

/** Partidas de antes: con la temporada empezada, Hollyfood se ofrece a ocupar el lugar del sponsor que ya firmaste. */
export function ofrecerCocina(g: GameState) {
  const c = g.clubs[g.userClubId];
  if (g.sponsorOfertas?.length) {
    if (!g.sponsorOfertas.some((o) => o.nombre === COCINA)) g.sponsorOfertas.push(ofertaCocina(Math.round((baseSponsor(c) * PARTE_COCINA) / 100_000) * 100_000));
  } else if (c.sponsor && g.phase !== 'fin') g.cambioSponsor = { oferta: ofertaCocina(0) };
}

/** Lo que dejás de tener si cambiás de sponsor ahora ('' si no perdés nada). */
export function pierdeSponsor(c: Club): string {
  const s = c.sponsor;
  if (!s) return '';
  const t = s.extra?.tipo;
  return [
    s.porVictoria ? 'el premio por cada partido ganado' : '',
    t === 'sueldos' ? 'los sueldos de los empleados pagos' : t === 'titulo' ? 'el premio por salir campeón' : t === 'salud' ? 'la obra social gratis' : t === 'obra' && s.nombre === ICH ? 'el descuento en las obras' : t === 'sano' ? 'la comida saludable' : t === 'clinica' ? 'la atención de la clínica' : t === 'gimnasio' ? 'los niveles de más del gimnasio' : t === 'deptos' ? 'los deptos más baratos' : '',
  ].filter(Boolean).join(' y ');
}

/** Cambia el sponsor principal con la temporada empezada: lo que ya cobraste queda. Hollyfood no pone plata; una empresa grande pone la diferencia. */
export function cambiarSponsor(g: GameState): string {
  const o = g.cambioSponsor;
  const c = g.clubs[g.userClubId];
  if (!o || !c.sponsor) throw new Error('Esa oferta ya no está.');
  const antes = c.sponsor.nombre;
  const plata = plataCambio(c, o.oferta);
  c.sponsor = o.oferta;
  delete g.cambioSponsor;
  if (plata) {
    c.presupuesto += plata;
    logMoney(g, `Sponsor: ${o.oferta.nombre}`, plata);
  }
  saldarGastos(g);
  if (o.oferta.grande) return `¡${o.oferta.nombre} ya está en tu camiseta en lugar de ${antes}!`;
  return `¡${o.oferta.nombre} ya está en tu camiseta en lugar de ${antes}! Desde hoy ellos ponen los terceros tiempos y las comidas.`;
}

// ---------- Contratos ----------

/** Lo que hay que ofrecerle para que siga: lo que ya tiene y, si hace falta, algo más. */
export function propuestaRenovar(g: GameState, p: Player): Propuesta {
  const igual: Propuesta = { ben: { ...p.beneficios }, viatico: 2 };
  if (interes(g, p, igual) >= CONVENCIDO) return igual;
  const n = fechasRestantes(g);
  const c = g.clubs[g.userClubId];
  const hoy = p.sueldo + costoBenFecha(c, p.beneficios);
  return sugerir(g, p, n ? hoy + Math.max(0, c.presupuesto) / n : Infinity);
}

/** Con lo que tu club puede ofrecer, ¿se queda? */
export const puedeRenovar = (g: GameState, p: Player) => interesMaximo(g, p) >= CONVENCIDO;

export function renew(g: GameState, id: string, anios: number, prop?: Propuesta): string {
  const p = g.players[id];
  const c = g.clubs[g.userClubId];
  if (p.clubId !== g.userClubId) throw new Error('No es de tu club.');
  if (p.edad >= 32 && anios > 1) throw new Error('A esta edad solo se compromete por una temporada.');
  const x = prop ?? propuestaRenovar(g, p);
  const no = revisar(g, p, x);
  if (no) throw new Error(no);
  const extra = (costoPropuesta(g, p, x) - p.sueldo - costoBenFecha(c, p.beneficios)) * fechasRestantes(g);
  if (extra > 0 && c.presupuesto < extra) throw new Error('No te alcanza la caja para lo que le ofrecés.');
  const nuevo = BEN_KEYS.some((k) => (x.ben[k] ?? 0) > (p.beneficios?.[k] ?? 0));
  firmarPropuesta(g, p, x);
  p.contrato = Math.max(p.contrato, 0) + anios;
  p.moral = clamp(p.moral + (nuevo ? 8 : 5), 0, 100);
  return `${p.apellido} se queda ${anios} ${anios === 1 ? 'temporada' : 'temporadas'} más.`;
}

/** Desde esta fecha te avisan de los contratos que se terminan. */
export const AVISO_CONTRATO_FECHA = 10;

/** Jugadores tuyos en su último año que todavía no decidiste. Los mejores primero. */
export function contratosPorVencer(g: GameState): Player[] {
  if (g.phase === 'fin' || g.round < AVISO_CONTRATO_FECHA) return [];
  const c = g.clubs[g.userClubId];
  return c.plantel
    .map((id) => g.players[id])
    .filter((p) => p && p.contrato <= 1 && !p.estrella && !p.prestamo && p.avisoContrato !== g.temporada)
    .sort((a, b) => overall(b) - overall(a));
}

/** Decidiste no renovarle: se va libre al final de la temporada. */
export function dejarIr(g: GameState, id: string): string {
  const p = g.players[id];
  p.avisoContrato = g.temporada;
  return `${p.apellido} juega lo que queda de la temporada y después se va libre.`;
}

/** Valores iniciales de las cosas nuevas del club. */
export function initClubBusiness(c: Club) {
  c.socios ??= sociosIniciales(c.reputacion);
  c.precioEntrada ??= precioReferencia(c.reputacion);
  c.inst ??= instInicial(c.reputacion);
  c.staff ??= staffInicial(c.reputacion);
  c.staff.ayudante ??= 0;
  c.staff.ojeador ??= 0;
  c.staff.juveniles ??= 0;
  c.staff.pateo ??= 0;
  c.staff.fisico ??= 0;
  c.staff.psicologo ??= 0;
  c.obras ??= [];
  c.sponsor ??= null;
}

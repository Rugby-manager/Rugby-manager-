// Qué da cada convenio. Va aparte y sin importar nada del motor, porque lo leen el entrenamiento, el partido y las cuentas.
import type { Club, Convenio, ConvenioTipo } from './types';

/** Lo que hace cada nivel (índice = nivel, 0 = sin convenio). */
export const EFECTO = {
  /** Chance por fecha de que un lesionado gane una fecha, aparte del kinesiólogo. */
  clinicaCura: [0, 0.12, 0.22, 0.32],
  /** Menos lesiones, en el partido y entrenando. */
  clinicaLesion: [0, 0.06, 0.12, 0.18],
  /** Descuento en las obras y fechas que se ahorran. */
  obraDescuento: [0, 0.1, 0.15, 0.2],
  obraFechas: [0, 0, 1, 2],
  /** Hasta qué valor te hacen una obra gratis al firmar. */
  obraGratis: [0, 10_000_000, 16_000_000, 24_000_000],
  /** Descuento en cada beca. */
  beca: [0, 0.15, 0.3, 0.45],
  /** Plata por temporada de la mutual y cuánto baja el interés del banco. */
  mutual: [0, 1_500_000, 3_000_000, 5_000_000],
  mutualInteres: [0, 0.02, 0.04, 0.06],
  /** Parte que se ahorra de los viajes y gastos del plantel. */
  viajes: [0, 0.03, 0.05, 0.08],
};

/** La constructora que hace todas las obras del club (Luca). También puede ser sponsor. */
export const ICH = 'ICH';
/** Lo que baja el precio de las obras si ICH es el sponsor principal o uno de los chicos. */
export const ICH_SPONSOR = { principal: 0.25, chico: 0.15, fechas: 1 };

export const nivelConvenio = (c: Club | null | undefined, t: ConvenioTipo): number => c?.convenios?.find((x: Convenio) => x.tipo === t)?.nivel ?? 0;

/** El gimnasio del club se llama así (nombre puesto por Luca). También es el del convenio y puede ser sponsor. */
export const CRIMINAL = 'Criminal';
/** Criminal como sponsor, en niveles de gimnasio que presta: 0 = no es sponsor, 1 = sponsor chico, 2 = el principal. */
export const nivelCriminal = (c: Club | null | undefined): 0 | 1 | 2 => (c?.sponsor?.extra?.tipo === 'gimnasio' ? 2 : c?.sponsorsChicos?.some((s) => s.extra?.tipo === 'gimnasio') ? 1 : 0);
/** Lo que suma Criminal de afuera: vale el mejor entre el sponsor y el convenio, no se suman. */
export const sumaGimnasio = (c: Club | null | undefined) => Math.max(nivelCriminal(c), nivelConvenio(c, 'gimnasio'));
/** El gimnasio del club más lo que suma el sponsor o el convenio. */
export const nivelGimnasio = (c: Club | null | undefined) => (c?.inst?.gimnasio ?? 0) + sumaGimnasio(c);
export const textoGimnasio = (n: number) => `Es como tener ${n} ${n === 1 ? 'nivel' : 'niveles'} más de gimnasio: mejoran el físico más rápido, recuperan más energía y se lesionan menos entrenando.`;

/** ICH como sponsor: cuánto descuenta (0 = no es sponsor). */
export const ichSponsor = (c: Club): number =>
  c.sponsor?.extra?.tipo === 'obra' && c.sponsor.nombre === ICH ? ICH_SPONSOR.principal : c.sponsorsChicos?.some((s) => s.extra?.tipo === 'obras') ? ICH_SPONSOR.chico : 0;
/** Descuento en las obras: vale el mejor entre el sponsor y el convenio, no se suman. */
export const descuentoObras = (c: Club) => Math.max(ichSponsor(c), EFECTO.obraDescuento[nivelConvenio(c, 'constructora')]);
export const ahorroFechas = (c: Club) => Math.max(ichSponsor(c) ? ICH_SPONSOR.fechas : 0, EFECTO.obraFechas[nivelConvenio(c, 'constructora')]);
/** Los que cocinan en los terceros tiempos grandes, y que también pueden ser tu sponsor (nombre puesto por Luca: se escribe así). */
export const COCINA = 'Hollyfood';
/** Lo que bajan los viajes y gastos del plantel si ellos ponen las comidas de después de los partidos. */
export const AHORRO_COMIDAS = 0.05;
/** ¿Hollyfood es tu sponsor? Entonces los terceros tiempos y las comidas no cuestan nada. */
export const comidaGratis = (c: Club | null | undefined) => c?.sponsor?.extra?.tipo === 'comida';

/** Sponsor de comida saludable (nombre puesto por Luca). Índice: 0 = no es sponsor, 1 = sponsor chico, 2 = el principal. */
export const KAMPA = 'Kampa';
export const SANO = {
  /** Energía de más que recuperan por fecha. */
  energia: [0, 2, 4],
  /** Cuánto menos se cansan en el partido. */
  cansancio: [0, 0.03, 0.06],
  /** Menos lesiones, en el partido y entrenando. */
  lesion: [0, 0.05, 0.1],
  /** Chance por semana de que un jugador joven suba un punto de resistencia, dureza o velocidad. */
  fisico: [0, 0.015, 0.03],
};
/** Con nutricionista y Kampa juntos, como mucho se cansan esto menos. */
export const TOPE_CANSANCIO = 0.18;
export const nivelKampa = (c: Club | null | undefined): 0 | 1 | 2 => (c?.sponsor?.extra?.tipo === 'sano' ? 2 : c?.sponsorsChicos?.some((s) => s.extra?.tipo === 'sano') ? 1 : 0);
export const textoKampa = (n: 1 | 2) =>
  `Comida saludable para el plantel: recuperan ${SANO.energia[n]} de energía más por fecha, se cansan ${Math.round(SANO.cansancio[n] * 100)}% menos en los partidos, se lesionan ${Math.round(SANO.lesion[n] * 100)}% menos y mejoran ${n === 2 ? '' : 'un poco '}el físico.`;

/** Las dos inmobiliarias (nombres puestos por Luca): una abarata mucho los deptos, la otra consigue deptos mejores. */
export const INMOBILIARIAS = {
  rigueiro: { nombre: 'Rigueiro Propiedades', descuento: [0, 0.25, 0.5], estrellas: [0, 0, 0], convence: [0, 0, 0] },
  sosa: { nombre: 'Matías Sosa Propiedades', descuento: [0, 0.1, 0.25], estrellas: [0, 1, 2], convence: [0, 1, 2] },
};
export type Inmobiliaria = keyof typeof INMOBILIARIAS;
export const LAS_INMOBILIARIAS = Object.keys(INMOBILIARIAS) as Inmobiliaria[];
/** 0 = no es sponsor, 1 = sponsor chico, 2 = el principal. */
export const nivelInmobiliaria = (c: Club, k: Inmobiliaria): 0 | 1 | 2 => {
  const n = INMOBILIARIAS[k].nombre;
  return c.sponsor?.extra?.tipo === 'deptos' && c.sponsor.nombre === n ? 2 : c.sponsorsChicos?.some((s) => s.extra?.tipo === 'deptos' && s.nombre === n) ? 1 : 0;
};
const mejorDe = (c: Club, que: 'descuento' | 'estrellas' | 'convence') => Math.max(...LAS_INMOBILIARIAS.map((k) => INMOBILIARIAS[k][que][nivelInmobiliaria(c, k)]));
/** Si tenés las dos, los descuentos no se suman: vale el mejor. */
export const descuentoDeptos = (c: Club) => mejorDe(c, 'descuento');
export const estrellasDeptos = (c: Club) => mejorDe(c, 'estrellas');
/** Puntos de más por nivel de depto y por gusto del jugador. */
export const convenceDepto = (c: Club) => mejorDe(c, 'convence');
export function textoInmobiliaria(k: Inmobiliaria, n: 1 | 2): string {
  const x = INMOBILIARIAS[k];
  const menos = `cada depto para los jugadores te cuesta ${Math.round(x.descuento[n] * 100)}% menos`;
  return x.estrellas[n]
    ? `Inmobiliaria: consigue deptos mejores, que convencen más (${x.estrellas[n] === 1 ? 'una estrella' : 'dos estrellas'} más), y ${menos}.`
    : `Inmobiliaria: ${menos} mientras sea tu sponsor.`;
}

/** Clínicas y hospitales que pueden ser sponsors (idea de Luca, nombres inventados). */
export const CLINICAS = ['Hospital Privado El Faro', 'Clínica Los Aromos', 'Sanatorio del Parque', 'Hospital del Sur', 'Centro Médico La Loma', 'Clínica Bahía Serena'];
/** 0 = no es sponsor, 1 = sponsor chico, 2 = el principal. */
export const clinicaSponsor = (c: Club | null | undefined): 0 | 1 | 2 => (c?.sponsor?.extra?.tipo === 'clinica' ? 2 : c?.sponsorsChicos?.some((s) => s.extra?.tipo === 'clinica') ? 1 : 0);
/** Lo que ayuda con las lesiones: vale el mejor entre el sponsor y el convenio, no se suman. */
export const nivelClinica = (c: Club | null | undefined) => Math.max(clinicaSponsor(c), nivelConvenio(c, 'clinica'));
/** Parte del sueldo del equipo médico y de la obra social que paga la clínica, según sea sponsor chico o principal. */
export const CLINICA_PAGA = [0, 0.25, 0.5];
/** Los empleados que son del equipo médico. */
export const EQUIPO_MEDICO: readonly string[] = ['medico', 'kinesiologo', 'psicologo'];
export const textoClinica = (n: 1 | 2) =>
  `Atiende al plantel: los lesionados vuelven antes (${Math.round(EFECTO.clinicaCura[n] * 100)}% de chance por fecha de ganar una) y hay ${Math.round(EFECTO.clinicaLesion[n] * 100)}% menos de lesiones. Paga el ${CLINICA_PAGA[n] * 100}% del sueldo de tu médico, tu kinesiólogo y tu psicólogo, y la obra social de los jugadores te sale ${CLINICA_PAGA[n] * 100}% menos.`;

/** ¿Un sponsor tuyo es una obra social? Entonces la de los jugadores no cuesta nada. */
export const saludGratis = (c: Club) => c.sponsor?.extra?.tipo === 'salud' || !!c.sponsorsChicos?.some((s) => s.extra?.tipo === 'salud') || !!c.saludGracia;

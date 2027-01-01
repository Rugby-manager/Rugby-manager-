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

/** El gimnasio del club más lo que suma el convenio. */
export const nivelGimnasio = (c: Club | null | undefined) => (c?.inst?.gimnasio ?? 0) + nivelConvenio(c, 'gimnasio');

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

/** ¿Un sponsor tuyo es una obra social? Entonces la de los jugadores no cuesta nada. */
export const saludGratis = (c: Club) => c.sponsor?.extra?.tipo === 'salud' || !!c.sponsorsChicos?.some((s) => s.extra?.tipo === 'salud') || !!c.saludGracia;

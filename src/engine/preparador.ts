// Preparador físico. Solo hace dos cosas, para no repetir lo de los demás: el cansancio y la energía son
// del nutricionista; las lesiones, del médico y el kinesiólogo; y la suba de físico de cada semana, del gimnasio.
import type { AttrKey, Club } from './types';

/** Puntos de más que rinde el equipo en el último cuarto (desde el minuto 60) por cada estrella. */
export const CIERRE_POR_ESTRELLA = 0.6;
export const MINUTO_CIERRE = 60;
/** Cuánto menos físico pierden por temporada los de 30 para arriba, por cada estrella. */
export const CUIDADO_POR_ESTRELLA = 0.1;
export const EDAD_CUIDADO = 30;
export const FISICO: AttrKey[] = ['velocidad', 'resistencia', 'dureza'];

// staff.fisico guarda 0,6 por estrella, como los demás empleados.
const estrellas = (c?: Club | null) => (c?.staff?.fisico ?? 0) / 0.6;
/** Lo que suma en este momento del partido. */
export const cierre = (c: Club, minuto: number) => (minuto >= MINUTO_CIERRE ? CIERRE_POR_ESTRELLA * estrellas(c) : 0);
/** Parte del físico que no pierden los veteranos del club (0 a 0,5). */
export const cuidadoVeteranos = (c?: Club | null) => CUIDADO_POR_ESTRELLA * estrellas(c);

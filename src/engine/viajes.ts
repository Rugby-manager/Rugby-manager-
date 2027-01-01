// Localía y viajes: Rosario y los clubes de La Plata se hacen fuertes en su cancha,
// pero les cuesta un poco más cuando tienen que viajar.
import type { Club } from './types';

type Zona = 'rosario' | 'laplata';

const ZONA: Record<string, Zona> = { 'U-ROS': 'rosario', 'U-LPR': 'laplata', 'U-TIL': 'laplata', 'U-SLU': 'laplata' };

/** En puntos del motor, como TUNING.localia: `casa` se suma de local y `viaje` se resta de visitante. */
export const PESO_ZONA: Record<Zona, { casa: number; viaje: number }> = {
  rosario: { casa: 2.4, viaje: 1.8 },
  laplata: { casa: 1.8, viaje: 1.2 },
};

const zonaDe = (c: Club): Zona | undefined => ZONA[c.codigo ?? ''];

/** Lo que agrega la zona a la localía normal. Entre clubes de la misma zona no hay viaje: no cambia nada. */
export function localiaDeZona(home: Club, away: Club) {
  const h = zonaDe(home);
  const a = zonaDe(away);
  if (h === a) return { casa: 0, viaje: 0 };
  return { casa: h ? PESO_ZONA[h].casa : 0, viaje: a ? PESO_ZONA[a].viaje : 0 };
}

/** Aviso para el DT antes del partido (vacío si la zona no pesa). */
export function avisosLocalia(home: Club, away: Club, yo: string): string[] {
  const z = localiaDeZona(home, away);
  const out: string[] = [];
  if (z.casa) out.push(home.id === yo ? 'En casa se hacen fuertes: la cancha empuja más que a otros equipos.' : `${home.nombre} se hace muy fuerte en su cancha: va a costar más que contra otros.`);
  if (z.viaje) out.push(away.id === yo ? 'El viaje se siente: de visitante les cuesta un poco más.' : `${away.nombre} viene de viaje y de visitante le cuesta un poco más.`);
  return out;
}

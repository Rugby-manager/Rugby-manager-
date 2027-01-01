// Prestigio del club: cómo lo ve el resto del rugby. No es el tamaño del club (reputación) ni el
// prestigio del DT (ese va con vos cuando cambiás de club): este queda en el club.
// Sube con buenos terceros tiempos y jugadores en la Selección; baja si la hinchada se porta mal.
import { clamp, Rng } from './rng';
import { isDerby } from './extras';
import type { Club, Fixture, GameState } from './types';

/** Con 50 no suma ni resta nada: así las partidas viejas siguen igual. */
export const PRESTIGIO_CLUB_INICIAL = 50;
export const prestigioClub = (c: Club) => c.prestigio ?? PRESTIGIO_CLUB_INICIAL;

export function estadoPrestigio(p: number): { label: string; icono: string; texto: string } {
  if (p < 25) return { label: 'Manchado', icono: '🥀', texto: 'Nadie quiere venir a jugar acá. Los jugadores y los sponsors lo piensan dos veces.' };
  if (p < 42) return { label: 'Discutido', icono: '😬', texto: 'Se habla mal del club en el ambiente.' };
  if (p < 60) return { label: 'Normal', icono: '🏉', texto: 'Un club más: ni suma ni resta.' };
  if (p < 80) return { label: 'Respetado', icono: '🤝', texto: 'Da gusto jugar contra este club, y se nota a la hora de fichar.' };
  return { label: 'Ejemplar', icono: '🏅', texto: 'El club que todos ponen de ejemplo.' };
}

/** Lo que cambia las ganas de venir de un jugador (de −10 a +10; para fichar hacen falta 100). */
export const atractivoClub = (c: Club) => Math.round((prestigioClub(c) - 50) * 0.2);
/** Lo que cambia la plata que ofrecen los sponsors (±15%). */
export const factorSponsor = (c?: Club) => 1 + (c ? prestigioClub(c) - 50 : 0) * 0.003;
/** Lo que suma o resta a los socios en cada fecha (±0,2%). */
export const sociosPrestigio = (c: Club) => (prestigioClub(c) - 50) * 0.00004;

/** Sube o baja el prestigio de tu club y anota por qué. */
export function moverPrestigio(g: GameState, d: number, motivo: string) {
  const c = g.clubs[g.userClubId];
  const antes = prestigioClub(c);
  c.prestigio = clamp(antes + d, 0, 100);
  c.prestigioMotivos = [{ d, motivo }, ...(c.prestigioMotivos ?? [])].slice(0, 6);
}

/** Lo que sube el prestigio cuando se inaugura cada nivel del lugar de los viejos, y el piso que deja para siempre. */
export const PRESTIGIO_VIEJOS = { inaugurar: 3, piso: 4 };
/** El prestigio al que vuelve el club con el tiempo: 50, o más si cuidás a los viejos del club. */
export const prestigioBase = (c: Club) => PRESTIGIO_CLUB_INICIAL + PRESTIGIO_VIEJOS.piso * (c.inst?.viejos ?? 0);

/** Después de cada partido, lo bueno y lo malo se van olvidando de a poco. */
export function olvidarPrestigio(c: Club) {
  const p = prestigioClub(c);
  c.prestigio = Math.round((p + (prestigioBase(c) - p) * 0.04) * 10) / 10;
}

export const PRESTIGIO_CONVOCADO = { cada: 2, max: 6 };
/** Jugadores tuyos en la lista de la Selección. Devuelve cuánto subió. */
export function prestigioPorConvocados(g: GameState, cuantos: number): number {
  const d = Math.min(PRESTIGIO_CONVOCADO.max, cuantos * PRESTIGIO_CONVOCADO.cada);
  if (d) moverPrestigio(g, d, `${cuantos} ${cuantos === 1 ? 'convocado' : 'convocados'} a la Selección`);
  return d;
}

// ---------- Cuando la hinchada se porta mal ----------

export const PAPELON = { baja: 4, disculpa: 2, hinchadaDisculpa: 3, bancar: 2, hinchadaBancar: 3 };

const PAPELONES: ((rival: string) => { titulo: string; texto: string })[] = [
  (r) => ({ titulo: 'Silbaron al pateador', texto: `Tu hinchada silbó e insultó al pateador de ${r} en cada penal. En el rugby eso no se hace.` }),
  () => ({ titulo: 'Insultos al árbitro', texto: 'Tu gente insultó al árbitro todo el partido y lo esperó a la salida.' }),
  (r) => ({ titulo: 'Cantitos contra el rival', texto: `Hubo cantos pesados contra la gente de ${r}. Varias familias se fueron antes.` }),
  (r) => ({ titulo: 'Volaron botellas', texto: `Tiraron botellas de plástico al lado del banco de ${r}. No hubo heridos, pero salió en todos lados.` }),
];

/** Qué tan probable es un papelón: más en clásicos, si perdiste, si la gente está enojada o si la bancaste con plata. */
export function riesgoPapelon(g: GameState, f: Fixture, ganador: string | null, plus = 0): number {
  const c = g.clubs[g.userClubId];
  const h = c.hinchada ?? 60;
  const r = 0.02 + (isDerby(g.clubs[f.home], g.clubs[f.away]) ? 0.08 : 0) + (ganador && ganador !== c.id ? 0.04 : 0) + (h < 20 ? 0.12 : h < 40 ? 0.06 : 0) + plus;
  // De visitante viaja menos gente.
  return f.home === c.id ? r : r * 0.6;
}

/** Después de un partido oficial tuyo. Si hubo papelón, baja el prestigio y queda esperando qué hacés. */
export function prestigioTrasPartido(g: GameState, f: Fixture, ganador: string | null, plus: number, rng: Rng): string | null {
  // Lo que no contestaste del partido anterior ya pasó.
  g.papelon = undefined;
  if (!f.result || f.comp === 'AMISTOSO') return null;
  const c = g.clubs[g.userClubId];
  olvidarPrestigio(c);
  if (!rng.chance(riesgoPapelon(g, f, ganador, plus))) return null;
  const rival = g.clubs[f.home === c.id ? f.away : f.home];
  const p = rng.pick(PAPELONES)(rival.nombre);
  moverPrestigio(g, -PAPELON.baja, p.titulo);
  g.papelon = { fixtureId: f.id, ...p };
  return `${p.texto} El prestigio del club baja ${PAPELON.baja}.`;
}

/** Pedís disculpas o bancás a tu gente. */
export function responderPapelon(g: GameState, disculpas: boolean): string {
  if (!g.papelon) throw new Error('Ya pasó.');
  g.papelon = undefined;
  const c = g.clubs[g.userClubId];
  const hin = (d: number) => (c.hinchada = clamp((c.hinchada ?? 60) + d, 0, 100));
  if (disculpas) {
    moverPrestigio(g, PAPELON.disculpa, 'Disculpas públicas');
    hin(-PAPELON.hinchadaDisculpa);
    return 'El club pidió disculpas. En el ambiente lo valoraron; a algunos de la tribuna no les gustó.';
  }
  moverPrestigio(g, -PAPELON.bancar, 'Bancaste a la hinchada');
  hin(PAPELON.hinchadaBancar);
  return 'La tribuna te aplaude. Afuera del club, no tanto.';
}

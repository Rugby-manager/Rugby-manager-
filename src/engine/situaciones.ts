// Opciones de juego por situación: scrum, line, penales, rucks y mauls. Las usa el partido (match.ts) y las pantallas.
import type { CuandoPreguntar, JugadaScrum, LineDef, LineJuego, MaulDef, PenalOpcion, PenalPolicy, RuckDef, ScrumDef, SituacionTipo, Tactics, ZonaPenal } from './types';

/** Lo que hace el equipo si el entrenador no eligió nada. */
export const SIT_DEFAULT = { scrumDef: 'bancar', lineDef: 'saltar', ruckDef: 'marcar', maulDef: 'detener' } as const satisfies Partial<Tactics>;

/** Las partidas viejas guardaban el maul como un lugar donde tirar el line. */
export const lineJuegoDe = (t: Tactics): LineJuego => t.lineJuego ?? (t.line === 'maul' ? 'maul' : 'normal');

export interface Opcion<T extends string> {
  v: T;
  l: string;
  /** Qué pasa si la elegís, en palabras. */
  d: string;
}

export const SCRUM_OPS: Opcion<JugadaScrum>[] = [
  { v: 'normal', l: 'Normal', d: 'Ganar la pelota y jugar.' },
  { v: 'empujar', l: 'Empujar', d: 'Rinde si tu scrum es más fuerte; si no, te lo dan vuelta. Cansa a los forwards.' },
  { v: 'rapida', l: 'Sacar rápido', d: 'Pelota rápida para los backs. Ideal si su scrum es mejor: no les da tiempo a empujar.' },
  { v: 'penal', l: 'Forzar penal', d: 'Con mejor scrum te cobran penales a favor. Con peor scrum, te los cobran en contra.' },
  { v: 'octavo', l: 'Jugada del 8', d: 'El 8 levanta y arranca: más tries de los forwards.' },
];
export const SCRUM_DEF_OPS: Opcion<ScrumDef>[] = [
  { v: 'empujar', l: 'Empujar', d: 'Para robarles el scrum si el tuyo es más fuerte. Si no, tus forwards quedan atrapados.' },
  { v: 'bancar', l: 'Solo bancarlo', d: 'Aguantar sin arriesgar: no robás casi nada, pero no hacés penales ni te cansás.' },
  { v: 'penal', l: 'Forzar penal', d: 'Buscar que les cobren a ellos. Con un scrum más débil, el penal te lo cobran a vos.' },
];
export const LINE_OPS: Opcion<LineJuego>[] = [
  { v: 'normal', l: 'Variado', d: 'Un poco de todo: a veces maul, a veces se juega.' },
  { v: 'maul', l: 'Line y maul', d: 'Ganarla y empujar. Muy bueno con un pack fuerte, salvo que te estén esperando.' },
  { v: 'abrir', l: 'Abrirla', d: 'Pelota para los backs. Mejor todavía si el rival se queda esperando el maul.' },
  { v: 'jugada', l: 'Jugada de line', d: 'Jugada ensayada: si sale es medio try, pero es más fácil perder la pelota.' },
];
export const LINE_DEF_OPS: Opcion<LineDef>[] = [
  { v: 'saltar', l: 'Saltar', d: 'Pelearla arriba para robar lines. Si la ganan ellos, el maul te agarra mal parado.' },
  { v: 'maul', l: 'Esperar maul', d: 'Regalar el salto y frenar el maul. Si la abren, llegás tarde.' },
];
export const RUCK_DEF_OPS: Opcion<RuckDef>[] = [
  { v: 'comprometer', l: 'Comprometer gente', d: 'Robás más pelotas, pero quedan menos defendiendo, hacés más penales y te cansás.' },
  { v: 'marcar', l: 'Solo marcarlos', d: 'Todos parados en la línea de defensa. Robás poco, pero cuesta más quebrarte.' },
];
export const MAUL_DEF_OPS: Opcion<MaulDef>[] = [
  { v: 'meter', l: 'Meter gente', d: 'Frena el maul con más forwards. Cansa, y si la abren quedan huecos.' },
  { v: 'detener', l: 'Solo detener', d: 'Aguantarlo con los justos, sin arriesgar.' },
  { v: 'desarmar', l: 'Desarmarlo', d: 'Si sale, se termina el maul. Si sale mal, puede ser penal en contra cerca de tu ingoal.' },
];

export const ZONAS: ZonaPenal[] = ['propias', 'mitad', 'rival22', 'rival5'];
export const ZONA_LABEL: Record<ZonaPenal, string> = { propias: 'En tus 22', mitad: 'En mitad de cancha', rival22: 'En las 22 rivales', rival5: 'En las 5 rivales' };
export const PENAL_LABEL: Record<PenalOpcion, string> = { line: 'Line', scrum: 'Scrum', jugar: 'Jugarla', palos: 'Palos' };
/** Desde las 22 propias los palos quedan a más de 80 metros: no se ofrece. */
export const opcionesPenal = (z: ZonaPenal): PenalOpcion[] => (z === 'propias' ? ['line', 'scrum', 'jugar'] : ['line', 'scrum', 'jugar', 'palos']);
export const planPenal = (t: Tactics, z: ZonaPenal): PenalPolicy => t.penales?.[z] ?? 'preguntar';

interface Fuerzas {
  scrum: number;
  line: number;
  F: number;
  ruck: number;
}

/** Lo que eligen los equipos de la computadora, según su estilo y en qué son mejores que el rival. */
export function conIA(t: Tactics, yo: Fuerzas, rival: Fuerzas): Tactics {
  const ds = yo.scrum - rival.scrum;
  return {
    ...t,
    scrum: t.scrum ?? (ds > 4 ? 'penal' : ds > 1 ? 'empujar' : t.ataque === 'abrir' || ds < -3 ? 'rapida' : 'normal'),
    lineJuego: t.lineJuego ?? (t.line === 'maul' || t.ataque === 'forwards' ? 'maul' : t.ataque === 'abrir' ? 'abrir' : 'normal'),
    scrumDef: t.scrumDef ?? (ds > 4 ? 'penal' : ds > 1 ? 'empujar' : 'bancar'),
    lineDef: t.lineDef ?? (yo.line >= rival.line - 2 ? 'saltar' : 'maul'),
    ruckDef: t.ruckDef ?? (t.defensa === 'agresiva' && yo.ruck >= rival.ruck - 3 ? 'comprometer' : 'marcar'),
    maulDef: t.maulDef ?? (t.defensa === 'agresiva' ? 'desarmar' : t.defensa === 'conservadora' ? 'meter' : 'detener'),
  };
}

/** Cómo se muestra cada situación cuando el partido te pregunta. `fuerza`: qué se compara con el rival. */
export const SITUACION: Record<SituacionTipo, { titulo: string; ops: Opcion<string>[]; fuerza: 'scrum' | 'line' | 'ruck' | 'F'; fuerzaL: string }> = {
  scrum: { titulo: 'Scrum a favor', ops: SCRUM_OPS, fuerza: 'scrum', fuerzaL: 'Scrum' },
  lineJuego: { titulo: 'Line a favor', ops: LINE_OPS, fuerza: 'line', fuerzaL: 'Line' },
  scrumDef: { titulo: 'Scrum de ellos', ops: SCRUM_DEF_OPS, fuerza: 'scrum', fuerzaL: 'Scrum' },
  lineDef: { titulo: 'Line de ellos', ops: LINE_DEF_OPS, fuerza: 'line', fuerzaL: 'Line' },
  ruckDef: { titulo: 'Ruck de ellos', ops: RUCK_DEF_OPS, fuerza: 'ruck', fuerzaL: 'Ruck' },
  maulDef: { titulo: '¡Te arman un maul!', ops: MAUL_DEF_OPS, fuerza: 'F', fuerzaL: 'Forwards' },
};
/** Lo que tiene elegido el entrenador para esa situación. */
export const planDe = (t: Tactics, tipo: SituacionTipo): string => (tipo === 'scrum' ? t.scrum ?? 'normal' : tipo === 'lineJuego' ? lineJuegoDe(t) : t[tipo] ?? SIT_DEFAULT[tipo]);

export const CUANDO_OPS: Opcion<CuandoPreguntar>[] = [
  { v: 'importantes', l: 'Las importantes', d: 'El partido para y elegís vos cuando la pelota está cerca de un ingoal. En las demás se usa lo que dejaste elegido acá.' },
  { v: 'todas', l: 'Todas', d: 'Para en cada scrum y line, y en los rucks y mauls de ellos. El partido se hace bastante más largo.' },
  { v: 'nunca', l: 'Nunca', d: 'No para: se usa siempre lo que dejaste elegido acá.' },
];

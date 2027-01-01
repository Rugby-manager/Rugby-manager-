// Opciones de juego por situación: scrum, line, penales, rucks y mauls. Las usa el partido (match.ts) y las pantallas.
import type { Ataque22, CuandoPreguntar, JuegoMedio, JugadaLine, JugadaSalida, JugadaScrum, LineDef, LineJuego, MaulDef, MomentoTipo, PenalOpcion, PenalPolicy, RuckDef, Salida22, ScrumDef, SituacionTipo, Tactics, ZonaPenal } from './types';

/** Lo que hace el equipo si el entrenador no eligió nada. */
export const SIT_DEFAULT = { scrumDef: 'bancar', lineDef: 'saltar', ruckDef: 'marcar', maulDef: 'detener', ataque22: 'normal', salida22: 'normal', juego: 'normal' } as const satisfies Partial<Tactics>;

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
  { v: 'despejar', l: 'Despejar', d: 'Ganarla y patear al touch. Si la patada es mala, la pelota le queda viva al rival. Si lo dejás elegido, lo hacen solo en tus 22.' },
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
  { v: 'despejar', l: 'Despejar', d: 'Ganarla y patear al touch. Si la patada es mala, la pelota le queda viva al rival. Si lo dejás elegido, lo hacen solo en tus 22.' },
];
/** Dónde se tira el line propio. */
export const LINE_TIRO_OPS: Opcion<Exclude<JugadaLine, 'maul'>>[] = [
  { v: 'corto', l: 'Adelante', d: 'Mejor para armar el maul; peor para abrirla.' },
  { v: 'medio', l: 'Al medio', d: 'La más segura: es la que menos te roban.' },
  { v: 'fondo', l: 'Atrás', d: 'Mejor para abrirla o patear, pero es la más fácil de perder.' },
];
export const tiroDe = (t: Tactics): Exclude<JugadaLine, 'maul'> => (!t.line || t.line === 'maul' ? 'medio' : t.line);
export const LINE_DEF_OPS: Opcion<LineDef>[] = [
  { v: 'saltar', l: 'Saltar', d: 'Pelearla arriba para robar lines. Si la ganan ellos, el maul te agarra mal parado.' },
  { v: 'maul', l: 'Esperar maul', d: 'Regalar el salto y frenar el maul. Si la abren, llegás tarde.' },
  { v: 'torre', l: 'Cruzar la torre', d: 'Si sale, la pelota es tuya. Si sale mal, penal en contra y puede haber amarilla.' },
];
export const RUCK_DEF_OPS: Opcion<RuckDef>[] = [
  { v: 'comprometer', l: 'Comprometer gente', d: 'Robás más pelotas, pero quedan menos defendiendo, hacés más penales y te cansás.' },
  { v: 'marcar', l: 'Solo marcarlos', d: 'Todos parados en la línea de defensa. Robás poco, pero cuesta más quebrarte.' },
  { v: 'contra', l: 'Forzar contra ruck', d: 'Pasarlos por arriba. Con un pack bastante más fuerte, la robás o les cobran retención. Si no, penal en contra; si se juntan varios, hay amarilla.' },
];
export const MAUL_DEF_OPS: Opcion<MaulDef>[] = [
  { v: 'meter', l: 'Meter gente', d: 'Frena el maul con más forwards. Cansa, y si la abren quedan huecos.' },
  { v: 'detener', l: 'Solo detener', d: 'Aguantarlo con los justos, sin arriesgar.' },
  { v: 'desarmar', l: 'Desarmarlo', d: 'Si sale, se termina el maul. Si sale mal, puede ser penal en contra cerca de tu ingoal.' },
];
export const ATAQUE22_OPS: Opcion<Ataque22>[] = [
  { v: 'normal', l: 'Jugar normal', d: 'Fase tras fase, con paciencia.' },
  { v: 'pick', l: 'Pick and go', d: 'Los forwards pegados al ruck. Rinde si tu pack es más fuerte, y saca penales.' },
  { v: 'abrir', l: 'Abrirla a la punta', d: 'Rápido para los backs. Rinde si los tuyos son mejores. Con lluvia, ojo.' },
  { v: 'cruzada', l: 'Patada cruzada', d: 'Al rincón para el wing: o es try, o la perdés.' },
  { v: 'drop', l: 'Drop', d: 'Tres puntos si el apertura la mete. Depende de tu pateador.' },
];
export const SALIDA22_OPS: Opcion<Salida22>[] = [
  { v: 'normal', l: 'Jugar normal', d: 'Unas fases para acomodarse y ver qué aparece.' },
  { v: 'patear', l: 'Patear al touch', d: 'Si es buena, sale al touch y salís del apuro. Si es mala, la pelota le queda viva al rival.' },
  { v: 'cajon', l: 'Patada al cajón', d: 'La patea el medio scrum. Si es buena, la recuperás o los encerrás; si es mala, line de ellos cerca de tu ingoal.' },
  { v: 'alta', l: 'Bomba arriba', d: 'A pelearla en el aire: la bajás vos, se les cae o se la quedan ellos. Si sale corta, es un regalo.' },
  { v: 'jugar', l: 'Salir jugando', d: 'De contra desde el fondo: puede ser un tryazo, o un try de ellos.' },
];

export const JUEGO_OPS: Opcion<JuegoMedio>[] = [
  { v: 'normal', l: 'Jugar normal', d: 'Fase tras fase, buscando el hueco.' },
  { v: 'bomba', l: 'Bomba arriba', d: 'Alta y a pelearla: la bajás y avanzás, se les cae (scrum tuyo más adelante) o se la quedan ellos.' },
  { v: 'pick', l: 'Cargar con los forwards', d: 'Chocar y avanzar. Rinde si tu pack es más fuerte, y saca penales.' },
  { v: 'abrir', l: 'Abrirla a la punta', d: 'Rápido para los backs. Rinde si los tuyos son mejores. Con lluvia, ojo.' },
];
export const SALIDA_OPS: Opcion<JugadaSalida>[] = [
  { v: 'larga', l: 'Larga', d: 'Lejos y a defender. Se les puede caer en sus 22, pero ojo: te pueden devolver un 50/22.' },
  { v: 'alta', l: 'Alta a las 10', d: 'A pelearla en el aire. Conviene si tus saltadores son mejores.' },
  { v: 'corta', l: 'Corta', d: 'Para recuperarla. Si no llega a los 10, scrum o line de ellos en mitad de cancha.' },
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
  /** Cuánto emboca su pateador (0 a 1). */
  kickPct?: number;
}

/** Lo que eligen los equipos de la computadora, según su estilo y en qué son mejores que el rival. */
export function conIA(t: Tactics, yo: Fuerzas, rival: Fuerzas): Tactics {
  const ds = yo.scrum - rival.scrum;
  return {
    ...t,
    scrum: t.scrum ?? (ds > 4 ? 'penal' : ds > 1 ? 'empujar' : t.ataque === 'abrir' || ds < -3 ? 'rapida' : 'normal'),
    line: t.line && t.line !== 'maul' ? t.line : t.line === 'maul' || t.ataque === 'forwards' ? 'corto' : t.ataque === 'abrir' ? 'fondo' : 'medio',
    // Encerrados en sus 22, patean si tienen con quién.
    salida22: t.salida22 ?? (t.ataque !== 'abrir' && (yo.kickPct ?? 0) >= 0.7 ? 'patear' : 'normal'),
    salida: t.salida ?? (yo.line > rival.line + 5 ? 'alta' : 'larga'),
    lineJuego: t.lineJuego ?? (t.line === 'maul' || t.ataque === 'forwards' ? 'maul' : t.ataque === 'abrir' ? 'abrir' : 'normal'),
    scrumDef: t.scrumDef ?? (ds > 4 ? 'penal' : ds > 1 ? 'empujar' : 'bancar'),
    lineDef: t.lineDef ?? (yo.line >= rival.line - 2 ? 'saltar' : 'maul'),
    ruckDef: t.ruckDef ?? (yo.ruck + yo.F > rival.ruck + rival.F + 14 ? 'contra' : t.defensa === 'agresiva' && yo.ruck >= rival.ruck - 3 ? 'comprometer' : 'marcar'),
    maulDef: t.maulDef ?? (t.defensa === 'agresiva' ? 'desarmar' : t.defensa === 'conservadora' ? 'meter' : 'detener'),
  };
}

/** Cómo se muestra cada situación cuando el partido te pregunta. `fuerza`: qué se compara con el rival. */
export const SITUACION: Record<SituacionTipo, { titulo: string; ops: Opcion<string>[]; fuerza: 'scrum' | 'line' | 'ruck' | 'F' | 'B'; fuerzaL: string }> = {
  scrum: { titulo: 'Scrum a favor', ops: SCRUM_OPS, fuerza: 'scrum', fuerzaL: 'Scrum' },
  lineJuego: { titulo: 'Line a favor', ops: LINE_OPS, fuerza: 'line', fuerzaL: 'Line' },
  scrumDef: { titulo: 'Scrum de ellos', ops: SCRUM_DEF_OPS, fuerza: 'scrum', fuerzaL: 'Scrum' },
  lineDef: { titulo: 'Line de ellos', ops: LINE_DEF_OPS, fuerza: 'line', fuerzaL: 'Line' },
  ruckDef: { titulo: 'Ruck de ellos', ops: RUCK_DEF_OPS, fuerza: 'ruck', fuerzaL: 'Ruck' },
  ataque22: { titulo: '¡Estás en las 22 de ellos!', ops: ATAQUE22_OPS, fuerza: 'B', fuerzaL: 'Backs' },
  salida22: { titulo: 'Encerrado en tus 22', ops: SALIDA22_OPS, fuerza: 'B', fuerzaL: 'Backs' },
  juego: { titulo: 'La pelota es tuya en mitad de cancha', ops: JUEGO_OPS, fuerza: 'B', fuerzaL: 'Backs' },
  maulDef: { titulo: '¡Te arman un maul!', ops: MAUL_DEF_OPS, fuerza: 'F', fuerzaL: 'Forwards' },
};
/** Lo que tiene elegido el entrenador para esa situación. */
export const planDe = (t: Tactics, tipo: SituacionTipo): string => (tipo === 'scrum' ? t.scrum ?? 'normal' : tipo === 'lineJuego' ? lineJuegoDe(t) : t[tipo] ?? SIT_DEFAULT[tipo]);

export const CUANDO_OPS: Opcion<CuandoPreguntar>[] = [
  { v: 'pocas', l: 'Pocas', d: 'Solo algunas jugadas cerca de un ingoal, las tarjetas y el final del partido.' },
  { v: 'importantes', l: 'Bastantes', d: 'Las jugadas cerca de un ingoal, algunas más en mitad de cancha, las salidas, las tarjetas y los momentos clave. En las demás se usa lo que dejaste elegido acá.' },
  { v: 'todas', l: 'Todas', d: 'Para en cada scrum, line, ruck, maul y salida. El partido se hace bastante más largo.' },
  { v: 'nunca', l: 'Nunca', d: 'No para: se usa siempre lo que dejaste elegido acá.' },
];

/** Lo que cambia por un rato: cuánto ataca el tuyo, cuánto ataca el rival y cuánto se frena el reloj. */
export interface Efecto {
  propio: number;
  rival: number;
  /** Chance de que una jugada se vaya en hacer correr el reloj. */
  lento?: number;
  /** Más (o menos) penales a favor. */
  penales?: number;
  /** Energía de más que gastan los forwards en cada jugada. */
  cansa?: number;
}
export interface OpcionMomento extends Opcion<string> {
  ef?: Efecto;
  /** Cambia la táctica por lo que queda del partido. */
  tactica?: Partial<Tactics>;
}
/** El primero de cada lista es "seguir igual": es lo que se usa si no elegís nada. */
export const MOMENTOS: Record<MomentoTipo, { titulo: string; texto: string; ops: OpcionMomento[] }> = {
  rumbo: {
    titulo: '¿Cómo seguimos?', texto: 'Tu capitán mira al banco. Lo que elijas vale por el resto del partido.',
    ops: [
      { v: 'igual', l: 'Seguir igual', d: 'El plan está bien.' },
      { v: 'cerrar', l: 'Cerrar el juego', d: 'Forwards y patadas: ganar metros y vivir de los penales.', tactica: { ataque: 'forwards', pie: 'mucho' } },
      { v: 'abrir', l: 'Abrir la cancha', d: 'Mover la pelota con los backs y patear poco.', tactica: { ataque: 'abrir', pie: 'poco' } },
      { v: 'presionar', l: 'Salir a presionar', d: 'Defensa agresiva: menos tries en contra, más penales y tarjetas.', tactica: { defensa: 'agresiva' } },
    ],
  },
  unoMenos: {
    titulo: '¡Quedaste con uno menos!', texto: '¿Cómo aguantamos?',
    ops: [
      { v: 'seguir', l: 'Jugar igual', d: 'Como si estuvieran los quince.' },
      { v: 'aguantar', l: 'Cerrarse atrás', d: 'Todos a defender: te atacan menos, pero vos casi no atacás.', ef: { propio: 0.6, rival: 0.72 } },
      { v: 'reloj', l: 'Hacer correr el reloj', d: 'Caminar a cada scrum y guardar la pelota: se juega menos.', ef: { propio: 0.8, rival: 0.95, lento: 0.35 } },
      { v: 'atacar', l: 'Salir a atacar igual', d: 'Nadie se lo espera. Más tries de los dos lados.', ef: { propio: 1.3, rival: 1.25 } },
    ],
  },
  unoMas: {
    titulo: '¡Ellos tienen uno menos!', texto: 'Son unos minutos: ¿cómo los aprovechamos?',
    ops: [
      { v: 'seguir', l: 'Jugar igual', d: 'Sin apurarse: el hueco aparece solo.' },
      { v: 'apurar', l: 'Apurar todo', d: 'Jugar rápido a lo ancho. Más tries, pero quedás más expuesto.', ef: { propio: 1.3, rival: 1.25 } },
      { v: 'castigar', l: 'Castigarlos adelante', d: 'Empujar con los forwards para sacar penales. Cansa.', ef: { propio: 0.95, rival: 1, penales: 1.5, cansa: 0.3 } },
    ],
  },
  finalArriba: {
    titulo: 'Últimos minutos: vas ganando', texto: '¿Cuidamos la ventaja?',
    ops: [
      { v: 'seguir', l: 'Seguir jugando', d: 'No cambiar lo que funciona.' },
      { v: 'cuidar', l: 'Dormir el partido', d: 'Guardar la pelota y que corra el reloj. Casi no atacás.', ef: { propio: 0.65, rival: 0.95, lento: 0.35 } },
      { v: 'liquidar', l: 'Ir a liquidarlo', d: 'Un try más y se termina. Si sale mal, los metés en partido.', ef: { propio: 1.3, rival: 1.25 } },
    ],
  },
  finalAbajo: {
    titulo: 'Últimos minutos: vas perdiendo', texto: '¡Hay que ir a buscarlo!',
    ops: [
      { v: 'seguir', l: 'Mantener la calma', d: 'Con paciencia, la chance llega.' },
      { v: 'apurar', l: 'Apurar el juego', d: 'Más ritmo y más riesgo. Cansa un poco.', ef: { propio: 1.25, rival: 1.2, cansa: 0.2 } },
      { v: 'todo', l: '¡A todo o nada!', d: 'Todos al ataque y nadie atrás. O lo das vuelta, o te golean.', ef: { propio: 1.6, rival: 1.55, cansa: 0.4 } },
    ],
  },
  finalIgual: {
    titulo: 'Últimos minutos: están empatados', texto: '¿Qué hacemos?',
    ops: [
      { v: 'seguir', l: 'Seguir igual', d: 'El partido está para cualquiera.' },
      { v: 'seguro', l: 'No regalar nada', d: 'Defender bien y cuidar el empate.', ef: { propio: 0.75, rival: 0.75 } },
      { v: 'ganar', l: 'Ir a ganarlo', d: 'Arriesgar: lo gana uno de los dos.', ef: { propio: 1.35, rival: 1.3 } },
    ],
  },
};

// La vida afuera de la cancha: son amateurs, así que se casan, viajan, rinden finales y se reciben.
// Cada tanto uno te avisa que no está y vos decidís cómo lo tomás.
import { Rng, clamp } from './rng';
import { isAvailable } from './players';
import { esPers } from './personalidad';
import { fechaRonda } from './calendario';
import type { GameState, Player } from './types';

export type TipoVida = 'casamiento' | 'viaje' | 'final' | 'recibida' | 'macana' | 'despedida';
/** Lo que les pasa por no quedarse quietos en la semana. */
export type Macana = 'bautismo' | 'futbol' | 'boliche' | 'copas' | 'padel' | 'asado';

export interface VidaEvento {
  id: string;
  tipo: TipoVida;
  players: string[];
  round: number;
  /** Casamiento: el primero de la lista es el que se casa (si no, es de un amigo de todos). */
  propio?: boolean;
  macana?: Macana;
  /** Viaje: se va a esquiar (en nuestro verano, allá es invierno). */
  esqui?: boolean;
  /** Viaje o lesión: cuántas fechas falta. */
  fechas?: number;
}

export interface Vida {
  evento?: VidaEvento | null;
  /** Fecha del último evento, para que no se junten. */
  ultima?: { temporada: number; round: number };
  /** Finales que se rinden esta fecha. */
  finales?: { playerId: string; chance: number }[];
  /** Temporada en la que prohibiste los bautismos. */
  sinBautismos?: number;
  /** El que ya tuvo la despedida de soltero: es el próximo en casarse. */
  novio?: string;
}

export interface OpcionVida {
  texto: string;
  efecto: string;
}

/** Chance por fecha de que pase algo (con el descanso entre uno y otro da unas 6 o 7 veces por temporada). */
export const CHANCE_VIDA = 0.42;
/** Nunca se va gente si quedan menos sanos que esto. */
export const MIN_DISPONIBLES = 21;

const CARRERAS = ['Abogacía', 'Contador', 'Ingeniería', 'Medicina', 'Arquitectura', 'Kinesiología', 'Educación Física', 'Veterinaria', 'Administración', 'Agronomía'];
const DESTINOS = ['a Bariloche', 'a Brasil', 'a las Cataratas', 'a Mendoza', 'a Salta', 'a Uruguay', 'a Córdoba', 'a la nieve', 'a Europa', 'a la costa'];
/** Para esquiar en enero o febrero hay que ir al norte. */
const NIEVE = ['a Andorra', 'a los Alpes', 'a Aspen', 'a Colorado', 'a los Pirineos'];
/** Meses (0 = enero) en los que se va la gente a esquiar y en los que más se hacen las despedidas. */
const MESES_ESQUI = [0, 1];
const MESES_DESPEDIDA = [2, 3, 9];

/** Las macanas que terminan en lesión: qué se hizo y cuántas fechas puede faltar. */
const LESION_RARA: Record<Exclude<Macana, 'copas'>, { icono: string; banda: string; titulo: (a: string) => string; cuento: string; lesion: string; min: number; max: number }> = {
  bautismo: { icono: '💈', banda: 'Bautismo', titulo: (a) => `Se les fue la mano con ${a}`, cuento: 'Lo bautizaron por debutar en el plantel y se pasaron de rosca: terminó en la guardia.', lesion: 'Golpe en el bautismo', min: 1, max: 3 },
  futbol: { icono: '⚽', banda: 'Lesión rara', titulo: (a) => `${a} se lesionó jugando al fútbol`, cuento: 'Se fue a jugar un fútbol 5 con los amigos y se dobló el tobillo solo, sin que lo tocara nadie.', lesion: 'Esguince jugando al fútbol con los amigos', min: 1, max: 4 },
  boliche: { icono: '🪩', banda: 'Noche complicada', titulo: (a) => `${a} se fajó con un patovica`, cuento: 'Lo encontraron en la puerta de un boliche, a las piñas con el patovica. Ganó el patovica.', lesion: 'Mano hinchada y un ojo negro', min: 1, max: 2 },
  padel: { icono: '🎾', banda: 'Lesión rara', titulo: (a) => `${a} se lesionó jugando al pádel`, cuento: 'Fue por una pelota imposible y se llevó puesto el vidrio.', lesion: 'Golpe en el hombro jugando al pádel', min: 1, max: 3 },
  asado: { icono: '🔪', banda: 'Lesión rara', titulo: (a) => `${a} se cortó haciendo un asado`, cuento: 'Quiso cortar el vacío en el aire, como en los videos. Le dieron seis puntos en la mano.', lesion: 'Corte en la mano haciendo un asado', min: 1, max: 2 },
};

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Qué estudia (sale del id: siempre es la misma carrera). */
export const carreraDe = (p: Player) => CARRERAS[hash(`${p.id}|estudio`) % CARRERAS.length];
const destinoDe = (e: VidaEvento) => e.esqui ? NIEVE[hash(e.id + e.players[0]) % NIEVE.length] : (e.fechas === 1 ? DESTINOS.filter((d) => d !== 'a Europa') : DESTINOS)[hash(e.id + e.players[0]) % (e.fechas === 1 ? DESTINOS.length - 1 : DESTINOS.length)];

const nom = (p: Player) => `${p.nombre} ${p.apellido}`;
const lista = (ps: Player[]) => ps.map((p) => p.apellido).join(', ').replace(/, ([^,]*)$/, ' y $1');
const nFechas = (n: number) => `${n} ${n === 1 ? 'fecha' : 'fechas'}`;
const mov = (p: Player, d: number) => (p.moral = clamp(p.moral + d, 20, 100));
const cansar = (p: Player, d: number) => (p.energia = clamp(p.energia - d, 5, 100));

/** Los que participan y siguen en tu club. */
const deTuClub = (g: GameState, e: VidaEvento) => e.players.map((id) => g.players[id]).filter((p) => p && p.clubId === g.userClubId);

export function describirVida(g: GameState, e: VidaEvento): { banda: string; icono: string; titulo: string; texto: string; opciones: OpcionVida[] } {
  const ps = deTuClub(g, e);
  const a = ps[0];
  if (e.tipo === 'casamiento') {
    const inv = e.propio ? ps.slice(1) : ps;
    const van = inv.length === 1 ? 'viene' : 'vienen';
    return {
      banda: 'Casamiento',
      icono: '💍',
      titulo: e.propio ? `¡Se casa ${a.apellido}!` : `${lista(ps)}: tienen casamiento`,
      texto: e.propio
        ? `${nom(a)}: "Profe, este sábado no juego, me caso." Y después se va de luna de miel, así que falta 2 fechas.${inv.length ? ` Además ${inv.length === 1 ? 'está invitado' : 'están invitados'} ${lista(inv)}.` : ''}`
        : `"Profe, hoy no jugamos, tenemos casamiento." Se casa un amigo de ${lista(ps)}, justo el día del partido.`,
      opciones: [
        { texto: 'Que vayan y disfruten', efecto: `Contentos (+8 de moral). ${inv.length ? `${lista(inv)} ${inv.length === 1 ? 'se pierde' : 'se pierden'} esta fecha.` : 'No juega 2 fechas.'}` },
        ...(inv.length
          ? [
              { texto: 'Que vayan, pero al partido vienen', efecto: `${lista(inv)} ${van} sin dormir: entre 14 y 24 de energía menos, y +3 de moral.` },
              { texto: 'El sábado se juega', efecto: `${lista(inv)} se ${inv.length === 1 ? 'pierde' : 'pierden'} la fiesta (−10 de moral). Alguno puede ir igual.` },
            ]
          : []),
      ],
    };
  }
  if (e.tipo === 'viaje') {
    const n = e.fechas ?? 1;
    return {
      banda: e.esqui ? 'Viaje a la nieve' : 'Viaje familiar',
      icono: e.esqui ? '⛷️' : '✈️',
      titulo: e.esqui ? `${a.apellido} se va a esquiar` : `${a.apellido} se va de viaje`,
      texto: `${nom(a)}: "Che, me voy ${e.esqui ? `a esquiar ${destinoDe(e)}, que allá es invierno` : `${destinoDe(e)} con la familia`}. No estoy ${n === 1 ? 'este finde' : `los próximos ${n} findes`}."`,
      opciones: [
        { texto: '¡Buen viaje!', efecto: `Falta ${nFechas(n)} y vuelve contento (+8 de moral).` },
        n === 1
          ? { texto: 'Pedirle que lo pase para otro finde', efecto: 'Depende de su compromiso: si acepta juega, con −6 de moral. Si no, se va igual.' }
          : { texto: 'Que vuelva una fecha antes', efecto: `Falta ${nFechas(n - 1)}, con −3 de moral.` },
        { texto: 'No hay permiso', efecto: 'Se queda y juega, pero muy enojado (−14 de moral).' },
      ],
    };
  }
  if (e.tipo === 'despedida') {
    const amigos = ps.slice(1);
    return {
      banda: 'Despedida de soltero',
      icono: '🏖️',
      titulo: `La despedida de ${a.apellido} es en Río`,
      texto: `${nom(a)} se casa pronto y los amigos le armaron la despedida en Río de Janeiro, justo este finde.${amigos.length ? ` Viajan también ${lista(amigos)}. "Ya están los pasajes, profe."` : ' "Ya está el pasaje, profe."'}`,
      opciones: [
        { texto: '¡Que la pasen bien!', efecto: `${amigos.length ? 'No juegan esta fecha y vuelven' : 'No juega esta fecha y vuelve'} con +8 de moral.` },
        { texto: 'Vuelvan para el partido', efecto: 'Llegan del aeropuerto a la cancha: juegan con entre 16 y 26 de energía menos (+4 de moral).' },
        ...(amigos.length ? [{ texto: 'Viaja solo el novio', efecto: `${a.apellido} falta esta fecha (+4 de moral). ${lista(amigos)} ${amigos.length === 1 ? 'se queda' : 'se quedan'} a jugar (−8 de moral).` }] : []),
      ],
    };
  }
  if (e.tipo === 'final')
    return {
      banda: 'Rinde un final',
      icono: '📚',
      titulo: `${a.apellido} rinde el sábado`,
      texto: `${nom(a)}, que estudia ${carreraDe(a)}: "Che, el sábado rindo un final. No voy a poder jugar, o llego para el segundo tiempo."`,
      opciones: [
        { texto: 'Rendí tranquilo', efecto: 'No juega esta fecha (+6 de moral). Tiene más chances de aprobar.' },
        { texto: 'Vení para el segundo tiempo', efecto: 'Va al banco y lo podés poner desde el entretiempo (+3 de moral, −8 de energía).' },
        { texto: 'Rendilo en la próxima mesa', efecto: 'Juega todo el partido, pero se enoja (−12 de moral).' },
      ],
    };
  if (e.tipo === 'macana') {
    const m = e.macana ?? 'futbol';
    if (m === 'copas')
      return {
        banda: 'Noche larga',
        icono: '🍺',
        titulo: `${a.apellido} se pasó de copas`,
        texto: `Anoche ${nom(a)} se quedó hasta el cierre y hoy no puede ni con los botines. Te mira y dice: "Estoy bien, profe."`,
        opciones: [
          { texto: 'Dormí y vení para el segundo tiempo', efecto: 'Va al banco y lo podés poner desde el entretiempo (−10 de energía).' },
          { texto: 'Que juegue así', efecto: 'Está para arrancar, pero fundido: entre 22 y 32 de energía menos.' },
          { texto: 'Esta fecha no jugás', efecto: 'Queda afuera y se enoja (−8 de moral), pero el plantel ve que hay reglas (+2).' },
        ],
      };
    const l = LESION_RARA[m];
    return {
      banda: l.banda,
      icono: l.icono,
      titulo: l.titulo(a.apellido),
      texto: `${nom(a)}, ${a.edad} años. ${l.cuento} No lo vas a poder tener en cuenta por ${nFechas(e.fechas ?? 1)}.`,
      opciones:
        m === 'bautismo'
          ? [
              { texto: 'Se terminaron los bautismos', efecto: 'El pibe te lo agradece (+10 de moral), el resto protesta (−1). No pasa más esta temporada.' },
              { texto: 'Retar a los más grandes', efecto: 'Los 3 más veteranos se la bancan (−5 de moral) y el pibe se siente cuidado (+6).' },
              { texto: 'Son cosas del vestuario', efecto: 'El plantel se ríe (+1 de moral), el pibe no tanto (−8).' },
            ]
          : [
              { texto: 'Reto y multa', efecto: 'Se enoja (−8 de moral), pero aprende: +2 de actitud.' },
              { texto: 'Le puede pasar a cualquiera', efecto: `Te lo agradece (+5 de moral)${m === 'boliche' ? ', pero al resto no le gusta (−2)' : ''}.` },
            ],
    };
  }
  return {
    banda: '¡Se recibió!',
    icono: '🎓',
    titulo: `¡Se recibió ${a.apellido}!`,
    texto: `${nom(a)} metió la última materia de ${carreraDe(a)}. Lo esperan con huevos y harina en la puerta de la facultad.`,
    opciones: [
      { texto: 'Asado con todo el plantel', efecto: 'Sube la moral de todos (+3, él +10), pero él y un par más llegan cansados al partido.' },
      { texto: 'Darle la fecha libre', efecto: 'Festeja con la familia: no juega esta fecha (+14 de moral).' },
      { texto: 'Felicitarlo y a entrenar', efecto: 'Un abrazo y a seguir (+5 de moral).' },
    ],
  };
}

function faltar(g: GameState, p: Player, fechas: number, motivo: string) {
  p.ausente = { fechas, motivo };
  // Si le prometiste minutos, el plazo se corre.
  for (const pr of g.promesas ?? []) if (pr.playerId === p.id) pr.hasta += fechas;
}

function resolverMacana(g: GameState, e: VidaEvento, a: Player, opcion: number, rng: Rng): string {
  const resto = g.clubs[g.userClubId].plantel.map((id) => g.players[id]).filter((p) => p && p.id !== a.id);
  if (e.macana === 'copas') {
    if (opcion === 0) {
      a.llegaTarde = 'resaca';
      cansar(a, 10);
      return `${a.apellido} se fue a dormir. Lo tenés en el banco para el segundo tiempo.`;
    }
    if (opcion === 1) {
      cansar(a, rng.int(22, 32));
      return `${a.apellido} se tomó dos litros de agua y dice que está. Tiene ${Math.round(a.energia)} de energía.`;
    }
    faltar(g, a, 1, 'Castigado por pasarse de copas');
    mov(a, -8);
    for (const p of resto) mov(p, 2);
    return `${a.apellido} mira esta fecha desde la tribuna. El resto tomó nota.`;
  }
  if (e.macana === 'bautismo') {
    if (opcion === 0) {
      g.vida!.sinBautismos = g.temporada;
      mov(a, 10);
      for (const p of resto) mov(p, -1);
      return 'Se terminaron los bautismos por esta temporada. Los juveniles respiran.';
    }
    if (opcion === 1) {
      const viejos = [...resto].sort((x, y) => y.edad - x.edad).slice(0, 3);
      for (const p of viejos) mov(p, -5);
      mov(a, 6);
      return `Reto para ${lista(viejos)}. Le pidieron disculpas a ${a.apellido} y le llevaron facturas.`;
    }
    for (const p of resto) mov(p, 1);
    mov(a, -8);
    return `El plantel se sigue riendo. ${a.apellido}, desde el sillón, no tanto.`;
  }
  if (opcion === 0) {
    mov(a, -8);
    a.attrs.actitud = Math.min(99, a.attrs.actitud + 2);
    return `${a.apellido} pagó la multa y prometió portarse bien (+2 de actitud).`;
  }
  mov(a, 5);
  if (e.macana === 'boliche') for (const p of resto) mov(p, -2);
  return `${a.apellido} te lo agradece. Ahora, a recuperarse.`;
}

/** Contestás. Devuelve lo que pasó. */
export function resolverVida(g: GameState, opcion: number, rng = new Rng((g.rng ^ 0x71da71da) >>> 0)): string {
  const e = g.vida?.evento;
  if (!e) throw new Error('No hay nada pendiente.');
  g.vida!.evento = null;
  // En las lesiones raras el jugador ya está lesionado: solo elegís cómo lo tomás.
  const ps = deTuClub(g, e).filter((p) => isAvailable(p) || (e.tipo === 'macana' && e.macana !== 'copas'));
  const a = ps[0];
  if (!a) return 'El asunto se resolvió solo.';
  if (e.tipo === 'macana') return resolverMacana(g, e, a, opcion, rng);

  if (e.tipo === 'casamiento') {
    const novio = e.propio && a.id === e.players[0] ? a : undefined;
    const inv = novio ? ps.slice(1) : ps;
    if (novio) {
      faltar(g, novio, 2, 'Casamiento y luna de miel');
      mov(novio, opcion === 2 ? 4 : 12);
    }
    const cab = novio ? `¡Vivan los novios! ${novio.apellido} vuelve en 2 fechas.` : '';
    if (!inv.length) return cab;
    if (opcion === 0) {
      for (const p of inv) {
        faltar(g, p, 1, 'Casamiento');
        mov(p, 8);
      }
      return `${cab} ${lista(inv)} ${inv.length === 1 ? 'está' : 'están'} de fiesta: no ${inv.length === 1 ? 'juega' : 'juegan'} esta fecha.`.trim();
    }
    if (opcion === 1) {
      for (const p of inv) {
        cansar(p, rng.int(14, 24));
        mov(p, 3);
      }
      return `${cab} ${lista(inv)} ${inv.length === 1 ? 'llegó' : 'llegaron'} directo de la fiesta: ${inv.map((p) => `${p.apellido} tiene ${Math.round(p.energia)} de energía`).join(', ')}.`.trim();
    }
    const fueron: Player[] = [];
    for (const p of inv) {
      mov(p, -10);
      if (rng.chance(clamp(0.45 - p.attrs.actitud / 200 + (esPers(p, 'conflictivo') ? 0.25 : 0) - (esPers(p, 'declub') ? 0.2 : 0), 0.03, 0.6))) {
        faltar(g, p, 1, 'Se fue al casamiento igual');
        fueron.push(p);
      }
    }
    const quedan = inv.filter((p) => !fueron.includes(p));
    return [
      cab,
      quedan.length ? `${lista(quedan)} ${quedan.length === 1 ? 'juega' : 'juegan'}, con cara larga.` : '',
      fueron.length ? `${lista(fueron)} no te ${fueron.length === 1 ? 'hizo' : 'hicieron'} caso y se ${fueron.length === 1 ? 'fue' : 'fueron'} al casamiento igual.` : '',
    ].filter(Boolean).join(' ');
  }

  if (e.tipo === 'viaje') {
    const n = e.fechas ?? 1;
    const motivo = `${e.esqui ? 'De viaje a esquiar' : 'De viaje'} ${destinoDe(e)}`;
    if (opcion === 0) {
      faltar(g, a, n, motivo);
      mov(a, 8);
      return `${a.apellido} se fue ${e.esqui ? 'a esquiar ' : ''}${destinoDe(e)}. Vuelve en ${nFechas(n)}.`;
    }
    if (opcion === 1 && n > 1) {
      faltar(g, a, n - 1, motivo);
      mov(a, -3);
      return `${a.apellido} acortó el viaje: vuelve en ${nFechas(n - 1)}.`;
    }
    if (opcion === 1) {
      if (rng.chance(clamp(0.2 + a.attrs.actitud / 200 + (esPers(a, 'declub') ? 0.25 : 0) - (esPers(a, 'conflictivo') ? 0.2 : 0), 0.1, 0.9))) {
        mov(a, -6);
        return `${a.apellido} cambió los pasajes. Este finde juega.`;
      }
      faltar(g, a, 1, motivo);
      mov(a, -2);
      return `"Ya está todo pago, profe." ${a.apellido} viaja igual y vuelve en 1 fecha.`;
    }
    mov(a, -14);
    return `${a.apellido} se queda, ${e.esqui ? 'con las botas de esquí en la mano y cara de pocos amigos' : 'pero la familia no te quiere ver ni en figuritas'}.`;
  }

  if (e.tipo === 'despedida') {
    const motivo = 'Despedida de soltero en Río';
    const novio = a.id === e.players[0];
    const plural = ps.length > 1;
    if (opcion === 1) {
      for (const p of ps) {
        cansar(p, rng.int(16, 26));
        mov(p, 4);
      }
      return `${lista(ps)} ${plural ? 'aterrizaron' : 'aterrizó'} a la mañana, con la valija en la mano y el sol en la cara. ${ps.map((p) => `${p.apellido} tiene ${Math.round(p.energia)} de energía`).join(', ')}.`;
    }
    if (opcion === 2) {
      const quedan = novio ? ps.slice(1) : ps;
      if (novio) {
        faltar(g, a, 1, motivo);
        mov(a, 4);
      }
      for (const p of quedan) mov(p, -8);
      return [
        novio ? `${a.apellido} viajó sin los del plantel.` : '',
        quedan.length ? `${lista(quedan)} ${quedan.length === 1 ? 'mira' : 'miran'} las fotos del Cristo desde el entrenamiento.` : '',
      ].filter(Boolean).join(' ');
    }
    for (const p of ps) {
      faltar(g, p, 1, motivo);
      mov(p, 8);
    }
    return `${lista(ps)} ya ${plural ? 'están' : 'está'} en Copacabana. ${plural ? 'Vuelven' : 'Vuelve'} en 1 fecha.`;
  }

  if (e.tipo === 'final') {
    const rinde = (chance: number) => (g.vida!.finales = [...(g.vida!.finales ?? []), { playerId: a.id, chance }]);
    if (opcion === 0) {
      faltar(g, a, 1, 'Rinde un final');
      mov(a, 6);
      rinde(0.8);
      return `${a.apellido} se queda estudiando. Después del partido te cuenta cómo le fue.`;
    }
    if (opcion === 1) {
      a.llegaTarde = 'final';
      mov(a, 3);
      cansar(a, 8);
      rinde(0.65);
      return `${a.apellido} rinde a la mañana y va derecho a la cancha. Lo tenés en el banco para el segundo tiempo.`;
    }
    mov(a, -12);
    return `${a.apellido} deja el final para la próxima mesa. Juega, pero no le gustó nada.`;
  }

  a.estudio = { ...(a.estudio ?? { finales: 0 }), recibido: g.temporada };
  // Terminó la facultad: el club deja de pagarle la beca.
  if (a.beneficios) delete a.beneficios.facultad;
  if (opcion === 0) {
    const club = g.clubs[g.userClubId];
    for (const id of club.plantel) if (id !== a.id && g.players[id]) mov(g.players[id], 3);
    mov(a, 10);
    const amigos = rng.shuffle(club.plantel.map((id) => g.players[id]).filter((p) => isAvailable(p) && p.id !== a.id)).slice(0, 2);
    for (const p of [a, ...amigos]) cansar(p, rng.int(10, 18));
    return `¡Terrible asado! ${lista([a, ...amigos])} se quedaron hasta cualquier hora y llegan cansados al partido.`;
  }
  if (opcion === 1) {
    faltar(g, a, 1, 'Festeja que se recibió');
    mov(a, 14);
    return `${a.apellido} festeja con la familia. Vuelve en 1 fecha.`;
  }
  mov(a, 5);
  return `Abrazo, foto con el título y a entrenar. ${a.apellido} está para jugar.`;
}

/** Si arranca el partido y no contestaste, se van nomás. Devuelve lo que pasó. */
export function vencerVida(g: GameState): string | null {
  const e = g.vida?.evento;
  // En los partidos de copa entre semana todavía hay tiempo para contestar.
  if (!e || !Number.isInteger(g.round)) return null;
  // Lo que pasa si no decís nada: van al casamiento, viajan, rinden, y las macanas quedan sin reto.
  const nada = e.tipo === 'recibida' || (e.tipo === 'macana' && e.macana === 'bautismo') ? 2 : e.tipo === 'macana' ? 1 : 0;
  return resolverVida(g, nada);
}

/** Terminó una fecha de fin de semana: vuelven los que faltaban y se sabe cómo le fue a cada uno en el final. */
export function pasarFechaVida(g: GameState, rng: Rng): string[] {
  const avisos: string[] = [];
  for (const p of Object.values(g.players)) {
    if (p.llegaTarde) delete p.llegaTarde;
    if (!p.ausente) continue;
    p.ausente.fechas--;
    if (p.ausente.fechas > 0) continue;
    delete p.ausente;
  }
  for (const f of g.vida?.finales ?? []) {
    const p = g.players[f.playerId];
    if (!p || p.clubId !== g.userClubId) continue;
    if (rng.chance(f.chance)) {
      p.estudio = { ...p.estudio, finales: (p.estudio?.finales ?? 0) + 1 };
      mov(p, 6);
      avisos.push(`${nom(p)} aprobó el final de ${carreraDe(p)}. Está feliz (+6 de moral).`);
    } else {
      mov(p, -4);
      avisos.push(`A ${nom(p)} lo bocharon en el final de ${carreraDe(p)}. Anda medio caído (−4 de moral).`);
    }
  }
  if (g.vida?.finales) g.vida.finales = [];
  return avisos;
}

/** Cada tanto, uno (o varios) te avisan algo antes de la próxima fecha. */
export function generarVida(g: GameState, rng: Rng, fechas: number): VidaEvento | null {
  const v = (g.vida ??= {});
  if (v.evento || g.vestuario || g.phase !== 'regular' || !Number.isInteger(g.round) || g.round < 2 || g.round > fechas) return null;
  if (v.ultima?.temporada === g.temporada && g.round - v.ultima.round < 2) return null;
  if (!rng.chance(CHANCE_VIDA)) return null;
  const ps = g.clubs[g.userClubId].plantel.map((id) => g.players[id]).filter(isAvailable);
  const sobran = ps.length - MIN_DISPONIBLES;
  const jugoPoco = (p: Player) => (g.clubs[g.userClubId].xv.includes(p.id) ? 2 : 1);
  const elegir = (c: Player[], peso: (p: Player) => number = jugoPoco) => rng.weighted(c, c.map(peso));
  const estudiantes = ps.filter((p) => p.edad >= 18 && p.edad <= 27 && !p.estudio?.recibido);
  const porRecibirse = estudiantes.filter((p) => p.edad >= 22);
  // Los de poca actitud (y los conflictivos) se mandan más macanas.
  const riesgo = (p: Player) => Math.max(1, (95 - p.attrs.actitud) / 10) * (esPers(p, 'conflictivo') ? 3 : 1);
  const pibes = v.sinBautismos === g.temporada ? [] : ps.filter((p) => p.edad >= 18 && p.edad <= 20);
  const grandes = ps.filter((p) => p.edad >= 18);
  const mes = fechaRonda(g.temporada, g.round, fechas).getMonth();
  const solteros = ps.filter((p) => p.edad >= 25 && !p.casado);
  const nieve = MESES_ESQUI.includes(mes);
  const tipos: [TipoVida, number][] = [
    ['macana', sobran >= 1 && grandes.length ? 6 : 0],
    ['casamiento', sobran >= 3 ? 3 : 0],
    ['viaje', sobran >= 1 ? (nieve ? 7 : 3) : 0],
    // Una despedida por temporada como mucho; casi siempre en marzo, abril u octubre.
    ['despedida', sobran >= 4 && solteros.length && !v.novio ? (MESES_DESPEDIDA.includes(mes) ? 4 : 0.3) : 0],
    ['final', sobran >= 1 && estudiantes.length ? 3 : 0],
    ['recibida', porRecibirse.length ? 1.5 : 0],
  ];
  if (tipos.every(([, w]) => !w)) return null;
  const tipo = rng.weighted(tipos.map(([t]) => t), tipos.map(([, w]) => w));
  const e: VidaEvento = { id: `vida${g.nextId++}`, tipo, players: [], round: g.round };
  if (tipo === 'casamiento') {
    // Dos o tres del plantel. A veces se casa uno de ellos (una sola vez en la vida).
    // Si alguno ya tuvo la despedida, es el que se casa.
    const novio = solteros.find((p) => p.id === v.novio);
    e.propio = !!novio || (solteros.length > 0 && rng.chance(0.4));
    const n = rng.int(2, 3);
    if (e.propio) {
      const a = novio ?? elegir(solteros);
      a.casado = true;
      e.players.push(a.id);
    }
    while (e.players.length < n) {
      // De puestos distintos, para no dejarte sin hookers.
      const c = ps.filter((p) => !e.players.includes(p.id) && !e.players.some((id) => g.players[id].pos === p.pos));
      if (!c.length) break;
      e.players.push(elegir(c).id);
    }
  } else if (tipo === 'viaje') {
    e.players = [elegir(ps).id];
    e.fechas = rng.weighted([1, 2, 3], [5, 3, 1]);
    if (nieve && rng.chance(0.7)) e.esqui = true;
  } else if (tipo === 'despedida') {
    // El novio y 2 o 3 amigos, de puestos distintos.
    e.players = [elegir(solteros).id];
    v.novio = e.players[0];
    const n = rng.int(3, 4);
    while (e.players.length < n) {
      const c = ps.filter((p) => !e.players.includes(p.id) && !e.players.some((id) => g.players[id].pos === p.pos));
      if (!c.length) break;
      e.players.push(elegir(c).id);
    }
  } else if (tipo === 'macana') {
    const m = rng.weighted(['bautismo', 'futbol', 'boliche', 'copas', 'padel', 'asado'] as const, [pibes.length ? 2 : 0, 3, 2, 3, 1, 1]);
    const p = m === 'bautismo' ? rng.pick(pibes) : elegir(grandes, m === 'boliche' || m === 'copas' ? riesgo : undefined);
    e.macana = m;
    e.players = [p.id];
    if (m !== 'copas') {
      const l = LESION_RARA[m];
      e.fechas = rng.int(l.min, l.max);
      p.lesion = e.fechas;
      p.lesionTipo = l.lesion;
    }
  } else if (tipo === 'final') e.players = [elegir(estudiantes).id];
  else e.players = [elegir(porRecibirse, (p) => 1 + 3 * (p.estudio?.finales ?? 0)).id];
  v.evento = e;
  v.ultima = { temporada: g.temporada, round: g.round };
  return e;
}

/** Fin de temporada o cambio de club: borrón y cuenta nueva. */
export function limpiarVida(g: GameState) {
  for (const p of Object.values(g.players)) {
    delete p.ausente;
    delete p.llegaTarde;
  }
  if (g.vida) g.vida = {};
}

/** Un ícono para el que no está o llega tarde ('' si está todo normal). */
export const iconoVida = (p: Player) =>
  p.llegaTarde ? (p.llegaTarde === 'final' ? '📚' : '🍺') : !p.ausente ? '' : /asamiento/.test(p.ausente.motivo) ? '💍' : /esquiar/.test(p.ausente.motivo) ? '⛷️' : /espedida/.test(p.ausente.motivo) ? '🏖️' : /viaje/i.test(p.ausente.motivo) ? '🧳' : /final/.test(p.ausente.motivo) ? '📚' : /copas/.test(p.ausente.motivo) ? '🍺' : '🎓';

/** "Casamiento, falta 1 fecha" */
export const textoVida = (p: Player) =>
  p.llegaTarde ? `${p.llegaTarde === 'final' ? 'Rinde un final' : 'Se pasó de copas'}: llega para el segundo tiempo` : p.ausente ? `${p.ausente.motivo}: falta ${nFechas(p.ausente.fechas)}` : '';

// Vestuario vivo: los jugadores piden cosas, se enojan o se pelean, y vos decidís.
import { BEN, costoBen, proximaMejora, viaticoDe } from './propuesta';
import { Rng, clamp } from './rng';
import { overall } from './players';
import { ajusteVestuario, esPers } from './personalidad';
import { describirNota, resolverNota } from './periodista';
import type { GameState, Player, VestuarioEvento } from './types';

export interface OpcionVestuario {
  texto: string;
  efecto: string;
}

/** A cuánto queda el viático si se lo subís. Si no cobraba nada, empieza con uno chico de verdad. */
const viaticoSubido = (g: GameState, a: Player, f: number) =>
  a.sueldo ? Math.max(a.sueldo + 1000, Math.round((a.sueldo * f) / 1000) * 1000) : Math.max(1000, viaticoDe(g, a, 1));
/** Cómo se cuenta: siempre lo que de verdad va a costar. */
function textoViatico(g: GameState, a: Player, f: number): string {
  const mas = `$${((viaticoSubido(g, a, f) - a.sueldo) * (g.fechas ?? 18)).toLocaleString('es-AR')}`;
  return a.sueldo ? `Un ${Math.round((f - 1) * 100)}% más: ${mas} más por año.` : `Hoy no cobra nada: empieza a cobrar ${mas} por año.`;
}

/** Darle lo que más busca; si el club no puede, más viático. */
function opcionMejora(g: GameState, a: Player, aumento: number, moral: number): OpcionVestuario {
  const m = proximaMejora(g, a);
  if (!m) return { texto: 'Subirle el viático', efecto: `${textoViatico(g, a, 1 + aumento)} Queda contento (+${moral} de moral).` };
  const c = g.clubs[g.userClubId];
  const costo = costoBen(c, m.k, m.n) - costoBen(c, m.k, a.beneficios?.[m.k] ?? 0);
  return { texto: `${BEN[m.k].icono} ${m.texto}`, efecto: `Es lo que busca (+${moral} de moral). ${costo ? `Al club le cuesta $${costo.toLocaleString('es-AR')} por año.` : 'Al club no le cuesta plata: usa sus contactos.'}` };
}
function darMejora(g: GameState, a: Player, f: number): string {
  const m = proximaMejora(g, a);
  if (!m) {
    a.sueldo = viaticoSubido(g, a, f);
    return 'le subiste el viático';
  }
  a.beneficios = { ...a.beneficios, [m.k]: m.n };
  return m.texto.charAt(0).toLowerCase() + m.texto.slice(1);
}

const nom = (p: Player) => `${p.nombre} ${p.apellido}`;

/** Qué dice el evento y qué podés contestar. */
export function describirEvento(g: GameState, e: VestuarioEvento): { titulo: string; texto: string; opciones: OpcionVestuario[] } {
  const [a, b] = e.players.map((id) => g.players[id]);
  if (e.tipo === 'periodista') return describirNota(g, e);
  if (e.tipo === 'minutos')
    return {
      titulo: `${a.apellido} quiere jugar más`,
      texto: `${nom(a)} golpeó la puerta de tu oficina: "Entreno como el que más y no me ponés nunca. Quiero minutos."`,
      opciones: [
        { texto: 'Prometerle minutos', efecto: 'Se pone contento (+15 de moral). Tiene que jugar en las próximas 3 fechas, si no se enoja feo.' },
        { texto: 'Que se gane el lugar', efecto: 'Se va callado (−6 de moral), pero entrena con más ganas.' },
        { texto: 'Ponerlo transferible', efecto: 'Le buscás club (−8 de moral). Le van a llegar ofertas.' },
      ],
    };
  if (e.tipo === 'irse')
    return {
      titulo: `${a.apellido} quiere irse`,
      texto: `${nom(a)} dice que está para un club más grande y que se quiere ir. El vestuario está atento a qué hacés.`,
      opciones: [
        opcionMejora(g, a, 0.25, 20),
        { texto: 'Convencerlo de quedarse', efecto: 'Depende de cómo lo tomes: puede quedarse tranquilo o enojarse más.' },
        { texto: 'Dejarlo ir', efecto: 'Lo ponés transferible y se va contento cuando aparezca una oferta.' },
      ],
    };
  if (e.tipo === 'aumento')
    return {
      titulo: `${a.apellido} pide una mano`,
      texto: `${nom(a)} viene jugando todos los partidos y te pide una mano: "Dejo todo por el club, profe. ¿Me pueden ayudar con algo?"`,
      opciones: [
        opcionMejora(g, a, 0.2, 18),
        { texto: 'Un poco más de viático', efecto: `${textoViatico(g, a, 1.1)} Lo acepta a medias (+6 de moral).` },
        { texto: 'Ahora no se puede', efecto: 'Se enoja (−12 de moral) y si queda muy bajoneado puede pedir irse.' },
      ],
    };
  return {
    titulo: `Pelea en el vestuario`,
    texto: `${nom(a)} y ${nom(b)} se agarraron a las piñas después del entrenamiento. Todo el plantel vio la escena.`,
    opciones: [
      { texto: 'Multa a los dos', efecto: 'Los dos se enojan (−8 de moral) pero el resto ve que hay orden (+2).' },
      { texto: 'Charla y abrazo', efecto: 'Se amigan (+5 de moral), aunque puede volver a pasar.' },
      { texto: 'Mirar para otro lado', efecto: 'No hacés nada. El plantel lo nota (−3 de moral para todos).' },
    ],
  };
}

/** Después de cada fecha puede pasar algo en el vestuario (uno a la vez). */
export function eventosVestuario(g: GameState, rng: Rng): string[] {
  const avisos: string[] = [];
  const club = g.clubs[g.userClubId];
  // Promesas de minutos que vencieron.
  for (const pr of [...(g.promesas ?? [])]) {
    const p = g.players[pr.playerId];
    if (!p || p.clubId !== club.id) {
      g.promesas = g.promesas!.filter((x) => x !== pr);
      continue;
    }
    if (p.temporada.partidos > pr.partidos) {
      g.promesas = g.promesas!.filter((x) => x !== pr);
      continue;
    }
    if (g.round >= pr.hasta) {
      g.promesas = g.promesas!.filter((x) => x !== pr);
      p.moral = clamp(p.moral - 20, 20, 100);
      p.transferible = true;
      avisos.push(`${p.apellido} está furioso: le prometiste minutos y no jugó. Pidió irse (quedó transferible).`);
    }
  }
  // Si quedó uno sin contestar dos fechas, se resuelve solo (mal).
  const pend = g.vestuario;
  if (pend && g.round - pend.round >= 2) {
    avisos.push(`No contestaste: ${resolverEvento(g, pend.tipo === 'pelea' ? 2 : 1, rng)}`);
  }
  if (g.vestuario || g.vida?.evento || !rng.chance(clamp(0.22 + ajusteVestuario(g), 0.08, 0.45))) return avisos;
  const ps = club.plantel.map((id) => g.players[id]).filter((p) => p && p.lesion === 0 && !p.en7 && !p.ausente && !p.prestamo);
  const xv = new Set(club.xv);
  const tipo = rng.weighted(['minutos', 'irse', 'pelea', 'aumento'] as const, [3, 1.5, 2, 2]);
  let players: string[] = [];
  if (tipo === 'minutos') {
    const c = ps.filter((p) => !xv.has(p.id) && overall(p) >= 62 && p.edad >= 19);
    if (c.length) players = [rng.weighted(c, c.map((p) => 1 + (70 - Math.min(70, p.moral)) / 10)).id];
  } else if (tipo === 'irse') {
    // Los "de club" nunca piden irse.
    const top = [...ps].sort((a, b) => overall(b) - overall(a)).slice(0, 5).filter((p) => p.edad <= 31 && !esPers(p, 'declub'));
    if (top.length) players = [rng.weighted(top, top.map((p) => 1 + (100 - p.moral) / 15)).id];
  } else if (tipo === 'aumento') {
    const c = ps.filter((p) => xv.has(p.id) && p.temporada.partidos >= 4 && !p.estrella);
    if (c.length) players = [rng.weighted(c, c.map((p) => 1 + p.temporada.tries * 2 + Math.max(0, overall(p) - 60)))].map((p) => p.id);
  } else {
    const c = ps.filter((p) => p.attrs.actitud < 70 || p.moral < 55 || esPers(p, 'conflictivo'));
    if (c.length >= 2) {
      // El conflictivo casi siempre está metido en la pelea.
      const a = rng.weighted(c, c.map((p) => (esPers(p, 'conflictivo') ? 4 : 1)));
      const b = rng.pick(c.filter((x) => x !== a));
      players = [a.id, b.id];
    }
  }
  if (!players.length) return avisos;
  g.vestuario = { id: `v${g.nextId++}`, tipo, players, round: g.round };
  return avisos;
}

/** Elegís qué hacer. Devuelve lo que pasó. */
export function resolverEvento(g: GameState, opcion: number, rng = new Rng(g.rng ^ 0x5a5a)): string {
  const e = g.vestuario;
  if (!e) throw new Error('No hay nada pendiente en el vestuario.');
  g.vestuario = null;
  const club = g.clubs[g.userClubId];
  const [a, b] = e.players.map((id) => g.players[id]).filter(Boolean);
  if (!a || a.clubId !== club.id) return 'El asunto se resolvió solo.';
  const mov = (p: Player, d: number) => (p.moral = clamp(p.moral + d, 20, 100));
  if (e.tipo === 'periodista') return resolverNota(g, a, opcion);
  if (e.tipo === 'minutos') {
    if (opcion === 0) {
      mov(a, 15);
      g.promesas = [...(g.promesas ?? []), { playerId: a.id, hasta: g.round + 3, partidos: a.temporada.partidos }];
      return `Le prometiste minutos a ${a.apellido}. Ponelo en alguna de las próximas 3 fechas.`;
    }
    if (opcion === 1) {
      mov(a, -6);
      a.attrs.actitud = Math.min(99, a.attrs.actitud + 1);
      return `${a.apellido} se fue callado, pero con ganas de demostrar.`;
    }
    mov(a, -8);
    a.transferible = true;
    return `${a.apellido} está en la lista de transferibles.`;
  }
  if (e.tipo === 'irse') {
    if (opcion === 0) {
      const que = darMejora(g, a, 1.25);
      mov(a, 20);
      return `${a.apellido} se queda contento: ${que}.`;
    }
    if (opcion === 1) {
      const lid = club.plantel.reduce((m, id) => Math.max(m, g.players[id]?.attrs.liderazgo ?? 0), 0);
      const hayLider = club.plantel.some((id) => esPers(g.players[id], 'lider'));
      if (rng.chance(0.45 + (lid - 70) / 100 + (hayLider ? 0.1 : 0))) {
        mov(a, 10);
        return `Lo convenciste: ${a.apellido} se queda y está más tranquilo.`;
      }
      mov(a, -12);
      return `${a.apellido} no quedó convencido y sigue con la cabeza en otro lado.`;
    }
    a.transferible = true;
    mov(a, 5);
    return `${a.apellido} queda transferible. Te agradece la sinceridad.`;
  }
  if (e.tipo === 'aumento') {
    if (opcion === 0 || opcion === 1) {
      if (opcion === 0) {
        const que = darMejora(g, a, 1.2);
        mov(a, 18);
        return `${a.apellido} está feliz: ${que}.`;
      }
      const nada = !a.sueldo;
      a.sueldo = viaticoSubido(g, a, 1.1);
      mov(a, 6);
      return `${a.apellido} aceptó ${nada ? 'un viático chico' : 'el 10%'}, aunque esperaba más.`;
    }
    mov(a, -12);
    if (a.moral < 45) {
      a.transferible = true;
      return `${a.apellido} se enojó mucho y pidió irse: quedó transferible.`;
    }
    return `${a.apellido} se fue enojado de la oficina.`;
  }
  // Pelea
  if (opcion === 0) {
    for (const p of [a, b]) if (p) mov(p, -8);
    for (const id of club.plantel) if (id !== a.id && id !== b?.id) mov(g.players[id], 2);
    return 'Multa para los dos. El resto del plantel tomó nota.';
  }
  if (opcion === 1) {
    for (const p of [a, b]) if (p) mov(p, 5);
    return `${a.apellido}${b ? ` y ${b.apellido}` : ''} se dieron la mano. Por ahora, paz.`;
  }
  for (const id of club.plantel) mov(g.players[id], -3);
  return 'Miraste para otro lado y el plantel lo notó.';
}

export type TipoCharla = 'felicitar' | 'exigir' | 'minutos';
export const CHARLA_CADA = 3;

/** Se puede hablar con cada jugador una vez cada 3 fechas. */
export const puedeCharlar = (g: GameState, p: Player) => p.clubId === g.userClubId && (p.ultimaCharla === undefined || g.round - p.ultimaCharla >= CHARLA_CADA);

/** Charla individual: lo llamás a tu oficina. */
export function charlar(g: GameState, id: string, tipo: TipoCharla, rng = new Rng(g.rng ^ 0x7c7c)): string {
  const p = g.players[id];
  const club = g.clubs[g.userClubId];
  if (!p || !puedeCharlar(g, p)) throw new Error('Ya hablaste con él hace poco. Esperá unas fechas.');
  p.ultimaCharla = g.round;
  const mov = (d: number) => (p.moral = clamp(p.moral + d, 20, 100));
  const titular = club.xv.includes(p.id);
  if (tipo === 'felicitar') {
    if (titular) {
      mov(8);
      return `${p.apellido} se fue agrandado: "Gracias, profe."`;
    }
    mov(2);
    return `${p.apellido} agradece, pero lo que quiere es jugar.`;
  }
  if (tipo === 'exigir') {
    if (rng.chance(p.attrs.actitud / 110 - (esPers(p, 'conflictivo') ? 0.2 : 0))) {
      p.attrs.actitud = Math.min(99, p.attrs.actitud + 2);
      mov(2);
      return `${p.apellido} recibió el mensaje: entrena con todo (+2 de actitud).`;
    }
    mov(-8);
    return `${p.apellido} se lo tomó a mal y anda con cara larga.`;
  }
  if (titular) {
    mov(3);
    return `${p.apellido} ya es titular, pero le gustó escucharlo.`;
  }
  mov(12);
  g.promesas = [...(g.promesas ?? []).filter((x) => x.playerId !== p.id), { playerId: p.id, hasta: g.round + 3, partidos: p.temporada.partidos }];
  return `Le prometiste a ${p.apellido} que va a jugar en las próximas 3 fechas. No le falles.`;
}

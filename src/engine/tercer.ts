// Tercer tiempo: después de cada partido oficial, el club decide cómo se festeja (o no).
import { Rng, clamp } from './rng';
import { logMoney } from './market';
import { matchWinner } from './game';
import { moverPrestigio } from './prestigio';
import type { Fixture, GameState, Player } from './types';

export interface OpcionTercer {
  id: 'asado' | 'chori' | 'nada' | 'compartir' | 'extendido';
  texto: string;
  efecto: string;
}

const millones = (m: number) => `$${(m / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;

/** Lo que sale el tercer tiempo extendido: de local ponés todo vos, de visitante solo lo tuyo. */
export const COSTO_EXTENDIDO = { local: 1_500_000, visitante: 800_000 };
/** Lo que puede perder de energía cada jugador que se queda hasta tarde. */
export const CANSANCIO_EXTENDIDO = { min: 6, max: 14 };

/** Quiénes se quedan hasta el final (y cuánta energía les cuesta). Los de poca actitud se cuidan menos. */
function trasnochar(g: GameState, f: Fixture): { p: Player; baja: number }[] {
  const rng = new Rng((g.rng ^ 0x3e3e3e3e ^ Math.round(f.round * 7919)) >>> 0);
  const out: { p: Player; baja: number }[] = [];
  for (const id of g.clubs[g.userClubId].plantel) {
    const p = g.players[id];
    if (!p || p.lesion > 0) continue;
    const prob = clamp(0.6 - ((p.attrs.actitud ?? 66) - 66) / 100, 0.25, 0.9);
    if (!rng.chance(prob)) continue;
    const antes = p.energia;
    p.energia = Math.max(Math.min(antes, 30), antes - rng.int(CANSANCIO_EXTENDIDO.min, CANSANCIO_EXTENDIDO.max));
    if (p.energia < antes) out.push({ p, baja: antes - p.energia });
  }
  return out.sort((a, b) => b.baja - a.baja);
}

/** El último partido oficial tuyo, si todavía no hiciste el tercer tiempo. */
export function tercerPendiente(g: GameState): Fixture | null {
  const me = g.userClubId;
  // El de la fecha más alta: los de copa están al final de la lista aunque se jueguen antes.
  const f = g.fixtures.filter((x) => x.result && x.comp !== 'AMISTOSO' && (x.home === me || x.away === me)).reduce<Fixture | null>((u, x) => (!u || x.round >= u.round ? x : u), null);
  if (!f || f.round < g.round - 1) return null;
  if (g.tercerTiempo?.fixtureId === f.id) return null;
  return f;
}

/** Lo que deja la choripaneada: depende de la gente y del quincho. */
export function plataChori(g: GameState) {
  const c = g.clubs[g.userClubId];
  return Math.round(((c.ultimaAsistencia ?? 0) * (150 + 150 * (c.inst?.quincho ?? 0))) / 10_000) * 10_000;
}

export function opcionesTercer(g: GameState, f: Fixture): OpcionTercer[] {
  const local = f.home === g.userClubId;
  const extendido: OpcionTercer = {
    id: 'extendido',
    texto: 'Tercer tiempo extendido',
    efecto: `Hasta que salga el sol. Cuesta ${millones(local ? COSTO_EXTENDIDO.local : COSTO_EXTENDIDO.visitante)}. El plantel suma +${local ? '7 de moral y la hinchada +4' : '6 de moral'}, pero más de la mitad puede perder entre ${CANSANCIO_EXTENDIDO.min} y ${CANSANCIO_EXTENDIDO.max} de energía para el próximo partido. El prestigio del club sube 3.`,
  };
  if (!local)
    return [
      { id: 'compartir', texto: 'Compartir con el rival', efecto: 'Cuesta $150.000. El plantel se integra (+3 de moral) y el prestigio del club sube 2.' },
      extendido,
      { id: 'nada', texto: 'Directo al micro', efecto: 'Gratis, pero dejar plantado al rival queda feo: el prestigio del club baja 1.' },
    ];
  return [
    { id: 'asado', texto: 'Asado para los dos planteles', efecto: 'Cuesta $400.000. El plantel (+4 de moral) y la hinchada (+3) lo disfrutan, y el prestigio del club sube 2.' },
    extendido,
    { id: 'chori', texto: 'Choripaneada para la gente', efecto: `Se venden choris y bebida: entran unos ${millones(plataChori(g))} y la hinchada suma +2. El prestigio queda igual.` },
    { id: 'nada', texto: 'Cada uno a su casa', efecto: 'Gratis, pero no atendiste al rival: el prestigio del club baja 1.' },
  ];
}

export function hacerTercer(g: GameState, id: OpcionTercer['id']): string {
  const f = tercerPendiente(g);
  if (!f) throw new Error('No hay tercer tiempo pendiente.');
  g.tercerTiempo = { fixtureId: f.id };
  const c = g.clubs[g.userClubId];
  const gano = matchWinner(f) === c.id;
  const rival = g.clubs[f.home === c.id ? f.away : f.home].nombre;
  const mov = (d: number) => {
    for (const pid of c.plantel) {
      const p = g.players[pid];
      if (p) p.moral = clamp(p.moral + d, 20, 100);
    }
  };
  const hin = (d: number) => {
    if (c.hinchada !== undefined) c.hinchada = clamp(c.hinchada + d, 0, 100);
  };
  if (id === 'asado') {
    c.presupuesto -= 400_000;
    logMoney(g, 'Tercer tiempo: asado', -400_000);
    mov(4);
    hin(3);
    moverPrestigio(g, 2, `Asado con ${rival}`);
    return gano ? '¡Asado de campeones! El vestuario está unido.' : 'El asado ayudó a pasar el mal trago.';
  }
  if (id === 'chori') {
    const monto = plataChori(g);
    c.presupuesto += monto;
    if (monto) logMoney(g, 'Tercer tiempo: choripaneada', monto);
    hin(2);
    return `La choripaneada fue un éxito${monto ? `: entraron ${millones(monto)}` : ''}.`;
  }
  if (id === 'extendido') {
    const local = f.home === c.id;
    const costo = local ? COSTO_EXTENDIDO.local : COSTO_EXTENDIDO.visitante;
    c.presupuesto -= costo;
    logMoney(g, 'Tercer tiempo extendido', -costo);
    mov(local ? 7 : 6);
    if (local) hin(4);
    moverPrestigio(g, 3, `Tercer tiempo extendido con ${rival}`);
    const cansados = trasnochar(g, f);
    const inicio = gano ? '¡Festejo hasta que salió el sol!' : 'La noche fue larga y el grupo salió más unido.';
    if (!cansados.length) return `${inicio} Y nadie quedó cansado.`;
    const peores = cansados.slice(0, 2).map(({ p, baja }) => `${p.apellido} (-${baja})`).join(' y ');
    return `${inicio} ${cansados.length === 1 ? 'Un jugador perdió' : `${cansados.length} jugadores perdieron`} energía. ${cansados.length > 2 ? 'Los más fundidos: ' : ''}${peores}.`;
  }
  if (id === 'compartir') {
    c.presupuesto -= 150_000;
    logMoney(g, 'Tercer tiempo con el rival', -150_000);
    mov(3);
    moverPrestigio(g, 2, `Tercer tiempo con ${rival}`);
    return 'Buen tercer tiempo con el rival. Así es el rugby.';
  }
  moverPrestigio(g, -1, `Sin tercer tiempo con ${rival}`);
  return 'Cada uno a su casa.';
}

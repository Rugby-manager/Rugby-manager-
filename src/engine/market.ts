import { categoria } from './regional';
import { equilibrarLado } from './lados';
import { fechasRestantes } from './club';
import { Rng, clamp } from './rng';
import { MIN_BY_POS, POS_ORDER, assignDorsal, generatePlayer, marketValue, overall, completarXV } from './players';
import { CONVENCIDO, costoPropuesta, firmarPropuesta, interesMaximo, limpiarBeneficios, revisar, sugerir, type Propuesta } from './propuesta';
import type { Club, GameState, Player, Pos } from './types';

export const MAX_SQUAD = 36;
export const MIN_SQUAD = 23;
export const LIBRES = 30;

/** Lo que pide el club (o el jugador libre, como prima por firmar). */
export function askingPrice(p: Player, g?: GameState): number {
  const v = marketValue(p);
  // A un club chico le cobran menos: en la B un 10% menos, en la C un 25% menos.
  const div = categoria(g?.clubs[g.userClubId]?.division ?? 'A');
  const divF = div === 'C' ? 0.75 : div === 'B' ? 0.9 : 1;
  // Los clubes piden un 85% de lo que vale (los transferibles, un 65%); los libres, una prima del 20%.
  return p.clubId ? Math.round((v * (p.transferible ? 0.65 : 0.85) * divF) / 100_000) * 100_000 : Math.max(100_000, Math.round((v * 0.2 * divF) / 100_000) * 100_000);
}

/** En las categorías chicas los jugadores aceptan cobrar menos (A 100%, B 85%, C 70%). */
export function factorSueldo(g?: GameState): number {
  const div = categoria(g?.clubs[g.userClubId]?.division ?? 'A');
  return div === 'C' ? 0.7 : div === 'B' ? 0.85 : 1;
}

/** Lo que te pagan si vendés. Si lo compraste esta temporada, no te dan más de lo que pagaste (así no se puede comprar barato y revender). */
export function salePrice(p: Player, g?: GameState): number {
  let v = marketValue(p) * 0.8;
  if (p.compra && g && p.compra.temporada === g.temporada) v = Math.min(v, p.compra.precio);
  return Math.max(100_000, Math.round(v / 100_000) * 100_000);
}

export function marketOpen(g: GameState) {
  return g.phase !== 'playoffs';
}

const countPos = (g: GameState, clubId: string, pos: Pos) => g.clubs[clubId].plantel.filter((id) => g.players[id].pos === pos).length;

/** Lo que podés gastar por fecha en su propuesta después de pagar el pase. */
export const topePropuesta = (g: GameState, price: number) => {
  const n = fechasRestantes(g);
  return n ? Math.max(0, (g.clubs[g.userClubId].presupuesto - price) / n) : Infinity;
};

/** Sin propuesta, se revisa con la más barata que lo convence. */
export function canBuy(g: GameState, id: string, prop?: Propuesta): { ok: boolean; reason?: string; price: number } {
  const p = g.players[id];
  const price = askingPrice(p, g);
  const user = g.clubs[g.userClubId];
  if (!marketOpen(g)) return { ok: false, reason: 'El mercado está cerrado durante los playoffs.', price };
  if (p.clubId === user.id) return { ok: false, reason: 'Ya es tuyo.', price };
  if (p.prestamo) return { ok: false, reason: 'Está a préstamo: no se puede comprar hasta fin de temporada.', price };
  if (user.plantel.length >= MAX_SQUAD) return { ok: false, reason: `Tu plantel está lleno (máximo ${MAX_SQUAD}). Vendé a alguien primero.`, price };
  if (user.presupuesto < price) return { ok: false, reason: 'No te alcanza el presupuesto.', price };
  if (interesMaximo(g, p) < CONVENCIDO) return { ok: false, reason: `${p.apellido} no quiere venir: con lo que hoy puede ofrecer tu club no lo convencés.`, price };
  const x = prop ?? sugerir(g, p, topePropuesta(g, price));
  const no = revisar(g, p, x);
  if (no) return { ok: false, reason: prop ? no : 'No te alcanza la plata para lo que pide.', price };
  if (user.presupuesto - price < costoPropuesta(g, p, x) * fechasRestantes(g)) return { ok: false, reason: 'No te alcanza para el pase y lo que le ofrecés de acá a fin de temporada.', price };
  // Si el club se queda corto, sube a un pibe o ficha a otro (ver reponer): nunca te dice que no por eso.
  return { ok: true, price };
}

export function buyPlayer(g: GameState, id: string, prop?: Propuesta): string {
  const chk = canBuy(g, id, prop);
  if (!chk.ok) throw new Error(chk.reason);
  const p = g.players[id];
  const user = g.clubs[g.userClubId];
  const from = p.clubId ? g.clubs[p.clubId] : null;
  // Se arma antes de que cambie de club: las ganas dependen de dónde está.
  const x = prop ?? sugerir(g, p, topePropuesta(g, chk.price));
  if (from) {
    from.plantel = from.plantel.filter((x) => x !== id);
    from.xv = from.xv.map((x) => (x === id ? null : x));
    from.presupuesto += chk.price;
    reponer(g, from, p.pos);
    completarXV(from, g.players);
  } else {
    g.libres = g.libres.filter((x) => x !== id);
  }
  p.clubId = user.id;
  p.moral = clamp(p.moral + 10, 0, 100);
  user.plantel.push(id);
  p.entreno = null;
  firmarPropuesta(g, p, x);
  p.contrato = p.edad >= 32 ? 1 : p.edad <= 26 ? 3 : 2;
  p.compra = { temporada: g.temporada, precio: chk.price };
  assignDorsal(user, g.players, p);
  user.presupuesto -= chk.price;
  const nombre = `${p.nombre} ${p.apellido}`;
  logMoney(g, from ? `Pase de ${nombre} (${from.corto})` : `Fichaje de ${nombre} (libre)`, -chk.price);
  return from ? `${nombre} deja ${from.nombre} y viene a jugar con vos.` : `Fichaste a ${nombre}, que estaba libre.`;
}

/** Cuando le comprás a un club y se queda corto en ese puesto (o con poca gente), suma un jugador nuevo un poco más flojo. */
export function reponer(g: GameState, c: Club, pos: Pos) {
  const rng = new Rng((g.nextId * 2654435761 + g.temporada * 97 + g.round) >>> 0);
  const add = (ps: Pos) => {
    const id = `p${(g.nextId++).toString(36)}`;
    const p = generatePlayer(rng, id, ps, c.reputacion - 8 + rng.normal(0, 4), rng.int(19, 30));
    p.clubId = c.id;
    equilibrarLado(c, g.players, p);
    g.players[id] = p;
    c.plantel.push(id);
    assignDorsal(c, g.players, p);
  };
  while (countPos(g, c.id, pos) < MIN_BY_POS[pos]) add(pos);
  while (c.plantel.length < 26) add(pos);
}

export function canSell(g: GameState, id: string): { ok: boolean; reason?: string; price: number } {
  const p = g.players[id];
  const price = salePrice(p, g);
  const user = g.clubs[g.userClubId];
  if (!marketOpen(g)) return { ok: false, reason: 'El mercado está cerrado durante los playoffs.', price };
  if (p.clubId !== user.id) return { ok: false, reason: 'No es de tu club.', price };
  if (p.prestamo) return { ok: false, reason: 'Está a préstamo en tu club: no lo podés vender.', price };
  if (user.plantel.length <= MIN_SQUAD) return { ok: false, reason: `Necesitás al menos ${MIN_SQUAD} jugadores.`, price };
  // Sin mínimo por puesto (Luca): si falta uno, el XV se completa con gente de otro puesto.
  return { ok: true, price };
}

export function sellPlayer(g: GameState, id: string, rng: Rng): string {
  const chk = canSell(g, id);
  if (!chk.ok) throw new Error(chk.reason);
  const p = g.players[id];
  const user = g.clubs[g.userClubId];
  user.plantel = user.plantel.filter((x) => x !== id);
  user.xv = user.xv.map((x) => (x === id ? null : x));
  completarXV(user, g.players);
  sacarDeListas(g, p);
  user.presupuesto += chk.price;
  // Lo compra el club al que más le falta ese puesto.
  const buyers = Object.values(g.clubs)
    .filter((c) => c.id !== user.id && c.division !== 'X' && c.plantel.length < 34)
    .map((c) => ({ c, need: countPos(g, c.id, p.pos) + rng.next() }))
    .sort((a, b) => a.need - b.need);
  const buyer = buyers[0]?.c;
  const nombre = `${p.nombre} ${p.apellido}`;
  if (buyer) {
    buyer.plantel.push(id);
    p.clubId = buyer.id;
    p.entreno = null;
    assignDorsal(buyer, g.players, p);
  } else {
    p.clubId = null;
    g.libres.push(id);
  }
  logMoney(g, `Venta de ${nombre}${buyer ? ` (${buyer.corto})` : ''}`, chk.price);
  return buyer ? `Vendiste a ${nombre} a ${buyer.nombre}.` : `Vendiste a ${nombre}.`;
}

/** El jugador deja tu club: se borra todo lo que tenía pendiente ahí (listas, ofertas, capitán, entrenamiento propio). */
export function sacarDeListas(g: GameState, p: Player) {
  const user = g.clubs[g.userClubId];
  p.transferible = false;
  p.listaPrestamo = false;
  p.entreno = null;
  if (p.clubId !== user.id) limpiarBeneficios(g);
  if (user.capitan === p.id) user.capitan = null;
  g.ofertas = (g.ofertas ?? []).filter((o) => o.playerId !== p.id);
}

/** Liberar a un jugador: le pagás la mitad del sueldo que le quedaba de la temporada (lo demás te lo ahorrás). */
export function canRelease(g: GameState, id: string): { ok: boolean; reason?: string; price: number } {
  const p = g.players[id];
  const price = Math.round((p.sueldo * fechasRestantes(g)) / 2);
  const chk = canSell(g, id);
  return { ok: chk.ok, reason: p.prestamo && p.clubId === g.userClubId ? 'Está a préstamo en tu club: no lo podés liberar.' : chk.reason, price };
}

/** Rescindís su contrato: queda libre y no entra plata por el pase. */
export function releasePlayer(g: GameState, id: string): string {
  const chk = canRelease(g, id);
  if (!chk.ok) throw new Error(chk.reason);
  const p = g.players[id];
  const user = g.clubs[g.userClubId];
  user.plantel = user.plantel.filter((x) => x !== id);
  user.xv = user.xv.map((x) => (x === id ? null : x));
  sacarDeListas(g, p);
  completarXV(user, g.players);
  p.clubId = null;
  g.libres.push(id);
  const nombre = `${p.nombre} ${p.apellido}`;
  if (chk.price) {
    user.presupuesto -= chk.price;
    logMoney(g, `Indemnización de ${nombre}`, -chk.price);
  }
  return `Liberaste a ${nombre}. Ahora es jugador libre.`;
}

export function logMoney(g: GameState, concepto: string, monto: number) {
  g.caja.unshift({ temporada: g.temporada, round: g.round, concepto, monto });
  g.caja = g.caja.slice(0, 150);
}

/** Arma o renueva la lista de jugadores libres. */
export function refreshFreeAgents(g: GameState, rng: Rng) {
  // Algunos libres consiguen club por su cuenta y se van de la lista.
  g.libres = g.libres.filter((id) => {
    const p = g.players[id];
    if (!p) return false;
    if (p.amigo) return true; // los amigos de Luca nunca desaparecen
    if (p.pumas7 && p.edad < 35) return true; // los Pumas 7 siguen libres hasta que alguien los fiche
    if (p.edad >= 35 || rng.chance(0.45)) {
      delete g.players[id];
      return false;
    }
    return true;
  });
  // Siempre hay unos cuantos libres buenos (para reforzarse sin pagar un pase).
  // Los Pumas 7 van aparte: no le sacan el lugar a nadie.
  const comunes = g.libres.filter((id) => !g.players[id].pumas7);
  const buenos = comunes.filter((id) => overall(g.players[id]) >= 72).length;
  let faltanBuenos = Math.max(0, 6 - buenos);
  for (let n = comunes.length; n < LIBRES; n++) {
    const pos = rng.pick(POS_ORDER);
    const id = `p${(g.nextId++).toString(36)}`;
    const nivel = faltanBuenos-- > 0 ? rng.normal(76, 4) : rng.normal(63, 7);
    const p = generatePlayer(rng, id, pos, nivel, rng.int(21, 32));
    p.clubId = null;
    g.players[id] = p;
    g.libres.push(id);
  }
}

export function freeAgents(g: GameState): Player[] {
  return g.libres.map((id) => g.players[id]).filter(Boolean).sort((a, b) => overall(b) - overall(a));
}

/** Plata por partido de local y sponsor por temporada. */
// La plata está en pesos: un jugador bueno vale decenas de millones.
export const taquilla = (rep: number, playoff: boolean) => Math.round(((rep - 40) * 250_000 * (playoff ? 1.6 : 1)) / 100_000) * 100_000;
export const sponsor = (rep: number) => Math.max(5_000_000, (rep - 45) * 700_000);
export const presupuestoInicial = (rep: number) => Math.max(15_000_000, (rep - 45) * 2_500_000);

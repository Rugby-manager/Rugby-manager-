// Tercer tiempo: después de cada partido oficial, el club decide cómo se festeja (o no).
import { Rng, clamp } from './rng';
import { logMoney } from './market';
import { matchWinner } from './game';
import { moverPrestigio, prestigioClub } from './prestigio';
import { costoObra, nivelInst } from './club';
import { COCINA, comidaGratis } from './convenios';
import type { Club, Fixture, GameState, Player } from './types';

export interface OpcionTercer {
  id: 'asado' | 'chori' | 'nada' | 'compartir' | 'extendido' | 'picada' | 'fiesta';
  texto: string;
  efecto: string;
}

const millones = (m: number) => `$${(m / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;

/** Lo que sale el tercer tiempo extendido: de local ponés todo vos, de visitante solo lo tuyo. */
export const COSTO_EXTENDIDO = { local: 1_500_000, visitante: 800_000 };
/** El tercer tiempo que le das al rival en tu club. Cada nivel de quincho abre uno más grande (y seguís teniendo los de antes).
 *  `tope`: hasta qué prestigio te lleva; para ser ejemplar hace falta atender mejor. */
export const TERCER_LOCAL = [
  { id: 'picada', nivel: 0, texto: 'Picada en el buffet', costo: 150_000, moral: 2, hinchada: 1, prestigio: 1, tope: 65, cansa: false },
  { id: 'asado', nivel: 1, texto: 'Asado para los dos planteles', costo: 400_000, moral: 4, hinchada: 3, prestigio: 2, tope: 80, cansa: false },
  { id: 'extendido', nivel: 2, texto: 'Tercer tiempo extendido', costo: COSTO_EXTENDIDO.local, moral: 7, hinchada: 4, prestigio: 3, tope: 90, cansa: true },
  { id: 'fiesta', nivel: 3, texto: 'Gran fiesta con banda en vivo', costo: 2_500_000, moral: 9, hinchada: 6, prestigio: 4, tope: 100, cansa: true },
] as const;
/** De visitante invita el dueño de casa: no depende de tu quincho. */
const TOPE_VISITANTE = { compartir: 80, extendido: 90 };

const quincho = (c: Club) => nivelInst(c, 'quincho');
/** La Final de Campeones es en cancha neutral: ahí no usás tu quincho. */
const enTuClub = (g: GameState, f: Fixture) => f.home === g.userClubId && f.comp !== 'SUPER';

/** Del más grande que te deja el quincho para abajo. La picada es solo para el que no tiene quincho. */
export const tercerPermitidos = (nivel: number) => TERCER_LOCAL.filter((t) => t.nivel <= nivel && (t.nivel > 0 || nivel === 0)).reverse();

/** Qué se abre si mejorás el quincho (null si ya está al máximo). */
export function proximoTercer(c: Club): string | null {
  const sig = TERCER_LOCAL.find((t) => t.nivel > quincho(c));
  if (!sig) return null;
  const nombre = `"${sig.texto}"`;
  const obra = c.obras.find((o) => o.tipo === 'quincho');
  if (obra) return `Cuando termine la obra del quincho (${obra.fechas === 1 ? 'falta 1 fecha' : `faltan ${obra.fechas} fechas`}) se abre ${nombre}.`;
  return `Con el quincho nivel ${sig.nivel} se abre ${nombre}. Se hace en Club > Ampliación y cuesta ${millones(costoObra(c, 'quincho', sig.nivel))}.`;
}

/** La línea que explica tu quincho en la ventana del tercer tiempo (solo cuando jugaste en tu club). */
export function avisoQuincho(g: GameState, f: Fixture): string | null {
  return enTuClub(g, f) ? proximoTercer(g.clubs[g.userClubId]) : null;
}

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

/** En los terceros tiempos largos, cada tanto un pilar se pone de novio (idea de Luca). */
export const NOVIAZGO = { chance: 0.35, dos: 0.2, moral: 10 };
function pilaresDeNovio(g: GameState, f: Fixture): string {
  const rng = new Rng((g.rng ^ 0x2d0e1a5f ^ Math.round(f.round * 6151)) >>> 0);
  if (!rng.chance(NOVIAZGO.chance)) return '';
  const solteros = g.clubs[g.userClubId].plantel
    .map((id) => g.players[id])
    .filter((p) => p && p.pos === 'PIL' && p.edad >= 20 && !p.casado && !p.deNovio && !p.ausente && !p.en7);
  const ps = rng.shuffle(solteros).slice(0, rng.chance(NOVIAZGO.dos) ? 2 : 1);
  if (!ps.length) return '';
  for (const p of ps) {
    p.deNovio = true;
    p.moral = clamp(p.moral + NOVIAZGO.moral, 20, 100);
  }
  if (ps.length === 2) return ` 💘 ¡Y los pilares ${ps[0].apellido} y ${ps[1].apellido} volvieron de novios! No se les borra la sonrisa: +${NOVIAZGO.moral} de moral para cada uno.`;
  const textos = [
    `¡Y el pilar ${ps[0].apellido} consiguió novia! Llegó al entrenamiento silbando`,
    `¡Y el pilar ${ps[0].apellido} se puso de novio! Bailó toda la noche y nadie sabía que bailaba tan bien`,
    `¡Y el pilar ${ps[0].apellido} volvió enamorado! Ahora empuja el scrum con una sonrisa`,
  ];
  return ` 💘 ${rng.pick(textos)}: +${NOVIAZGO.moral} de moral.`;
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
  const cansa = `más de la mitad puede perder entre ${CANSANCIO_EXTENDIDO.min} y ${CANSANCIO_EXTENDIDO.max} de energía para el próximo partido`;
  const gratis = comidaGratis(g.clubs[g.userClubId]);
  const pagan = `Gratis: lo pone ${COCINA}, tu sponsor.`;
  const extendido: OpcionTercer = {
    id: 'extendido',
    texto: 'Tercer tiempo extendido',
    efecto: `Hasta que salga el sol. ${gratis ? pagan : `Cuesta ${millones(COSTO_EXTENDIDO.visitante)}.`} El plantel suma +6 de moral, pero ${cansa}. El prestigio del club sube 3 (hasta ${TOPE_VISITANTE.extendido}).`,
  };
  if (!enTuClub(g, f))
    return [
      { id: 'compartir', texto: 'Compartir con el rival', efecto: `${gratis ? pagan : 'Cuesta $150.000.'} El plantel se integra (+3 de moral) y el prestigio del club sube 2 (hasta ${TOPE_VISITANTE.compartir}).` },
      extendido,
      { id: 'nada', texto: 'Directo al micro', efecto: 'Gratis, pero dejar plantado al rival queda feo: el prestigio del club baja 1.' },
    ];
  return [
    ...tercerPermitidos(quincho(g.clubs[g.userClubId])).map((t) => ({
      id: t.id,
      texto: t.texto,
      efecto: `${gratis ? pagan : `${t.cansa ? `Contratás a ${COCINA} para la comida. ` : ''}Cuesta ${t.costo < 1_000_000 ? `$${t.costo.toLocaleString('es-AR')}` : millones(t.costo)}.`} Moral +${t.moral}, hinchada +${t.hinchada}, prestigio +${t.prestigio}${t.tope < 100 ? ` (hasta ${t.tope})` : ''}.${t.cansa ? ` Pero ${cansa}.` : ''}`,
    })),
    { id: 'chori', texto: 'Choripaneada para la gente', efecto: `Se venden choris y bebida: entran unos ${millones(plataChori(g))} y la hinchada suma +2. El prestigio queda igual.` },
    { id: 'nada', texto: 'Cada uno a su casa', efecto: 'Gratis, pero no atendiste al rival: el prestigio del club baja 1.' },
  ];
}

export function hacerTercer(g: GameState, id: OpcionTercer['id']): string {
  const f = tercerPendiente(g);
  if (!f) throw new Error('No hay tercer tiempo pendiente.');
  const c = g.clubs[g.userClubId];
  const enCasa = enTuClub(g, f);
  const plan = enCasa ? TERCER_LOCAL.find((t) => t.id === id) : undefined;
  if (plan && plan.nivel > quincho(c)) throw new Error(`Para eso necesitás el quincho nivel ${plan.nivel}.`);
  g.tercerTiempo = { fixtureId: f.id };
  const gano = matchWinner(f) === c.id;
  const rival = g.clubs[f.home === c.id ? f.away : f.home].nombre;
  // Si Hollyfood es tu sponsor, no pagás nada.
  const pagar = (concepto: string, costo: number) => {
    if (comidaGratis(c)) return;
    c.presupuesto -= costo;
    logMoney(g, concepto, -costo);
  };
  const mov = (d: number) => {
    for (const pid of c.plantel) {
      const p = g.players[pid];
      if (p) p.moral = clamp(p.moral + d, 20, 100);
    }
  };
  const hin = (d: number) => {
    if (c.hinchada !== undefined) c.hinchada = clamp(c.hinchada + d, 0, 100);
  };
  const prest = (d: number, tope: number, motivo: string) => {
    const sube = Math.round(Math.min(d, tope - prestigioClub(c)) * 10) / 10;
    if (sube > 0) moverPrestigio(g, sube, motivo);
  };
  const nocheLarga = (inicio: string) => contarCansados(inicio) + pilaresDeNovio(g, f);
  const contarCansados = (inicio: string) => {
    const cansados = trasnochar(g, f);
    if (!cansados.length) return `${inicio} Y nadie quedó cansado.`;
    const peores = cansados.slice(0, 2).map(({ p, baja }) => `${p.apellido} (-${baja})`).join(' y ');
    return `${inicio} ${cansados.length === 1 ? 'Un jugador perdió' : `${cansados.length} jugadores perdieron`} energía. ${cansados.length > 2 ? 'Los más fundidos: ' : ''}${peores}.`;
  };
  const inicioExtendido = gano ? '¡Festejo hasta que salió el sol!' : 'La noche fue larga y el grupo salió más unido.';
  if (plan) {
    pagar(`Tercer tiempo: ${plan.texto.charAt(0).toLowerCase()}${plan.texto.slice(1)}`, plan.costo);
    mov(plan.moral);
    hin(plan.hinchada);
    prest(plan.prestigio, plan.tope, `${plan.texto}, con ${rival}`);
    if (plan.id === 'fiesta') return nocheLarga(gano ? `¡Una fiesta que se va a recordar años! La comida de ${COCINA} voló.` : `Nadie se acordó del resultado: ${rival} se fue hablando maravillas de tu club y de la comida de ${COCINA}.`);
    if (plan.id === 'extendido') return nocheLarga(`${inicioExtendido} La comida de ${COCINA} no falló.`);
    if (plan.id === 'picada') return 'Fiambre, queso y unas gaseosas. Sencillo, pero el rival se fue bien atendido.';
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
    pagar('Tercer tiempo extendido', COSTO_EXTENDIDO.visitante);
    mov(6);
    prest(3, TOPE_VISITANTE.extendido, `Tercer tiempo extendido con ${rival}`);
    return nocheLarga(inicioExtendido);
  }
  if (id === 'compartir') {
    pagar('Tercer tiempo con el rival', 150_000);
    mov(3);
    prest(2, TOPE_VISITANTE.compartir, `Tercer tiempo con ${rival}`);
    return 'Buen tercer tiempo con el rival. Así es el rugby.';
  }
  moverPrestigio(g, -1, `Sin tercer tiempo con ${rival}`);
  return 'Cada uno a su casa.';
}

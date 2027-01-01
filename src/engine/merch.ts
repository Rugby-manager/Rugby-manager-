// Merchandising: la tienda del club. Pedís ropa por tandas (se paga al pedirla) y se vende en cada partido oficial.
// Cuanto mejor le va al equipo, más se vende. Si pedís de menos, te quedás sin stock; si pedís de más,
// las camisetas que sobran se rematan al cambiar de modelo en la temporada siguiente.
import { FECHAS_TEMPORADA, costoDiv, racha } from './club';
import { isDerby } from './extras';
import { logMoney } from './market';
import { overall } from './players';
import { prestigioClub } from './prestigio';
import { Rng, clamp } from './rng';
import type { Club, Fixture, GameState, MarcaRopa, MerchKey, MerchPrecio, Player } from './types';

export interface MerchInfo {
  nombre: string;
  /** Para contar: "12 camisetas". */
  uno: string;
  varios: string;
  icono: string;
  precio: number;
  costo: number;
  /** Cuántas compra cada hincha por año, en un año normal. */
  tasa: number;
}

export const MERCH: Record<MerchKey, MerchInfo> = {
  camiseta: { nombre: 'Camiseta', uno: 'camiseta', varios: 'camisetas', icono: '👕', precio: 15_000, costo: 8_000, tasa: 0.042 },
  buzo: { nombre: 'Buzo', uno: 'buzo', varios: 'buzos', icono: '🧥', precio: 20_000, costo: 11_000, tasa: 0.018 },
  gorra: { nombre: 'Gorra', uno: 'gorra', varios: 'gorras', icono: '🧢', precio: 6_000, costo: 2_800, tasa: 0.042 },
  mate: { nombre: 'Mate y termo', uno: 'mate', varios: 'mates', icono: '🧉', precio: 9_000, costo: 4_500, tasa: 0.027 },
};
export const MERCH_ORDER: MerchKey[] = ['camiseta', 'buzo', 'gorra', 'mate'];

/** Dónde se vende. Cada lugar nuevo se paga una sola vez. */
export const TIENDAS = [
  { nombre: 'Una mesa en la entrada', costo: 0, ventas: 0.7 },
  { nombre: 'Puesto en la cancha', costo: 2_000_000, ventas: 0.9 },
  { nombre: 'Local en el club', costo: 4_000_000, ventas: 1.15 },
  { nombre: 'Tienda por internet', costo: 6_000_000, ventas: 1.4 },
];

/** Tamaños de pedido: para cuántas fechas alcanza en un año normal, y el descuento por cantidad. */
export const TANDAS = [
  { nombre: 'Chica', fechas: 5, desc: 1 },
  { nombre: 'Mediana', fechas: 10, desc: 0.94 },
  { nombre: 'Grande', fechas: 20, desc: 0.88 },
];
export const REMATE = 0.5;

export const PRECIOS: Record<MerchPrecio, { nombre: string; factor: number }> = {
  barato: { nombre: 'Barato', factor: 0.85 },
  normal: { nombre: 'Normal', factor: 1 },
  caro: { nombre: 'Caro', factor: 1.25 },
};

/** Las marcas (nombres y orden de Luca: Revoked es la mejor), de menos a más prestigio. `desde` es el prestigio del club que piden. */
export const MARCAS: { id: MarcaRopa; nombre: string; desde: number; ventas: number }[] = [
  { id: 'rayo', nombre: 'El Rayo', desde: 0, ventas: 0.88 },
  { id: 'tiras', nombre: 'Las Tres Tiras', desde: 35, ventas: 0.94 },
  { id: 'pajaritos', nombre: 'Los Pajaritos', desde: 45, ventas: 1 },
  { id: 'sanmartin', nombre: 'San Martin', desde: 58, ventas: 1.08 },
  { id: 'revoked', nombre: 'Revoked', desde: 72, ventas: 1.16 },
];
/** La marca que le toca a un club con ese prestigio (se compara redondeado, como se ve en pantalla). */
export const marcaPorPrestigio = (p: number) => [...MARCAS].reverse().find((m) => Math.round(p) >= m.desde) ?? MARCAS[0];
/** La marca de esta temporada. Si todavía no se firmó, la que toca hoy. */
export function marcaDe(g: GameState, c: Club) {
  const m = c.marcaClub;
  return (m?.temporada === g.temporada && MARCAS.find((x) => x.id === m.id)) || marcaPorPrestigio(prestigioClub(c));
}
/** La marca firma por toda la temporada. */
function firmarMarca(g: GameState, c: Club) {
  const marca = marcaDe(g, c);
  c.marcaClub = { temporada: g.temporada, id: marca.id };
  return marca;
}
/** Arranca otra temporada: según el prestigio, sigue la misma marca o viene otra. Devuelve la noticia si cambió. */
export function renovarMarca(g: GameState): string | null {
  const c = g.clubs[g.userClubId];
  const antes = MARCAS.find((x) => x.id === c.marcaClub?.id);
  const ahora = firmarMarca(g, c);
  if (!antes || antes === ahora) return null;
  return ahora.desde > antes.desde
    ? `${ahora.nombre} reemplaza a ${antes.nombre}: subió el prestigio del club y te quiere una marca mejor. Vas a vender más en la tienda.`
    : `${antes.nombre} se fue porque bajó el prestigio del club. Ahora te viste ${ahora.nombre}, que vende menos.`;
}

type Merch = NonNullable<Club['merch']>;
const vacio = (): Merch => ({ stock: {}, precio: 'normal', tienda: 0 });
/** Solo para leer. */
export const merchDe = (c: Club): Merch => c.merch ?? vacio();
const abrir = (c: Club): Merch => (c.merch ??= vacio());
export const stockDe = (c: Club, k: MerchKey) => merchDe(c).stock[k] ?? 0;
export const precioVenta = (c: Club, k: MerchKey) => Math.round((MERCH[k].precio * PRECIOS[merchDe(c).precio].factor) / 100) * 100;

/** Gente que puede comprar: los socios y los que van a la cancha. */
const hinchas = (c: Club) => c.socios + Math.max(0, c.reputacion - 30) * 50;

/** El jugador que más camisetas vende. */
export function figura(g: GameState, c: Club): Player | undefined {
  return c.plantel.map((id) => g.players[id]).filter(Boolean).sort((a, b) => overall(b) - overall(a))[0];
}

/** Por qué se vende más o menos de lo normal (1 = normal). */
export function motivos(g: GameState, c: Club): { texto: string; f: number }[] {
  const r = racha(g, c.id);
  const h = c.hinchada ?? 60;
  const p = figura(g, c);
  const ant = g.history.find((x) => x.temporada === g.temporada - 1);
  const lista = [
    { texto: r > 0 ? 'El equipo viene ganando' : 'El equipo viene perdiendo', f: 1 + r * 0.25 },
    { texto: h >= 60 ? 'La hinchada está contenta' : 'La hinchada no está contenta', f: 1 + (h - 60) * 0.005 },
    { texto: prestigioClub(c) >= 50 ? 'El club tiene buen prestigio' : 'El club tiene mal prestigio', f: 1 + (prestigioClub(c) - 50) * 0.004 },
    { texto: p ? `Todos quieren la de ${p.apellido}` : '', f: p ? 1 + clamp((overall(p) - 78) * 0.012, 0, 0.18) : 1 },
    { texto: 'Sos el último campeón', f: ant && (ant.campeonA === c.id || ant.campeonP === c.id) ? 1.12 : 1 },
  ];
  return lista.filter((x) => Math.abs(x.f - 1) >= 0.01);
}

export const animo = (g: GameState, c: Club) => motivos(g, c).reduce((s, x) => s * x.f, 1);

/** Cuánto cambia la venta por el precio: con la gente contenta se banca caro; enojada, solo compra barato. */
export function ventaPorPrecio(precio: MerchPrecio, an: number): number {
  if (precio === 'barato') return an < 0.9 ? 1.65 : 1.3;
  if (precio === 'caro') return an > 1.12 ? 0.75 : an < 0.9 ? 0.42 : 0.58;
  return 1;
}

/** Cuántas se venden por fecha en un año normal con esta tienda (para armar los pedidos). */
const ventaNormal = (g: GameState, c: Club, k: MerchKey) =>
  (hinchas(c) * MERCH[k].tasa * TIENDAS[merchDe(c).tienda].ventas) / FECHAS_TEMPORADA * (FECHAS_TEMPORADA / (g.fechas ?? FECHAS_TEMPORADA));

/** Cuántas se venderían por fecha hoy, sin contar si sos local. */
export const ventaEstimada = (g: GameState, c: Club, k: MerchKey, an = animo(g, c)) => ventaNormal(g, c, k) * marcaDe(g, c).ventas * an * ventaPorPrecio(merchDe(c).precio, an);

export function pedido(g: GameState, k: MerchKey, tanda: number): { unidades: number; costo: number } {
  const c = g.clubs[g.userClubId];
  const t = TANDAS[tanda];
  const unidades = Math.max(10, Math.round((ventaNormal(g, c, k) * t.fechas) / 10) * 10);
  return { unidades, costo: Math.round((unidades * MERCH[k].costo * t.desc) / 1000) * 1000 };
}

/** Cuenta de la temporada: lo que entró y lo que gastaste en ropa. */
function cuenta(g: GameState, m: Merch) {
  if (m.cuenta?.temporada !== g.temporada) m.cuenta = { temporada: g.temporada, vendidas: 0, ventas: 0, ropa: 0 };
  return m.cuenta;
}
export const cuentaMerch = (g: GameState, c: Club) => (c.merch?.cuenta?.temporada === g.temporada ? c.merch.cuenta : null);

/** Pedís una tanda de uno o varios productos. Se paga en el momento y llega enseguida. */
export function pedir(g: GameState, ks: MerchKey[], tanda: number): string {
  const c = g.clubs[g.userClubId];
  const ps = ks.map((k) => ({ k, ...pedido(g, k, tanda) }));
  const total = ps.reduce((s, x) => s + x.costo, 0);
  if (c.presupuesto < total) throw new Error('No te alcanza la caja para ese pedido.');
  const m = abrir(c);
  for (const x of ps) m.stock[x.k] = (m.stock[x.k] ?? 0) + x.unidades;
  m.agotados = (m.agotados ?? []).filter((k) => !ks.includes(k));
  c.presupuesto -= total;
  cuenta(g, m).ropa += total;
  const que = ps.map((x) => `${x.unidades.toLocaleString('es-AR')} ${MERCH[x.k].varios}`).join(', ');
  logMoney(g, `Mercadería para la tienda: ${que}`, -total);
  return `Llegaron ${que}.`;
}

export function ponerPrecio(g: GameState, p: MerchPrecio) {
  abrir(g.clubs[g.userClubId]).precio = p;
}

export const costoTienda = (c: Club) => Math.round(((TIENDAS[merchDe(c).tienda + 1]?.costo ?? 0) * costoDiv(c)) / 100_000) * 100_000;
export function mejorarTienda(g: GameState): string {
  const c = g.clubs[g.userClubId];
  const sig = TIENDAS[merchDe(c).tienda + 1];
  if (!sig) throw new Error('Ya tenés la mejor tienda.');
  const costo = costoTienda(c);
  if (c.presupuesto < costo) throw new Error('No te alcanza la caja.');
  abrir(c).tienda++;
  c.presupuesto -= costo;
  logMoney(g, `Merchandising: ${sig.nombre.toLowerCase()}`, -costo);
  return `¡Listo! Ahora vendés en: ${sig.nombre.toLowerCase()}.`;
}

/** Después de cada partido oficial se vende lo que haya. Devuelve la noticia si algo se agotó. */
export function venderMerch(g: GameState, f: Fixture | undefined, rng: Rng): string | null {
  const c = g.clubs[g.userClubId];
  firmarMarca(g, c);
  const m = c.merch;
  if (!m || !f?.result || f.comp === 'AMISTOSO') return null;
  const local = f.home === c.id;
  const gano = local ? f.result.ptsH > f.result.ptsA : f.result.ptsA > f.result.ptsH;
  const dia = (local ? 1.35 : 0.65) * (gano && isDerby(g.clubs[f.home], g.clubs[f.away]) ? 1.4 : 1);
  const an = animo(g, c);
  let plata = 0;
  const partes: string[] = [];
  const agotados: MerchKey[] = [];
  const cta = cuenta(g, m);
  for (const k of MERCH_ORDER) {
    const hay = m.stock[k] ?? 0;
    if (!hay) continue;
    const q = ventaEstimada(g, c, k, an) * dia * clamp(rng.normal(1, 0.15), 0.6, 1.4);
    const n = Math.min(hay, Math.floor(q + rng.next()));
    if (!n) continue;
    m.stock[k] = hay - n;
    if (n === hay) agotados.push(k);
    plata += n * precioVenta(c, k);
    cta.vendidas += n;
    partes.push(`${n.toLocaleString('es-AR')} ${n === 1 ? MERCH[k].uno : MERCH[k].varios}`);
  }
  if (plata) {
    c.presupuesto += plata;
    cta.ventas += plata;
    logMoney(g, `Tienda del club: ${partes.join(', ')}`, plata);
  }
  if (!agotados.length) return null;
  m.agotados = [...new Set([...(m.agotados ?? []), ...agotados])];
  return `Se agotaron: ${agotados.map((k) => MERCH[k].varios).join(', ')}. Pedí más en Finanzas > Merchandising, así no perdés ventas.`;
}

/** Empieza otra temporada: cambia el modelo y las camisetas que sobraron se rematan a mitad de lo que costaron. */
export function rematarCamisetas(g: GameState): string | null {
  const c = g.clubs[g.userClubId];
  const n = stockDe(c, 'camiseta');
  if (!c.merch || !n) return null;
  const plata = n * MERCH.camiseta.costo * REMATE;
  c.merch.stock.camiseta = 0;
  c.presupuesto += plata;
  cuenta(g, c.merch).ventas += plata;
  logMoney(g, `Remate de ${n.toLocaleString('es-AR')} camisetas del año pasado`, plata);
  return `Salió la camiseta nueva. Las ${n.toLocaleString('es-AR')} que sobraron del año pasado se remataron a mitad de costo. Pedí las nuevas en Finanzas > Merchandising.`;
}

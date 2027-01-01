import { categoria } from './regional';
import { addNews } from './game';
import { logMoney } from './market';
import { EFECTO, nivelConvenio } from './convenios';
import type { Club, DivId, GameState } from './types';

// Préstamo del banco (Luca): el club pide plata y la devuelve con interés.
// Como el resto de las cuentas, no hay descuentos por fecha: se paga una cuota al arrancar cada temporada.
// (No confundir con loans.ts, que son los préstamos de jugadores.)

/** Interés por cada temporada que tardás en devolverlo, sobre lo que pediste. */
export const INTERES_BANCO = 0.1;
/** El interés que te cobra hoy: con una mutual amiga, menos. */
export const interesBanco = (c: Club) => Math.round((INTERES_BANCO - EFECTO.mutualInteres[nivelConvenio(c, 'mutual')]) * 100) / 100;
export const PLAZOS_BANCO = [1, 2, 3] as const;
/** Lo máximo que presta el banco según la categoría. */
export const TOPE_BANCO: Partial<Record<DivId, number>> = { A: 40_000_000, B: 25_000_000, C: 15_000_000, X: 0 };
export const MINIMO_BANCO = 5_000_000;
export const PASO_BANCO = 5_000_000;

export const topeBanco = (c: Club) => TOPE_BANCO[categoria(c.division)] ?? 0;

export interface CuentaBanco {
  cuota: number;
  interes: number;
  total: number;
}

/** Cómo queda un préstamo antes de pedirlo. */
export function calcularPrestamo(monto: number, plazo: number, interes = INTERES_BANCO): CuentaBanco {
  const cuota = Math.round((monto * (1 + interes * plazo)) / plazo);
  const total = cuota * plazo;
  return { cuota, interes: total - monto, total };
}

export function puedePedir(g: GameState): { ok: boolean; reason?: string } {
  const c = g.clubs[g.userClubId];
  if (c.credito) return { ok: false, reason: 'Ya tenés un préstamo. Cuando lo termines de pagar, podés pedir otro.' };
  if (g.phase === 'fin') return { ok: false, reason: 'La temporada terminó: el banco vuelve a prestar cuando arranque la próxima.' };
  return { ok: true };
}

export function pedirPrestamo(g: GameState, monto: number, plazo: number): string {
  const chk = puedePedir(g);
  if (!chk.ok) throw new Error(chk.reason);
  const c = g.clubs[g.userClubId];
  if (!(PLAZOS_BANCO as readonly number[]).includes(plazo)) throw new Error('Ese plazo no existe.');
  if (!Number.isInteger(monto) || monto < MINIMO_BANCO || monto > topeBanco(c)) throw new Error('El banco no presta esa cantidad.');
  const interes = interesBanco(c);
  const { cuota } = calcularPrestamo(monto, plazo, interes);
  c.credito = { interes, monto, plazo, cuota, quedan: plazo, desde: g.temporada };
  c.presupuesto += monto;
  logMoney(g, `Préstamo del banco (a devolver en ${plazo} ${plazo === 1 ? 'temporada' : 'temporadas'})`, monto);
  return 'El banco te prestó la plata. Ya está en la caja.';
}

/** Todo lo que falta pagar si seguís con las cuotas. */
export const deudaBanco = (c: Club) => (c.credito ? c.credito.cuota * c.credito.quedan : 0);

/** Lo que sale cancelarlo hoy: te ahorrás el interés de las temporadas que faltan, salvo el de la que está corriendo. */
export function costoCancelar(c: Club): number {
  const b = c.credito;
  if (!b) return 0;
  return deudaBanco(c) - Math.round(b.monto * (b.interes ?? INTERES_BANCO)) * (b.quedan - 1);
}

export function cancelarPrestamo(g: GameState): string {
  const c = g.clubs[g.userClubId];
  if (!c.credito) throw new Error('No le debés nada al banco.');
  const costo = costoCancelar(c);
  if (c.presupuesto < costo) throw new Error('No te alcanza la plata para pagar todo el préstamo.');
  c.presupuesto -= costo;
  delete c.credito;
  logMoney(g, 'Pagaste todo el préstamo del banco', -costo);
  return 'Pagaste todo el préstamo. No le debés nada al banco.';
}

/** Al arrancar la temporada, cada club con deuda paga su cuota (si te fuiste del club, la deuda queda ahí). */
export function cobrarCuotasBanco(g: GameState) {
  for (const c of Object.values(g.clubs)) {
    const b = c.credito;
    if (!b) continue;
    c.presupuesto -= b.cuota;
    b.quedan--;
    const quedan = b.quedan;
    if (!quedan) delete c.credito;
    if (c.id !== g.userClubId) continue;
    if (c.cuentaAnual) c.cuentaAnual.banco = b.cuota;
    logMoney(g, `Cuota ${b.plazo - quedan} de ${b.plazo} del préstamo del banco`, -b.cuota);
    addNews(
      g,
      '🏦 El banco cobró la cuota',
      `${c.nombre} pagó $${(b.cuota / 1_000_000).toLocaleString('es-AR')} millones. ` +
        (quedan ? `${quedan === 1 ? 'Queda 1 cuota' : `Quedan ${quedan} cuotas`}.` : 'Era la última: ya no debés nada.') +
        (c.presupuesto < 0 ? ' La caja quedó en rojo: vendé jugadores o bajá gastos.' : ''),
    );
  }
}

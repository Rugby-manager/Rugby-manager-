import { useState } from 'react';
import { useGame } from './App';
import {
  interesBanco, MINIMO_BANCO, PASO_BANCO, PLAZOS_BANCO, calcularPrestamo, cancelarPrestamo, costoCancelar, deudaBanco, pedirPrestamo, puedePedir, topeBanco,
} from '../engine/banco';
import { formatMoney } from './common';

const temporadas = (n: number) => `${n} ${n === 1 ? 'temporada' : 'temporadas'}`;

export function Banco() {
  const { g, refresh, toast } = useGame();
  const c = g.clubs[g.userClubId];
  const tope = topeBanco(c);
  const [monto, setMonto] = useState(tope / 2);
  const [plazo, setPlazo] = useState<number>(2);
  const run = (f: () => string) => {
    try {
      toast(f());
      refresh();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const b = c.credito;
  if (b) {
    const cancelar = costoCancelar(c);
    return (
      <section className="card stack">
        <div className="bigmoney">
          <span className="label">Le debés al banco</span>
          <span className="lcdbig num neg">{formatMoney(deudaBanco(c))}</span>
        </div>
        <table className="money">
          <tbody>
            <tr><td>Te prestó (temporada {b.desde})</td><td><b className="num">{formatMoney(b.monto)}</b></td></tr>
            <tr><td>Cuotas que faltan</td><td><b className="num">{b.quedan} de {b.plazo}</b></td></tr>
            <tr><td>Próxima cuota (temporada {g.temporada + 1})</td><td><b className="num">{formatMoney(b.cuota)}</b></td></tr>
          </tbody>
        </table>
        <p className="small" style={{ margin: 0 }}>
          La cuota se paga sola al empezar cada temporada. Si no alcanza la plata, la caja queda en rojo: no podés fichar y la comisión directiva te pierde confianza.
        </p>
        <button className="btn primary block" disabled={c.presupuesto < cancelar} onClick={() => run(() => cancelarPrestamo(g))}>
          Pagar todo ahora · {formatMoney(cancelar)}
        </button>
        <p className="small muted" style={{ margin: 0 }}>
          {c.presupuesto < cancelar ? `En la caja tenés ${formatMoney(c.presupuesto)}: no alcanza para pagarlo todo. ` : ''}
          {b.quedan > 1 ? `Si pagás todo ahora te ahorrás ${formatMoney(deudaBanco(c) - cancelar)} de interés.` : 'Es la última cuota: pagarla ahora sale lo mismo.'}
        </p>
      </section>
    );
  }
  const chk = puedePedir(g);
  const cta = calcularPrestamo(monto, plazo, interesBanco(c));
  const set = (v: number) => setMonto(Math.max(MINIMO_BANCO, Math.min(tope, v)));
  return (
    <section className="card stack">
      <h3>Pedir un préstamo</h3>
      <p className="small" style={{ margin: 0 }}>
        El banco te da la plata hoy y la devolvés en cuotas, una al empezar cada temporada. Cobra {Math.round(interesBanco(c) * 100)}% de interés por temporada. A tu club le presta hasta {formatMoney(tope)}.
      </p>
      <div className="label">¿Cuánto pedís?</div>
      <div className="pricebox">
        <button className="btn" aria-label="Pedir menos" disabled={monto <= MINIMO_BANCO} onClick={() => set(monto - PASO_BANCO)}>−</button>
        <span className="lcdbig num">{formatMoney(monto)}</span>
        <button className="btn" aria-label="Pedir más" disabled={monto >= tope} onClick={() => set(monto + PASO_BANCO)}>+</button>
      </div>
      <div className="label">¿En cuánto lo devolvés?</div>
      <div className="seg" role="group" aria-label="Plazo del préstamo">
        {PLAZOS_BANCO.map((n) => (
          <button key={n} aria-pressed={plazo === n} onClick={() => setPlazo(n)}>{temporadas(n)}</button>
        ))}
      </div>
      <table className="money">
        <tbody>
          <tr><td>Te entra ahora</td><td><b className="num" style={{ color: 'var(--win)' }}>+{formatMoney(monto)}</b></td></tr>
          <tr><td>{plazo === 1 ? 'Pagás una sola cuota de' : `Pagás ${plazo} cuotas de`}</td><td><b className="num">{formatMoney(cta.cuota)}</b></td></tr>
          <tr><td>Interés</td><td><b className="num">{formatMoney(cta.interes)}</b></td></tr>
          <tr className="tot"><td>Devolvés en total</td><td><b className="num" style={{ color: 'var(--loss)' }}>{formatMoney(cta.total)}</b></td></tr>
        </tbody>
      </table>
      <button className="btn primary block" disabled={!chk.ok} onClick={() => run(() => pedirPrestamo(g, monto, plazo))}>
        Pedir {formatMoney(monto)}
      </button>
      <p className="small muted" style={{ margin: 0 }}>
        {chk.ok ? `La primera cuota se paga al empezar la temporada ${g.temporada + 1}. Podés tener un préstamo por vez y pagarlo todo antes.` : chk.reason}
      </p>
    </section>
  );
}

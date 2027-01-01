import { useState } from 'react';
import { useGame } from './App';
import { fechasRestantes } from '../engine/club';
import { canLoanOut, loanOut, pagoCesion, toggleListaPrestamo, toggleTransferible } from '../engine/loans';
import { canRelease, canSell, releasePlayer, sellPlayer } from '../engine/market';
import { Rng } from '../engine/rng';
import { formatMoney } from './common';

type Panel = 'venta' | 'prestamo' | 'liberar';
type Paso = 'vender' | 'ceder1' | 'ceder2' | null;

/** En la ficha de un jugador tuyo: venderlo, prestarlo o liberarlo sin pasar por el Mercado. */
export function GestionBox({ id, onGone }: { id: string; onGone: () => void }) {
  const { g, refresh, toast } = useGame();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [paso, setPaso] = useState<Paso>(null);
  const p = g.players[id];
  if (p.prestamo) return <p className="small muted" style={{ margin: 0 }}>Está a préstamo: no lo podés vender, prestar ni liberar.</p>;

  const venta = canSell(g, id);
  const cesion = canLoanOut(g, id);
  const baja = canRelease(g, id);
  const queda = p.sueldo * fechasRestantes(g);
  const rng = () => new Rng(Date.now() & 0xffffffff);
  /** seVa: el jugador deja el plantel, así que se cierra la ficha. */
  const hacer = (f: () => string, seVa: boolean) => {
    try {
      const msg = f();
      if (seVa) onGone();
      toast(msg);
    } catch (e) {
      toast((e as Error).message);
    }
    refresh();
  };
  const abrir = (x: Panel) => {
    setPanel(panel === x ? null : x);
    setPaso(null);
  };
  const confirmar = (texto: string, si: string, f: () => string) => (
    <div className="ge-conf" role="group" aria-label="Confirmar">
      <b>{texto}</b>
      <div className="grid2">
        <button className="btn" onClick={() => (panel === 'liberar' ? setPanel(null) : setPaso(null))}>Cancelar</button>
        <button className={`btn ${panel === 'liberar' ? 'danger' : 'primary'}`} onClick={() => hacer(f, true)}>{si}</button>
      </div>
    </div>
  );
  const sueldo = queda > 0 ? ` Además recuperás ${formatMoney(queda)} de su viático.` : '';

  return (
    <div className="gestion">
      <div className="grid3">
        <button className="btn" aria-expanded={panel === 'venta'} onClick={() => abrir('venta')}>Vender</button>
        <button className="btn" aria-expanded={panel === 'prestamo'} onClick={() => abrir('prestamo')}>Prestar</button>
        <button className="btn danger" aria-expanded={panel === 'liberar'} onClick={() => abrir('liberar')}>Liberar</button>
      </div>
      {!panel && (p.transferible || p.listaPrestamo) && (
        <div className="small">
          {p.transferible && <div>🏷️ Está en venta: esperá ofertas de otros clubes.</div>}
          {p.listaPrestamo && <div>🔁 Está en la lista de préstamos: esperá que lo pidan.</div>}
        </div>
      )}
      {panel === 'venta' && (
        <div className="ge-panel">
          {p.estrella ? (
            <p className="small">Es tu estrella: no le llegan ofertas, pero lo podés vender ya.</p>
          ) : (
            <>
              <p className="small">{p.transferible ? 'Está en venta. Las ofertas te llegan después de las fechas.' : 'Si lo ponés en venta, le llegan más ofertas después de las fechas y vos elegís. Le baja un poco la moral.'}</p>
              <button className="btn block" onClick={() => hacer(() => toggleTransferible(g, id), false)}>{p.transferible ? 'Sacar de la venta' : 'Poner en venta'}</button>
            </>
          )}
          {!venta.ok ? (
            <div className="notice">{venta.reason}</div>
          ) : paso === 'vender' ? (
            confirmar(`¿Vender a ${p.apellido} por ${formatMoney(venta.price)}?${sueldo}`, 'Sí, vender', () => sellPlayer(g, id, rng()))
          ) : (
            <button className="btn block" onClick={() => setPaso('vender')}>Vender ya por {formatMoney(venta.price)}</button>
          )}
        </div>
      )}
      {panel === 'prestamo' && (
        <div className="ge-panel">
          {p.estrella ? (
            <p className="small">Es tu estrella: no le llegan pedidos, pero lo podés prestar ya.</p>
          ) : (
            <>
              <p className="small">{p.listaPrestamo ? 'Está en la lista de préstamos. Los pedidos te llegan después de las fechas.' : 'Si lo ponés en la lista, otros clubes te lo piden y vos elegís.'}</p>
              <button className="btn block" onClick={() => hacer(() => toggleListaPrestamo(g, id), false)}>{p.listaPrestamo ? 'Sacar de la lista' : 'Poner en lista de préstamos'}</button>
            </>
          )}
          {!cesion.ok ? (
            <div className="notice">{cesion.reason}</div>
          ) : paso === 'ceder1' || paso === 'ceder2' ? (
            confirmar(
              `¿Prestar a ${p.apellido} ${paso === 'ceder1' ? 'hasta fin de temporada' : 'por dos temporadas'} por ${formatMoney(pagoCesion(p, paso === 'ceder1' ? 1 : 2))}? El otro club le paga el viático y después vuelve.`,
              'Sí, prestar',
              () => loanOut(g, id, rng(), paso === 'ceder1' ? 1 : 2),
            )
          ) : (
            <div className="grid2">
              <button className="btn" onClick={() => setPaso('ceder1')}>Prestar 1 temporada<small>Te pagan {formatMoney(pagoCesion(p, 1))}</small></button>
              <button className="btn" onClick={() => setPaso('ceder2')}>Prestar 2 temporadas<small>Te pagan {formatMoney(pagoCesion(p, 2))}</small></button>
            </div>
          )}
        </div>
      )}
      {panel === 'liberar' && (
        <div className="ge-panel">
          {!baja.ok ? (
            <div className="notice">{baja.reason}</div>
          ) : (
            <>
              <p className="small">
                Se va libre y no cobrás nada por el pase.{' '}
                {baja.price > 0
                  ? `Le pagás ${formatMoney(baja.price)} de indemnización, la mitad del viático que le quedaba esta temporada. La otra mitad te la ahorrás.`
                  : 'No le tenés que pagar nada.'}
                {venta.ok && ` Si lo vendés, te dan ${formatMoney(venta.price)}.`}
              </p>
              {confirmar(`¿Liberar a ${p.apellido}? No se puede deshacer.`, 'Sí, liberar', () => releasePlayer(g, id))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useGame } from './App';
import {
  MARCAS, MERCH, MERCH_ORDER, PRECIOS, TANDAS, TIENDAS, animo, costoTienda, cuentaMerch, figura, marcaDe, marcaPorPrestigio, mejorarTienda, merchDe, motivos, pedido, pedir, ponerPrecio, precioVenta, stockDe, ventaEstimada,
} from '../engine/merch';
import type { MerchKey, MerchPrecio } from '../engine/types';
import { prestigioClub } from '../engine/prestigio';
import { LogoMarca } from './LogoMarca';
import { Jersey, Seg, formatMoney } from './common';

const miles = (n: number) => n.toLocaleString('es-AR');
const pct = (f: number) => `${f >= 1 ? '+' : '−'}${Math.abs(Math.round((f - 1) * 100))}%`;

export function MerchTienda() {
  const { g, refresh, toast } = useGame();
  const c = g.clubs[g.userClubId];
  const m = merchDe(c);
  const [tanda, setTanda] = useState('1');
  const t = Number(tanda);
  const run = (f: () => string) => {
    try {
      toast(f());
      refresh();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const an = animo(g, c);
  const marca = marcaDe(g, c);
  const prest = Math.round(prestigioClub(c));
  const proxima = marcaPorPrestigio(prest);
  const total = an * marca.ventas;
  const cta = cuentaMerch(g, c);
  const gano = cta ? cta.ventas - cta.ropa : 0;
  const todo = MERCH_ORDER.reduce((s, k) => s + pedido(g, k, t).costo, 0);
  const sig = TIENDAS[m.tienda + 1];
  const dorsal = figura(g, c)?.dorsal;
  const consejo = an > 1.12 ? 'La gente está contenta: ahora se banca un precio caro.' : an < 0.9 ? 'La gente no está de humor: barato vas a vender mucho más.' : 'Por ahora conviene el precio normal.';
  return (
    <>
      <section className="card stack">
        <div className="bigmoney">
          <span className="label">Ventas de esta temporada</span>
          <span className="lcdbig num">{formatMoney(cta?.ventas ?? 0)}</span>
        </div>
        {cta ? (
          <p className="small" style={{ margin: 0 }}>
            Vendiste {miles(cta.vendidas)} productos. En mercadería gastaste {formatMoney(cta.ropa)}:{' '}
            <b style={{ color: gano >= 0 ? 'var(--win)' : 'var(--loss)' }}>{gano >= 0 ? `ya ganaste ${formatMoney(gano)}` : `te falta vender ${formatMoney(-gano)} para recuperarlo`}</b>.
          </p>
        ) : (
          <p className="small" style={{ margin: 0 }}>Pedí ropa, gorras y mates con los colores del club y se vende sola en cada partido. Cuanto mejor te va, más vendés.</p>
        )}
      </section>

      <section className="card stack">
        <h3>Tu marca: {marca.nombre}</h3>
        <p className="small" style={{ margin: 0 }}>
          Te viste toda la temporada. Cuanto más prestigio tiene el club, mejor es la marca y más vendés. Hoy tu prestigio es {prest}:{' '}
          <b>{proxima.id === marca.id ? 'con eso, el año que viene sigue.' : `con eso, el año que viene te toca ${proxima.nombre}.`}</b>
        </p>
        <div className="marcas">
          {[...MARCAS].reverse().map((x) => (
            <div key={x.id} className={`marca${x.id === marca.id ? ' on' : ''}`}>
              <LogoMarca id={x.id} size={44} />
              <div className="grow">
                <b>{x.nombre}</b>
                <div className="small">{x.desde ? `Prestigio ${x.desde} o más` : `Prestigio menor a ${MARCAS[1].desde}`}</div>
              </div>
              <b className="small num">{x.ventas === 1 ? 'Ventas normales' : `${pct(x.ventas)} de ventas`}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="card stack">
        <h3>Cómo se vende hoy: {Math.abs(total - 1) < 0.01 ? 'normal' : pct(total)}</h3>
        {[...(marca.ventas === 1 ? [] : [{ texto: `La marca ${marca.nombre}`, f: marca.ventas }]), ...motivos(g, c)].map((x) => (
          <div key={x.texto} className="row small">
            <span style={{ flex: 1 }}>{x.texto}</span>
            <b className="num" style={{ color: x.f >= 1 ? 'var(--win)' : 'var(--loss)' }}>{pct(x.f)}</b>
          </div>
        ))}
        <p className="small muted" style={{ margin: 0 }}>De local se vende el doble que de visitante, y si ganás un clásico, todavía más.</p>
      </section>

      <section className="card stack">
        <h3>Precios</h3>
        <Seg<MerchPrecio>
          label="Precio de la tienda"
          value={m.precio}
          options={(Object.keys(PRECIOS) as MerchPrecio[]).map((v) => ({ v, l: PRECIOS[v].nombre }))}
          onChange={(v) => {
            ponerPrecio(g, v);
            refresh();
          }}
        />
        <p className="small" style={{ margin: 0 }}>{consejo}</p>
      </section>

      <section className="card stack">
        <h3>Pedir mercadería</h3>
        <Seg label="Tamaño del pedido" value={tanda} options={TANDAS.map((x, i) => ({ v: String(i), l: x.nombre }))} onChange={setTanda} />
        <p className="small muted" style={{ margin: 0 }}>
          Alcanza para unas {TANDAS[t].fechas} fechas si te va normal{TANDAS[t].desc < 1 ? `, y cada cosa te sale un ${Math.round((1 - TANDAS[t].desc) * 100)}% menos` : ''}. Caja: {formatMoney(c.presupuesto)}.
        </p>
        {MERCH_ORDER.map((k: MerchKey) => {
          const p = pedido(g, k, t);
          const hay = stockDe(c, k);
          const dura = Math.round(hay / Math.max(0.1, ventaEstimada(g, c, k, an)));
          return (
            <div key={k} className="offer">
              <span style={{ width: 44, textAlign: 'center', fontSize: 32, lineHeight: 1 }}>
                {k === 'camiseta' ? <Jersey colors={c.colores} color3={c.color3} patron={c.patron} number={dorsal} size={44} /> : MERCH[k].icono}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{MERCH[k].nombre}</b> <span className="small">a {formatMoney(precioVenta(c, k), true)}</span>
                <div className="small" style={{ color: hay ? undefined : 'var(--loss)' }}>
                  {hay ? `Quedan ${miles(hay)} (${dura <= 1 ? 'para 1 fecha' : `para unas ${miles(dura)} fechas`})` : 'No tenés'}
                </div>
              </div>
              <button className="btn small primary" disabled={c.presupuesto < p.costo} onClick={() => run(() => pedir(g, [k], t))} aria-label={`Pedir ${p.unidades} ${MERCH[k].varios} por ${formatMoney(p.costo)}`}>
                Pedir {miles(p.unidades)}
                <br />
                {formatMoney(p.costo)}
              </button>
            </div>
          );
        })}
        <button className="btn primary block" disabled={c.presupuesto < todo} onClick={() => run(() => pedir(g, MERCH_ORDER, t))}>
          Pedir de todo · {formatMoney(todo)}
        </button>
        <p className="small muted" style={{ margin: 0 }}>Ojo con pedir de más: todos los años cambia la camiseta, y las que sobran se rematan a mitad de lo que costaron. Lo demás te queda.</p>
      </section>

      <section className="card stack">
        <div className="row">
          <h3 style={{ flex: 1 }}>Dónde vendés</h3>
          <span className="lvl" aria-label={`Nivel ${m.tienda} de ${TIENDAS.length - 1}`}>
            {TIENDAS.slice(1).map((x, i) => <i key={x.nombre} className={i < m.tienda ? 'on' : ''} />)}
          </span>
        </div>
        <p style={{ margin: 0 }}><b>{TIENDAS[m.tienda].nombre}</b></p>
        {sig ? (
          <>
            <button className="btn primary block" disabled={c.presupuesto < costoTienda(c)} onClick={() => run(() => mejorarTienda(g))}>
              {sig.nombre} · {formatMoney(costoTienda(c))}
            </button>
            <p className="small muted" style={{ margin: 0 }}>Vendés un {Math.round((sig.ventas / TIENDAS[m.tienda].ventas - 1) * 100)}% más. Se paga una sola vez y queda para siempre.</p>
          </>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>Es la mejor tienda que podés tener.</p>
        )}
      </section>
    </>
  );
}

import { useState } from 'react';
import { useGame } from './App';
import { fechasPorJugar, fechasRestantes } from '../engine/club';
import { POS_LABEL, POS_ORDER, overall, posText } from '../engine/players';
import { askingPrice, buyPlayer, canBuy, canSell, freeAgents, marketOpen, salePrice, sellPlayer, topePropuesta, MAX_SQUAD } from '../engine/market';
import { Rng } from '../engine/rng';
import { canLoanIn, canLoanOut, costoPrestamo, hastaTexto, loanIn, loanOut, pagoCesion, prestables, toggleListaPrestamo, toggleTransferible, transferibles } from '../engine/loans';
import { OFERTA_FECHAS, acceptOffer, counterOffer, nombreOfertante, ofertasVigentes, rejectOffer, tentado } from '../engine/offers';
import { marketValue } from '../engine/players';
import { CONVENCIDO, costoPropuesta, interesMaximo, revisar, sugerir, textoBen, type Propuesta } from '../engine/propuesta';
import { ContactosClub, PropuestaBox } from './Propuesta';
import { SIN_FILTROS, filtrar, ordenar, type Filtros, type Orden } from '../engine/buscar';
import { DIV_NAME, divsDe } from '../engine/game';
import { ClubJersey, Ovr, Sheet, formatMoney, porAnio } from './common';
import { PlayerSheet } from './Squad';
import type { Player } from '../engine/types';

type Mode = 'comprar' | 'transferibles' | 'prestamos' | 'libres' | 'vender' | 'ofertas';
const MODES: { v: Mode; l: string }[] = [
  { v: 'comprar', l: 'Comprar' },
  { v: 'transferibles', l: 'Transferibles' },
  { v: 'prestamos', l: 'Préstamos' },
  { v: 'libres', l: 'Libres' },
  { v: 'vender', l: 'Vender' },
  { v: 'ofertas', l: 'Ofertas' },
];

export function MarketScreen() {
  const { g, refresh, toast, sub } = useGame();
  const user = g.clubs[g.userClubId];
  const [mode, setMode] = useState<Mode>(MODES.some((m) => m.v === sub) ? (sub as Mode) : 'comprar');
  const nOfertas = ofertasVigentes(g).length;
  const [f, setF] = useState<Filtros>(SIN_FILTROS);
  const [orden, setOrden] = useState<Orden | null>(null);
  // null = automático: muestra solo los que podés pagar, salvo que busques un nombre o un club.
  const [soloPago, setSoloPago] = useState<boolean | null>(null);
  const [elegirClub, setElegirClub] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(40);
  const cambiar = (x: Partial<Filtros>) => {
    setF({ ...f, ...x });
    setLimit(40);
  };

  const deModo = (m: Mode): Player[] => {
    if (m === 'comprar') return Object.values(g.players).filter((p) => p.clubId && p.clubId !== user.id && !p.prestamo && g.clubs[p.clubId] && g.clubs[p.clubId].division !== 'X');
    if (m === 'transferibles') return transferibles(g);
    if (m === 'prestamos') return prestables(g);
    if (m === 'libres') return freeAgents(g);
    if (m === 'vender') return user.plantel.map((id) => g.players[id]);
    return [];
  };
  const precio = (p: Player) => (mode === 'vender' ? salePrice(p, g) : mode === 'prestamos' ? costoPrestamo(p) : askingPrice(p, g));
  const conClub = mode === 'comprar' || mode === 'transferibles' || mode === 'prestamos';
  const buscando = f.nombre.trim() !== '';
  const filtros: Filtros = conClub ? { ...f, pumas7: false } : { ...f, club: null, pumas7: mode === 'libres' && f.pumas7 };
  const hayFiltros = buscando || !!filtros.pumas7 || !!filtros.club || f.pos !== 'ALL' || f.edad !== 'all';
  const base = deModo(mode);
  const encontrados = ordenar(filtrar(base, filtros), orden ?? (mode === 'vender' ? 'puesto' : 'media'), precio);
  const fichar = mode === 'comprar' || mode === 'transferibles' || mode === 'libres';
  const quiere = (p: Player) => !fichar || interesMaximo(g, p) >= CONVENCIDO;
  const alcanza = (p: Player) => mode === 'vender' || (precio(p) <= user.presupuesto && quiere(p));
  const soloPuedo = mode === 'comprar' && (soloPago ?? !(buscando || filtros.club));
  const list = soloPuedo ? encontrados.filter(alcanza) : encontrados;
  const ocultos = encontrados.length - list.length;
  // Si buscás un nombre, avisa si está en otra sección (libres, tu plantel, otros clubes).
  const enOtras = buscando
    ? (['comprar', 'libres', 'vender'] as Mode[]).filter((m) => m !== mode).map((m) => ({ m, n: filtrar(deModo(m), { ...SIN_FILTROS, nombre: f.nombre }).length })).filter((x) => x.n)
    : [];

  const act = (id: string, anios = 1, prop?: Propuesta) => {
    try {
      const msg = mode === 'vender' ? sellPlayer(g, id, new Rng(Date.now() & 0xffffffff)) : mode === 'prestamos' ? loanIn(g, id, anios) : buyPlayer(g, id, prop);
      setOpen(null);
      refresh();
      toast(msg);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  return (
    <>
      <div className="row">
        <h2 style={{ flex: 1 }}>Mercado</h2>
        <div style={{ textAlign: 'right' }}>
          <div className="label">Presupuesto</div>
          <b className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem' }}>
            {formatMoney(user.presupuesto)}
          </b>
        </div>
      </div>
      {!marketOpen(g) && <div className="notice">El mercado está cerrado durante los playoffs. Vuelve a abrir cuando termine la temporada.</div>}
      <div className="seg seg3" role="group" aria-label="Sección del mercado">
        {MODES.map(({ v: m, l }) => (
          <button key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setLimit(40); }}>
            {m === 'ofertas' && nOfertas ? `${l} (${nOfertas})` : l}
          </button>
        ))}
      </div>
      {fichar && <ContactosClub />}
      {mode === 'prestamos' && <MisPrestamos />}
      {mode === 'ofertas' && <Ofertas />}
      {mode !== 'ofertas' && (<>
          <div className="mk-filtros" role="search">
            <div className="mk-nombre">
              <input
                className="text"
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Buscar por nombre"
                placeholder="Buscar por nombre"
                value={f.nombre}
                onChange={(e) => cambiar({ nombre: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              {f.nombre && <button aria-label="Borrar el nombre" onClick={() => cambiar({ nombre: '' })}>✕</button>}
            </div>
            {conClub && (
              <button className="mk-f" data-on={!!f.club} aria-haspopup="dialog" onClick={() => setElegirClub(true)}>
                <small>Club</small>
                <span>{f.club ? g.clubs[f.club].nombre : 'Todos'}</span>
              </button>
            )}
            <Lista label="Puesto" value={f.pos} on={f.pos !== 'ALL'} onChange={(pos) => cambiar({ pos })} options={[['ALL', 'Todos'], ...POS_ORDER.flatMap((p): [Filtros['pos'], string][] => (p === 'PIL' ? [['PIL', 'Pilar (todos)'], ['PIL-I', 'Pilar izquierdo'], ['PIL-D', 'Pilar derecho']] : [[p, POS_LABEL[p]]]))]} />
            <Lista label="Edad" value={f.edad} on={f.edad !== 'all'} onChange={(edad) => cambiar({ edad })} options={[['all', 'Todas'], ['sub21', 'Hasta 21'], ['medio', '22 a 28'], ['vet', '29 o más']]} />
            <Lista
              label="Ordenar por"
              value={orden ?? (mode === 'vender' ? 'puesto' : 'media')}
              on={false}
              onChange={(o) => { setOrden(o); setLimit(40); }}
              options={[['media', 'Mejor puntaje'], ['barato', 'Más barato'], ['caro', 'Más caro'], ['joven', 'Más joven'], ['puesto', 'Puesto']]}
            />
          </div>
          <div className="mk-res small">
            <b aria-live="polite">{list.length === 1 ? '1 jugador' : `${list.length} jugadores`}</b>
            {hayFiltros && <button className="chip" onClick={() => { setF(SIN_FILTROS); setSoloPago(null); setLimit(40); }}>Borrar</button>}
            {mode === 'libres' && (
              <button className="chip" aria-pressed={!!f.pumas7} onClick={() => cambiar({ pumas7: !f.pumas7 })}>
                Pumas 7
              </button>
            )}
            {mode === 'comprar' && (
              <button className="chip" aria-pressed={soloPuedo} onClick={() => { setSoloPago(!soloPuedo); setLimit(40); }}>
                Los que puedo fichar
              </button>
            )}
          </div>
          {enOtras.map(({ m, n }) => (
            <button key={m} className="btn block" onClick={() => { setMode(m); setF({ ...SIN_FILTROS, nombre: f.nombre }); setLimit(40); }}>
              {n === 1 ? 'Hay 1' : `Hay ${n}`} con ese nombre {m === 'libres' ? 'en Libres' : m === 'vender' ? 'en tu plantel' : 'en otros clubes'}
            </button>
          ))}
          <section className="card" style={{ padding: '4px 12px' }}>
            {list.length === 0 && (
              <p className="muted small">{ocultos ? 'A los que encontré no los podés fichar ahora.' : hayFiltros ? 'No hay jugadores con estos filtros.' : 'No hay jugadores en esta sección por ahora.'}</p>
            )}
            <div className="list">
              {list.slice(0, limit).map((p) => {
                const club = p.clubId ? g.clubs[p.clubId] : null;
                return (
                  <button key={p.id} className="li" onClick={() => setOpen(p.id)}>
                    <Ovr v={overall(p)} />
                    <div className="grow">
                      <div className="name">
                        {p.nombre} {p.apellido}
                      </div>
                      <div className="small muted">
                        {club && mode !== 'vender' && <div className="mk-club">{club.nombre}</div>}
                        {posText(p)} · {p.edad} años
                        {p.pumas7 ? ' · 🇦🇷 Pumas 7' : ''}
                        {p.transferible && mode === 'vender' ? ' · 🏷️ transferible' : ''}
                        {p.listaPrestamo && mode === 'vender' ? ' · 🔁 lista de préstamos' : ''}
                        {p.prestamo && mode === 'vender' ? ' · a préstamo' : ''}
                      </div>
                    </div>
                    {club && mode !== 'vender' && <ClubJersey club={club} size={24} />}
                    <b className={`num mk-precio${alcanza(p) ? '' : ' no'}`}>
                      {formatMoney(precio(p))}
                      {!alcanza(p) && <small>{quiere(p) ? 'No te alcanza' : 'No quiere venir'}</small>}
                    </b>
                  </button>
                );
              })}
            </div>
            {list.length > limit && (
              <button className="btn block small" style={{ margin: '8px 0' }} onClick={() => setLimit(limit + 40)}>
                Ver más
              </button>
            )}
            {ocultos > 0 && (
              <button className="btn block small" style={{ margin: '8px 0' }} onClick={() => setSoloPago(false)}>
                Ver también {ocultos === 1 ? 'el que no podés fichar' : `los ${ocultos} que no podés fichar`}
              </button>
            )}
          </section>
      <details className="mk-info small">
        <summary>¿Cómo funciona esta sección?</summary>
        <p style={{ margin: '4px 0 0' }}>
        {mode === 'comprar' && 'Jugadores de otros clubes. Al club le pagás un pase chico (el 85% de lo que vale), pero lo importante es convencer al jugador: ofrecele trabajo, departamento, facultad o una marca de ropa.'}
        {mode === 'libres' && 'Jugadores sin club. Pagás muy poco por firmar (el 20% de lo que valen) y son más fáciles de convencer. También están los Pumas 7, que se van cuando hay circuito de seven y después vuelven. La lista se renueva cada temporada.'}
        {mode === 'transferibles' && 'Jugadores que sus clubes ponen en venta porque les sobran. Salen más baratos que en Comprar (menos de lo que valen). La lista cambia cada 3 fechas.'}
        {mode === 'prestamos' && 'Jugadores que sus clubes prestan hasta fin de temporada. Pagás el 10% de lo que valen más su viático, y después vuelven a su club.'}
        {mode === 'vender' && `Tocá a un jugador para venderlo al instante (te pagan el 80% de lo que vale), ponerlo transferible (te llegan más ofertas) o cederlo a préstamo. Tenés ${user.plantel.length} jugadores (mínimo 23, máximo ${MAX_SQUAD}).`}
        {mode !== 'vender' && ` Un jugador mejor que tu plantel es más difícil de convencer. El viático, el depto y la facultad se pagan por año: si fichás a mitad de temporada, pagás solo lo que queda.`}
        </p>
      </details>
      </>)}
      {elegirClub && (
        <ElegirClub
          valor={f.club}
          cuantos={(id) => filtrar(base, { ...filtros, club: id }).length}
          onClose={() => setElegirClub(false)}
          onPick={(club) => { cambiar({ club }); setElegirClub(false); }}
        />
      )}
      {open && (
        <PlayerSheet
          g={g}
          p={g.players[open]}
          onClose={() => setOpen(null)}
          action={mode === 'prestamos' ? <LoanBox id={open} onDo={(n) => act(open, n)} /> : <DealBox id={open} mode={mode} onDo={(x) => act(open, 1, x)} />}
        />
      )}
    </>
  );
}

/** Lista desplegable del sistema (en el iPhone abre la ruedita), con el nombre del filtro arriba. */
function Lista<T extends string>({ label, value, options, on, onChange }: { label: string; value: T; options: [T, string][]; on: boolean; onChange: (v: T) => void }) {
  return (
    <label className="mk-f" data-on={on}>
      <small>{label}</small>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}

function ElegirClub({ valor, cuantos, onPick, onClose }: { valor: string | null; cuantos: (id: string) => number; onPick: (id: string | null) => void; onClose: () => void }) {
  const { g } = useGame();
  return (
    <Sheet title="Elegí un club" onClose={onClose}>
      <button className="btn block" onClick={() => onPick(null)}>Todos los clubes</button>
      {divsDe(g).map((d) => (
        <section key={d}>
          <h3 className="mk-div">{DIV_NAME[d]}</h3>
          <div className="mk-clubes">
            {Object.values(g.clubs)
              .filter((c) => c.division === d && c.id !== g.userClubId)
              .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
              .map((c) => {
                const n = cuantos(c.id);
                return (
                  <button key={c.id} aria-pressed={valor === c.id} data-vacio={!n} onClick={() => onPick(c.id)}>
                    <ClubJersey club={c} size={28} />
                    <span>
                      <b>{c.nombre}</b>
                      <small>{n === 1 ? '1 jugador' : `${n} jugadores`}</small>
                    </span>
                  </button>
                );
              })}
          </div>
        </section>
      ))}
    </Sheet>
  );
}

function DealBox({ id, mode, onDo }: { id: string; mode: Mode; onDo: (x?: Propuesta) => void }) {
  const { g } = useGame();
  const [confirm, setConfirm] = useState(false);
  const p = g.players[id];
  const sell = mode === 'vender';
  // Arranca con la propuesta más barata que lo convence, y se puede cambiar.
  const [x, setX] = useState<Propuesta>(() => sugerir(g, p, topePropuesta(g, askingPrice(p, g))));
  const chk = sell ? canSell(g, id) : canBuy(g, id, x);
  const club = g.clubs[g.userClubId];
  const n = fechasRestantes(g);
  const porFecha = sell ? p.sueldo : costoPropuesta(g, p, x);
  const imposible = !sell && interesMaximo(g, p) < CONVENCIDO;
  return (
    <div className="card stack">
      {!sell && (
        <>
          <h3>Qué le ofrecés</h3>
          <PropuestaBox p={p} x={x} onChange={(y) => { setX(y); setConfirm(false); }} />
        </>
      )}
      <div className="row">
        <div style={{ flex: 1 }}>
          <div className="label">{sell ? 'Te pagan' : p.clubId ? 'Pase para su club' : 'Por firmar'}</div>
          <b className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem' }}>{formatMoney(chk.price)}</b>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="label">Caja después</div>
          <b className="num">{formatMoney(club.presupuesto + (sell ? chk.price + p.sueldo * n : -chk.price - porFecha * n))}</b>
        </div>
      </div>
      {!sell && (
        <div className="small">
          Se compromete por {p.edad >= 32 ? '1 temporada' : p.edad <= 26 ? '3 temporadas' : '2 temporadas'}. {porFecha ? <>Te cuesta <b>{formatMoney(porFecha * 18)}</b> por año.</> : 'Además del pase, no te cuesta plata.'}
          {n > 0 && porFecha > 0 && (
            <> Ahora pagás solo las {fechasPorJugar(g)} fechas que quedan: <b>{formatMoney(porFecha * n)}</b>. En total, <b>{formatMoney(chk.price + porFecha * n)}</b>.</>
          )}
        </div>
      )}
      {sell && (
        <div className="small muted">
          {n > 0 ? `Además te devuelven su viático de las ${fechasPorJugar(g)} fechas que quedan: ${formatMoney(p.sueldo * n)}.` : `Te ahorrás su viático de ${porAnio(p.sueldo)} desde la temporada que viene.`}
        </div>
      )}
      {sell && <SellExtras id={id} />}
      {!chk.ok && (imposible || !revisar(g, p, x) || sell) && <div className="notice">{chk.reason}</div>}
      {(chk.ok || (!sell && !imposible)) &&
        (confirm && chk.ok ? (
          <div className="grid2">
            <button className="btn" onClick={() => setConfirm(false)}>
              Cancelar
            </button>
            <button className="btn primary" onClick={() => onDo(x)}>
              Confirmar
            </button>
          </div>
        ) : (
          <button className="btn primary block" disabled={!chk.ok} onClick={() => setConfirm(true)}>
            {sell ? `Vender a ${p.apellido}` : chk.ok ? `Fichar a ${p.apellido}` : revisar(g, p, x) ? 'Ofrecele algo más' : `Fichar a ${p.apellido}`}
          </button>
        ))}
    </div>
  );
}

/** Ofertas de otros clubes por tus jugadores: aceptar, rechazar o pedir más. */
function Ofertas() {
  const { g, refresh, toast } = useGame();
  const [open, setOpen] = useState<string | null>(null);
  const [resp, setResp] = useState<Record<string, string>>({});
  const list = ofertasVigentes(g).sort((a, b) => b.monto - a.monto);
  const run = (f: () => string) => {
    try {
      toast(f());
    } catch (e) {
      toast((e as Error).message);
    }
    refresh();
  };
  return (
    <>
      <p className="small muted" style={{ margin: 0 }}>
        Otros clubes te ofrecen un pase por tus jugadores y a ellos los tientan con trabajo, depto, facultad o una marca. Cada oferta dura {OFERTA_FECHAS} fechas. Podés pedirles más una sola vez: si te pasás mucho, se levantan de la mesa.
      </p>
      {list.length === 0 && (
        <section className="card">
          <p className="muted small" style={{ margin: 0 }}>Por ahora nadie ofertó. Las ofertas llegan después de las fechas, sobre todo por los que juegan bien.</p>
        </section>
      )}
      {list.map((o) => {
        const p = g.players[o.playerId];
        const club = g.clubs[o.clubId];
        const valor = marketValue(p);
        const pct = Math.round((o.monto / valor) * 100);
        const quedan = Math.max(1, OFERTA_FECHAS + 1 - Math.ceil(g.round - o.fecha));
        return (
          <section key={o.id} className="card stack">
            <h3>{o.exterior ? '🌍 ' : o.prestamo ? '🔁 ' : ''}{o.prestamo ? 'Pedido de préstamo' : 'Oferta'} de {nombreOfertante(g, o)}</h3>
            {o.prestamo && <div className="small">Se lo llevan cedido {o.prestamo >= 2 ? 'por dos temporadas' : 'hasta fin de temporada'}: ellos le pagan el viático y después vuelve.</div>}
            {o.ofrece && club && (
              <div className="small">
                A {p.apellido} le ofrecen: {textoBen(club, p, o.ofrece).join(' · ')}.
                <br />
                <b>{tentado(g, o) ? '😟 Está tentado: si lo rechazás se bajonea (−12 de moral). Lo podés evitar mejorándole lo que tiene, desde su ficha en Plantel.' : '😌 No lo tienta: está bien con vos.'}</b>
              </div>
            )}
            {o.exterior && <div className="small">Lo quieren de afuera. Pagan muy bien, pero si no lo dejás ir se va a poner mal (baja su moral).</div>}
            <div className="row">
              {club ? <ClubJersey club={club} size={30} /> : <span style={{ fontSize: 28 }}>🌍</span>}
              <div className="grow">
                <div className="label">Ofrecen</div>
                <b className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem' }}>{formatMoney(o.monto)}</b>
              </div>
              {!o.prestamo && <span className={`pill ${pct >= 100 ? 'good' : ''}`}>{pct}% de lo que vale</span>}
            </div>
            <button className="li" onClick={() => setOpen(p.id)}>
              <Ovr v={overall(p)} />
              <div className="grow">
                <div className="name">
                  {p.nombre} {p.apellido}
                </div>
                <div className="small muted">
                  {posText(p)} · {p.edad} años · vale {formatMoney(valor)}
                </div>
              </div>
            </button>
            {resp[o.id] && <div className="small"><b>{resp[o.id]}</b></div>}
            <div className="small muted">{quedan === 1 ? 'Es la última fecha para responder.' : `Quedan ${quedan} fechas para responder.`}</div>
            {!o.contra && (
              <div className="grid2">
                {[1.15, 1.3].map((k) => (
                  <button
                    key={k}
                    className="btn"
                    onClick={() => {
                      try {
                        const r = counterOffer(g, o.id, Math.round((o.monto * k) / 100_000) * 100_000);
                        if (r.ok) setResp({ ...resp, [o.id]: r.texto });
                        else toast(r.texto);
                      } catch (e) {
                        toast((e as Error).message);
                      }
                      refresh();
                    }}
                  >
                    Pedir {formatMoney(Math.round((o.monto * k) / 100_000) * 100_000)}
                  </button>
                ))}
              </div>
            )}
            <div className="grid2">
              <button className="btn" onClick={() => run(() => rejectOffer(g, o.id))}>
                Rechazar
              </button>
              <button className="btn primary" onClick={() => run(() => acceptOffer(g, o.id))}>
                {o.prestamo ? 'Aceptar el préstamo' : 'Aceptar y vender'}
              </button>
            </div>
          </section>
        );
      })}
      {open && <PlayerSheet g={g} p={g.players[open]} onClose={() => setOpen(null)} />}
    </>
  );
}

/** En la ficha de un jugador tuyo: ponerlo transferible o cederlo a préstamo. */
function SellExtras({ id }: { id: string }) {
  const { g, refresh, toast } = useGame();
  const p = g.players[id];
  const ced = canLoanOut(g, id);
  if (p.prestamo) return null;
  return (
    <>
      <div className="grid2">
        <button
          className="btn"
          onClick={() => {
            toast(toggleTransferible(g, id));
            refresh();
          }}
        >
          {p.transferible ? 'Sacar de transferibles' : 'Poner transferible'}
        </button>
        <button
          className="btn"
          onClick={() => {
            toast(toggleListaPrestamo(g, id));
            refresh();
          }}
        >
          {p.listaPrestamo ? 'Sacar de la lista de préstamos' : 'Poner en lista de préstamos'}
          <small className="sub">Te lo piden cedido</small>
        </button>
      </div>
      <div className="grid2">
        {[1, 2].map((n) => (
          <button
            key={n}
            className="btn"
            disabled={!ced.ok}
            title={ced.reason}
            onClick={() => {
              try {
                toast(loanOut(g, id, new Rng(Date.now() & 0xffffffff), n));
              } catch (e) {
                toast((e as Error).message);
              }
              refresh();
            }}
          >
            Cederlo {n === 1 ? '1 temporada' : '2 temporadas'}
            <small className="sub">Te pagan {formatMoney(pagoCesion(p, n))}</small>
          </button>
        ))}
      </div>
    </>
  );
}

function LoanBox({ id, onDo }: { id: string; onDo: (anios: number) => void }) {
  const { g } = useGame();
  const [anios, setAnios] = useState(1);
  const chk = canLoanIn(g, id, anios);
  const p = g.players[id];
  return (
    <div className="card stack">
      <div className="row small">
        <span className="muted">¿Por cuánto?</span>
        {[1, 2].map((n) => (
          <button key={n} className="chip" aria-pressed={anios === n} onClick={() => setAnios(n)}>
            {n === 1 ? '1 temporada' : '2 temporadas'}
          </button>
        ))}
      </div>
      <div className="row">
        <div className="grow">
          <div className="label">{anios === 1 ? 'Préstamo hasta fin de temporada' : 'Préstamo por dos temporadas'}</div>
          <b className="num" style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem' }}>{formatMoney(chk.price)}</b>
        </div>
      </div>
      <div className="small">
        Además pagás su viático: {porAnio(p.sueldo)}{fechasRestantes(g) > 0 ? ` (de esta temporada pagás ahora solo lo que queda: ${formatMoney(p.sueldo * fechasRestantes(g))})` : ''}. {anios === 1 ? 'Al terminar la temporada' : 'Al terminar la temporada que viene'} vuelve a {p.clubId ? g.clubs[p.clubId].nombre : 'su club'}.
      </div>
      {!chk.ok && <div className="notice">{chk.reason}</div>}
      {chk.ok && (
        <button className="btn primary block" onClick={() => onDo(anios)}>
          Pedirlo a préstamo
        </button>
      )}
    </div>
  );
}

/** Los que llegaron a préstamo y los que cediste. */
function MisPrestamos() {
  const { g } = useGame();
  const me = g.userClubId;
  const llegaron = Object.values(g.players).filter((p) => p.prestamo && p.clubId === me);
  const cedidos = Object.values(g.players).filter((p) => p.prestamo?.clubId === me);
  if (!llegaron.length && !cedidos.length) return null;
  return (
    <section className="card">
      <h3>Tus préstamos</h3>
      <div className="list">
        {llegaron.map((p) => (
          <div key={p.id} className="li" style={{ cursor: 'default' }}>
            <Ovr v={overall(p)} />
            <div className="grow">
              <div className="name">
                {p.nombre} {p.apellido}
              </div>
              <div className="small muted">Llegó de {g.clubs[p.prestamo!.clubId]?.nombre} · {hastaTexto(g, p)}</div>
            </div>
          </div>
        ))}
        {cedidos.map((p) => (
          <div key={p.id} className="li" style={{ cursor: 'default' }}>
            <Ovr v={overall(p)} />
            <div className="grow">
              <div className="name">
                {p.nombre} {p.apellido}
              </div>
              <div className="small muted">
                Cedido a {p.clubId ? g.clubs[p.clubId].nombre : '—'} · {hastaTexto(g, p)} · jugó {p.temporada.partidos} partidos
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

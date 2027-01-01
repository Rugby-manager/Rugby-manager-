import { useState } from 'react';
import { useGame } from './App';
import {
  INST, INST_CONTACTOS, INST_ESTADIO, VIEJOS, ingresoViejos, nivelInst, STAFF, STAFF_ORDER, asistencia, build, canBuild, fechasObra, candidatosStaff, capacidad, contratarStaff, cuotaSocio,
  costoDiv, despedirStaff, fechasRestantes, fechasPorJugar, staffSueldo, gastosFecha, nombreStaff, precioReferencia, staffEstrellas,
} from '../engine/club';
import { isLeague, userFixture } from '../engine/game';
import { ANIO, formatMoney, porAnio } from './common';
import { IcoBanco, IcoCaja, IcoContrato, IcoEntrada, IcoEstadio, IcoMerch, IcoPelota, IcoSilbato } from './icons';
import { Juveniles } from './Cantera';
import { ICH, descuentoObras, ichSponsor } from '../engine/convenios';
import { Banco } from './Banco';
import { PateadoresBox } from './Pateadores';
import { Sponsors } from './Sponsors';
import { MerchTienda } from './Merch';
import { cuentaMerch } from '../engine/merch';
import { Sheet, Stars } from './common';
import { cupos, usados } from '../engine/propuesta';
import type { Club, InstKey, StaffKey } from '../engine/types';
import { TERCER_LOCAL } from '../engine/tercer';
import { estadoHinchada, humor } from '../engine/hinchada';
import { atractivoClub, estadoPrestigio, factorSponsor, prestigioClub, prestigioBase } from '../engine/prestigio';

type Sec = 'caja' | 'banco' | 'entradas' | 'estadio' | 'empleados' | 'merch' | 'sponsor' | 'juveniles';
const SECS: { v: Sec; l: string; i: JSX.Element }[] = [
  { v: 'caja', l: 'Caja', i: <IcoCaja size={28} /> },
  { v: 'banco', l: 'Banco', i: <IcoBanco size={28} /> },
  { v: 'entradas', l: 'Entradas', i: <IcoEntrada size={28} /> },
  { v: 'estadio', l: 'Ampliación', i: <IcoEstadio size={28} /> },
  { v: 'empleados', l: 'Empleados', i: <IcoSilbato size={28} /> },
  { v: 'sponsor', l: 'Sponsors', i: <IcoContrato size={28} /> },
  { v: 'juveniles', l: 'Juveniles', i: <IcoPelota size={28} /> },
  { v: 'merch', l: 'Merchandising', i: <IcoMerch size={28} /> },
];

export function ClubScreen() {
  const { sub } = useGame();
  const [sec, setSec] = useState<Sec>(SECS.some((s) => s.v === sub) ? (sub as Sec) : 'caja');
  return (
    <>
      <div className="row">
        <h2 style={{ flex: 1 }}>El club</h2>
      </div>
      <div className="clubnav" role="tablist">
        {SECS.map((s) => (
          <button key={s.v} role="tab" aria-selected={sec === s.v} onClick={() => setSec(s.v)}>
            {s.i}
            <span className={s.l.length > 10 ? 'largo' : undefined}>{s.l}</span>
          </button>
        ))}
      </div>
      {sec === 'caja' && <Caja />}
      {sec === 'banco' && <Banco />}
      {sec === 'entradas' && <Entradas />}
      {sec === 'estadio' && <Ampliacion />}
      {sec === 'empleados' && <Empleados />}
      {sec === 'sponsor' && <Sponsors />}
      {sec === 'merch' && <MerchTienda />}
      {sec === 'juveniles' && <Juveniles />}
    </>
  );
}

function Money({ v, sign }: { v: number; sign?: boolean }) {
  if (v === 0) return <b className="num muted">—</b>;
  return (
    <b className="num" style={{ color: sign ? (v >= 0 ? 'var(--win)' : 'var(--loss)') : undefined }}>
      {sign ? (v >= 0 ? '+' : '−') : ''}
      {formatMoney(Math.abs(v))}
    </b>
  );
}

function Caja() {
  const { g } = useGame();
  const c = g.clubs[g.userClubId];
  const gas = gastosFecha(g, c);
  const ca = c.cuentaAnual?.temporada === g.temporada ? c.cuentaAnual : null;
  const quedan = fechasRestantes(g);
  const [all, setAll] = useState(false);
  const tienda = cuentaMerch(g, c);
  return (
    <>
      <section className="card stack">
        <div className="bigmoney">
          <span className="label">Plata para gastar</span>
          <span className={`lcdbig num ${c.presupuesto < 0 ? 'neg' : ''}`}>{formatMoney(c.presupuesto)}</span>
        </div>
        {c.presupuesto >= 0 ? (
          <div className="small" style={{ margin: 0 }}>
            ✅ Los viáticos y gastos de toda la temporada <b>ya están pagados</b>. Esta plata es tuya: para fichajes, obras o empleados. No te van a descontar nada por fecha.
          </div>
        ) : (
          <div className="notice">La caja está en rojo. No podés fichar, y la comisión directiva pierde confianza cada fecha. Vendé jugadores, bajá empleados o pedí un préstamo en Banco.</div>
        )}
        {ca && (
          <>
            <h3>Presupuesto de la temporada {ca.temporada}</h3>
            <p className="small muted" style={{ margin: 0 }}>Se cobró y se pagó todo junto al arrancar.</p>
            <table className="money">
              <tbody>
                <tr><td>Cuotas de los socios</td><td><Money v={ca.socios} sign /></td></tr>
                <tr><td>Derechos de TV</td><td><Money v={ca.tv} sign /></td></tr>
                {ca.plantel ? <tr><td>Viajes, seguro médico, ropa y comida del plantel</td><td><Money v={-ca.plantel} sign /></td></tr> : null}
                <tr><td>Viáticos del plantel</td><td><Money v={-ca.sueldos} sign /></td></tr>
                {ca.beneficios ? <tr><td>Departamentos, becas y obra social</td><td><Money v={-ca.beneficios} sign /></td></tr> : null}
                <tr><td>Sueldos de empleados</td><td><Money v={-ca.empleados} sign /></td></tr>
                <tr><td>Mantenimiento{gas.cantera ? " y cantera M19" : ""}</td><td><Money v={-ca.mant} sign /></td></tr>
                {ca.banco ? <tr><td>Cuota del préstamo del banco</td><td><Money v={-ca.banco} sign /></td></tr> : null}
                <tr className="tot"><td>Saldo del año</td><td><Money v={ca.socios + ca.tv - ca.sueldos - ca.empleados - ca.mant - (ca.plantel ?? 0) - (ca.beneficios ?? 0) - (ca.banco ?? 0)} sign /></td></tr>
              </tbody>
            </table>
          </>
        )}
        {c.credito && (
          <div className="notice">Le debés al banco. Al empezar la temporada {g.temporada + 1} pagás una cuota de {formatMoney(c.credito.cuota)}: guardá esa plata.</div>
        )}
        <h3>Lo que todavía puede entrar</h3>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li>Las entradas de cada partido de local{c.inst.quincho ? ' y el quincho' : ''}.</li>
          {nivelInst(c, 'viejos') ? <li>Lo que dejan los viejos del club: unos {formatMoney(ingresoViejos(c))} por partido oficial.</li> : null}
          {c.sponsor?.porVictoria ? <li>{formatMoney(c.sponsor.porVictoria)} del sponsor por cada partido ganado.</li> : null}
          <li>Lo que se venda en la tienda del club{tienda ? ` (esta temporada: ${formatMoney(tienda.ventas)} en ventas y ${formatMoney(tienda.ropa)} en mercadería)` : ': pedí mercadería en Merchandising'}.</li>
          <li>Los premios de la Federación si salís campeón o ascendés, y la ayuda de cada temporada.</li>
          <li>Lo que cobres por vender o ceder jugadores.</li>
        </ul>
        {quedan > 0 && (
          <p className="small muted" style={{ margin: 0 }}>
            Si fichás ahora, pagás el pase más el viático, el depto o la facultad de las {fechasPorJugar(g)} fechas que quedan, todo de una. Si se va, te devuelven lo de esas fechas. Hoy gastás {porAnio(gas.total)} en total.
          </p>
        )}
      </section>
      <section className="card" style={{ padding: '4px 12px' }}>
        <h3>Movimientos</h3>
        {g.caja.length === 0 && <p className="muted small">Todavía no hubo movimientos.</p>}
        <div className="list">
          {g.caja.slice(0, all ? 150 : 25).map((m, i) => (
            <div key={i} className="li" style={{ cursor: 'default' }}>
              <div className="grow">
                <div className="name">{m.concepto}</div>
                <div className="small muted">
                  Temporada {m.temporada} · {m.round > (g.fechas ?? 18) + 3 ? 'Pretemporada' : `Fecha ${m.round}`}
                </div>
              </div>
              <Money v={m.monto} sign />
            </div>
          ))}
        </div>
        {!all && g.caja.length > 25 && (
          <button className="btn small block" style={{ margin: '8px 0' }} onClick={() => setAll(true)}>
            Ver más
          </button>
        )}
      </section>
    </>
  );
}

function Entradas() {
  const { g, refresh } = useGame();
  const c = g.clubs[g.userClubId];
  const ref = precioReferencia(c.reputacion);
  const fx = userFixture(g);
  const local = fx && fx.home === c.id;
  const rival = fx ? g.clubs[fx.home === c.id ? fx.away : fx.home] : null;
  const est = asistencia(g, c, local && rival ? rival : c, !!fx && !isLeague(fx.comp));
  const set = (v: number) => {
    c.precioEntrada = Math.max(500, Math.min(ref * 4, Math.round(v / 100) * 100));
    refresh();
  };
  const presets = [0.6, 0.8, 1, 1.25, 1.5].map((f) => Math.round((ref * f) / 100) * 100);
  return (
    <>
      <section className="card stack">
        <h3>Precio de la entrada</h3>
        <div className="pricebox">
          <button className="btn" aria-label="Bajar precio" onClick={() => set(c.precioEntrada - 100)}>−</button>
          <span className="lcdbig num">{formatMoney(c.precioEntrada, true)}</span>
          <button className="btn" aria-label="Subir precio" onClick={() => set(c.precioEntrada + 100)}>+</button>
        </div>
        <div className="seg" role="group" aria-label="Precios rápidos">
          {presets.map((p) => (
            <button key={p} aria-pressed={c.precioEntrada === p} onClick={() => set(p)}>
              {formatMoney(p, true)}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          Un precio normal para tu club es {formatMoney(ref, true)}. Más barato va más gente; más caro, menos. Si la entrada está muy cara, también se enojan los socios. Los socios entran gratis.
        </p>
      </section>
      <HinchadaCard c={c} />
      <PrestigioCard c={c} />
      <section className="card stack">
        <h3>{local && rival ? `Próximo partido de local: vs ${rival.nombre}` : 'Estimación para un partido de local'}</h3>
        <div className="grid2">
          <Stat l="Van a ir" v={`${est.total.toLocaleString('es-AR')} personas`} />
          <Stat l="Capacidad" v={`${est.capacidad.toLocaleString('es-AR')} lugares`} />
          <Stat l="Socios (gratis)" v={est.socios.toLocaleString('es-AR')} />
          <Stat l="Pagan entrada" v={est.publico.toLocaleString('es-AR')} />
          <Stat l="Queda para el club" v={formatMoney(est.recaudacion)} />
          <Stat l="Quincho" v={c.inst.quincho ? formatMoney(est.quincho) : 'No tenés'} />
        </div>
        <div className="fillbar" aria-label={`Estadio al ${Math.round((est.total / est.capacidad) * 100)}%`}>
          <span style={{ width: `${Math.min(100, (est.total / est.capacidad) * 100)}%` }} />
        </div>
        {est.lleno && <div className="notice">¡Lleno! Podés subir el precio o ampliar las tribunas en Ampliación.</div>}
        <p className="small muted" style={{ margin: 0 }}>La mitad de cada entrada paga la seguridad, la ambulancia y los árbitros del partido.</p>
        {c.ultimaAsistencia ? <p className="small muted" style={{ margin: 0 }}>En el último partido de local fueron {c.ultimaAsistencia.toLocaleString('es-AR')} personas.</p> : null}
      </section>
      <section className="card stack">
        <h3>Socios</h3>
        <div className="grid2">
          <Stat l="Socios" v={c.socios.toLocaleString('es-AR')} />
          <Stat l="Cuota por año" v={formatMoney(cuotaSocio(c.reputacion) * ANIO, true)} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>Se hacen socios cuando el equipo gana, cuando ascendés o salís campeón, y si tenés quincho o un lugar para los viejos del club. Se van si perdés seguido o descendés.</p>
      </section>
    </>
  );
}

function Stat({ l, v }: { l: string; v: string }) {
  return (
    <div className="statbox">
      <div className="label">{l}</div>
      <b>{v}</b>
    </div>
  );
}

function Ampliacion() {
  const { g } = useGame();
  const c = g.clubs[g.userClubId];
  const libres = (k: 'trabajo' | 'marca') => `${Math.max(0, cupos(c, k) - usados(g, c, k))} de ${cupos(c, k)}`;
  return (
    <>
      <StadiumView c={c} />
      <section className="card stack">
        <h3>Para fichar más</h3>
        <div className="grid2">
          <Stat l="Trabajos libres" v={libres('trabajo')} />
          <Stat l="Marcas libres" v={libres('marca')} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>Caja: {formatMoney(c.presupuesto)}. Ampliá el club para darles más cosas a los jugadores y poder sumar más.</p>
      </section>
      {INST_CONTACTOS.map((k) => <Mejora key={k} k={k} />)}
      <section className="card stack">
        <h3>Estadio e instalaciones</h3>
        <p className="small muted" style={{ margin: 0 }}>Entran {capacidad(c).toLocaleString('es-AR')} personas. Podés tener hasta dos obras a la vez.</p>
        <p className="small" style={{ margin: 0 }}>
          🏗️ Todas las obras las hace <b>{ICH}</b>, la constructora del club.{' '}
          {descuentoObras(c) ? `Hoy te cobra ${Math.round(descuentoObras(c) * 100)}% menos por ${ichSponsor(c) ? 'ser tu sponsor' : 'el convenio'}.` : 'Si es tu sponsor o firmás un convenio, te salen menos.'}
        </p>
      </section>
      {INST_ESTADIO.map((k) => <Mejora key={k} k={k} />)}
    </>
  );
}

function Mejora({ k }: { k: InstKey }) {
  const { g, refresh, toast } = useGame();
  const c = g.clubs[g.userClubId];
  const info = INST[k];
  const lvl = nivelInst(c, k);
  const obra = c.obras.find((o) => o.tipo === k);
  const chk = canBuild(g, k);
  return (
    <section className="card stack">
      <div className="row">
        <h3 style={{ flex: 1 }}>{info.nombre}</h3>
        <span className="lvl" aria-label={`Nivel ${lvl} de ${info.max}`}>
          {Array.from({ length: info.max }, (_, i) => (
            <i key={i} className={i < lvl ? 'on' : ''} />
          ))}
        </span>
      </div>
      <p className="small" style={{ margin: 0 }}>{info.efecto}</p>
      {k === 'quincho' && (
        <div className="small stack" style={{ gap: 2 }}>
          {TERCER_LOCAL.map((t) => (
            <div key={t.id} style={{ opacity: t.nivel <= lvl ? 1 : 0.65 }}>
              {t.nivel <= lvl ? '✅' : '🔒'} {t.nivel ? `Nivel ${t.nivel}` : 'Sin quincho'}: <b>{t.texto}</b>
            </div>
          ))}
        </div>
      )}
      {k === 'viejos' && (
        <div className="small stack" style={{ gap: 2 }}>
          {VIEJOS.slice(1).map((t, i) => (
            <div key={t} style={{ opacity: i < lvl ? 1 : 0.65 }}>
              {i < lvl ? '✅' : '🔒'} Nivel {i + 1}: <b>{t}</b>
            </div>
          ))}
          <div style={{ marginTop: 4 }}>
            {lvl ? <>Hoy deja unos <b>{formatMoney(ingresoViejos(c))}</b> por partido. </> : null}
            {lvl < info.max ? <>Con el nivel {lvl + 1} dejaría unos <b>{formatMoney(ingresoViejos(c, lvl + 1))}</b>. Cuantos más socios, más deja.</> : null}
          </div>
        </div>
      )}
      <div className="small muted">Nivel {lvl} de {info.max}{lvl ? ` · Mantenimiento ${porAnio(Math.round(info.mant * lvl * costoDiv(c)))}` : ''}</div>
      {obra ? (
        <div>
          <div className="small">🏗️ {ICH} está trabajando: nivel {lvl + 1}. Faltan {obra.fechas} {obra.fechas === 1 ? 'fecha' : 'fechas'}.</div>
          <div className="fillbar"><span style={{ width: `${((obra.total - obra.fechas) / obra.total) * 100}%` }} /></div>
        </div>
      ) : lvl < info.max ? (
        <button
          className="btn primary block"
          disabled={!chk.ok}
          onClick={() => {
            try {
              toast(build(g, k));
              refresh();
            } catch (e) {
              toast((e as Error).message);
            }
          }}
        >
          {info.fechas ? `Contratar a ${ICH}: nivel ` : 'Mejorar a nivel '}{lvl + 1} · {formatMoney(chk.costo)}{info.fechas ? ` · ${fechasObra(c, k)} ${fechasObra(c, k) === 1 ? 'fecha' : 'fechas'}` : ' · Al instante'}
        </button>
      ) : (
        <div className="small muted">Está al máximo.</div>
      )}
      {!obra && lvl < info.max && !chk.ok && <div className="small" style={{ color: 'var(--loss)' }}>{chk.reason}</div>}
    </section>
  );
}

function Empleados() {
  const { g, refresh, toast } = useGame();
  const c = g.clubs[g.userClubId];
  const [elegir, setElegir] = useState<StaffKey | null>(null);
  const run = (f: () => string) => {
    try {
      const msg = f();
      if (msg) toast(msg);
      refresh();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <>
      <p className="small" style={{ margin: 0, color: 'var(--on-bg)' }}>
        Cada empleado tiene de 1 a 5 estrellas: cuantas más, mejor trabaja y más cobra. Contratar cuesta una prima de entrada, más su sueldo de lo que queda de la temporada (se paga de una). Los candidatos cambian cada fecha.
      </p>
      {STAFF_ORDER.map((k) => {
        const e = staffEstrellas(c, k);
        return (
          <section key={k} className="card stack">
            <h3>{STAFF[k].nombre}</h3>
            <p className="small" style={{ margin: 0 }}>{STAFF[k].efecto}</p>
            {e > 0 ? (
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div className="name">{nombreStaff(c, k)}{c.staffPersonas?.[k]?.idolo && <span className="pers pers-declub"> ⭐ Ídolo del club</span>}</div>
                  <Stars n={e} />
                </div>
                <div className="small muted" style={{ textAlign: 'right' }}>Cobra {formatMoney(staffSueldo(e, c) * ANIO)}<br />por año</div>
              </div>
            ) : (
              <div className="small muted">No tenés {STAFF[k].nombre.toLowerCase()}.</div>
            )}
            {k === 'pateo' && e > 0 && <PateadoresBox sinNombre onChange={refresh} />}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn small grow" onClick={() => setElegir(k)}>
                {e > 0 ? 'Buscar otro' : 'Ver candidatos'}
              </button>
              {e > 0 && (
                <button className="btn small" onClick={() => run(() => despedirStaff(g, k))}>
                  Despedir
                </button>
              )}
            </div>
          </section>
        );
      })}
      {elegir && (
        <Sheet title={`Candidatos: ${STAFF[elegir].nombre.toLowerCase()}`} onClose={() => setElegir(null)}>
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>Caja: {formatMoney(c.presupuesto)}. 5 estrellas es lo mejor.</p>
            {candidatosStaff(g, elegir).map((cand) => (
              <div key={cand.nombre} className="stack cand" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <div className="name">{cand.nombre}</div>
                    <Stars n={cand.estrellas} />
                  </div>
                  <div className="small" style={{ textAlign: 'right' }}>
                    {porAnio(cand.sueldo)}
                    <br />
                    <span className="muted">
                      Pagás ahora: {formatMoney(cand.prima + cand.sueldo * fechasRestantes(g))}
                      {fechasRestantes(g) > 0 ? ` (prima ${formatMoney(cand.prima)} + sueldo de ${fechasPorJugar(g)} fechas)` : ''}
                    </span>
                  </div>
                </div>
                <button
                  className="btn small primary"
                  disabled={c.presupuesto < cand.prima + cand.sueldo * fechasRestantes(g)}
                  onClick={() => {
                    const k = elegir;
                    setElegir(null);
                    run(() => contratarStaff(g, k, cand));
                  }}
                >
                  {c.presupuesto < cand.prima ? 'No te alcanza' : 'Contratar'}
                </button>
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Dibujo del club: crece con cada mejora (tribunas, gimnasio, campo, quincho y el lugar de los viejos). */
function StadiumView({ c }: { c: Club }) {
  const t = c.inst.tribunas;
  const gym = c.inst.gimnasio;
  const campo = c.inst.campo;
  const q = c.inst.quincho;
  const casa = nivelInst(c, 'casa');
  const v = nivelInst(c, 'viejos');
  const ofi = nivelInst(c, 'bolsa') + nivelInst(c, 'convenio') + nivelInst(c, 'marcas');
  const obra = new Set(c.obras.map((o) => o.tipo));
  const [c1, c2] = c.colores;
  // Tribuna de enfrente: una fila de gradas por nivel (hasta 8).
  const filas = Math.max(1, t + 1);
  const grada = (y0: number, n: number, x: number, w: number, flip = false) =>
    Array.from({ length: n }, (_, i) => {
      const y = flip ? y0 + i * 6 : y0 - i * 6;
      return <rect key={i} x={x + i * 2} y={y} width={w - i * 4} height={5} fill={i % 2 ? c1 : c2} stroke="#000" strokeWidth={0.6} />;
    });
  return (
    <section className="card stack">
      <h3>Tu club</h3>
      <svg viewBox={`0 0 320 ${v ? 256 : 210}`} className="stadium" role="img" aria-label={`Estadio con ${t} ampliaciones de tribuna, gimnasio nivel ${gym}, campo nivel ${campo}, quincho nivel ${q}, casa del club nivel ${casa} y lugar de los viejos nivel ${v}`}>
        <rect x="0" y="0" width="320" height="210" fill="#8ec5ff" />
        <rect x="0" y="120" width="320" height={v ? 136 : 90} fill="#5c9e3a" />
        {/* tribuna de enfrente */}
        {grada(112, filas, 40, 240)}
        <rect x={40} y={112 - filas * 6 - 6} width={240} height={6} fill="#333" />
        {t >= 4 && <rect x={36} y={112 - filas * 6 - 12} width={248} height={6} fill={c1} stroke="#000" strokeWidth={0.6} />}
        {/* público */}
        {Array.from({ length: Math.min(60, 8 + t * 7) }, (_, i) => (
          <circle key={i} cx={46 + ((i * 37) % 228)} cy={110 - ((i * 13) % Math.max(6, filas * 6 - 2))} r={1.6} fill={i % 3 ? '#222' : c1} />
        ))}
        {/* cancha */}
        <rect x="50" y="122" width="220" height="62" fill={campo >= 2 ? '#3f8f2e' : '#4f9a37'} stroke="#fff" strokeWidth={1.2} />
        {campo >= 1 && Array.from({ length: 6 }, (_, i) => <rect key={i} x={50 + i * 36.6} y={122} width={18} height={62} fill="#fff" opacity={0.06} />)}
        <line x1="160" y1="122" x2="160" y2="184" stroke="#fff" strokeWidth={1} />
        <line x1="72" y1="122" x2="72" y2="184" stroke="#fff" strokeWidth={0.8} />
        <line x1="248" y1="122" x2="248" y2="184" stroke="#fff" strokeWidth={0.8} />
        {/* palos */}
        {[56, 264].map((x) => (
          <g key={x} stroke="#fff" strokeWidth={1.4}>
            <line x1={x - 4} y1={150} x2={x - 4} y2={124} />
            <line x1={x + 4} y1={150} x2={x + 4} y2={124} />
            <line x1={x - 4} y1={142} x2={x + 4} y2={142} />
          </g>
        ))}
        {/* luces del campo */}
        {campo >= 3 &&
          [20, 300].map((x) => (
            <g key={x}>
              <line x1={x} y1={120} x2={x} y2={40} stroke="#555" strokeWidth={2} />
              <rect x={x - 7} y={34} width={14} height={7} fill="#fff7b0" stroke="#000" strokeWidth={0.6} />
            </g>
          ))}
        {/* tribuna de este lado (desde nivel 2) */}
        {t >= 2 && grada(190, Math.min(3, t - 1), 70, 180, true)}
        {/* gimnasio */}
        {gym > 0 && (
          <g>
            <rect x={6} y={190 - 10 - gym * 4} width={46} height={10 + gym * 4} fill="#d9d9e8" stroke="#000" strokeWidth={0.8} />
            <rect x={6} y={186 - 10 - gym * 4} width={46} height={5} fill={c1} stroke="#000" strokeWidth={0.6} />
            <text x={29} y={200} textAnchor="middle" fontSize="8" fill="#000">CRIMINAL</text>
          </g>
        )}
        {/* quincho con parrilla */}
        {q > 0 && (
          <g>
            <polygon points={`268,${178 - q * 3} 316,${178 - q * 3} 310,${168 - q * 3} 274,${168 - q * 3}`} fill="#8b4a2b" stroke="#000" strokeWidth={0.6} />
            <rect x={272} y={178 - q * 3} width={40} height={12 + q * 3} fill="#e9c58c" stroke="#000" strokeWidth={0.8} />
            <path d={`M300 ${166 - q * 3} q 3 -6 0 -12 q -3 -6 0 -12`} stroke="#bbb" strokeWidth={2} fill="none" opacity={0.8} />
            <text x={292} y={200} textAnchor="middle" fontSize="8" fill="#000">QUINCHO</text>
          </g>
        )}
        {/* casa del club: un piso por nivel */}
        {casa > 0 && (
          <g>
            <rect x={6} y={158 - casa * 10} width={34} height={casa * 10} fill="#e8b48a" stroke="#000" strokeWidth={0.8} />
            <polygon points={`3,${158 - casa * 10} 43,${158 - casa * 10} 23,${149 - casa * 10}`} fill="#a33d2a" stroke="#000" strokeWidth={0.6} />
            {Array.from({ length: casa * 3 }, (_, i) => <rect key={i} x={10 + (i % 3) * 10} y={151 - Math.floor(i / 3) * 10} width={5} height={5} fill="#fff7b0" stroke="#000" strokeWidth={0.4} />)}
            <text x={23} y={166} textAnchor="middle" fontSize="7" fill="#000">CASA</text>
          </g>
        )}
        {v > 0 && <LugarViejos v={v} color={c1} />}
        {/* oficinas: trabajo, facultad y marcas */}
        {ofi > 0 && (
          <g>
            <rect x={280} y={142 - Math.min(ofi, 8) * 2} width={34} height={10 + Math.min(ofi, 8) * 2} fill="#cfe3f5" stroke="#000" strokeWidth={0.8} />
            <rect x={280} y={138 - Math.min(ofi, 8) * 2} width={34} height={5} fill={c1} stroke="#000" strokeWidth={0.6} />
            <text x={297} y={150} textAnchor="middle" fontSize="7" fill="#000">OFICINA</text>
          </g>
        )}
        {/* obras en marcha */}
        {[...obra].map((k, i) => (
          <g key={k} transform={`translate(${130 + i * 40}, 8)`}>
            <rect width="34" height="12" fill="#ffcc1a" stroke="#000" strokeWidth={0.8} />
            <text x="17" y="9" textAnchor="middle" fontSize="7" fill="#000">EN OBRA</text>
          </g>
        ))}
      </svg>
      <p className="small muted" style={{ margin: 0 }}>Cada mejora se ve acá: más gradas y gente, gimnasio, luces y césped en la cancha, el quincho, el lugar de los viejos, la casa del club y la oficina.</p>
    </section>
  );
}

/** El lugar de los viejos, abajo de la cancha: tinglado, buffet, cantina o living. */
function LugarViejos({ v, color }: { v: number; color: string }) {
  const pared = ['', '', '#e9d3a8', '#b5654a', '#f1ead8'][v];
  return (
    <g stroke="#000" strokeWidth={0.8}>
      {v === 1 ? (
        <>
          {[104, 160, 214].map((x) => <rect key={x} x={x} y={222} width={3} height={20} fill="#7a5230" />)}
          <polygon points="96,222 224,222 216,214 104,214" fill="#9aa3ab" />
          {[114, 170].map((x) => (
            <g key={x}>
              <rect x={x} y={233} width={36} height={3} fill="#a9713f" />
              <rect x={x + 3} y={236} width={3} height={6} fill="#7a5230" />
              <rect x={x + 30} y={236} width={3} height={6} fill="#7a5230" />
            </g>
          ))}
        </>
      ) : (
        <>
          {/* chimenea con humo: salamandra, hogar */}
          <rect x={196} y={206} width={v === 2 ? 4 : 10} height={14} fill={v === 2 ? '#333' : '#8a3f2c'} />
          <path d="M200 205 q 4 -4 0 -7 q -4 -3 0 -7" stroke="#eee" strokeWidth={2} fill="none" opacity={0.8} />
          <rect x={100} y={220} width={120} height={22} fill={pared} />
          <polygon points="94,221 226,221 216,211 104,211" fill={v === 4 ? '#37474f' : '#8b4a2b'} />
          {[108, 128, 178, 198].map((x) => <rect key={x} x={x} y={225} width={13} height={9} fill="#ffe28a" />)}
          <rect x={153} y={225} width={14} height={17} fill={color} />
          {v === 4 && [70, 84, 228, 242].map((x) => (
            <g key={x}>
              <rect x={x} y={230} width={11} height={8} rx={2} fill="#7b3f1d" />
              <rect x={x - 1} y={235} width={13} height={6} rx={2} fill="#96502a" />
            </g>
          ))}
        </>
      )}
      <text x={160} y={251} textAnchor="middle" fontSize="8" fill="#000" stroke="none">LOS VIEJOS</text>
    </g>
  );
}

const conSigno = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function PrestigioCard({ c }: { c: Club }) {
  const p = Math.round(prestigioClub(c));
  const e = estadoPrestigio(p);
  return (
    <section className="card stack">
      <h3>Prestigio del club</h3>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ fontSize: 30 }}>{e.icono}</span>
        <div style={{ flex: 1 }}>
          <b>{e.label} ({p} de 100)</b>
          <div className="fillbar" style={{ width: '100%' }} aria-label={`Prestigio del club ${p} de 100`}>
            <span style={{ width: `${Math.max(3, p)}%`, background: p < 25 ? 'var(--loss)' : p < 42 ? 'var(--draw)' : 'var(--win)' }} />
          </div>
        </div>
      </div>
      <p className="small" style={{ margin: 0 }}>{e.texto}</p>
      <div className="grid2">
        <Stat l="Ganas de venir" v={`${conSigno(atractivoClub(c))} al fichar`} />
        <Stat l="Próximo sponsor" v={`${conSigno(Math.round((factorSponsor(c) - 1) * 100))}% de plata`} />
      </div>
      {c.prestigioMotivos?.length ? (
        <div className="stack" style={{ gap: 2 }}>
          <div className="label">Lo último</div>
          {c.prestigioMotivos.map((m, i) => (
            <div key={i} className="row small">
              <span className="grow">{m.motivo}</span>
              <b className="num">{conSigno(m.d)}</b>
            </div>
          ))}
        </div>
      ) : null}
      <p className="small muted" style={{ margin: 0 }}>
        Sube con un buen tercer tiempo y con jugadores en la Selección o en los Pumas 7, y cuando mejorás el lugar de los viejos del club. Baja si tu hinchada se porta mal o si dejás plantado al rival. También suma o resta algunos socios. Con el tiempo vuelve de a poco a {prestigioBase(c)}{prestigioBase(c) > 50 ? ', gracias a los viejos del club' : ''}. No es tu prestigio como DT: ese va con vos si cambiás de club, y este queda acá.
      </p>
    </section>
  );
}

function HinchadaCard({ c }: { c: Club }) {
  const h = humor(c);
  const e = estadoHinchada(h);
  return (
    <section className="card stack">
      <h3>Hinchada y tercer tiempo</h3>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ fontSize: 30 }}>{e.icono}</span>
        <div style={{ flex: 1 }}>
          <b>{e.label}</b>
          <div className="fillbar" style={{ width: "100%" }} aria-label={`Humor de la hinchada ${h} de 100`}>
            <span style={{ width: `${Math.max(3, h)}%`, background: h < 30 ? 'var(--loss)' : h < 55 ? 'var(--draw)' : 'var(--win)' }} />
          </div>
        </div>
      </div>
      <p className="small" style={{ margin: 0 }}>{e.texto}</p>
      <p className="small muted" style={{ margin: 0 }}>
        Sube cuando ganás (más en clásicos y finales) y baja cuando perdés. De local, la entrada cara la enoja y la barata la pone contenta. Contenta viene más gente y deja más plata en el quincho; muy enojada, la directiva te pierde confianza.
      </p>
    </section>
  );
}

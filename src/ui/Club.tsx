import { useState } from 'react';
import { useGame } from './App';
import { ClubDibujo } from './ClubDibujo';
import {
  INST, INST_CONTACTOS, INST_ESTADIO, VIEJOS, ingresoViejos, nivelInst, STAFF, STAFF_ORDER, asistencia, build, canBuild, fechasObra, candidatosStaff, capacidad, contratarStaff, cuotaSocio,
  costoDiv, despedirStaff, puestoStaff, fechasRestantes, fechasPorJugar, staffSueldo, parteStaff, gastosFecha, nombreStaff, precioReferencia, staffEstrellas,
} from '../engine/club';
import { isLeague, userFixture } from '../engine/game';
import { ANIO, formatMoney, porAnio } from './common';
import { IcoBanco, IcoCaja, IcoEntrada, IcoEstadio, IcoJuveniles, IcoMerch, IcoSilbato, IcoSponsor } from './icons';
import { Juveniles } from './Cantera';
import { ICH, descuentoObras, ichSponsor } from '../engine/convenios';
import { Banco } from './Banco';
import { animoPlantel } from '../engine/psicologo';
import { moralText } from './Squad';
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
  { v: 'sponsor', l: 'Sponsors', i: <IcoSponsor size={28} /> },
  { v: 'juveniles', l: 'Juveniles', i: <IcoJuveniles size={28} /> },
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

/** Cómo anda la moral del plantel, para saber si hace falta. */
function AnimoBox() {
  const { g } = useGame();
  const { promedio, bajoneados } = animoPlantel(g, g.clubs[g.userClubId]);
  const mas = bajoneados.length - 4;
  return (
    <p className="small" style={{ margin: 0 }}>
      Moral del plantel: <b>{moralText(promedio).toLowerCase()} ({promedio} de 100)</b>.{' '}
      {bajoneados.length
        ? <>Bajoneados: {bajoneados.slice(0, 4).map((p) => `${p.apellido} (${Math.round(p.moral)})`).join(', ')}{mas > 0 && ` y ${mas} más`}.</>
        : 'No hay ninguno bajoneado.'}
    </p>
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
            <h3>{e > 0 ? puestoStaff(k, nombreStaff(c, k)) : STAFF[k].nombre}</h3>
            <p className="small" style={{ margin: 0 }}>{STAFF[k].efecto}</p>
            {e > 0 ? (
              <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div className="name">{nombreStaff(c, k)}{c.staffPersonas?.[k]?.idolo && <span className="pers pers-declub"> ⭐ Ídolo del club</span>}</div>
                  <Stars n={e} />
                </div>
                <div className="small muted" style={{ textAlign: 'right' }}>Cobra {formatMoney(staffSueldo(e, c) * ANIO)}<br />por año{parteStaff(c, k) < 1 && <><br />{parteStaff(c, k) ? `El sponsor paga el ${Math.round((1 - parteStaff(c, k)) * 100)}%` : 'Lo paga el sponsor'}</>}</div>
              </div>
            ) : (
              <div className="small muted">No tenés {STAFF[k].nombre.toLowerCase()}.</div>
            )}
            {k === 'psicologo' && <AnimoBox />}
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
                    {elegir === 'psicologo' && <div className="small muted">{puestoStaff(elegir, cand.nombre)}</div>}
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

/** Dibujo del club: crece con cada mejora. */
function StadiumView({ c }: { c: Club }) {
  return (
    <section className="card stack">
      <h3>Tu club</h3>
      <div className="club-dibujo"><ClubDibujo c={c} /></div>
      <p className="small muted" style={{ margin: 0 }}>Cada obra que termines aparece acá. Los puntos marcan el nivel, y los terrenos con línea punteada están libres para construir.</p>
    </section>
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

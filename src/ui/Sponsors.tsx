// Los sponsors del club (el principal y los chicos) y los convenios que dan mejoras en vez de plata.
import { useGame } from './App';
import { cambiarSponsor, pierdeSponsor, plataCambio, signSponsor } from '../engine/club';
import {
  ABRE_CONVENIO, ABRE_SPONSOR, CONVENIOS, GRACIA_SALUD, LUGARES, estrellasInteres, firmarAcuerdo, interesEmpresas, lugaresConvenio, lugaresSponsor, nombreLugar, rechazarAcuerdos, textoConvenio,
} from '../engine/acuerdos';
import { saludGratis } from '../engine/convenios';
import { costoSaludPlantel, nivelMax, saludParaTodos } from '../engine/propuesta';
import type { Convenio } from '../engine/types';
import { Stars, formatMoney } from './common';

const Nivel = ({ n }: { n: number }) => (
  <span className="lvl" aria-label={`Nivel ${n} de 3`}>
    {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
  </span>
);

export function Sponsors() {
  const { g, refresh, toast } = useGame();
  const c = g.clubs[g.userClubId];
  const run = (f: () => string) => {
    try {
      toast(f());
    } catch (e) {
      toast((e as Error).message);
    }
    refresh();
  };
  const v = Math.round(interesEmpresas(c));
  const chicos = c.sponsorsChicos ?? [];
  const convenios = c.convenios ?? [];
  const maxS = lugaresSponsor(c);
  const maxC = lugaresConvenio(c);
  const ofS = (g.acuerdos?.ofertas ?? []).filter((o) => o.sponsor);
  const ofC = (g.acuerdos?.ofertas ?? []).filter((o) => o.convenio);
  const sigue = [ABRE_SPONSOR[maxS] != null ? { x: ABRE_SPONSOR[maxS], t: `el sponsor ${maxS + 1}` } : null, ABRE_CONVENIO[maxC] != null ? { x: ABRE_CONVENIO[maxC], t: `el convenio ${maxC + 1}` } : null]
    .filter((s): s is { x: number; t: string } => !!s)
    .sort((a, b) => a.x - b.x)[0];
  const conSalud = c.plantel.filter((id) => g.players[id].beneficios?.salud).length;
  const mejor = nivelMax(c, 'salud');
  const firmeSalud = c.sponsor?.extra?.tipo === 'salud' || chicos.some((s) => s.extra?.tipo === 'salud');
  const vence = (hasta: number) => (hasta <= Math.ceil(g.round) ? 'Es la última fecha para contestar.' : `Esperan tu respuesta hasta la fecha ${hasta}.`);
  return (
    <>
      <section className="card stack">
        <h3>Interés de las empresas</h3>
        <div className="row" style={{ gap: 10 }}>
          <Stars n={estrellasInteres(c)} size={22} />
          <b className="num">{v} de 100</b>
        </div>
        <div className="fillbar" style={{ width: '100%' }} aria-label={`Interés ${v} de 100`}><span style={{ width: `${Math.max(3, v)}%` }} /></div>
        <p className="small" style={{ margin: 0 }}>
          Hoy podés tener <b>{maxS} {maxS === 1 ? 'sponsor' : 'sponsors'}</b> y <b>{maxC} {maxC === 1 ? 'convenio' : 'convenios'}</b>.{sigue ? ` Con ${sigue.x} de interés se abre ${sigue.t}.` : ' Es lo máximo.'}
        </p>
        <p className="small muted" style={{ margin: 0 }}>Sube cuando ganás, más en los clásicos, y baja cuando perdés. Lo que ya firmaste no se pierde si baja.</p>
      </section>

      {c.saludGracia && !firmeSalud && conSalud > 0 && (
        <div className="notice">
          🩺 Tu obra social sigue gratis hasta la fecha {GRACIA_SALUD}. Si no firmás con una, el club paga {formatMoney(costoSaludPlantel(g))} por año por los {conSalud} jugadores que la tienen.
        </div>
      )}

      {g.cambioSponsor && c.sponsor && (
        <section className="card stack">
          <h3>{g.cambioSponsor.oferta.grande ? '🏆' : '🍔'} {g.cambioSponsor.oferta.nombre} quiere tu camiseta</h3>
          <div className="small" style={{ fontWeight: 700 }}>{g.cambioSponsor.oferta.grande ? 'Una de las empresas más grandes del país quiere al campeón del Top 14.' : `🎁 ${g.cambioSponsor.oferta.extra!.texto}`}</div>
          <p className="small muted" style={{ margin: 0 }}>Ocupan el lugar de {c.sponsor.nombre} hasta el final de la temporada. Lo que ya cobraste queda, {g.cambioSponsor.oferta.grande ? `y ellos ponen ${formatMoney(plataCambio(c, g.cambioSponsor.oferta))} más` : 'pero ellos no ponen plata este año'}{pierdeSponsor(c) ? `, y perdés ${pierdeSponsor(c)}` : ''}.</p>
          <button className="btn primary block" onClick={() => run(() => cambiarSponsor(g))}>Firmar con {g.cambioSponsor.oferta.nombre}</button>
          <button className="btn block small" onClick={() => run(() => (delete g.cambioSponsor, `Seguís con ${c.sponsor!.nombre}.`))}>Seguir con {c.sponsor.nombre}</button>
        </section>
      )}

      {g.sponsorOfertas.length > 0 && (
        <section className="card stack">
          <h3>Elegí el sponsor principal</h3>
          <p className="small muted" style={{ margin: 0 }}>Va en el pecho de la camiseta, por esta temporada. Uno paga todo junto; otros pagan menos al firmar pero dan premios por ganar, o te regalan algo para el club (🎁).</p>
          {g.sponsorOfertas.map((s, i) => (
            <div key={s.nombre} className="offer">
              <div className="grow">
                {s.grande && <div className="label">🏆 Vienen por el campeón</div>}
                <b>{s.nombre}</b>
                <div className="small">{formatMoney(s.fijo)} al firmar{s.porVictoria ? ` + ${formatMoney(s.porVictoria)} por victoria` : ''}</div>
                {s.extra && <div className="small" style={{ fontWeight: 700 }}>🎁 {s.extra.texto}</div>}
                <div className="small muted">{s.porVictoria ? `Si ganás 10 partidos: ${formatMoney(s.fijo + s.porVictoria * 10)} en plata.` : s.extra ? 'Menos plata, pero con el regalo.' : 'Plata segura, ganes o pierdas.'}</div>
              </div>
              <button className="btn primary small" onClick={() => run(() => signSponsor(g, i))}>Firmar</button>
            </div>
          ))}
        </section>
      )}

      {ofS.length > 0 && (
        <section className="card stack">
          <h3>Otro sponsor: {nombreLugar(ofS[0].sponsor!.lugar).toLowerCase()}</h3>
          <p className="small muted" style={{ margin: 0 }}>Se suma al principal. Elegí uno. {vence(ofS[0].hasta)}</p>
          {ofS.map((o) => (
            <div key={o.id} className="offer">
              <div className="grow">
                <b>{o.sponsor!.nombre}</b>{o.renueva && <span className="small muted"> (quiere seguir)</span>}
                <div className="small">{formatMoney(o.sponsor!.fijo)} al firmar</div>
                {o.sponsor!.extra && <div className="small" style={{ fontWeight: 700 }}>🎁 {o.sponsor!.extra.texto}</div>}
              </div>
              <button className="btn primary small" onClick={() => run(() => firmarAcuerdo(g, o.id))}>Firmar</button>
            </div>
          ))}
          <button className="btn block small" onClick={() => run(() => (rechazarAcuerdos(g, 'sponsor'), 'Les dijiste que no. Más adelante pueden llegar otros.'))}>No me interesa ninguno</button>
        </section>
      )}

      {ofC.length > 0 && (
        <section className="card stack">
          <h3>{ofC[0].mejora ? 'Te mejoran un convenio' : 'Propuestas de convenio'}</h3>
          <p className="small muted" style={{ margin: 0 }}>No cuesta plata{ofC[0].mejora ? '.' : ': elegí uno por vez.'} Dura esta temporada y la que viene. {vence(ofC[0].hasta)}</p>
          {ofC.map((o) => (
            <div key={o.id} className="offer">
              <div className="grow">
                <div className="row" style={{ margin: 0, gap: 8 }}>
                  <b className="grow">{CONVENIOS[o.convenio!.tipo].icono} {o.convenio!.nombre}</b>
                  <Nivel n={o.convenio!.nivel} />
                </div>
                <div className="small muted">{CONVENIOS[o.convenio!.tipo].nombre}</div>
                <div className="small">{textoConvenio(c, o)}</div>
              </div>
              <button className="btn primary small" onClick={() => run(() => firmarAcuerdo(g, o.id))}>Firmar</button>
            </div>
          ))}
          <button className="btn block small" onClick={() => run(() => (rechazarAcuerdos(g, 'convenio'), 'Les dijiste que no. Más adelante pueden llegar otros.'))}>No me interesa ninguno</button>
        </section>
      )}

      <section className="card stack">
        <h3>Tus sponsors</h3>
        <Lugar titulo="Principal (pecho)" nombre={c.sponsor?.nombre}>
          {c.sponsor && (
            <>
              <div className="small">{c.sponsor.fijo ? `Pagó ${formatMoney(c.sponsor.fijo)} al firmar` : 'No puso plata: paga con la comida'}{c.sponsor.porVictoria ? ` y paga ${formatMoney(c.sponsor.porVictoria)} por cada partido ganado` : ''}.</div>
              {c.sponsor.extra && <div className="small">🎁 {c.sponsor.extra.texto}</div>}
            </>
          )}
        </Lugar>
        {LUGARES.map((l, i) => {
          const s = chicos.find((x) => x.lugar === l.id);
          const abierto = i + 2 <= maxS;
          return (
            <Lugar key={l.id} titulo={l.nombre} nombre={s?.nombre} vacio={abierto ? 'Libre: las propuestas llegan con las fechas.' : `🔒 Se abre con ${ABRE_SPONSOR[i + 1]} de interés.`}>
              {s && <div className="small">Pagó {formatMoney(s.fijo)}.{s.extra ? ` 🎁 ${s.extra.texto}` : ''}</div>}
            </Lugar>
          );
        })}
        <p className="small muted" style={{ margin: 0 }}>Los contratos duran hasta el final de la temporada.</p>
      </section>

      {saludGratis(c) && (
        <section className="card stack">
          <h3>🩺 Obra social gratis</h3>
          <p className="small" style={{ margin: 0 }}>La paga tu sponsor. La tienen {conSalud} de {c.plantel.length} jugadores, y también se la podés ofrecer a los que quieras fichar.</p>
          <button className="btn primary block" onClick={() => run(() => saludParaTodos(g, mejor))}>Dársela a todos</button>
          <p className="small muted" style={{ margin: 0 }}>Cuando el contrato termina, la obra social siempre te ofrece seguir. Si no renovás, la paga el club.</p>
        </section>
      )}
      {!firmeSalud && conSalud > 0 && (
        <button className="btn block" onClick={() => run(() => saludParaTodos(g, 0))}>Sacarles la obra social a todos</button>
      )}

      <section className="card stack">
        <h3>Tus convenios</h3>
        {convenios.map((x: Convenio) => (
          <Lugar key={x.tipo} titulo={CONVENIOS[x.tipo].nombre} nombre={`${CONVENIOS[x.tipo].icono} ${x.nombre}`} nivel={x.nivel}>
            <div className="small">{textoConvenio(c, { convenio: x })}</div>
            <div className="small muted">{x.hasta > g.temporada ? `Hasta el final de la temporada ${x.hasta}.` : 'Termina con esta temporada.'}</div>
          </Lugar>
        ))}
        {ABRE_CONVENIO.slice(convenios.length).map((x, i) => (
          <Lugar key={x} titulo={`Convenio ${convenios.length + i + 1}`} vacio={convenios.length + i < maxC ? 'Libre: las propuestas llegan con las fechas.' : `🔒 Se abre con ${x} de interés.`} />
        ))}
      </section>
    </>
  );
}

function Lugar({ titulo, nombre, vacio = 'Todavía no firmaste con ninguno.', nivel, children }: { titulo: string; nombre?: string; vacio?: string; nivel?: number; children?: React.ReactNode }) {
  return (
    <div className="offer">
      <div className="grow">
        <div className="label">{titulo}</div>
        {nombre ? <div className="row" style={{ margin: 0, gap: 8 }}><b className="grow">{nombre}</b>{nivel ? <Nivel n={nivel} /> : null}</div> : <div className="small muted">{vacio}</div>}
        {children}
      </div>
    </div>
  );
}

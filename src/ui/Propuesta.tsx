// Armar lo que le ofrecés a un jugador: trabajo, depto, facultad, marca, obra social y un viático.
import { useGame } from './App';
import { INST, build, canBuild, nivelInst } from '../engine/club';
import { atractivoClub } from '../engine/prestigio';
import { AMPLIA, BEN, BEN_KEYS, CONVENCIDO, VIATICO, contactos, costoBen, cupos, detalle, fuerteDe, gustos, interes, interesMaximo, nivelMax, trabaBen, usados, viaticoDe, type Propuesta } from '../engine/propuesta';
import type { BenKey, Player } from '../engine/types';
import { Stars, formatMoney, porAnio } from './common';

const GUSTO = ['No le interesa', 'Le suma algo', 'Le interesa', 'Lo que más busca'];

export function PropuestaBox({ p, x, onChange }: { p: Player; x: Propuesta; onChange: (x: Propuesta) => void }) {
  const { g } = useGame();
  const c = g.clubs[g.userClubId];
  const mio = p.clubId === c.id;
  const q = gustos(p);
  const v = interes(g, p, x);
  const si = v >= CONVENCIDO;
  const pct = Math.max(3, Math.min(100, v));
  const imposible = !si && interesMaximo(g, p) < CONVENCIDO;
  const orden = [...BEN_KEYS].sort((a, b) => q[b] - q[a]);
  return (
    <div className="prop">
      <div className="prop-int" data-si={si}>
        <div className="row small" style={{ margin: 0 }}>
          <b className="grow">{si ? (mio ? '👍 Se queda' : '👍 Convencido') : imposible ? '👎 Con tu club no alcanza' : '🤔 Todavía duda'}</b>
          <span className="num">{Math.max(0, Math.min(100, v))} de 100</span>
        </div>
        <div className="prop-bar"><i style={{ width: `${pct}%` }} /></div>
      </div>
      {!mio && atractivoClub(c) !== 0 && <div className="small muted">El prestigio de tu club {atractivoClub(c) > 0 ? 'suma' : 'resta'} {Math.abs(atractivoClub(c))} a sus ganas de venir.</div>}
      {imposible && <div className="small muted">Ampliando el club vas a poder ofrecer más. Está en Club, Ampliación.</div>}
      {orden.map((k) => {
        const n = x.ben[k] ?? 0;
        const ya = mio ? p.beneficios?.[k] ?? 0 : 0;
        const trabas = [1, 2, 3].map((i) => (i <= ya ? null : trabaBen(g, p, k, i)));
        const costo = costoBen(c, k, n);
        const primera = trabas.find((t) => t);
        return (
          <div key={k} className="prop-fila">
            <div className="row small" style={{ margin: 0 }}>
              <b className="grow">{BEN[k].icono} {BEN[k].nombre}</b>
              <span className={q[k] === 3 ? 'prop-top' : 'muted'}>{GUSTO[q[k]]}</span>
            </div>
            {trabas.every((t) => t) ? (
              <>
                <div className="small muted">{primera}.</div>
                {primera === 'No quedan lugares' && q[k] > 0 && <AmpliarAca k={k} />}
              </>
            ) : (
              <>
                <div className="prop-ops" role="group" aria-label={BEN[k].nombre}>
                  {[0, 1, 2, 3].map((i) => (
                    <button key={i} aria-pressed={n === i} disabled={!!i && !!trabas[i - 1]} title={i ? trabas[i - 1] ?? undefined : undefined} onClick={() => onChange({ ...x, ben: { ...x.ben, [k]: i } })}>
                      {i ? BEN[k].niveles[i - 1] : 'Nada'}
                    </button>
                  ))}
                </div>
                {n > 0 && <div className="small">{detalle(c, p, k, n)}. {costo ? `${formatMoney(costo)} por año.` : k === 'salud' ? 'Gratis, la pone tu sponsor.' : 'No cuesta plata.'}</div>}
              </>
            )}
          </div>
        );
      })}
      <div className="prop-fila">
        <div className="row small" style={{ margin: 0 }}>
          <b className="grow">💵 Viático</b>
          <span className="muted">Ayuda poco</span>
        </div>
        <div className="prop-ops" role="group" aria-label="Viático">
          {VIATICO.map((o, i) => (
            <button key={o.l} aria-pressed={x.viatico === i} onClick={() => onChange({ ...x, viatico: i })}>{o.l}</button>
          ))}
        </div>
        {x.viatico > 0 && <div className="small">{porAnio(viaticoDe(g, p, x.viatico))}.</div>}
      </div>
    </div>
  );
}

/** Ampliar el club ahí mismo, sin salir de la propuesta. */
function AmpliarAca({ k }: { k: BenKey }) {
  const { g, refresh, toast } = useGame();
  const a = AMPLIA[k]!;
  const info = INST[a];
  const chk = canBuild(g, a);
  const n = nivelInst(g.clubs[g.userClubId], a) + 1;
  if (n > info.max) return null;
  return (
    <>
      <button
        className="btn block small"
        disabled={!chk.ok}
        onClick={() => {
          try {
            toast(build(g, a));
            refresh();
          } catch (e) {
            toast((e as Error).message);
          }
        }}
      >
        Ampliar {info.nombre.toLowerCase()} · {formatMoney(chk.costo)}
      </button>
      {!chk.ok && <div className="small muted">{chk.reason}</div>}
    </>
  );
}

/** Los contactos de tu club: hasta dónde podés ofrecer y cuántos lugares te quedan. */
export function ContactosClub() {
  const { g, go } = useGame();
  const c = g.clubs[g.userClubId];
  const fuerte = fuerteDe(c);
  const lugares = (k: BenKey) => {
    const u = usados(g, c, k);
    const t = cupos(c, k);
    return t === Infinity ? `${u} ${k === 'salud' ? 'dadas' : 'dados'} · ${costoBen(c, k, nivelMax(c, k)) ? `hasta ${formatMoney(costoBen(c, k, nivelMax(c, k)))} por año` : 'gratis por tu sponsor'}` : `${u} de ${t} lugares usados`;
  };
  return (
    <details className="card contactos">
      <summary><b>Qué puede ofrecer {c.nombre}</b></summary>
      <div className="list">
        {BEN_KEYS.map((k) => (
          <div key={k} className="li" style={{ cursor: 'default' }}>
            <span style={{ fontSize: 24 }}>{BEN[k].icono}</span>
            <div className="grow">
              <div className="name">{BEN[k].nombre}{k === fuerte ? ' (tu fuerte)' : ''}</div>
              <div className="small muted">Hasta “{BEN[k].niveles[nivelMax(c, k) - 1].toLowerCase()}” · {lugares(k)}</div>
            </div>
            <Stars n={contactos(c, k)} size={14} />
          </div>
        ))}
      </div>
      <p className="small muted" style={{ margin: 0 }}>Para tener más lugares y ofrecer cosas mejores, ampliá el club. Tener sponsor suma dos puestos de trabajo. Si un sponsor es una obra social, la de tus jugadores es gratis.</p>
      <button className="btn primary block" style={{ marginTop: 8 }} onClick={() => go('club', 'estadio')}>Ampliar el club</button>
    </details>
  );
}

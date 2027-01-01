import { ELIGE_FIGURA } from '../engine/names';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { useGame } from './App';
import { fechaTorneo } from '../engine/regional';
import { COMP_NAME, isLeague, type RoundReport } from '../engine/game';
import { ClubJersey, Seg } from './common';
import { Situaciones } from './Situaciones';
import { LINE_TIRO_OPS, opcionesPenal, PENAL_LABEL, planDe, MOMENTOS, SALIDA_OPS, SITUACION, tiroDe, type Opcion, ZONA_LABEL } from '../engine/situaciones';
import { LivePitch } from './LivePitch';
import { LiveLineup } from './LiveLineup';
import { hayRapido } from '../engine/match';
import type { LesionPendiente, LiveMatch, TarjetaPendiente } from '../engine/match';
import { avisosLocalia } from '../engine/viajes';
import { alientoInput } from '../engine/aliento';
import { HOTEL_NOMBRE, hotelInput } from '../engine/hotel';
import { CHARLA_DESC, CHARLA_LABEL, CLIMA_DESC, CLIMA_ICON, CLIMA_LABEL, climaDe, isDerby, type Charla } from '../engine/extras';
import { posText } from '../engine/players';
import type { Fixture, GameState, JugadaSalida, MatchEvent, MatchResult, PenalOpcion, SideStats, Tactics } from '../engine/types';

/** Cada posesión (unos 2 minutos de juego) dura esto en la pantalla: el partido entero, unos 2 minutos. */
const MS_PER_STEP = 2600;

/** Partido del usuario jugado en vivo: cambios, entretiempo y penales. */
export function LiveMatchScreen({ live, fixture, report, onFinish, onDone }: { live: LiveMatch; fixture: Fixture; report: RoundReport | null; onFinish: (r: MatchResult) => void; onDone: () => void }) {
  const { g } = useGame();
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [speed, setSpeed] = useState(1);
  const [stopped, setStopped] = useState(false);
  const [siempre, setSiempre] = useState(false);
  const [salio, setSalio] = useState<{ n: number; que: string; texto: string; tono: 'bien' | 'mal' | 'nada' } | null>(null);
  /** Dónde tirar el line en esta jugada (sin elegir: el plan). */
  const [tiro, setTiro] = useState<Tiro | null>(null);
  const sent = useRef(false);
  const userSide = fixture.home === g.userClubId ? 'H' : 'A';
  const me = live.side(userSide);
  const op = live.side(userSide === 'H' ? 'A' : 'H');
  const events = live.events;
  /** Hace la jugada que elegiste y muestra cómo salió. */
  const decidir = (que: string, jugada: () => void) => {
    const n = events.length;
    const antes = me.pts - op.pts;
    const pen = live.pause;
    live.salio = null;
    jugada();
    setTiro(null);
    const nuevos = events.slice(n).filter((e) => !['amarilla', 'roja', 'lesion', 'cambio', 'conversion', 'conversionErrada'].includes(e.kind));
    const dif = me.pts - op.pts - antes;
    const favor = live.pause?.kind === 'penal' && live.pause !== pen;
    const ult = nuevos[nuevos.length - 1];
    const texto = nuevos.find((e) => e.kind === 'try')?.text ?? ult?.text ?? (favor ? '¡Penal a favor!' : 'La jugada sigue.');
    const defiende = pen?.kind === 'situacion' && DEFENDIENDO.includes(pen.tipo);
    const perdio = ult?.kind === 'penalErrado' || (pen?.kind === 'situacion' && !defiende && ult?.side === op.key);
    const robo = defiende && ult?.side === me.key;
    setSalio({ n: events.length, que, texto, tono: dif > 0 || favor ? 'bien' : dif < 0 ? 'mal' : live.salio ?? (robo ? 'bien' : perdio ? 'mal' : 'nada') });
    rerender();
  };
  /** Eligen los jugadores en la cancha: muestra qué hicieron y cómo salió. */
  const delegar = () => {
    const d = live.delegar();
    const p = live.pause;
    if (!d || !p) return;
    const que = `Ellos eligieron: ${d.l}`;
    if (p.kind === 'momento') {
      live.decideMomento(d.v);
      setSalio({ n: events.length, que, texto: MOMENTOS[p.tipo].ops.find((o) => o.v === d.v)!.d, tono: 'nada' });
      rerender();
    } else decidir(que, () => {
      if (p.kind === 'penal') live.decidePenalty(d.v as PenalOpcion);
      else if (p.kind === 'salida') live.decideSalida(d.v as JugadaSalida);
      else live.decideSituacion(d.v, d.tiro);
    });
  };
  /** En las patadas para salir: quién patea y qué chance tiene de que le salga bien. */
  const conPateador = (o: Opcion<string>): Opcion<string> => {
    const tipo = live.pause?.kind === 'situacion' ? live.pause.tipo : null;
    const touch = o.v === 'despejar' || (tipo === 'salida22' && o.v === 'patear');
    if (!touch && !(tipo === 'salida22' && (o.v === 'cajon' || o.v === 'alta'))) return o;
    const { p, pie, chance } = live.pateador(userSide, touch ? 'touch' : 'nueve', tipo === 'lineJuego' ? miTiro : undefined);
    return { ...o, d: `${o.d.replace(/ Si lo dejás.*/, '')} Patea ${p?.apellido ?? 'un suplente'} (pie ${Math.round(pie)}): ${pct(chance)} de que salga bien.` };
  };
  const miTiro = tiro ?? tiroDe(me.tactics);
  const nunca = () => {
    live.setTactics(userSide, { preguntar: 'nunca' });
    live.resume();
    setSalio(null);
    rerender();
  };
  const cur: MatchEvent | undefined = events[events.length - 1];
  const done = live.finished;

  useEffect(() => {
    if (done || live.pause || stopped) return;
    const last = events[events.length - 1];
    const extra = last && (last.kind === 'try' || last.kind === 'roja' || last.kind === 'tmo') ? 1500 : 0;
    // Después de una decisión tuya hay tiempo para leer cómo salió.
    const leer = salio ? 1400 : 0;
    const delay = (MS_PER_STEP + extra) / speed + leer;
    const t = window.setTimeout(() => {
      setSalio(null);
      live.step();
      rerender();
    }, delay);
    return () => window.clearTimeout(t);
  });

  useEffect(() => {
    if (done && !sent.current) {
      sent.current = true;
      onFinish(live.result());
    }
  }, [done, live, onFinish]);

  const pause = live.pause;
  const half = pause?.kind === 'entretiempo';
  const clima = climaDe(fixture, g.temporada);
  const clasico = isDerby(g.clubs[fixture.home], g.clubs[fixture.away]);

  return (
    <section className="stack">
      <LivePitch home={g.clubs[fixture.home]} away={g.clubs[fixture.away]} cur={cur} index={events.length} done={done} label={cur?.text ?? ''} clock={live.pause?.kind === 'entretiempo' ? 40 : live.min} clima={clima} clasico={clasico} />

      {done && <Seguir onClick={onDone} />}

      {pause?.kind === 'previa' && (
        <div className="card stack decide" role="dialog" aria-label="Antes del partido">
          <h3>{clasico ? '🔥 ¡Es el clásico!' : 'Antes de salir a la cancha'}</h3>
          <div className="small">
            {CLIMA_ICON[clima]} <b>{CLIMA_LABEL[clima]}.</b> {CLIMA_DESC[clima]}
          </div>
          {avisosLocalia(g.clubs[fixture.home], g.clubs[fixture.away], g.userClubId).map((t) => <div className="small" key={t}>🚌 {t}</div>)}
          {alientoInput(g, fixture) && <div className="small">📣 <b>Tu hinchada vino con todo:</b> el equipo juega con más empuje.</div>}
          {hotelInput(g, fixture) && <div className="small">🏨 <b>Concentraron en el {HOTEL_NOMBRE}:</b> el plantel llega descansado y con la moral por las nubes.</div>}
          {clasico && <div className="small">Partido caliente: la gente llena la cancha, hay más tarjetas y cualquiera puede ganar. Ganarlo (o perderlo) pesa el doble para la directiva y el plantel.</div>}
          <div className="small">
            Capitán: <b>{me.capitan ? live.playerById(me.capitan)?.apellido : '—'}</b>
            {me.capitan && ` (liderazgo ${live.playerById(me.capitan)?.attrs.liderazgo})`}
          </div>
          <TalkPicker live={live} side={userSide} when="previa" onChange={rerender} />
          <TacticsLive live={live} side={userSide} onChange={rerender} />
          <button className="btn primary block" onClick={() => { live.resume(); rerender(); }}>
            ¡A la cancha!
          </button>
        </div>
      )}

      {salio && !done && (
        <div className={`card salio ${salio.tono}`} role="status" key={salio.n}>
          <div className="salio-tit">{[salio.tono === 'bien' ? '¡Salió!' : salio.tono === 'mal' ? 'No salió' : salio.que.startsWith('Ellos') ? '' : 'Elegiste', salio.que].filter(Boolean).join(' · ')}</div>
          <p style={{ margin: 0 }}>{salio.texto}</p>
        </div>
      )}

      {pause?.kind === 'situacion' && (
        <Decidir
          titulo={pause.ultima ? '¡Última pelota!' : SITUACION[pause.tipo].titulo}
          min={pause.min}
          ops={SITUACION[pause.tipo].ops.filter((o) => o.v !== 'despejar' || !pause.cerca).map(conPateador).map((o) => (o.v === 'drop' ? { ...o, d: `${o.d} Chance: ${Math.round(live.chanceDrop(userSide, pause.cerca) * 100)}%.` } : o.v === 'torre' ? { ...o, d: `${o.d} Chance: ${pct(live.chanceTorre(userSide))}.` } : o.v === 'contra' ? { ...o, d: `${o.d} Chance: ${pct(live.chanceContraRuck(userSide))}.${live.contraRucks[userSide] ? ` Ya te cobraron ${live.contraRucks[userSide]}.` : ''}` } : o.v === 'despejar' ? { ...o, d: o.d.replace(/ Si lo dejás.*/, '') } : o))}
          plan={planDe(me.tactics, pause.tipo)}
          onPick={(o) => decidir(pause.tipo === 'lineJuego' ? `${o.l}, ${tiroL(miTiro)}` : o.l, () => live.decideSituacion(o.v, pause.tipo === 'lineJuego' ? miTiro : undefined))}
          onNunca={nunca}
          onDelegar={delegar}
          antes={pause.tipo === 'lineJuego' ? <DondeTirar titulo="1. ¿Dónde la tirás?" value={miTiro} onChange={setTiro} despues="2. ¿Qué jugás?" /> : undefined}
        >
          {pause.cerca && pause.tipo !== 'ataque22' ? <b>{pause.tipo === 'scrum' || pause.tipo === 'lineJuego' ? 'Cerca del ingoal de ellos. ' : '¡Cerca de tu ingoal! '}</b> : pause.propio && (pause.tipo === 'scrum' || pause.tipo === 'lineJuego') ? <b>¡En tus 22! </b> : null}
          {pause.tipo === 'ataque22' && <>Forwards: vos <b>{Math.round(me.ratings.F)}</b>, ellos <b>{Math.round(op.ratings.F)}</b>. </>}
          {SITUACION[pause.tipo].fuerzaL}: vos <b>{Math.round(me.ratings[SITUACION[pause.tipo].fuerza])}</b>, ellos <b>{Math.round(op.ratings[SITUACION[pause.tipo].fuerza])}</b>. {live.marcador()}.
        </Decidir>
      )}

      {pause?.kind === 'momento' && (
        <Decidir
          titulo={MOMENTOS[pause.tipo].titulo}
          min={pause.min}
          ops={MOMENTOS[pause.tipo].ops}
          onPick={(o) => { live.decideMomento(o.v); setSalio(null); rerender(); }}
          onNunca={nunca}
          onDelegar={delegar}
        >
          <b>{live.marcador()}.</b> {MOMENTOS[pause.tipo].texto}
        </Decidir>
      )}

      {pause?.kind === 'salida' && (
        <Decidir
          titulo="Sacás vos: ¿cómo va la salida?"
          min={pause.min}
          ops={SALIDA_OPS}
          plan={me.tactics.salida ?? 'larga'}
          onPick={(o) => decidir(`Salida ${o.l.toLowerCase()}`, () => live.decideSalida(o.v as JugadaSalida))}
          onNunca={nunca}
          onDelegar={delegar}
        >
          Line: vos <b>{Math.round(me.ratings.line)}</b>, ellos <b>{Math.round(op.ratings.line)}</b>. {live.marcador()}.
        </Decidir>
      )}

      {pause?.kind === 'lesion' && <PideCambio key={pause.pid} live={live} l={pause} onChange={rerender} />}
      {pause?.kind === 'primeraLinea' && <CambioPrimera key={pause.pid} live={live} t={pause} onChange={rerender} />}

      {pause?.kind === 'penal' && (
        <div className="card stack decide" role="dialog" aria-label="Penal a favor">
          <h3>¡Penal a favor! · {pause.min}'</h3>
          <p style={{ margin: 0 }}>
            Por {pause.falta}, <b>{ZONA_LABEL[pause.zona].toLowerCase()}</b>{pause.zona === 'propias' ? '' : ` (a ${pause.dist} metros de los palos)`}. Vas {me.pts > live.side(userSide === 'H' ? 'A' : 'H').pts ? 'ganando' : me.pts === live.side(userSide === 'H' ? 'A' : 'H').pts ? 'empatando' : 'perdiendo'} {live.marcador()}.
          </p>
          {hayRapido(pause.zona) && (
            <JugarRapido
              key={desdeCuando(pause)}
              desde={desdeCuando(pause)}
              chance={live.chancePenal(userSide, 'jugar', pause.zona, pause.dist, undefined, true)}
              onJugar={() => { decidir('Jugarla rápido', () => live.decidePenalty('jugar', false, undefined, true)); setSiempre(false); }}
            />
          )}
          <DondeTirar titulo="Si vas al line, ¿dónde la tirás?" value={miTiro} onChange={setTiro} />
          <div className="grid2">
            {opcionesPenal(pause.zona).map((o) => (
              <button key={o} className="btn primary" onClick={() => { decidir(o === 'line' ? `Line, ${tiroL(miTiro)}` : PENAL_LABEL[o], () => live.decidePenalty(o, siempre, miTiro)); setSiempre(false); }}>
                {PENAL_LABEL[o]}
                <small className="sub">
                  {pause.zona === 'propias' && o === 'line' ? 'Lo más seguro para salir' : pause.zona === 'propias' && o === 'jugar' ? `Arriesgado · try ${Math.round(live.chancePenal(userSide, o, pause.zona, pause.dist) * 100)}%` : `${o === 'palos' ? '3 puntos' : 'Try'}: ${Math.round(live.chancePenal(userSide, o, pause.zona, pause.dist) * 100)}%`}
                </small>
              </button>
            ))}
          </div>
          <button className="btn block" onClick={() => { delegar(); setSiempre(false); }}>🧠 Que elijan los jugadores</button>
          <label className="check">
            <input type="checkbox" checked={siempre} onChange={(e) => setSiempre(e.target.checked)} /> Hacer siempre lo mismo en esta zona (solo este partido)
          </label>
        </div>
      )}

      {half && (
        <div className="card stack decide">
          <h3>Entretiempo · {live.marcador()}</h3>
          <StatsTable g={g} f={fixture} stats={{ H: live.H.stats, A: live.A.stats }} extra={{ tries: [live.H.tries, live.A.tries], pos: Math.round((live.H.posesiones / Math.max(1, live.H.posesiones + live.A.posesiones)) * 100), am: [live.H.amarillas, live.A.amarillas] }} />
          <AssistantTips live={live} side={userSide} />
          <TalkPicker live={live} side={userSide} when="entretiempo" onChange={rerender} />
          <TacticsLive live={live} side={userSide} onChange={rerender} />
          <p className="small muted" style={{ margin: 0 }}>Podés hacer cambios abajo, en Formaciones: tocá al que sale y después al suplente que entra. Si tocás dos titulares, se cambian el puesto.</p>
          <button className="btn primary block" onClick={() => { live.resume(); rerender(); }}>
            Arrancar el segundo tiempo
          </button>
        </div>
      )}

      {!done && !pause && (
        <div className="grid3">
          <button className={`btn ${stopped ? 'primary' : ''}`} onClick={() => setStopped(!stopped)}>
            {stopped ? '▶ Seguir' : '❚❚ Pausa'}
          </button>
          <button className="btn" onClick={() => setSpeed(speed === 1 ? 3 : speed === 3 ? 8 : 1)}>
            Velocidad x{speed}
          </button>
          <button className="btn" onClick={() => { live.runToEnd(); rerender(); }}>
            Ver el final
          </button>
        </div>
      )}
      {stopped && !done && !pause && (
        <div className="card stack">
          <h3>Partido en pausa</h3>
          <TacticsLive live={live} side={userSide} onChange={rerender} />
          <p className="small muted" style={{ margin: 0 }}>Para hacer un cambio, tocá abajo al que sale y después al suplente que entra. Si tocás dos titulares, se cambian el puesto.</p>
        </div>
      )}

      <LiveLineup live={live} userSide={userSide} onChange={rerender} />

      <div className="feed" aria-live="polite">
        {events.map((e, i) => ({ e, i })).reverse().slice(0, 60).map(({ e, i }) => (
          <div key={i} className={`ev ${cls(e)} ${i === events.length - 1 ? 'new' : ''}`}>
            <span className="min">{e.kind === 'inicio' ? '' : `${e.min}'`}</span>
            <div className="txt">{e.text}</div>
          </div>
        ))}
      </div>

      {done && report && (
        <>
          {report.userFixture && <Summary g={g} f={report.userFixture} />}
          <OtherResults g={g} fixtures={report.fixtures.filter((x) => x !== report.userFixture)} round={report.round} />
        </>
      )}
    </section>
  );
}

const fechas = (n: number) => (n === 1 ? 'la próxima fecha' : `las próximas ${n} fechas`);

/** Se lesionó un jugador tuyo: elegís quién entra. */
function PideCambio({ live, l, onChange }: { live: LiveMatch; l: LesionPendiente; onChange: () => void }) {
  const p = live.playerById(l.pid);
  const subs = live.suplentesPara(l.side, l.slot);
  const s = live.side(l.side);
  const titulares = s.xv.flatMap((b, i) => (b && i !== l.slot && !live.isOff(s, i) ? [{ b, i }] : [])).sort((a, b) => live.liveRating(b.b, l.slot) - live.liveRating(a.b, l.slot)).slice(0, 6);
  const ref = useRef<HTMLDivElement>(null);
  // Si estabas leyendo más abajo, te lleva al aviso.
  useEffect(() => { ref.current?.scrollIntoView({ block: 'start' }); }, []);
  return (
    <div ref={ref} className="card stack decide" role="dialog" aria-label="Lesionado" style={{ scrollMarginTop: 90 }}>
      <h3>🚑 {p?.apellido} pide el cambio · {l.min}'</h3>
      <p style={{ margin: 0 }}>
        {p?.nombre} {p?.apellido} se lesionó y no puede seguir. <b>{l.tipo}</b>: se pierde {fechas(l.semanas)}.
      </p>
      {subs.length ? (
        <>
          <div className="label">¿Quién entra con la {l.slot + 1}? El número es cuánto rinde en ese puesto</div>
          <div className="grid2">
            {subs.map((b, i) => (
              <button key={b.id} className={`btn ${i === 0 ? 'primary' : ''}`} onClick={() => { live.substitute(l.side, l.slot, b.id, '(por lesión)'); onChange(); }}>
                {b.apellido}
                <small className="sub">{posText(b)} · <b>{Math.round(live.liveRating(b, l.slot))}</b></small>
              </button>
            ))}
          </div>
          <details className="situ">
            <summary>Poner ahí a otro titular</summary>
            <p className="small muted" style={{ margin: '0 0 6px' }}>Se cambian el puesto, y después elegís qué suplente entra en el lugar que quedó libre.</p>
            <div className="grid2">
              {titulares.map(({ b, i }) => (
                <button key={b.id} className="btn" onClick={() => { live.intercambiar(l.side, i, l.slot); onChange(); }}>
                  {b.apellido}
                  <small className="sub">Hoy con la {i + 1} · <b>{Math.round(live.liveRating(b, l.slot))}</b></small>
                </button>
              ))}
            </div>
          </details>
        </>
      ) : (
        <button className="btn primary block" onClick={() => { live.resume(); onChange(); }}>
          No quedan suplentes: seguir con uno menos
        </button>
      )}
    </div>
  );
}

/** Tarjeta a un primera línea tuyo: elegís qué primera línea entra y qué compañero sale. */
function CambioPrimera({ live, t, onChange }: { live: LiveMatch; t: TarjetaPendiente; onChange: () => void }) {
  const [entra, setEntra] = useState<string | null>(null);
  const [sale, setSale] = useState<number | null>(null);
  const p = live.playerById(t.pid);
  const s = live.side(t.side);
  const entran = live.primerasPara(t.side, t.slot);
  const salen = live.salenPorPrimera(t.side);
  // Viene marcado lo que haría el ayudante.
  const e = entran.find((x) => x.p.id === entra) ?? entran[0];
  const q = sale !== null && salen.includes(sale) ? sale : salen[0];
  const boton = (i: number) => (
    <button key={i} className={`btn ${i === q ? 'primary' : ''}`} aria-pressed={i === q} onClick={() => setSale(i)}>
      {s.xv[i]!.apellido}
      <small className="sub">Con la {i + 1} · <b>{Math.round(live.liveRating(s.xv[i]!, i))}</b></small>
    </button>
  );
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'start' }); }, []);
  return (
    <div ref={ref} className="card stack decide" role="dialog" aria-label="Cambio en la primera línea" style={{ scrollMarginTop: 90 }}>
      <h3>{t.roja ? '🟥' : '🟨'} Te falta un primera línea · {t.min}'</h3>
      <p style={{ margin: 0 }}>
        {t.roja ? 'Roja' : 'Amarilla'} para <b>{p?.nombre} {p?.apellido}</b>. Tiene que entrar otro primera línea y salir un compañero: seguís con uno menos. {t.roja ? 'El cambio queda hasta el final.' : 'A los 10 minutos se deshace solo.'}
      </p>
      {e && q !== undefined ? (
        <>
          <div className="label">1. ¿Quién entra con la {t.slot + 1}?</div>
          <div className="grid2">
            {entran.map(({ p: b, vuelve }) => (
              <button key={b.id} className={`btn ${b === e.p ? 'primary' : ''}`} aria-pressed={b === e.p} onClick={() => setEntra(b.id)}>
                {b.apellido}
                <small className="sub">{vuelve ? 'Ya salió, puede volver' : posText(b)} · <b>{Math.round(live.liveRating(b, t.slot))}</b></small>
              </button>
            ))}
          </div>
          <div className="label">2. ¿Quién sale{t.roja ? '' : ' por 10 minutos'}?</div>
          <div className="grid2">{salen.slice(0, 4).map(boton)}</div>
          {salen.length > 4 && (
            <details className="situ">
              <summary>Que salga otro</summary>
              <div className="grid2">{salen.slice(4).map(boton)}</div>
            </details>
          )}
          <button className="btn primary block" onClick={() => { live.cambiarPrimera(t.side, e.p.id, q); onChange(); }}>
            Entra {e.p.apellido}, sale {s.xv[q]!.apellido} ▶
          </button>
        </>
      ) : (
        <button className="btn primary block" onClick={() => { live.resume(); onChange(); }}>
          No queda otro primera línea: seguir con dos
        </button>
      )}
    </div>
  );
}

/** Botón para salir del partido terminado: queda pegado arriba, siempre a la vista aunque bajes a leer el resumen. */
function Seguir({ onClick }: { onClick: () => void }) {
  return (
    <div className="seguir">
      <button className="btn primary block" onClick={onClick}>
        Seguir ▶
      </button>
    </div>
  );
}

const DEFENDIENDO: string[] = ['scrumDef', 'lineDef', 'ruckDef', 'maulDef'];

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** Cuándo apareció cada penal: si tocás otra cosa mientras tanto, la cuenta no vuelve a empezar. */
const aparecio = new WeakMap<object, number>();
const desdeCuando = (pausa: object) => {
  if (!aparecio.has(pausa)) aparecio.set(pausa, performance.now());
  return aparecio.get(pausa)!;
};
const MS_RAPIDO = 2000;
/** Lo que tarda el dedo en levantarse. */
const MS_DEDO = 150;

/** Penal cerca del ingoal rival: dos segundos para jugarla antes de que se acomoden. */
function JugarRapido({ desde, chance, onJugar }: { desde: number; chance: number; onJugar: () => void }) {
  const pasaron = performance.now() - desde;
  const [tarde, setTarde] = useState(pasaron > MS_RAPIDO);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (tarde) return;
    // Si estabas leyendo más abajo, te lleva al botón.
    const y = ref.current?.getBoundingClientRect();
    if (y && (y.top < 80 || y.bottom > window.innerHeight)) ref.current?.scrollIntoView({ block: 'center' });
    const t = window.setTimeout(() => setTarde(true), Math.max(0, MS_RAPIDO + MS_DEDO - (performance.now() - desde)));
    return () => window.clearTimeout(t);
  }, []);
  return (
    <button ref={ref} className="btn block rapido" disabled={tarde} onClick={onJugar}>
      {!tarde && <span className="rapido-barra" aria-hidden="true" style={{ animationDuration: `${MS_RAPIDO}ms`, animationDelay: `-${Math.round(Math.max(0, pasaron))}ms` }} />}
      <span className="rapido-txt">
        {tarde ? 'Ya se acomodaron' : '⚡ ¡Jugala rápido!'}
        <small className="sub">{tarde ? 'Elegí tranquilo: no hay más apuro' : `Try: ${pct(chance)} · chance x1,5 si tocás ya`}</small>
      </span>
    </button>
  );
}

type Tiro = Exclude<NonNullable<Tactics['line']>, 'maul'>;
const tiroL = (t: Tiro) => LINE_TIRO_OPS.find((o) => o.v === t)!.l.toLowerCase();

/** A qué parte del line se tira: viene marcado el plan, así que tocarlo es opcional. */
function DondeTirar({ titulo, value, onChange, despues }: { titulo: string; value: Tiro; onChange: (v: Tiro) => void; despues?: string }) {
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="label">{titulo}</div>
      <Seg<Tiro> label={titulo} value={value} onChange={onChange} options={LINE_TIRO_OPS} />
      <p className="small muted" style={{ margin: 0 }}>{LINE_TIRO_OPS.find((o) => o.v === value)!.d}</p>
      {despues && <div className="label">{despues}</div>}
    </div>
  );
}

/** Tarjeta para decidir en el momento: un toque y sigue el partido. */
function Decidir({ titulo, min, ops, plan, onPick, onNunca, onDelegar, antes, children }: { onDelegar: () => void; antes?: ReactNode; titulo: string; min: number; ops: Opcion<string>[]; plan?: string; onPick: (o: Opcion<string>) => void; onNunca: () => void; children: ReactNode }) {
  return (
    <div className="card stack decide" role="dialog" aria-label={titulo}>
      <h3>{titulo} · {min}'</h3>
      <p className="small" style={{ margin: 0 }}>{children}</p>
      {antes}
      <div className="stack" style={{ gap: 6 }}>
        {ops.map((o) => (
          <button key={o.v} className={`btn block situ-op ${plan === o.v ? 'primary' : ''}`} onClick={() => onPick(o)}>
            {o.l}{plan === o.v && <span className="situ-plan">✓ tu plan</span>}
            <small className="sub">{o.d}</small>
          </button>
        ))}
        <button className="btn block situ-op" onClick={onDelegar}>
          🧠 Que elijan los jugadores
          <small className="sub">Deciden ellos en la cancha. Con buenos líderes, eligen mejor.</small>
        </button>
      </div>
      <button className="btn small" onClick={onNunca}>No preguntarme más en este partido</button>
    </div>
  );
}

function TacticsLive({ live, side, onChange }: { live: LiveMatch; side: 'H' | 'A'; onChange: () => void }) {
  const t = live.side(side).tactics;
  const set = (p: Partial<typeof t>) => {
    live.setTactics(side, p);
    onChange();
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="label">Ataque</div>
      <Seg label="Ataque" value={t.ataque} onChange={(v) => set({ ataque: v })} options={[{ v: 'forwards', l: 'Forwards' }, { v: 'equilibrado', l: 'Mixto' }, { v: 'abrir', l: 'Abrir' }]} />
      <div className="label">Juego con el pie</div>
      <Seg label="Pie" value={t.pie} onChange={(v) => set({ pie: v })} options={[{ v: 'poco', l: 'Poco' }, { v: 'medio', l: 'Medio' }, { v: 'mucho', l: 'Mucho' }]} />
      <div className="label">Defensa</div>
      <Seg label="Defensa" value={t.defensa} onChange={(v) => set({ defensa: v })} options={[{ v: 'conservadora', l: 'Conserv.' }, { v: 'equilibrada', l: 'Normal' }, { v: 'agresiva', l: 'Agresiva' }]} />
      <details className="situ">
        <summary>Scrum, line, penales, rucks y mauls</summary>
        <Situaciones t={t} onChange={set} />
      </details>
    </div>
  );
}

/** Resultado de la fecha sin ver el partido (juego rápido o fecha libre). */
export function MatchLive({ report, onDone }: { report: RoundReport; onDone: () => void; quick?: boolean }) {
  const { g } = useGame();
  const f = report.userFixture;
  const r = f?.result;
  const others = report.fixtures.filter((x) => x !== f);
  return (
    <section className="stack">
      {f && r && (
        <>
          <div className="board">
            <div className="meta">
              {COMP_NAME[f.comp]}
              {isLeague(f.comp) ? ` · Fecha ${fechaTorneo(g, f)}` : ''}
            </div>
            <div className="team">
              <ClubJersey club={g.clubs[f.home]} size={44} />
              <b>{g.clubs[f.home].corto}</b>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div className="score">
                {r.ptsH} - {r.ptsA}
              </div>
              <span className="clock num">Final</span>
            </div>
            <div className="team">
              <ClubJersey club={g.clubs[f.away]} size={44} />
              <b>{g.clubs[f.away].corto}</b>
            </div>
          </div>
          <Seguir onClick={onDone} />
          <Summary g={g} f={f} />
        </>
      )}
      {!(f && r) && <Seguir onClick={onDone} />}
      <OtherResults g={g} fixtures={others} round={report.round} />
    </section>
  );
}

function cls(e: MatchEvent) {
  if (e.kind === 'try' || e.kind === 'drop') return 'big';
  if (e.kind === 'amarilla') return 'card-y';
  if (e.kind === 'roja') return 'card-r';
  if (e.kind === 'lesion') return 'inj';
  if (e.kind === 'tmo' || e.kind === 'line') return 'tmo';
  if (e.kind === 'entretiempo' || e.kind === 'final' || e.kind === 'inicio') return 'hdr';
  return '';
}

function StatsTable({ g, f, stats, extra }: { g: GameState; f: Fixture; stats: Record<'H' | 'A', SideStats>; extra: { tries: [number, number]; pos: number; am: [number, number] } }) {
  const { H, A } = stats;
  const rows: [string, number | string, number | string][] = [
    ['Tries', extra.tries[0], extra.tries[1]],
    ['Posesión', `${extra.pos}%`, `${100 - extra.pos}%`],
    ['Scrums ganados', H.scrumsG, A.scrumsG],
    ['Lines ganados', H.linesG, A.linesG],
    ...(H.robos === undefined ? [] : [['Pelotas robadas', H.robos, A.robos ?? 0] as [string, number, number]]),
    ['Quiebres', H.quiebres, A.quiebres],
    ['Tackles', H.tackles, A.tackles],
    ['Penales cometidos', H.penales, A.penales],
    ['Amarillas', extra.am[0], extra.am[1]],
    ['Rojas', H.rojas, A.rojas],
  ];
  return (
    <table className="stats">
      <thead>
        <tr>
          <th>{g.clubs[f.home].corto}</th>
          <th />
          <th>{g.clubs[f.away].corto}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([l, h, a]) => (
          <tr key={l}>
            <td className="num">{h}</td>
            <td className="l">{l}</td>
            <td className="num">{a}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Summary({ g, f }: { g: GameState; f: Fixture }) {
  const r = f.result!;
  const scorers = [...r.scorers].sort((a, b) => b.puntos - a.puntos);
  const line = (side: 'H' | 'A') =>
    scorers
      .filter((s) => s.side === side)
      .map((s) => {
        const p = g.players[s.playerId];
        const n = p ? p.apellido : 'Retirado';
        return s.tries ? `${n} (${s.tries} ${s.tries === 1 ? 'try' : 'tries'}${s.puntos - s.tries * 5 ? `, ${s.puntos - s.tries * 5} con el pie` : ''})` : `${n} (${s.puntos} con el pie)`;
      })
      .join(', ') || 'Sin puntos';
  const mvp = r.mvp ? g.players[r.mvp] : undefined;
  return (
    <div className="card stack">
      <h3>Resumen</h3>
      {r.definicion && <div className="notice">{r.definicion}</div>}
      {mvp && (
        <div className="mvp">
          <span className="mvp-star">★</span>
          <div>
            <div className="label">Figura del partido</div>
            <b>
              {mvp.nombre} {mvp.apellido}
            </b>{' '}
            <span className="small muted">({mvp.clubId ? g.clubs[mvp.clubId].corto : ''})</span>
            <div className="small">Elegida por {ELIGE_FIGURA}</div>
          </div>
        </div>
      )}
      <div className="grid2 small">
        <div>
          <div className="label">{g.clubs[f.home].nombre}</div>
          <div className="muted">{line('H')}</div>
        </div>
        <div>
          <div className="label">{g.clubs[f.away].nombre}</div>
          <div className="muted">{line('A')}</div>
        </div>
      </div>
      {r.lesionados.length > 0 && (
        <div className="small">
          <div className="label">🚑 Lesionados</div>
          {r.lesionados.map((l) => {
            const p = g.players[l.playerId];
            return p ? (
              <div key={l.playerId} className={p.clubId === g.userClubId ? undefined : 'muted'}>
                <b>{p.apellido}</b> ({p.clubId ? g.clubs[p.clubId].corto : 'sin club'}): {l.tipo ?? 'lesión'}, se pierde {l.semanas === 1 ? '1 fecha' : `${l.semanas} fechas`}
              </div>
            ) : null;
          })}
        </div>
      )}
      {r.events?.some((e) => e.kind === 'cambio' && e.pid) && (
        <div className="small">
          <div className="label">Cambios</div>
          {(['H', 'A'] as const).map((side) => {
            const cs = r.events!.filter((e) => e.kind === 'cambio' && e.pid && e.side === side);
            if (!cs.length) return null;
            return (
              <div key={side} className="muted">
                <b>{g.clubs[side === 'H' ? f.home : f.away].corto}:</b>{' '}
                {cs.map((e) => {
                  const inn = e.pid ? g.players[e.pid]?.apellido : '?';
                  const out = e.out ? g.players[e.out]?.apellido : '';
                  const why = e.text.includes('cansado') ? ' (cansado)' : e.text.includes('ayudante') ? ' (ayudante)' : e.text.includes('por lesión') ? ' (lesión)' : e.text.includes('por la amarilla') ? ' (amarilla)' : e.text.includes('por la roja') ? ' (roja)' : '';
                  return `${e.min}' ${out ? `${out} → ` : ''}${inn}${why}`;
                }).join(' · ')}
              </div>
            );
          })}
        </div>
      )}
      {r.stats ? (
        <StatsTable g={g} f={f} stats={r.stats} extra={{ tries: [r.triesH, r.triesA], pos: r.posesionH, am: [r.amarillasH, r.amarillasA] }} />
      ) : (
        <div className="small muted">
          Tries {r.triesH} - {r.triesA} · Posesión {r.posesionH}% - {100 - r.posesionH}%
        </div>
      )}
    </div>
  );
}

function OtherResults({ g, fixtures, round }: { g: GameState; fixtures: Fixture[]; round: number }) {
  if (!fixtures.length) return null;
  const groups = new Map<string, Fixture[]>();
  for (const f of fixtures) {
    const k = COMP_NAME[f.comp];
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  return (
    <div className="card stack">
      <h3>Resultados de la fecha {round}</h3>
      {[...groups.entries()].map(([k, fs]) => (
        <div key={k}>
          <div className="label" style={{ marginBottom: 4 }}>{k}</div>
          <ResultList g={g} fixtures={fs} />
        </div>
      ))}
    </div>
  );
}

export function ResultList({ g, fixtures, onOpen }: { g: GameState; fixtures: Fixture[]; onOpen?: (f: Fixture) => void }) {
  return (
    <div className="list">
      {fixtures.map((f) => {
        const r = f.result;
        const mine = f.home === g.userClubId || f.away === g.userClubId;
        const h = g.clubs[f.home];
        const a = g.clubs[f.away];
        return (
          <button key={f.id} className="li" style={{ cursor: onOpen && r ? 'pointer' : 'default', fontWeight: mine ? 700 : 400 }} onClick={() => r && onOpen?.(f)}>
            <ClubJersey club={h} size={26} />
            <span className="grow name" style={{ textAlign: 'right' }}>{h.nombre}</span>
            <span className="num" style={{ minWidth: 64, textAlign: 'center', fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 700 }}>
              {r ? `${r.ptsH} - ${r.ptsA}` : 'vs'}
            </span>
            <span className="grow name">{a.nombre}</span>
            <ClubJersey club={a} size={26} />
          </button>
        );
      })}
    </div>
  );
}

/** Consejos del ayudante de campo en el entretiempo. */
function AssistantTips({ live, side }: { live: LiveMatch; side: 'H' | 'A' }) {
  const me = live.side(side);
  const op = live.side(side === 'H' ? 'A' : 'H');
  const nivel = me.club.staff?.ayudante ?? 0;
  if (!nivel) return <p className="small muted" style={{ margin: 0 }}>💬 Si contratás un ayudante de campo (en Empleados), en el entretiempo te da consejos.</p>;
  const tips: string[] = [];
  const diff = me.pts - op.pts;
  if (me.stats.scrumsP >= 2 && op.ratings.scrum > me.ratings.scrum) tips.push('Nos están ganando el scrum. Meté pilares frescos o jugá más con los backs (ataque: Abrir).');
  if (me.stats.linesP >= 2) tips.push('Estamos perdiendo lines. Si te dan un penal, mejor patear a los palos que al line.');
  if (me.stats.penales >= 4) tips.push('Hacemos muchos penales. Bajá la defensa a Normal o Conservadora.');
  const fundidos = me.xv.filter((p) => p && (live.energia.get(p.id) ?? 100) < 62).map((p) => p!.apellido);
  if (fundidos.length) tips.push(`Están cansados: ${fundidos.slice(0, 3).join(', ')}. Pensá en cambiarlos.`);
  if (diff <= -10) tips.push('Vamos abajo por mucho: hay que arriesgar, atacá abriendo la pelota y con poco pie.');
  else if (diff >= 10) tips.push('Vamos bien arriba: cuidá la ventaja con defensa conservadora y jugando con el pie.');
  if (op.ratings.B > me.ratings.B + 3) tips.push('Sus backs son más rápidos que los nuestros: juguemos cerrado con los forwards.');
  if (!tips.length) tips.push('El partido está parejo. Si ves alguno cansado, cambialo para el último cuarto, que es donde se define.');
  return (
    <div className="tips">
      <div className="label">💬 Tu ayudante de campo</div>
      {tips.slice(0, Math.round(nivel) + 1).map((t) => (
        <p key={t} className="small" style={{ margin: '2px 0' }}>
          • {t}
        </p>
      ))}
    </div>
  );
}

/** Charla en el vestuario: una antes del partido y otra en el entretiempo. */
function TalkPicker({ live, side, when, onChange }: { live: LiveMatch; side: 'H' | 'A'; when: 'previa' | 'entretiempo'; onChange: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const dada = live.side(side).charlas[when];
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="label">🗣️ Charla en el vestuario</div>
      <div className="grid3">
        {(['tranquila', 'arenga', 'exigir'] as Charla[]).map((c) => (
          <button
            key={c}
            className={`btn ${dada === c ? 'primary' : ''}`}
            disabled={!!dada}
            aria-pressed={dada === c}
            onClick={() => {
              setMsg(live.talk(side, c));
              onChange();
            }}
          >
            {CHARLA_LABEL[c]}
          </button>
        ))}
      </div>
      <p className="small" style={{ margin: 0 }}>{dada ? <b>{msg ?? 'Ya hablaste con el plantel.'}</b> : <span className="muted">Tranquilos: {CHARLA_DESC.tranquila} Arengar: {CHARLA_DESC.arenga} Exigir: {CHARLA_DESC.exigir}</span>}</p>
    </div>
  );
}

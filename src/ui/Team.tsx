import { captainOf } from '../engine/extras';
import { useEffect, useState } from 'react';
import { useGame } from './App';
import { iconoVida, textoVida } from '../engine/vida';
import { BENCH_SHIRT, POS_LABEL, POS_ORDER, SHIRT_LABEL, bancoEfectivo, bestXV, desglose, encajeTipo, puestoDe, isAvailable, motivosTexto, overall, posText, puedeSerTitular, slotRating } from '../engine/players';
import { Ovr, Seg, Sheet, Stars, ovrColor, toStars } from './common';
import type { Ataque, Defensa, JuegoPie, Player, JugadaLine, JugadaScrum, JugadaSalida } from '../engine/types';

// Dónde se para cada camiseta en la cancha (centro de la tarjeta, en % del ancho y alto).
const SPOTS: [number, number][] = [
  [17, 5], [50, 5], [83, 5],
  [33, 15], [67, 15],
  [17, 26], [83, 26], [50, 29],
  [38, 41],
  [56, 52],
  [17, 68], [64, 63], [74, 75], [83, 88],
  [38, 93],
];

export function TeamScreen() {
  const { g, refresh, toast, sub } = useGame();
  useEffect(() => {
    if (sub === 'tactica') document.getElementById('tactica')?.scrollIntoView({ block: 'start' });
  }, [sub]);
  const club = g.clubs[g.userClubId];
  const [slot, setSlot] = useState<number | null>(null);
  // Cambio rápido: tocás uno (titular, suplente del banco o del resto) y después el otro.
  const [sel, setSel] = useState<{ slot?: number; banco?: number; bench?: string } | null>(null);
  const players = club.xv.map((id) => (id ? g.players[id] : null));
  const inXV = new Set(club.xv.filter(Boolean) as string[]);
  const banco = bancoEfectivo(club, g.players, club.xv);
  const enBanco = new Set(banco.map((l) => l.id).filter(Boolean) as string[]);
  const bench = club.plantel.map((id) => g.players[id]).filter((p) => !inXV.has(p.id) && !enBanco.has(p.id));
  bench.sort((a, b) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || overall(b) - overall(a));
  const ape = (id: string | null | undefined) => (id ? g.players[id].apellido : 'nadie');

  const putInSlot = (i: number, id: string) => {
    const xv = [...club.xv];
    const prev = xv.indexOf(id);
    if (prev >= 0) xv[prev] = xv[i];
    xv[i] = id;
    club.xv = xv;
  };
  /** Pone a alguien (o a nadie) en el lugar k del banco. Desde que tocás el banco, queda como vos lo ves. */
  const putInBanco = (k: number, id: string | null) => {
    const b = banco.map((l) => l.id);
    b[k] = id;
    club.banco = b;
  };
  const lesionado = (id: string | null | undefined) => {
    if (!id) return false;
    const p = g.players[id];
    if (p.lesion > 0) toast(`${p.apellido} está lesionado`);
    else if (p.en7) toast(`${p.apellido} está con los Pumas 7 en ${p.en7}`);
    else if (p.ausente) toast(`${p.apellido} no está. ${textoVida(p)}`);
    return !isAvailable(p);
  };
  /** Para arrancar en el XV: además tiene que llegar a horario. */
  const noArranca = (id: string) => {
    if (club.alBanco?.id === id) {
      toast(`${g.players[id].apellido} está castigado: el próximo partido va al banco`);
      return true;
    }
    if (lesionado(id)) return true;
    const p = g.players[id];
    if (p.llegaTarde) toast(`${p.apellido} llega para el segundo tiempo: va al banco`);
    return !!p.llegaTarde;
  };
  const done = (msg: string) => {
    toast(msg);
    setSel(null);
    refresh();
  };
  /** Un titular y un suplente del banco cambian de lugar. */
  const swapXVBanco = (i: number, k: number) => {
    const sid = banco[k].id;
    if (!sid) return done('Ese lugar del banco está vacío');
    if (noArranca(sid)) return;
    const tit = club.xv[i];
    putInBanco(k, tit);
    putInSlot(i, sid);
    done(`Entra ${ape(sid)} en la ${i + 1}${tit ? ` y ${ape(tit)} pasa al banco con la ${16 + k}` : ''}`);
  };
  const tapSlot = (i: number) => {
    if (!sel) return setSel({ slot: i });
    if (sel.slot === i) return setSel(null);
    // Dos titulares: intercambian los puestos.
    if (sel.slot !== undefined) {
      const xv = [...club.xv];
      const a = xv[sel.slot];
      const b = xv[i];
      xv[sel.slot] = b;
      xv[i] = a;
      club.xv = xv;
      const na = a ? g.players[a].apellido : null;
      const nb = b ? g.players[b].apellido : null;
      return done(na && nb ? `${na} pasa a la ${i + 1} y ${nb} a la ${sel.slot + 1}` : `${na ?? nb} pasa a la ${na ? i + 1 : sel.slot + 1}`);
    }
    if (sel.banco !== undefined) return swapXVBanco(i, sel.banco);
    if (sel.bench) {
      if (noArranca(sel.bench)) return;
      const out = ape(club.xv[i]);
      putInSlot(i, sel.bench);
      return done(`Entra ${ape(sel.bench)} por ${out}`);
    }
    setSel(null);
  };
  const tapBanco = (k: number) => {
    if (!sel) return setSel({ banco: k });
    if (sel.banco === k) return setSel(null);
    if (sel.slot !== undefined) return swapXVBanco(sel.slot, k);
    // Dos del banco: cambian de número.
    if (sel.banco !== undefined) {
      const b = banco.map((l) => l.id);
      [b[k], b[sel.banco]] = [b[sel.banco], b[k]];
      club.banco = b;
      return done(`${ape(b[sel.banco])} pasa a la ${16 + sel.banco} y ${ape(b[k])} a la ${16 + k}`);
    }
    if (sel.bench) {
      if (lesionado(sel.bench)) return;
      const out = banco[k].id;
      putInBanco(k, sel.bench);
      return done(`${ape(sel.bench)} va al banco con la ${16 + k}${out ? ` en lugar de ${ape(out)}` : ''}`);
    }
    setSel(null);
  };
  const tapBench = (id: string) => {
    if (sel?.slot !== undefined) {
      if (noArranca(id)) return;
      const out = ape(club.xv[sel.slot]);
      putInSlot(sel.slot, id);
      return done(`Entra ${ape(id)} por ${out}`);
    }
    if (sel?.banco !== undefined) {
      if (lesionado(id)) return;
      const k = sel.banco;
      const out = banco[k].id;
      putInBanco(k, id);
      return done(`${ape(id)} va al banco con la ${16 + k}${out ? ` en lugar de ${ape(out)}` : ''}`);
    }
    setSel(sel?.bench === id ? null : { bench: id });
  };
  const bancoAyudante = () => {
    club.banco = undefined;
    done('El ayudante armó el banco con los mejores que quedan');
  };

  const fwd = avg(players.slice(0, 8).map((p, i) => (p ? slotRating(p, i) : 0)));
  const bks = avg(players.slice(8).map((p, i) => (p ? slotRating(p, i + 8) : 0)));
  const kicker = players.reduce<Player | null>((b, p) => (p && (!b || p.attrs.precision > b.attrs.precision) ? p : b), null);
  const problems = players.filter((p, i) => !p || !puedeSerTitular(p) || encajeTipo(p, i) === 'fuera').length;

  const t = club.tactica;
  const setT = (patch: Partial<typeof t>) => {
    club.tactica = { ...t, ...patch };
    refresh();
  };

  const mejorXV = () => {
    club.xv = bestXV(club, g.players);
    setSel(null);
    refresh();
    toast('El ayudante armó el mejor XV disponible');
  };

  return (
    <>
      <h2>El XV</h2>
      <button className="btn block mejorxv" onClick={mejorXV}>
        🧠 Que el ayudante ponga el mejor XV
      </button>
      <p className="small muted" style={{ margin: 0 }}>
        Tocá un jugador y después otro titular para que cambien de puesto, o un suplente para que entre. El banco (16 a 23) lo elegís vos: tocá un lugar del banco y después a quien querés poner. La 1 es para un pilar izquierdo y la 3 para uno derecho (algunos juegan de los dos lados); como empujan en cada scrum, se cansan más que el resto. El número es cuánto rinde hoy en ese puesto: fresco y en su puesto, es su media. Si baja, al lado dice por qué: 🔋 cansado, 😟 moral baja, ↔ fuera de su puesto. La barrita es su energía.
      </p>
      {sel && (
        <div className="swapbar" role="status">
          <span>
            {sel.slot !== undefined && players[sel.slot] && <Rinde p={players[sel.slot]!} slot={sel.slot} />}
            {sel.slot !== undefined
              ? `${players[sel.slot] ? '' : `Elegiste la camiseta ${sel.slot + 1}. `}Tocá otro titular para cambiarlos de puesto, o un suplente para que entre.`
              : sel.banco !== undefined
                ? `Elegiste la ${16 + sel.banco} del banco (${ape(banco[sel.banco].id)}). Tocá un jugador del resto del plantel para ponerlo, otro del banco para cambiarles el número, o una camiseta del XV para que entre de titular.`
                : `Elegiste a ${g.players[sel.bench!].apellido}. Ahora tocá la camiseta del XV o el lugar del banco donde va.`}
          </span>
          {sel.slot !== undefined && (
            <button className="btn small" onClick={() => { setSlot(sel.slot!); setSel(null); }}>
              Ver lista
            </button>
          )}
          <button className="btn small" onClick={() => setSel(null)}>
            Cancelar
          </button>
        </div>
      )}
      <div className="pitch pitch-cards">
        <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <g stroke="#fff" strokeWidth="0.5" vectorEffect="non-scaling-stroke" fill="none">
            <line x1="0" y1="35" x2="100" y2="35" vectorEffect="non-scaling-stroke" />
            <line x1="0" y1="72" x2="100" y2="72" vectorEffect="non-scaling-stroke" opacity="0.8" />
            <line x1="8" y1="0" x2="8" y2="100" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" opacity="0.7" />
            <line x1="92" y1="0" x2="92" y2="100" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" opacity="0.7" />
            <line x1="25" y1="0" x2="25" y2="100" strokeDasharray="1.5 4" vectorEffect="non-scaling-stroke" opacity="0.5" />
            <line x1="75" y1="0" x2="75" y2="100" strokeDasharray="1.5 4" vectorEffect="non-scaling-stroke" opacity="0.5" />
            <line x1="0" y1="54" x2="100" y2="54" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" opacity="0.6" />
          </g>
        </svg>
        <span className="mark" style={{ top: '35%', left: '1%' }}>22</span>
        <span className="mark" style={{ top: '35%', right: '1%' }}>22</span>
        {SPOTS.map(([x, y], i) => {
          const p = players[i];
          const r = p ? Math.round(slotRating(p, i)) : 0;
          const d = p ? desglose(p, i) : null;
          const baja = d ? `${d.puesto < 0 ? '↔' : ''}${d.cansancio < 0 ? '🔋' : ''}${d.moral < 0 ? '😟' : ''}` : '';
          const warn = !p || !puedeSerTitular(p) || encajeTipo(p, i) === 'fuera';
          return (
            <button key={i} className={`slot ${warn ? 'warn' : ''} ${sel?.slot === i ? 'picked' : ''} ${sel?.bench || sel?.banco !== undefined ? 'target' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} onClick={() => tapSlot(i)} aria-label={`Camiseta ${i + 1}, ${SHIRT_LABEL[i]}: ${p ? `${p.apellido}, rinde ${r}${motivosTexto(p, i) ? ` (${motivosTexto(p, i)})` : ''}` : 'vacía'}`}>
              {d && baja && d.hoy < d.media && <span className="pc-baja num" aria-hidden="true">{baja} −{d.media - d.hoy}</span>}
              <span className="pc-top">
                <span className="pc-n num">{i + 1}</span>
                <span className="pc-name">
                  <span className="sn">{p ? `${p.en7 ? '✈️' : iconoVida(p) ? iconoVida(p) : p.estrella ? '⭐' : ''}${p.apellido}` : 'Vacío'}</span>
                  {p && <span className="sr num" style={{ color: r >= 80 ? '#5dff8f' : r >= 72 ? '#b6f25a' : r >= 65 ? '#ffe14d' : '#ff8a6b' }}>{Math.round(r)}</span>}
                </span>
              </span>
              <span className="pc-bot">
              <span className="pc-stars">{p ? <Stars n={toStars(r)} /> : null}</span>
              <span className="pc-bars" title={p ? `Energía ${p.energia}%` : undefined}>
                {[0, 1, 2, 3, 4].map((k) => {
                  const on = p ? p.energia > k * 20 + 5 : false;
                  const col = !p ? '' : p.energia >= 70 ? 'g' : p.energia >= 45 ? 'y' : 'r';
                  return <span key={k} className={`seg5 ${on ? col : ''}`} />;
                })}
              </span>
              </span>
            </button>
          );
        })}
      </div>
      <button className="btn block mejorxv" onClick={mejorXV}>
        🧠 Que el ayudante ponga el mejor XV
      </button>
      <section className="card" style={{ padding: '0 10px 8px' }}>
        <h3>Banco de suplentes (16 a 23)</h3>
        <p className="small muted" style={{ margin: '0 0 6px' }}>
          {club.banco
            ? 'Este es tu banco. Si alguno se lesiona o se va, el ayudante pone a otro en ese lugar (dice "ayudante").'
            : 'Por ahora lo armó el ayudante. Tocá un lugar y después a quien quieras poner: desde ahí el banco queda como vos lo armes.'}
        </p>
        <table className="sq">
          <thead>
            <tr>
              <th>Nº</th>
              <th className="l">Jugador</th>
              <th>Nivel</th>
              <th>EF</th>
              <th>ME</th>
            </tr>
          </thead>
          <tbody>
            {banco.map((l, k) => {
              const p = l.id ? g.players[l.id] : null;
              const ref = SHIRT_LABEL[BENCH_SHIRT[k]];
              const o = p ? overall(p) : 0;
              const fit = p ? encajeTipo(p, sel?.slot ?? BENCH_SHIRT[k]) : null;
              return (
                <tr key={k} className={`pl ${sel?.banco === k ? 'picked' : ''} ${sel && sel.banco === undefined ? 'target' : ''}`} onClick={() => tapBanco(k)}>
                  <td>
                    <span className="dor num tit">{16 + k}</span>
                  </td>
                  <td className="nm">
                    <b>
                      {p ? `${p.estrella ? '⭐ ' : ''}${p.apellido}${p.llegaTarde ? ` ${iconoVida(p)} 2.º tiempo` : ''}` : 'Vacío'}
                      {club.banco && l.auto && p && <span className="muted" style={{ fontWeight: 400 }}> · ayudante</span>}
                    </b>
                    <small>
                      {p
                        ? `${puestoDe(p)}${p.pos2.length ? ' / ' + p.pos2.map((x) => POS_LABEL[x]).join(' / ') : ''}${fit === 'fuera' && sel?.slot === undefined ? ` · el ${16 + k} suele ser ${ref}` : ''}`
                        : `Suele ser ${ref}`}
                    </small>
                  </td>
                  <td>{p && <Stars n={toStars(o)} />}</td>
                  <td>{p && <span className="cell-num lcd num">{p.energia}</span>}</td>
                  <td>{p && <span className="cell-num lcd num" style={{ color: ovrColor(o) }}>{o}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {club.banco && (
          <button className="btn block small" style={{ marginTop: 6 }} onClick={bancoAyudante}>
            🧠 Que el ayudante arme el banco
          </button>
        )}
      </section>
      <section className="card" style={{ padding: '0 10px 8px' }}>
        <h3>Resto del plantel</h3>
        <table className="sq">
          <thead>
            <tr>
              <th>Nº</th>
              <th className="l">Jugador</th>
              <th>Nivel</th>
              <th>EF</th>
              <th>ME</th>
            </tr>
          </thead>
          <tbody>
            {bench.map((p) => {
              const o = overall(p);
              const fit = sel?.slot !== undefined ? encajeTipo(p, sel.slot) : null;
              const r = sel?.slot !== undefined ? Math.round(slotRating(p, sel.slot)) : null;
              return (
                <tr key={p.id} className={`pl ${sel?.bench === p.id ? 'picked' : ''}`} onClick={() => tapBench(p.id)} style={{ opacity: !isAvailable(p) ? 0.5 : 1 }}>
                  <td>
                    <span className="dor num">–</span>
                  </td>
                  <td className="nm">
                    <b>
                      {p.estrella ? '⭐ ' : ''}
                      {p.apellido}
                      {p.lesion > 0 && <span style={{ color: 'var(--loss)' }}> ✚{p.lesion}</span>}
                      {p.en7 && ' ✈️'}
                      {iconoVida(p) && ` ${iconoVida(p)}`}
                    </b>
                    <small>
                      {fit ? (fit === 'natural' ? '✓ Su puesto' : fit === 'secundario' ? '✓ Puesto secundario' : 'Fuera de puesto') + ` · rinde ${r}${motivosTexto(p, sel!.slot!) ? ` (${motivosTexto(p, sel!.slot!)})` : ''}` : `${puestoDe(p)}${p.pos2.length ? ' / ' + p.pos2.map((x) => POS_LABEL[x]).join(' / ') : ''}`}
                    </small>
                  </td>
                  <td>
                    <Stars n={toStars(o)} />
                  </td>
                  <td>
                    <span className="cell-num lcd num">{p.energia}</span>
                  </td>
                  <td>
                    <span className="cell-num lcd num" style={{ color: ovrColor(o) }}>{o}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      {problems > 0 && <div className="notice">Hay {problems} {problems === 1 ? 'jugador' : 'jugadores'} fuera de sus puestos, lesionados, con los Pumas 7 o lugares vacíos (en rojo). Jugar en un puesto secundario casi no resta.</div>}
      <section className="card">
        <h3>Fuerza del equipo</h3>
        <div className="row" style={{ justifyContent: 'space-around', textAlign: 'center' }}>
          <div>
            <div className="label">Forwards</div>
            <Ovr v={fwd} />
          </div>
          <div>
            <div className="label">Backs</div>
            <Ovr v={bks} />
          </div>
          <div>
            <div className="label">Pateador</div>
            <Ovr v={kicker?.attrs.precision ?? 0} />
            <div className="small muted">{kicker?.apellido}</div>
          </div>
        </div>
      </section>
      <CaptainCard />
      <section className="card stack" id="tactica">
        <h3>Táctica</h3>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Ataque</div>
          <Seg<Ataque>
            label="Ataque"
            value={t.ataque}
            onChange={(v) => setT({ ataque: v })}
            options={[
              { v: 'forwards', l: 'Forwards' },
              { v: 'equilibrado', l: 'Equilibrado' },
              { v: 'abrir', l: 'Abrir la pelota' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {t.ataque === 'forwards' ? 'Juego cerrado con maul y pick and go. Rinde si tus forwards son fuertes y saca más penales.' : t.ataque === 'abrir' ? 'Mover la pelota hacia los backs. Más tries si tus backs son rápidos, pero menos penales.' : 'Mezcla de las dos cosas.'}
          </p>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Juego con el pie</div>
          <Seg<JuegoPie>
            label="Juego con el pie"
            value={t.pie}
            onChange={(v) => setT({ pie: v })}
            options={[
              { v: 'poco', l: 'Poco' },
              { v: 'medio', l: 'Medio' },
              { v: 'mucho', l: 'Mucho' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {t.pie === 'mucho' ? 'Ganar territorio y vivir de los penales y los drops. Ideal con un buen pateador.' : t.pie === 'poco' ? 'Retener la pelota y buscar el try. Menos penales a los palos.' : 'Patear cuando conviene.'}
          </p>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Defensa</div>
          <Seg<Defensa>
            label="Defensa"
            value={t.defensa}
            onChange={(v) => setT({ defensa: v })}
            options={[
              { v: 'conservadora', l: 'Conservadora' },
              { v: 'equilibrada', l: 'Equilibrada' },
              { v: 'agresiva', l: 'Agresiva' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {t.defensa === 'agresiva' ? 'Subir rápido a tacklear: concedés menos tries pero más penales y amarillas.' : t.defensa === 'conservadora' ? 'Línea ordenada y sin riesgos: pocas faltas, pero te pueden quebrar más.' : 'Ni mucho ni poco.'}
          </p>
        </div>
      </section>
      <section className="card stack" id="jugadas">
        <h3>Jugadas preparadas</h3>
        <p className="small muted" style={{ margin: 0 }}>Lo que ensayás en la semana para las formaciones. En el relato del partido vas a ver cuándo sale cada una.</p>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Line</div>
          <Seg<JugadaLine>
            label="Line"
            value={t.line ?? 'medio'}
            onChange={(v) => setT({ line: v })}
            options={[
              { v: 'corto', l: 'Corto' },
              { v: 'medio', l: 'Al medio' },
              { v: 'fondo', l: 'Al fondo' },
              { v: 'maul', l: 'Maul' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {(t.line ?? 'medio') === 'corto' ? 'Tirarla al primer saltador: casi nunca la perdés, pero sale una pelota menos peligrosa.' : t.line === 'fondo' ? 'Tirarla al último para que ataquen los backs: más tries, pero la podés perder más seguido.' : t.line === 'maul' ? 'Agarrarla y armar el maul: muchos más tries de maul, sobre todo cerca del ingoal.' : 'Lo de siempre: ni muy seguro ni muy arriesgado.'}
          </p>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Scrum</div>
          <Seg<JugadaScrum>
            label="Scrum"
            value={t.scrum ?? 'normal'}
            onChange={(v) => setT({ scrum: v })}
            options={[
              { v: 'normal', l: 'Normal' },
              { v: 'empujar', l: 'Empujar' },
              { v: 'rapida', l: 'Rápida' },
              { v: 'octavo', l: 'Jugada del 8' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {t.scrum === 'empujar' ? 'Empujar para sacar penales. Rinde si tu scrum es más fuerte; si no, te dan vuelta.' : t.scrum === 'rapida' ? 'Sacar la pelota rápido para los backs: más tries abiertos, pero el scrum queda más flojo.' : t.scrum === 'octavo' ? 'El 8 levanta y arranca: más tries de los forwards cerca del ingoal.' : 'Ganar la pelota y jugar.'}
          </p>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="label">Salida</div>
          <Seg<JugadaSalida>
            label="Salida"
            value={t.salida ?? 'larga'}
            onChange={(v) => setT({ salida: v })}
            options={[
              { v: 'larga', l: 'Larga' },
              { v: 'alta', l: 'Alta' },
              { v: 'corta', l: 'Corta' },
            ]}
          />
          <p className="small muted" style={{ margin: 0 }}>
            {t.salida === 'corta' ? 'Patada corta para recuperarla: tenés más la pelota, pero si sale mal te agarran mal parado.' : t.salida === 'alta' ? 'Patada alta para pelearla en el aire: conviene si tus saltadores son mejores.' : 'Patear lejos y defender: lo más seguro.'}
          </p>
        </div>
      </section>
      {slot !== null && (
        <PickPlayer
          slot={slot}
          onClose={() => setSlot(null)}
          onPick={(id) => {
            const xv = [...club.xv];
            const out = xv[slot] ? g.players[xv[slot]!].apellido : 'nadie';
            xv[slot] = id;
            club.xv = xv;
            setSlot(null);
            toast(`Entra ${g.players[id].apellido} por ${out}`);
            refresh();
          }}
        />
      )}
    </>
  );
}

/** "Media 86. Hoy rinde 83: −3 por cansancio." */
function Rinde({ p, slot }: { p: Player; slot: number }) {
  const d = desglose(p, slot);
  const m = motivosTexto(p, slot);
  return (
    <b style={{ display: 'block' }}>
      {p.apellido}: media {d.media}. {m ? `Hoy rinde ${d.hoy}: ${m}.` : 'Hoy rinde todo lo que vale.'}
    </b>
  );
}

function avg(a: number[]) {
  return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}

function PickPlayer({ slot, onClose, onPick }: { slot: number; onClose: () => void; onPick: (id: string) => void }) {
  const { g } = useGame();
  const club = g.clubs[g.userClubId];
  const list = club.plantel
    .map((id) => g.players[id])
    // Solo los que no están en cancha: suplentes y resto del plantel.
    .filter((p) => !club.xv.includes(p.id) && club.alBanco?.id !== p.id)
    .map((p) => ({ p, r: slotRating(p, slot) }))
    .sort((a, b) => (puedeSerTitular(a.p) ? 0 : 1) - (puedeSerTitular(b.p) ? 0 : 1) || b.r - a.r);
  return (
    <Sheet title={`Camiseta ${slot + 1} · ${SHIRT_LABEL[slot]}`} onClose={onClose}>
      <p className="small muted" style={{ margin: 0 }}>
        Solo jugadores que no están en cancha, ordenados por cuánto rinden en este puesto.
      </p>
      <div className="card" style={{ padding: '4px 12px' }}>
        <div className="list">
          {list.map(({ p, r }) => (
            <button key={p.id} className="li" disabled={!puedeSerTitular(p)} style={{ opacity: !puedeSerTitular(p) ? 0.5 : 1 }} onClick={() => onPick(p.id)}>
              <span className="ovr num" style={{ background: ovrColor(r) }}>
                {Math.round(r)}
              </span>
              <div className="grow">
                <div className="name">
                  {p.nombre} {p.apellido}
                </div>
                <div className="small muted">
                  {encajeTipo(p, slot) === 'natural' ? '✓ Su puesto' : encajeTipo(p, slot) === 'secundario' ? '✓ Puesto secundario' : posText(p)} · Media {overall(p)}{motivosTexto(p, slot) ? ` (${motivosTexto(p, slot)})` : ''} · Energía {p.energia}%
                  {p.lesion > 0 ? ' · Lesionado' : p.en7 ? ' · ✈️ Pumas 7' : iconoVida(p) ? ` · ${iconoVida(p)} ${textoVida(p)}` : ''}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/** Elegir capitán: suma liderazgo mientras está en cancha. */
function CaptainCard() {
  const { g, refresh } = useGame();
  const club = g.clubs[g.userClubId];
  const actual = captainOf(club, g.players);
  const xv = club.xv.filter((id): id is string => !!id && !!g.players[id]).map((id) => g.players[id]);
  xv.sort((a, b) => b.attrs.liderazgo - a.attrs.liderazgo);
  const pick = (id: string | null) => {
    club.capitan = id;
    refresh();
  };
  return (
    <section className="card stack">
      <h3>Capitán</h3>
      <p className="small muted" style={{ margin: 0 }}>
        Con el capitán en cancha el equipo juega más ordenado (pesa su liderazgo) y las charlas le llegan mejor al plantel.
        {!club.capitan && ' Ahora lo elige el cuerpo técnico: el de más liderazgo del XV.'}
      </p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        <button className="chip" aria-pressed={!club.capitan} onClick={() => pick(null)}>
          Automático
        </button>
        {xv.slice(0, 7).map((p) => (
          <button key={p.id} className="chip" aria-pressed={club.capitan === p.id} onClick={() => pick(p.id)}>
            {actual === p.id ? '©️ ' : ''}
            {p.apellido} <span className="num">{p.attrs.liderazgo}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

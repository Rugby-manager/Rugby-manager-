import { useState } from 'react';
import { useGame } from './App';
import { Sheet, Stars } from './common';
import { nombreStaff, staffEstrellas } from '../engine/club';
import { MAX_PATEADORES, PUNTOS_PATEO, TECHO_PATEO, elegirPateador, nivelPatada, pateadores, puedeEnseniar, subioPatada } from '../engine/pateo';
import { puestoDe } from '../engine/players';
import type { Player } from '../engine/types';

const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Datos({ p }: { p: Player }) {
  return (
    <small>
      {puestoDe(p)} · {p.edad} años · Precisión {p.attrs.precision} · Potencia {p.attrs.potencia}
    </small>
  );
}

/** Los tres jugadores que trabajan con el entrenador de patadas. */
export function PateadoresBox({ onChange, sinNombre }: { onChange: () => void; sinNombre?: boolean }) {
  const { g, go, toast } = useGame();
  const [abierto, setAbierto] = useState(false);
  const c = g.clubs[g.userClubId];
  const e = staffEstrellas(c, 'pateo');
  if (!e)
    return (
      <div className="stack" style={{ gap: 6 }}>
        <p className="small muted" style={{ margin: 0 }}>No tenés. Si contratás uno, elegís a {MAX_PATEADORES} jugadores y les sube la patada, aparte de lo que entrena cada uno.</p>
        <button className="btn small" onClick={() => go('club', 'empleados')}>Buscar un entrenador de patadas</button>
      </div>
    );
  const ids = pateadores(c);
  const estado = (p: Player) => {
    if (!puedeEnseniar(e, p)) return 'Ya no le puede enseñar más';
    if (p.lesion > 0) return 'Lesionado: no entrena';
    if (p.en7 || p.ausente) return 'No está: no entrena';
    const s = subioPatada(p);
    return s ? `${signo(s)} en la temporada` : 'Trabajando';
  };
  const tocar = (id: string) => {
    try {
      elegirPateador(c, id);
      onChange();
    } catch (err) {
      toast((err as Error).message);
    }
  };
  const lista = c.plantel.map((id) => g.players[id]).filter(Boolean).sort((a, b) => nivelPatada(b) - nivelPatada(a));
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="small">
        {!sinNombre && <><b>{nombreStaff(c, 'pateo')}</b> <Stars n={e} /> </>}Cada elegido gana unos {String(PUNTOS_PATEO[e]).replace('.', ',')} puntos de patada por temporada (los pibes, más; los veteranos, menos). Con {e} {e === 1 ? 'estrella' : 'estrellas'} enseña hasta {TECHO_PATEO[e]}.
      </div>
      {ids.map((id) => {
        const p = g.players[id];
        return (
          <div key={id} className="plancard">
            <span className="pc-dor num">{nivelPatada(p)}</span>
            <span className="pc-main">
              <b>{p.nombre} {p.apellido}</b>
              <Datos p={p} />
            </span>
            <span className="pc-side"><span className="small">{estado(p)}</span></span>
          </div>
        );
      })}
      {ids.length < MAX_PATEADORES && (
        <div className="notice">{ids.length ? `Te ${MAX_PATEADORES - ids.length === 1 ? 'queda 1 lugar' : `quedan ${MAX_PATEADORES - ids.length} lugares`}.` : `Todavía no elegiste a nadie: tenés ${MAX_PATEADORES} lugares.`}</div>
      )}
      <button className={`btn small ${ids.length < MAX_PATEADORES ? 'primary' : ''}`} onClick={() => setAbierto(true)}>
        {ids.length ? 'Cambiar jugadores' : `Elegir ${MAX_PATEADORES} jugadores`}
      </button>
      {abierto && (
        <Sheet title={`Entrenador de patadas: ${ids.length} de ${MAX_PATEADORES}`} onClose={() => setAbierto(false)}>
          <div className="stack">
            <p className="small" style={{ margin: 0, color: 'var(--on-bg)' }}>Tocá a un jugador para sumarlo o sacarlo. El número negro es su patada de hoy. Si la semana es de descanso, no trabajan.</p>
            <div className="plangrid" style={{ maxHeight: 'none' }}>
              {lista.map((p) => {
                const on = ids.includes(p.id);
                return (
                  <button key={p.id} className={`plancard ${on ? 'propio' : ''}`} aria-pressed={on} onClick={() => tocar(p.id)} style={on ? { background: '#fff3b0' } : undefined}>
                    <span className="pc-dor num">{nivelPatada(p)}</span>
                    <span className="pc-main">
                      <b>{p.nombre} {p.apellido}</b>
                      <Datos p={p} />
                    </span>
                    <span className="pc-side"><span className="small">{on ? '✅ Elegido' : puedeEnseniar(e, p) ? 'Elegir' : 'Ya patea mejor'}</span></span>
                  </button>
                );
              })}
            </div>
            <button className="btn primary" onClick={() => setAbierto(false)}>Listo</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

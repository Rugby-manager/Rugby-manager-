import { APP_VERSION } from '../version';
import logo from './logo.svg?inline';
import { useEffect, useMemo, useState } from 'react';
import { createGame, DIV_NAME, DIVS, TODOS_LOS_CLUBES as CLUB_SEEDS } from '../engine/game';
import { firstOffers } from '../engine/career';
import type { DivId, GameState } from '../engine/types';
import { AYUDAS, type AyudaInicial } from '../engine/ayuda';
import { ElegirLeyenda } from './Leyendas';
import { deleteGame, listSaves, loadGame, newSaveId, parseBackup, saveGame, storageOk, type SaveMeta } from '../store/saves';
import { teamAverage } from '../engine/players';
import { CloudBadge, Jersey, Ovr } from './common';
import { IcoPelota } from './icons';
import { VerPlantel } from './VerPlantel';
import { CampoNombre, limpiarNombre } from './Nombre';

export function StartScreen({ onOpen }: { onOpen: (g: GameState, id: string) => void }) {
  const [saves, setSaves] = useState<SaveMeta[] | null>(null);
  const [mode, setMode] = useState<'list' | 'new' | 'import'>('list');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const reload = () => listSaves().then(setSaves);
  useEffect(() => {
    void reload();
  }, []);

  return (
    <div>
      <section className="hero noche">
        <StadiumArt />
        <div className="hero-inner">
          <span className="hero-tag">TEMPORADA 2027</span>
          <h1 className="hero-logo">
            <img src={logo} alt="Rugby Manager LS" width={640} height={300} />
          </h1>
          <p>Armá el plantel, elegí el XV y llevá a tu club a lo más alto del rugby.</p>
        </div>
      </section>
      <div className="start">
        {!storageOk && <div className="notice">Este navegador no deja guardar partidas. Podés jugar igual, pero hacé copias de respaldo seguido desde el Menú.</div>}

        {mode === 'list' && (
          <>
            <button className="btn primary block start-new" onClick={() => setMode('new')}>
              <span className="sn-ball" aria-hidden="true">
                <IcoPelota size={30} />
              </span>
              Nueva partida
            </button>
            <section className="savebox">
              <div className="savebox-hd">
                <span>Partidas guardadas</span>
                <CloudBadge />
              </div>
              {saves === null && <p className="savebox-empty">Buscando partidas…</p>}
              {saves?.length === 0 && (
                <div className="savebox-empty">
                  <IcoPelota size={44} />
                  <p>Todavía no tenés partidas. Empezá una nueva o cargá una copia de respaldo.</p>
                </div>
              )}
              <div className="savelist">
                {saves?.map((s) => {
                  const seed = CLUB_SEEDS[Number(s.clubId.slice(1))];
                  const div = s.division ?? seed?.division;
                  return (
                    <div key={s.id} className="savecard" style={{ borderLeftColor: seed?.colores[0] ?? '#ffcc1a' }}>
                      <div className="sc-jersey">{seed && <Jersey colors={seed.colores} color3={seed.color3} patron={seed.patron} size={46} />}</div>
                      <div className="sc-main">
                        <b>{s.clubNombre}</b>
                        <div className="sc-chips">
                          {div && div !== 'X' && <span className={`sc-div d${div}`}>{DIV_NAME[div as DivId]}</span>}
                          <span className="sc-chip">T{s.temporada} · Fecha {s.round}</span>
                          {s.modo === 'carrera' && <span className="sc-chip">Carrera</span>}
                        </div>
                        <small>
                          {s.nombre ? `DT ${s.nombre} · ` : ''}guardada {cuando(s.updatedAt)}
                        </small>
                      </div>
                      {confirmDel === s.id ? (
                        <div className="sc-act">
                          <button
                            className="btn small danger"
                            onClick={async () => {
                              await deleteGame(s.id);
                              setConfirmDel(null);
                              void reload();
                            }}
                          >
                            Borrar
                          </button>
                          <button className="btn small" onClick={() => setConfirmDel(null)}>
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="sc-act">
                          <button
                            className="btn small sc-play"
                            onClick={async () => {
                              const g = await loadGame(s.id);
                              if (g) onOpen(g, s.id);
                            }}
                          >
                            ▶ Jugar
                          </button>
                          <button className="sc-del" aria-label={`Borrar partida de ${s.clubNombre}`} onClick={() => setConfirmDel(s.id)}>
                            ✕
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
            <button className="btn block start-imp" onClick={() => setMode('import')}>
              📂 Cargar copia de respaldo
            </button>
            <section className="howto">
              <div className="howto-hd">Cómo se juega</div>
              <ol>
                <li>
                  <b>1</b>
                  <span>
                    <strong>Elegí tu club</strong> del Top 14 o del Regional Pampeano, o arrancá de abajo en modo carrera.
                  </span>
                </li>
                <li>
                  <b>2</b>
                  <span>
                    <strong>Armá el XV</strong>, entrená a cada jugador y comprá en el mercado.
                  </span>
                </li>
                <li>
                  <b>3</b>
                  <span>
                    <strong>Jugá la fecha</strong> en vivo o rápido, peleá el título y ganá la Final de Campeones.
                  </span>
                </li>
              </ol>
            </section>
            <footer className="start-foot">
              <span>RUGBY MANAGER LS</span> · versión {APP_VERSION}
            </footer>
          </>
        )}

        {mode === 'new' && <NewGame onCancel={() => setMode('list')} onOpen={onOpen} />}
        {mode === 'import' && <ImportBackup onCancel={() => setMode('list')} onOpen={onOpen} />}
      </div>
    </div>
  );
}

function NewGame({ onCancel, onOpen }: { onCancel: () => void; onOpen: (g: GameState, id: string) => void }) {
  const [name, setName] = useState('');
  const [faltaNombre, setFaltaNombre] = useState(false);
  const [modo, setModo] = useState<'carrera' | 'libre'>('carrera');
  const [club, setClub] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ayuda, setAyuda] = useState<AyudaInicial>('nada');
  // null = que llegue una sorpresa al puesto más flojo.
  const [leyenda, setLeyenda] = useState<string | null>(null);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const preview = useMemo(() => createGame({ seed, modo: 'carrera' }), [seed]);
  const offers = useMemo(() => firstOffers(preview).map((id) => Number(id.slice(1))), [preview]);
  // Los planteles salen de la misma semilla que la partida, así que el puntaje es el que va a tener el club.
  const medias = useMemo(() => CLUB_SEEDS.map((_, i) => (preview.clubs[`c${i}`] ? Math.round(teamAverage(preview.clubs[`c${i}`], preview.players)) : 0)), [preview]);
  const porMedia = (ids: number[]) => [...ids].sort((a, b) => medias[b] - medias[a]);
  const crear = (i: number) => createGame({ seed, userClubIndex: i, manager: limpiarNombre(name), modo, amistosos: true, ayuda: ayuda === 'paciencia' && modo !== 'carrera' ? 'nada' : ayuda, leyenda: leyenda ?? undefined });
  // Al tocar un club se arma la partida de verdad con ese club: los jugadores que se ven son los que le tocan.
  const [viendo, setViendo] = useState<{ i: number; g: GameState } | null>(null);
  const boton = (i: number) => {
    const c = CLUB_SEEDS[i];
    return (
      <button key={c.corto} aria-pressed={club === i} onClick={() => setViendo({ i, g: crear(i) })}>
        <Jersey colors={c.colores} color3={c.color3} patron={c.patron} size={44} />
        <Ovr v={medias[i]} />
        <b>{c.nombre}</b>
        <span className="small muted">{c.ciudad}</span>
        <span className="verjug">Ver jugadores</span>
      </button>
    );
  };

  return (
    <section className="stack">
      <div className="card stack">
        <h3>¿Cómo se llama el manager?</h3>
        <CampoNombre id="manager-name" value={name} onChange={(v) => { setName(v); setFaltaNombre(false); }} />
        {faltaNombre && <div className="notice" role="alert">Escribí el nombre del manager para empezar.</div>}
      </div>
      <div className="modes">
        <button aria-pressed={modo === 'carrera'} onClick={() => { setModo('carrera'); setClub(null); }}>
          <b>Modo carrera</b>
          <span>Empezás como un entrenador desconocido. Solo te llaman clubes chicos del Pampeano B. Ganá prestigio, recibí ofertas de clubes grandes… y cuidado: si no cumplís, te echan.</span>
        </button>
        <button aria-pressed={modo === 'libre'} onClick={() => { setModo('libre'); setClub(null); }}>
          <b>Elegí tu club</b>
          <span>Dirigís al club que quieras, del Top 14 o del Regional Pampeano. No te echan nunca, y otros clubes te pueden querer como entrenador.</span>
        </button>
      </div>
      {modo === 'carrera' ? (
        <div className="card stack">
          <h3>Te ofrecen trabajo</h3>
          <p className="small muted">Nadie te conoce todavía. Estos tres clubes del Pampeano B te quieren como entrenador. El número es el puntaje de su mejor XV. Tocá un club para ver sus jugadores.</p>
          <div className="clubpick">
            {porMedia(offers).map(boton)}
          </div>
        </div>
      ) : (
        DIVS.map((d) => (
          <div className="card stack" key={d}>
            <h3>{DIV_NAME[d]}</h3>
            <p className="small muted">{d === 'A' ? 'Los clubes y jugadores de la URBA. Su campeón juega la Final de Campeones contra el del Pampeano A.' : d === 'P' ? 'Los mejores de Mar del Plata, Tandil y Bahía Blanca. Los cuatro primeros juegan semis y final, y los dos últimos bajan al B.' : 'La segunda categoría del Pampeano. Es otro campeonato: los dos primeros suben al A.'} El número es el puntaje de su mejor XV. Tocá un club para ver sus jugadores.</p>
            <div className="clubpick">
              {porMedia(CLUB_SEEDS.map((_, i) => i).filter((i) => CLUB_SEEDS[i].division === d)).map(boton)}
            </div>
          </div>
        ))
      )}
      <div className="card stack">
        <h3>Una ayuda para arrancar</h3>
        <p className="small muted">Elegí una sola. Si querés el desafío completo, dejá "Nada".</p>
        <div className="ayudas">
          {AYUDAS.filter((a) => !a.soloCarrera || modo === 'carrera').map((a) => (
            <button key={a.id} className="ayuda" aria-pressed={ayuda === a.id} onClick={() => setAyuda(a.id)}>
              <span className="ay-ic">{a.icono}</span>
              <span className="ay-tx">
                <b>{a.titulo}</b>
                <small>{a.texto}</small>
              </span>
            </button>
          ))}
        </div>
        {ayuda === 'estrella' && <ElegirLeyenda value={leyenda} onChange={setLeyenda} />}
      </div>
      <button
        className="btn primary block"
        disabled={club === null || busy}
        onClick={async () => {
          if (!limpiarNombre(name)) {
            setFaltaNombre(true);
            const campo = document.getElementById('manager-name');
            campo?.focus({ preventScroll: true });
            campo?.scrollIntoView({ block: 'center' });
            return;
          }
          setBusy(true);
          const g = crear(club!);
          const id = newSaveId();
          await saveGame(id, g);
          onOpen(g, id);
        }}
      >
        {club === null ? 'Elegí un club' : !limpiarNombre(name) ? 'Ponele nombre al manager' : `Firmar con ${CLUB_SEEDS[club].nombre}`}
      </button>
      <button className="btn block" onClick={onCancel}>
        Volver
      </button>
      {viendo && (
        <VerPlantel
          g={viendo.g}
          onClose={() => setViendo(null)}
          onElegir={() => {
            setClub(viendo.i);
            setViendo(null);
          }}
        />
      )}
    </section>
  );
}

function ImportBackup({ onCancel, onOpen }: { onCancel: () => void; onOpen: (g: GameState, id: string) => void }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = async (raw: string) => {
    try {
      const g = parseBackup(raw);
      const id = newSaveId();
      await saveGame(id, g);
      onOpen(g, id);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <section className="card stack">
      <h3>Cargar copia de respaldo</h3>
      <p className="small muted">Elegí el archivo .json que guardaste desde el Menú, o pegá su contenido abajo.</p>
      <input
        id="backup-file"
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await load(await f.text());
        }}
      />
      <textarea id="backup-text" className="text" placeholder="Pegá acá el texto de la copia" value={text} onChange={(e) => setText(e.target.value)} />
      {err && <div className="notice">{err}</div>}
      <div className="grid2">
        <button className="btn" onClick={onCancel}>
          Volver
        </button>
        <button className="btn" style={{ background: 'var(--turf)', color: 'var(--chalk)' }} disabled={!text.trim()} onClick={() => load(text)}>
          Cargar texto
        </button>
      </div>
    </section>
  );
}

/** "hoy", "ayer", "hace 3 días" o la fecha. */
function cuando(t: number) {
  const d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const dias = Math.floor((d0.getTime() - t) / 86400000) + 1;
  const hora = new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  if (t >= d0.getTime()) return `hoy ${hora}`;
  if (dias <= 1) return `ayer ${hora}`;
  if (dias < 7) return `hace ${dias} días`;
  return `el ${new Date(t).toLocaleDateString('es-AR')}`;
}

/** La gente de la tribuna del fondo: x, y y color (claros, con algunas luces). */
const GENTE = Array.from({ length: 7 * 66 }, (_, k) => {
  const fila = Math.floor(k / 66);
  return [(k % 66) * 6.1 + (fila % 2) * 3, 147 + fila * 6.4, (k * 31 + fila * 17) % 23] as const;
});

/** Estadio de noche visto desde el ingoal: reflectores, tribuna llena, palos y cancha en perspectiva. Dibujo propio. */
function StadiumArt() {
  return (
    <svg className="stadium" viewBox="0 0 400 260" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id="st-sky" x2="0" y2="1">
          <stop stopColor="#060a1d" />
          <stop offset="0.6" stopColor="#13235c" />
        </linearGradient>
        <linearGradient id="st-trib" x2="0" y2="1">
          <stop stopColor="#1a2c69" />
          <stop offset="1" stopColor="#0a1230" />
        </linearGradient>
        <linearGradient id="st-pasto" x2="0" y2="1">
          <stop stopColor="#38a457" />
          <stop offset="1" stopColor="#175c30" />
        </linearGradient>
        <linearGradient id="st-haz" x2="0" y2="1">
          <stop stopColor="#dfe9ff" stopOpacity="0.34" />
          <stop offset="1" stopColor="#dfe9ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="st-luz">
          <stop stopColor="#fff" stopOpacity="0.95" />
          <stop offset="0.25" stopColor="#dfe9ff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#dfe9ff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="st-palo">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#b9c4de" />
        </linearGradient>
        <clipPath id="st-cancha">
          <rect y="199" width="400" height="61" />
        </clipPath>
      </defs>
      <rect width="400" height="260" fill="url(#st-sky)" />
      {/* techo y tribuna */}
      <path d="M0 128 Q200 108 400 128 V200 H0 Z" fill="url(#st-trib)" />
      {GENTE.map(([x, y, c], k) => (
        <circle key={k} cx={x} cy={y - 5 * Math.sin((x / 400) * Math.PI)} r="1.7" fill={c < 3 ? '#fff' : c < 7 ? '#8fb0ff' : c < 11 ? '#5673c4' : '#34498f'} opacity={c < 3 ? 0.9 : 0.75} />
      ))}
      <path d="M0 114 Q200 92 400 114 V131 Q200 110 0 131 Z" fill="#0a1233" />
      <path d="M0 131 Q200 110 400 131" fill="none" stroke="#7f9cf0" strokeWidth="1.2" opacity="0.7" />
      {/* reflectores */}
      {[52, 132, 268, 348].map((x) => {
        const y = 113 - 9 * Math.sin((x / 400) * Math.PI);
        return (
          <g key={x}>
            <path d={`M${x - 8} ${y} L${x - 60} 262 H${x + 60} L${x + 8} ${y} Z`} fill="url(#st-haz)" />
            <rect x={x - 12} y={y - 3} width="24" height="5" rx="2.5" fill="#fff" />
            <circle cx={x} cy={y} r="30" fill="url(#st-luz)" />
          </g>
        );
      })}
      {/* cartelería y cancha en perspectiva */}
      <rect y="191" width="400" height="9" fill="#0a1233" />
      <rect y="191" width="400" height="1.4" fill="#c8f04b" />
      <g clipPath="url(#st-cancha)">
        <rect y="199" width="400" height="61" fill="url(#st-pasto)" />
        {[-5, -3, -1, 1, 3, 5].map((k) => (
          <path key={k} d={`M${200 + k * 22} 199 H${200 + (k + 1) * 22} L${200 + (k + 1) * 74} 262 H${200 + k * 74} Z`} fill="#fff" opacity="0.06" />
        ))}
        <g stroke="#fff" fill="none">
          <path d="M0 207 H400" strokeWidth="1.2" opacity="0.8" />
          <path d="M0 219 H400" strokeWidth="1.3" strokeDasharray="14 10" opacity="0.5" />
          <path d="M0 241 H400" strokeWidth="1.8" opacity="0.7" />
        </g>
        <ellipse cx="200" cy="208" rx="40" ry="2.6" fill="#000" opacity="0.28" />
      </g>
      {/* palos en H */}
      <g fill="url(#st-palo)">
        <rect x="169" y="122" width="4" height="86" rx="2" />
        <rect x="227" y="122" width="4" height="86" rx="2" />
        <rect x="171" y="173" width="58" height="3.6" />
      </g>
      <g fill="#c8f04b">
        <rect x="167" y="186" width="8" height="22" rx="3" />
        <rect x="225" y="186" width="8" height="22" rx="3" />
      </g>
    </svg>
  );
}

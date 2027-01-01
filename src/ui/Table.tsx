import { useState } from 'react';
import { useGame } from './App';
import { DIV_NAME, DIVS, hasC, standings, tablaDeZona } from '../engine/game';
import { esRegional, FECHAS_CLASIF, hayRegional, ZONA_NOMBRE, zonaDe, type Zona } from '../engine/regional';
import { ClubJersey } from './common';
import type { DivId } from '../engine/types';

export function TableScreen() {
  const { g } = useGame();
  const club = g.clubs[g.userClubId];
  const hayClasif = g.fixtures.some((f) => f.comp === 'CLA');
  const [div, setDiv] = useState<DivId | Zona>(hayClasif && esRegional(club.division) && g.round <= FECHAS_CLASIF ? zonaDe(club) : club.division);
  const zona = div === 'mdp' || div === 'interior' ? div : null;
  const rows = zona ? tablaDeZona(g, zona) : standings(g, div as DivId);
  const n = rows.length;
  // Los dos últimos bajan y los dos de arriba juegan el repechaje.
  const baja = (i: number) => (i >= n - 2 ? 'z-down' : i >= n - 4 ? 'z-promo' : '');
  const zone = (i: number) => {
    if (zona) return i === 0 ? 'z-po' : '';
    if (div === 'P') return i < 4 ? 'z-po' : i >= n - 2 ? 'z-promo' : '';
    if (div === 'Q') return i < 2 ? 'z-promo' : '';
    if (div === 'A') return i < 4 ? 'z-po' : baja(i);
    if (div === 'B') return i < 2 ? 'z-up' : i < 4 ? 'z-promo' : hasC(g) ? baja(i) : '';
    return i < 2 ? 'z-up' : i < 4 ? 'z-promo' : '';
  };
  // Las del Pampeano van primero si tu club lo juega.
  const divs = esRegional(club.division) ? [...DIVS].sort((a, b) => Number(esRegional(b)) - Number(esRegional(a))) : DIVS;
  const scorers = Object.values(g.players)
    .filter((p) => p.clubId && (zona ? rows.some((r) => r.clubId === p.clubId) : g.clubs[p.clubId].division === div) && p.temporada.tries > 0)
    .sort((a, b) => b.temporada.tries - a.temporada.tries || b.temporada.puntos - a.temporada.puntos)
    .slice(0, 5);

  return (
    <>
      <div className="row">
        <h2 style={{ flex: 1 }}>Posiciones</h2>
      </div>
      <div className="chips" role="group" aria-label="División">
        {divs.map((d) => (
          <button key={d} className="chip" aria-pressed={div === d} onClick={() => setDiv(d)}>
            {DIV_NAME[d]}
          </button>
        ))}
        {hayClasif && (['mdp', 'interior'] as const).map((z) => (
          <button key={z} className="chip" aria-pressed={div === z} onClick={() => setDiv(z)}>
            Clasif. {z === 'mdp' ? 'Mar del Plata' : 'Interior'}
          </button>
        ))}
      </div>
      {(zona || div === 'P' || div === 'Q') && (
        <p className="small muted" style={{ margin: 0 }}>
          {zona ? `${ZONA_NOMBRE[zona]} del Torneo Clasificatorio del Pampeano: fechas 1 a ${FECHAS_CLASIF}. El primero cobra un premio; después todos arrancan de cero en su categoría.` : hayRegional(g) ? `Se juega de la fecha ${FECHAS_CLASIF + 1} a la 26, ida y vuelta.` : 'Empieza la próxima temporada.'}
        </p>
      )}
      <section className="card nightcard">
        <div className="tablewrap night">
          <table className="std noche">
            <thead>
              <tr>
                <th>#</th>
                <th style={{ textAlign: 'left' }}>Club</th>
                <th title="Partidos jugados">PJ</th>
                <th title="Ganados">G</th>
                <th title="Empatados">E</th>
                <th title="Perdidos">P</th>
                <th title="Diferencia de tantos">Dif</th>
                <th title="Tries a favor">TR</th>
                <th title="Puntos bonus">BO</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const c = g.clubs[r.clubId];
                return (
                  <tr key={r.clubId} className={r.clubId === club.id ? 'me' : ''}>
                    <td className="pos">
                      <span className={`badge ${zone(i)}`}>{i + 1}</span>
                    </td>
                    <td className="club">
                      <span className="row" style={{ gap: 6 }}>
                        <ClubJersey club={c} size={22} />
                        {c.nombre}
                      </span>
                    </td>
                    <td>{r.pj}</td>
                    <td>{r.pg}</td>
                    <td>{r.pe}</td>
                    <td>{r.pp}</td>
                    <td>{r.pf - r.pc > 0 ? `+${r.pf - r.pc}` : r.pf - r.pc}</td>
                    <td>{r.tf}</td>
                    <td>{r.bo + r.bd}</td>
                    <td className="pts">{r.pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="legend" style={{ marginTop: 10 }}>
          {zona ? (
            <span><i style={{ background: 'var(--zone-po)' }} />Gana la zona</span>
          ) : div === 'P' ? (
            <>
              <span><i style={{ background: 'var(--zone-po)' }} />Semifinales</span>
              <span><i style={{ background: 'var(--zone-promo)' }} />Reubicación con el B (7.º y 8.º)</span>
            </>
          ) : div === 'Q' ? (
            <span><i style={{ background: 'var(--zone-promo)' }} />Reubicación para subir al A (1.º y 2.º)</span>
          ) : div === 'A' ? (
            <>
              <span><i style={{ background: 'var(--zone-po)' }} />Playoffs por el título</span>
              <span><i style={{ background: 'var(--zone-promo)' }} />Repechaje ({n - 3}.º y {n - 2}.º)</span>
              <span><i style={{ background: 'var(--zone-down)' }} />Descienden ({n - 1}.º y {n}.º)</span>
            </>
          ) : (
            <>
              <span><i style={{ background: 'var(--zone-up)' }} />Ascienden (1.º y 2.º)</span>
              <span><i style={{ background: 'var(--zone-promo)' }} />Repechaje</span>
              {div === 'B' && hasC(g) && <span><i style={{ background: 'var(--zone-down)' }} />Descienden ({n - 1}.º y {n}.º)</span>}
            </>
          )}
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Puntos: 4 por ganar, 2 por empatar, +1 bonus por hacer 4 tries o más y +1 bonus por perder por 7 o menos.
        </p>
      </section>
      <section className="card">
        <h3>Máximos tryman</h3>
        {scorers.length === 0 ? (
          <p className="muted small">Todavía no hay tries.</p>
        ) : (
          <div className="list">
            {scorers.map((p, i) => (
              <div key={p.id} className="li" style={{ cursor: 'default' }}>
                <span className="num" style={{ width: 20, fontWeight: 700 }}>{i + 1}</span>
                <ClubJersey club={g.clubs[p.clubId!]} size={24} />
                <span className="grow name">
                  {p.nombre} {p.apellido}
                </span>
                <b className="num">{p.temporada.tries}</b>
              </div>
            ))}
          </div>
        )}
      </section>
      {g.history.length > 0 && (
        <section className="card">
          <h3>Historial de campeones</h3>
          <div className="list">
            {[...g.history].reverse().map((h) => (
              <div key={h.temporada} className="li" style={{ cursor: 'default' }}>
                <span className="num" style={{ fontWeight: 700, width: 44 }}>{h.temporada}</span>
                <ClubJersey club={g.clubs[h.campeonA]} size={24} />
                <span className="grow name">{g.clubs[h.campeonA].nombre}</span>
                <span className="small muted">B: {g.clubs[h.campeonB].corto}{h.campeonP ? ` · Pampeano: ${g.clubs[h.campeonP].corto}` : ''}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

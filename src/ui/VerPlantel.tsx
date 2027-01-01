import { useState } from 'react';
import { POS_ORDER, bancoEfectivo, ladoCorto, ladoDe, overall, posText, teamAverage } from '../engine/players';
import type { GameState, Player } from '../engine/types';
import { ClubJersey, Ovr, Sheet, ovrColor } from './common';
import { POS_COLOR, PlayerSheet } from './Squad';

type Col = 'pos' | 'nombre' | 'edad' | 'media';
const COLS: { k: Col; l: string; largo: string }[] = [
  { k: 'pos', l: 'Pos', largo: 'posición' },
  { k: 'nombre', l: 'Jugador', largo: 'apellido' },
  { k: 'edad', l: 'Edad', largo: 'edad' },
  { k: 'media', l: 'Med', largo: 'media' },
];
const porPuesto = (a: Player, b: Player) => POS_ORDER.indexOf(a.pos) - POS_ORDER.indexOf(b.pos) || (a.pos === 'PIL' ? ladoDe(b).localeCompare(ladoDe(a)) : 0);
const ORDEN: Record<Col, (a: Player, b: Player) => number> = {
  pos: porPuesto,
  nombre: (a, b) => a.apellido.localeCompare(b.apellido, 'es'),
  edad: (a, b) => a.edad - b.edad,
  media: (a, b) => overall(a) - overall(b),
};

/** El plantel de un club antes de firmar con él: al empezar la partida (`g` ya armada con ese club) o cuando te llega una oferta (`clubId`). */
export function VerPlantel({ g, clubId = g.userClubId, onElegir, onClose }: { g: GameState; clubId?: string; onElegir?: () => void; onClose: () => void }) {
  const [sort, setSort] = useState<{ col: Col; dir: 1 | -1 }>({ col: 'pos', dir: 1 });
  const [open, setOpen] = useState<string | null>(null);
  const club = g.clubs[clubId];
  const ps = club.plantel.map((id) => g.players[id]);
  const xv = new Map(club.xv.map((id, i) => [id, i + 1]));
  const banco = new Map(bancoEfectivo(club, g.players, club.xv).map((l, i) => [l.id, 16 + i]));
  const list = [...ps].sort((a, b) => sort.dir * ORDEN[sort.col](a, b) || porPuesto(a, b) || overall(b) - overall(a));
  const edad = ps.reduce((s, p) => s + p.edad, 0) / ps.length;
  const ordenar = (col: Col) => setSort((s) => (s.col === col ? { col, dir: s.dir === 1 ? -1 : 1 } : { col, dir: col === 'media' ? -1 : 1 }));

  return (
    <>
      <Sheet title={club.nombre} onClose={() => !open && onClose()}>
        <div className="row verplantel-hd">
          <ClubJersey club={club} size={52} />
          <div className="grow">
            <b>{ps.length} jugadores</b>
            <div className="small">Edad promedio: {edad.toFixed(1).replace('.', ',')} años</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div className="small">Mejor XV</div>
            <Ovr v={Math.round(teamAverage(club, g.players))} />
          </div>
        </div>
        <section className="card" style={{ padding: '4px 10px 8px' }}>
          <table className="sq plantel">
            <thead>
              <tr>
                {COLS.map((c) => (
                  <th key={c.k} className={c.k === 'pos' || c.k === 'nombre' ? 'l' : ''} aria-sort={sort.col === c.k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                    <button onClick={() => ordenar(c.k)} aria-label={`Ordenar por ${c.largo}`}>
                      {c.l}
                      {sort.col === c.k && <i aria-hidden="true">{sort.dir === 1 ? '▲' : '▼'}</i>}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="pl" onClick={() => setOpen(p.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(p.id)}>
                  <td className="ps" style={{ color: POS_COLOR[p.pos] }} title={posText(p)}>{p.pos}{ladoCorto(p) && <small>{ladoCorto(p)}</small>}</td>
                  <td className="nm">
                    <b>{p.estrella ? '⭐ ' : ''}{p.nombre} {p.apellido}</b>
                    <small>
                      {p.lesion > 0 ? <span className="mal">✚ Lesionado</span> : p.en7 ? <span className="mal">✈️ Pumas 7</span> : xv.has(p.id) ? <span className="tit">Titular {xv.get(p.id)}</span> : banco.has(p.id) ? `Suplente ${banco.get(p.id)}` : 'Reserva'}
                    </small>
                  </td>
                  <td className="n">{p.edad}</td>
                  <td>
                    <span className="cell-num num" style={{ background: ovrColor(overall(p)), color: '#fff' }}>{overall(p)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 8 }}>Tocá a un jugador para ver su ficha, o el título de una columna para ordenar. Med: media.</p>
        </section>
        <div className="verplantel-pie">
          {onElegir ? (
            <>
              <button className="btn" onClick={onClose}>Ver otro</button>
              <button className="btn primary" onClick={onElegir}>Elegir este club</button>
            </>
          ) : (
            <button className="btn primary" style={{ gridColumn: '1 / -1' }} onClick={onClose}>Volver a la oferta</button>
          )}
        </div>
      </Sheet>
      {open && <PlayerSheet g={g} p={g.players[open]} soloVer onClose={() => setOpen(null)} />}
    </>
  );
}

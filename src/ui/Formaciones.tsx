import { useState } from 'react';
import { formacionPrevia } from '../engine/game';
import { captainOf } from '../engine/extras';
import { BENCH_SHIRT, SHIRT_LABEL, slotRating } from '../engine/players';
import type { Fixture, GameState } from '../engine/types';
import { ClubJersey, Sheet, coloresClub, ovrColor } from './common';
import { PlayerSheet } from './Squad';

/** Los dos equipos del próximo partido, del 1 al 23, enfrentados puesto por puesto. */
export function Formaciones({ g, f, onClose, onCambiar }: { g: GameState; f: Fixture; onClose: () => void; onCambiar: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const lados = [f.home, f.away].map((id) => {
    const club = g.clubs[id];
    const { xv, banco } = formacionPrevia(g, id);
    return { club, ids: [...xv, ...banco], capitan: captainOf(club, g.players, xv) };
  });

  const jugador = (l: number, n: number) => {
    const id = lados[l].ids[n];
    if (!id) return <span className={`fo-j l${l}`}>—</span>;
    const p = g.players[id];
    const r = Math.round(slotRating(p, n < 15 ? n : BENCH_SHIRT[n - 15]));
    const cap = lados[l].capitan === id;
    return (
      <button className={`fo-j l${l}`} onClick={() => setOpen(id)} aria-label={`${n + 1}, ${p.nombre} ${p.apellido}${cap ? ', capitán' : ''}, rinde ${r}`}>
        <span className="fo-nm">
          <b>{p.apellido}{cap && <i title="Capitán"> (C)</i>}</b>
          <small>{p.llegaTarde ? 'Llega en el 2.º tiempo' : p.nombre}</small>
        </span>
        <span className="cell-num num" style={{ background: ovrColor(r), color: '#fff' }}>{r}</span>
      </button>
    );
  };
  const fila = (n: number) => (
    <li key={n} className="fo-row">
      {jugador(0, n)}
      <span className="fo-n num" title={SHIRT_LABEL[n]}>{n + 1}</span>
      {jugador(1, n)}
    </li>
  );

  return (
    <>
      <Sheet title="Formaciones" onClose={() => !open && onClose()}>
        <section className="fo">
          <header className="fo-hd" style={{ ['--h' as string]: coloresClub(lados[0].club).club, ['--a' as string]: coloresClub(lados[1].club).club }}>
            {lados.map(({ club }) => (
              <div key={club.id}>
                <ClubJersey club={club} size={44} />
                <b>{club.nombre}</b>
              </div>
            ))}
          </header>
          <h3>Titulares</h3>
          <ol>{Array.from({ length: 15 }, (_, n) => fila(n))}</ol>
          <h3>Suplentes</h3>
          <ol>{BENCH_SHIRT.map((_, k) => fila(15 + k))}</ol>
        </section>
        <p className="small muted" style={{ margin: 0 }}>El número de color es cuánto rinde hoy en ese puesto. Tocá a un jugador para ver su ficha.</p>
        <button className="btn block" onClick={onCambiar}>Cambiar mi equipo</button>
      </Sheet>
      {open && <PlayerSheet g={g} p={g.players[open]} soloVer onClose={() => setOpen(null)} />}
    </>
  );
}

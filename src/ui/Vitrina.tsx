import { useEffect, useState } from 'react';
import { useGame } from './App';
import { COPAS, type CopaGanada, type CopaId, type CopaInfo } from '../engine/copas';
import { paisDe } from '../engine/seleccion';
import { ClubJersey, Sheet } from './common';
import { Trofeo, TrofeoDefs } from './Trofeos';
import type { GameState } from '../engine/types';

const conQuien = (g: GameState, c: CopaGanada) => (c.paisId ? paisDe(c.paisId).nombre : g.clubs[c.clubId ?? '']?.nombre ?? '');

export function VitrinaScreen() {
  const { g, refresh } = useGame();
  const copas = g.copas ?? [];
  const [abierta, setAbierta] = useState<CopaId | null>(null);
  // Las que ganaste desde la última vez quedan marcadas mientras mirás.
  const [nuevas] = useState(() => new Set(copas.filter((c) => c.nueva).map((c) => c.tipo)));
  useEffect(() => {
    if (!copas.some((c) => c.nueva)) return;
    for (const c of copas) delete c.nueva;
    refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const de = (id: CopaId) => copas.filter((c) => c.tipo === id);
  const clubes = new Set(copas.filter((c) => c.clubId).map((c) => c.clubId)).size;
  const info = abierta ? COPAS.find((c) => c.id === abierta)! : null;
  const visibles = (e: CopaInfo['estante']) => COPAS.filter((c) => c.estante === e && (!c.vieja || de(c.id).length));

  return (
    <>
      <h2>Vitrina</h2>
      <p className="muted" style={{ margin: 0 }}>
        {copas.length === 0
          ? `Todavía no hay copas, ${g.manager}. Cuando ganes la primera, aparece acá. Tocá una silueta para ver cómo se gana.`
          : `${copas.length === 1 ? 'Ganaste 1 copa' : `Ganaste ${copas.length} copas`} como entrenador${clubes > 1 ? `, con ${clubes} clubes` : ''}. Tocá una para ver cuándo fue.`}
      </p>
      <TrofeoDefs />
      <Mueble titulo="Con tus clubes" copas={visibles('club')} de={de} nuevas={nuevas} onOpen={setAbierta} />
      <Mueble titulo="Con selecciones" copas={visibles('seleccion')} de={de} nuevas={nuevas} onOpen={setAbierta} />
      {copas.length > 0 && (
        <section className="card">
          <h3>Una por una</h3>
          <div className="list">
            {[...copas].reverse().map((c) => <Fila key={`${c.tipo}${c.temporada}`} g={g} c={c} titulo={COPAS.find((x) => x.id === c.tipo)!.nombre} />)}
          </div>
        </section>
      )}
      {info && (
        <Sheet title={info.nombre} onClose={() => setAbierta(null)}>
          <div className="vit-foto"><Trofeo id={info.id} size={190} falta={!de(info.id).length} /></div>
          {de(info.id).length ? (
            <div className="card list">
              {de(info.id).reverse().map((c) => <Fila key={c.temporada} g={g} c={c} titulo={conQuien(g, c)} />)}
            </div>
          ) : (
            <p style={{ textAlign: 'center', margin: 0 }}><b>Todavía no la ganaste.</b><br />{info.como}</p>
          )}
        </Sheet>
      )}
    </>
  );
}

function Fila({ g, c, titulo }: { g: GameState; c: CopaGanada; titulo: string }) {
  const quien = conQuien(g, c);
  const sub = [titulo === quien ? '' : quien, c.detalle].filter(Boolean).join(' · ');
  const club = c.clubId ? g.clubs[c.clubId] : undefined;
  return (
    <div className="li" style={{ cursor: 'default' }}>
      <span className="num" style={{ fontWeight: 700, width: 40 }}>{c.temporada}</span>
      {club ? <ClubJersey club={club} size={28} /> : <span style={{ fontSize: 24, width: 28, textAlign: 'center' }}>{c.paisId ? paisDe(c.paisId).bandera : ''}</span>}
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="name" style={{ whiteSpace: 'normal' }}>{titulo}</div>
        {sub && <div className="small muted">{sub}</div>}
      </div>
    </div>
  );
}

function Mueble({ titulo, copas, de, nuevas, onOpen }: { titulo: string; copas: CopaInfo[]; de: (id: CopaId) => CopaGanada[]; nuevas: Set<CopaId>; onOpen: (id: CopaId) => void }) {
  return (
    <section className="vitrina" aria-label={titulo}>
      <h3>{titulo}</h3>
      <div className="vit-int">
        {copas.map((c) => {
          const n = de(c.id).length;
          return (
            <button key={c.id} className={`vit-lugar${n ? ' si' : ''}`} onClick={() => onOpen(c.id)} aria-label={`${c.nombre}: ${n ? `ganada ${n} ${n === 1 ? 'vez' : 'veces'}` : 'todavía no'}`}>
              <span className="vit-copa">
                <Trofeo id={c.id} size={112} falta={!n} />
                {n > 1 && <b className="vit-n">×{n}</b>}
                {nuevas.has(c.id) && <b className="vit-nueva">Nueva</b>}
              </span>
              <span className="vit-nom">{c.nombre}</span>
            </button>
          );
        })}
        {/* El estante sigue hasta el borde aunque falten copas. */}
        {Array.from({ length: (3 - (copas.length % 3)) % 3 }, (_, i) => <span key={i} className="vit-lugar" aria-hidden="true"><span className="vit-copa" style={{ flex: 1 }} /><span className="vit-nom" style={{ flex: 'none' }} /></span>)}
      </div>
    </section>
  );
}

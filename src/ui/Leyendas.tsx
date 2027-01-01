import { useState } from 'react';
import { LEYENDAS, leyendaDe } from '../engine/leyendas';
import { ATTR_LABEL, POS_LABEL, POS_ORDER, SHIRT_LABEL } from '../engine/players';
import { paisDe } from '../engine/seleccion';
import type { Pos } from '../engine/types';

/** La lista de leyendas para la ayuda inicial, puesto por puesto. null = sorpresa. */
export function ElegirLeyenda({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const [pos, setPos] = useState<Pos>(() => leyendaDe(value ?? undefined)?.pos ?? 'APE');
  const elegida = leyendaDe(value ?? undefined);
  return (
    <div className="leyendas">
      <h3>¿Qué leyenda querés?</h3>
      <p className="small muted" aria-live="polite">
        {elegida ? <>Elegiste a <b>{elegida.nombre} {elegida.apellido}</b>.</> : 'Si no elegís ninguna, llega una sorpresa al puesto donde más flojo está tu equipo.'}
      </p>
      <div className="ley-pos" role="group" aria-label="Puesto">
        {POS_ORDER.map((x) => (
          <button key={x} className="chip" aria-pressed={pos === x} onClick={() => setPos(x)}>{POS_LABEL[x]}</button>
        ))}
      </div>
      <div className="ayudas">
        {LEYENDAS.filter((x) => x.pos === pos).map((x) => (
          <button key={x.id} className="ayuda" aria-pressed={value === x.id} onClick={() => onChange(value === x.id ? null : x.id)}>
            <span className="ay-ic" role="img" aria-label={paisDe(x.pais).nombre}>{paisDe(x.pais).bandera}</span>
            <span className="ay-tx">
              <b>{x.nombre} {x.apellido}</b>
              <small>
                {x.pos === 'PIL' && `${x.ambos ? 'Pilar de los dos lados' : SHIRT_LABEL[x.lado === 'D' ? 2 : 0]}. `}
                {x.historia}
              </small>
              <small><strong>Se destaca en:</strong> {x.fuerte.map((k) => ATTR_LABEL[k].toLowerCase()).join(', ')}.</small>
            </span>
          </button>
        ))}
        {value && <button className="btn block" onClick={() => onChange(null)}>Mejor una sorpresa</button>}
      </div>
    </div>
  );
}

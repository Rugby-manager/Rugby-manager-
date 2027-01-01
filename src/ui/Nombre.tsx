// El nombre del manager: se elige al empezar y se puede cambiar cuando quieras.
import { useState } from 'react';
import { useGame } from './App';
import { Sheet } from './common';
import { Avatar } from './Popups';

export const MAX_NOMBRE = 30;
/** Las partidas que arrancaron sin nombre quedaron con este. */
export const SIN_NOMBRE = 'Manager';
export const limpiarNombre = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, MAX_NOMBRE);

/** La carita y el campo para escribir el nombre. */
export function CampoNombre({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="campo-nombre">
      <Avatar nombre={limpiarNombre(value)} size={52} />
      <input
        id={id}
        className="text"
        aria-label="Nombre del manager"
        placeholder="Escribí tu nombre"
        value={value}
        maxLength={MAX_NOMBRE}
        autoComplete="off"
        autoCapitalize="words"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function NombreSheet({ onClose }: { onClose: () => void }) {
  const { g, refresh, toast } = useGame();
  const [nombre, setNombre] = useState(g.manager === SIN_NOMBRE ? '' : g.manager);
  const limpio = limpiarNombre(nombre);
  return (
    <Sheet title="Nombre del manager" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!limpio) return;
          g.manager = limpio;
          refresh();
          toast(`Ahora te llamás ${limpio}`);
          onClose();
        }}
      >
        <CampoNombre id="cambiar-nombre" value={nombre} onChange={setNombre} />
        <p className="small" style={{ margin: 0, color: 'var(--on-bg-muted)' }}>La carita cambia según el nombre. Las noticias viejas quedan como estaban.</p>
        <button className="btn primary block" disabled={!limpio}>
          Guardar nombre
        </button>
      </form>
    </Sheet>
  );
}

import type { MarcaRopa } from '../engine/types';

const N = '#10142e';
/** Logos propios, dibujados para el juego: no se parecen a los de ninguna marca real. */
const DIBUJO: Record<MarcaRopa, { fondo: string; d: JSX.Element }> = {
  // Nube de tormenta con un rayo.
  rayo: {
    fondo: '#2a3aa8',
    d: (
      <>
        <path d="M27 22 L17 37 h7 l-4 9 L33 31 h-7 l5-9z" fill="#ffcc1a" stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M13 25a6 6 0 0 1 1-12 9 9 0 0 1 17-2 7 7 0 0 1 5 14z" fill="#fff" stroke={N} strokeWidth="1.8" strokeLinejoin="round" />
      </>
    ),
  },
  // Un moño con tres cintas de colores.
  tiras: {
    fondo: '#fff',
    d: (
      <>
        <path d="M23 20q-10 8-9 23l5-3 4 3q-2-12 4-21z" fill="#d8342b" stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M25 20q10 8 9 23l-5-3-4 3q2-12-4-21z" fill="#2a5bd7" stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M21 20h6v21l-3-3-3 3z" fill="#ffcc1a" stroke={N} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M24 16Q12 3 8 11t16 5Q36 3 40 11t-16 5z" fill="#26904a" stroke={N} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="24" cy="17" r="4.5" fill="#26904a" stroke={N} strokeWidth="1.6" />
      </>
    ),
  },
  // Dos pajaritos en un cable.
  pajaritos: {
    fondo: '#9fdcff',
    d: (
      <>
        <path d="M2 34q22 5 44 0" fill="none" stroke={N} strokeWidth="2" />
        {[{ x: 0, c: '#ff9d1a', f: 1 }, { x: 48, c: '#d8342b', f: -1 }].map((p) => (
          <g key={p.x} transform={`translate(${p.x} 0) scale(${p.f} 1)`} stroke={N} strokeWidth="1.5" strokeLinejoin="round">
            <path d="M9 27 L4 31 l7 1z" fill={p.c} />
            <circle cx="14" cy="27" r="7.5" fill={p.c} />
            <path d="M20 22 l4 2-4 2z" fill="#ffcc1a" />
            <path d="M9 27q4 5 8 0" fill="none" />
            <circle cx="16.5" cy="23.5" r="1" fill={N} stroke="none" />
          </g>
        ))}
      </>
    ),
  },
  // La cordillera con el sol atrás.
  sanmartin: {
    fondo: '#bfe3ff',
    d: (
      <>
        <circle cx="24" cy="17" r="8" fill="#ffcc1a" stroke={N} strokeWidth="1.6" />
        <path d="M3 39 L15 18 L23 30 L32 16 L45 39z" fill="#6b5a8e" stroke={N} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M11 25 L15 18 L19 24 l-3-1-2 3zM27.5 23 L32 16 L36.5 24 l-4-1-2 2z" fill="#fff" stroke={N} strokeWidth="1.2" strokeLinejoin="round" />
      </>
    ),
  },
  // Un sello dorado: la mejor marca.
  revoked: {
    fondo: '#10142e',
    d: (
      <g transform="rotate(-14 24 24)" fill="none" stroke="#ffcc1a">
        <rect x="6" y="13" width="36" height="22" rx="3" strokeWidth="3" />
        <path d="M18 18 L30 30M30 18 L18 30" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M10 24h3M35 24h3" strokeWidth="3" strokeLinecap="round" />
      </g>
    ),
  },
};

export function LogoMarca({ id, size = 40 }: { id: MarcaRopa; size?: number }) {
  const { fondo, d } = DIBUJO[id];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flex: 'none' }}>
      <rect x="1" y="1" width="46" height="46" rx="8" fill={fondo} stroke={N} strokeWidth="2" />
      {d}
    </svg>
  );
}

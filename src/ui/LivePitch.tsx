import { CLIMA_ICON, CLIMA_LABEL, type Clima } from '../engine/extras';
import { ClubJersey, colorFondo } from './common';
import type { Club, MatchEvent } from '../engine/types';

const SHORT: Partial<Record<MatchEvent['kind'], string>> = {
  try: '¡TRY!',
  conversion: 'Conversión adentro',
  conversionErrada: 'Conversión errada',
  penal: 'Penal a los palos: ¡adentro!',
  penalErrado: 'Penal errado',
  drop: '¡Drop!',
  amarilla: 'Tarjeta amarilla',
  lesion: 'Jugador lesionado',
  cambio: 'Cambio',
  entretiempo: 'Entretiempo',
  final: 'Final del partido',
  inicio: 'Saque inicial',
  roja: '¡Tarjeta roja!',
  tmo: 'Revisa el TMO',
  line: 'Al line',
};

/** La gente en las dos tribunas: x, y y de qué color va. */
const GENTE = Array.from({ length: 156 }, (_, k) => [3 + (k % 78) * 2.5 + (k % 3) * 0.3, (k < 78 ? 2.6 : 102.6) + (k % 2) * 3.4, (k * 7 + (k >> 2)) % 4] as const);

/** Dónde está la pelota según la jugada (el local ataca hacia la derecha). */
function ballX(e: MatchEvent | undefined, i: number): number {
  if (!e || e.kind === 'inicio' || e.kind === 'entretiempo') return 50;
  if (e.kind === 'final') return 50;
  const dir = e.side === 'H' ? 1 : e.side === 'A' ? -1 : 0;
  if (e.kind === 'try') return 50 + dir * 46;
  if (e.kind === 'line' || e.kind === 'tmo') return 50 + dir * 42;
  if (e.kind === 'conversion' || e.kind === 'conversionErrada') return 50 + dir * 40;
  if (e.kind === 'penal' || e.kind === 'penalErrado' || e.kind === 'drop') return 50 + dir * 25;
  if (e.kind === 'amarilla' || e.kind === 'roja' || e.kind === 'lesion' || e.kind === 'cambio') return 50 - dir * 10;
  // Jugadas sueltas: un poco de movimiento para que se vea vivo.
  return 50 + dir * (8 + ((i * 37) % 30));
}

export function LivePitch({ home, away, cur, index, done, label, clock, clima, clasico }: { home: Club; away: Club; cur?: MatchEvent; index: number; done: boolean; label: string; clock?: number; clima?: Clima; clasico?: boolean }) {
  const m = clock ?? cur?.min ?? 0;
  const half = done ? 'Final' : cur?.kind === 'entretiempo' ? 'Entretiempo' : m < 40 ? 'Primer tiempo' : 'Segundo tiempo';
  const x = ballX(cur, index);
  const y = 30 + ((index * 53) % 40);
  const toastTxt = cur && cur.kind !== 'jugada' ? `${SHORT[cur.kind] ?? ''}${cur.side ? ` · ${(cur.side === 'H' ? home : away).corto}` : ''}` : cur ? cur.text : '';
  // Si los dos clubes tienen el mismo color, el ingoal del visitante va con su segundo color.
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const parecidos = rgb(home.colores[0]).reduce((t, v, i) => t + Math.abs(v - rgb(away.colores[0])[i]), 0) < 90;
  const status = done ? 'Terminado' : cur?.kind === 'entretiempo' ? 'Descanso' : 'En juego';
  return (
    <div className="live">
      <div className="live-half">
        {half}
        {clima && ` · ${CLIMA_ICON[clima]} ${CLIMA_LABEL[clima].toLowerCase()}`}
        {clasico && ' · 🔥 Clásico'}
      </div>
      <div className="live-cards">
        <TeamCard club={home} side="Local" />
        <div className="live-score">
          <span className="live-clock num">{done ? '80:00' : `${String(clock ?? cur?.min ?? 0).padStart(2, '0')}:00`}</span>
          <div className="live-digits">
            <b className="num">{cur?.scoreH ?? 0}</b>
            <i>–</i>
            <b className="num">{cur?.scoreA ?? 0}</b>
          </div>
          <span className={`live-status ${done ? 'end' : ''}`}>● {status}</span>
        </div>
        <TeamCard club={away} side="Visitante" right />
      </div>
      <div className={`live-field ${clima === 'lluvia' ? 'rain' : ''}`}>
        <svg viewBox="0 0 200 110" preserveAspectRatio="none" aria-label={`Cancha. ${label}`} role="img">
          {/* tribunas con gente de los dos clubes */}
          <rect width="200" height="110" fill="#14171f" />
          {GENTE.map(([gx, gy, c], k) => (
            <circle key={k} cx={gx} cy={gy} r="1.15" fill={[gx < 100 ? home.colores[0] : away.colores[0], gx < 100 ? home.colores[1] : away.colores[1], '#e9ecf2', '#8b93a5'][c]} opacity="0.85" />
          ))}
          {/* césped con franjas */}
          <rect x="6" y="11" width="188" height="88" rx="3" fill="#2c8a48" />
          {Array.from({ length: 6 }, (_, k) => (
            <rect key={k} x={22 + k * 26} y="11" width="13" height="88" fill="#329651" />
          ))}
          {/* ingoals con el color de cada uno */}
          <path d="M9 11 H22 V99 H9 Q6 99 6 96 V14 Q6 11 9 11 Z" fill={colorFondo(home.colores[0])} />
          <path d="M178 11 H191 Q194 11 194 14 V96 Q194 99 191 99 H178 Z" fill={colorFondo(away.colores[parecidos ? 1 : 0])} />
          <g stroke="#fff" strokeWidth="0.7" fill="none" opacity="0.9">
            <path d="M22 11 V99 M178 11 V99 M100 11 V99 M57 11 V99 M143 11 V99" />
            <path d="M84 11 V99 M116 11 V99" strokeDasharray="4 4" opacity="0.7" />
            <path d="M30 11 V99 M170 11 V99" strokeDasharray="2 6" opacity="0.6" />
            <path d="M22 20 H178 M22 90 H178" strokeDasharray="2 8" opacity="0.5" />
          </g>
          {/* palos, con su sombra */}
          {[22, 178].map((px) => (
            <g key={px} strokeLinecap="round">
              <path d={`M${px + 1.2} 49 V63`} stroke="#000" strokeOpacity="0.25" strokeWidth="2.4" />
              <path d={`M${px} 48 V62`} stroke="#fff" strokeWidth="1.8" />
              <circle cx={px} cy="48" r="1.9" fill="#fff" />
              <circle cx={px} cy="62" r="1.9" fill="#fff" />
            </g>
          ))}
        </svg>
        <div className="live-ball" style={{ left: `${5 + x * 0.9}%`, top: `${y}%` }} aria-hidden="true" />
        {toastTxt && <div className="live-toast">{toastTxt}</div>}
        <span className="live-side l">{home.corto}</span>
        <span className="live-side r">{away.corto}</span>
      </div>
    </div>
  );
}

function TeamCard({ club, side, right }: { club: Club; side: string; right?: boolean }) {
  return (
    <div className={`live-team ${right ? 'r' : ''}`} style={{ ['--tc' as string]: club.colores[0] }}>
      <ClubJersey club={club} size={38} />
      <div className="live-team-txt">
        <small>{side}</small>
        <b>{club.nombre}</b>
      </div>
    </div>
  );
}

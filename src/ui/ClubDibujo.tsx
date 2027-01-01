// El club visto desde arriba en perspectiva (isométrica). Todo se dibuja en "metros": x va hacia abajo a la
// derecha, y hacia abajo a la izquierda, z hacia arriba. La luz entra desde la izquierda: por eso la cara
// izquierda de cada edificio es clara y la derecha oscura. Hay que dibujar de atrás para adelante.
import type { ReactNode } from 'react';
import { nivelInst } from '../engine/club';
import type { Club, InstKey } from '../engine/types';

const K = 0.866;
const P = (x: number, y: number, z = 0) => `${((x - y) * K).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;
type V = [number, number, number?];
const pts = (...v: V[]) => v.map(([x, y, z]) => P(x, y, z)).join(' ');

/** Aclara (f > 0) u oscurece (f < 0) un color. */
function tono(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)));
  return `rgb(${c.join(',')})`;
}
/** Número parejo entre 0 y 1 para repartir gente y árboles siempre igual. */
const azar = (i: number) => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

const Piso = ({ x, y, w, d, f, z = 0, o }: { x: number; y: number; w: number; d: number; f: string; z?: number; o?: number }) => (
  <polygon points={pts([x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z])} fill={f} opacity={o} />
);
const Sombra = ({ x, y, w, d, h }: { x: number; y: number; w: number; d: number; h: number }) => (
  <polygon points={pts([x, y], [x + w, y], [x + w + h * 0.7, y + h * 0.15], [x + w + h * 0.7, y + d + h * 0.15], [x + h * 0.7, y + d + h * 0.15], [x, y + d])} fill="#0b2417" opacity={0.28} />
);
interface CajaP { x: number; y: number; z?: number; w: number; d: number; h: number; c: string; techo?: string }
function Caja({ x, y, z = 0, w, d, h, c, techo }: CajaP) {
  const t = z + h;
  return (
    <>
      <polygon points={pts([x, y + d, t], [x + w, y + d, t], [x + w, y + d, z], [x, y + d, z])} fill={c} />
      <polygon points={pts([x + w, y, t], [x + w, y + d, t], [x + w, y + d, z], [x + w, y, z])} fill={tono(c, -0.28)} />
      <polygon points={pts([x, y, t], [x + w, y, t], [x + w, y + d, t], [x, y + d, t])} fill={techo ?? tono(c, 0.25)} />
    </>
  );
}
/** Techo a dos aguas con la cumbrera a lo largo de x, con alero. */
function DosAguas({ x, y, z, w, d, h, c, pared, a = 1.5 }: { x: number; y: number; z: number; w: number; d: number; h: number; c: string; pared?: string; a?: number }) {
  const m = y + d / 2;
  const caida = (h * a) / (d / 2);
  return (
    <>
      <polygon points={pts([x - a, y - a, z - caida], [x + w + a, y - a, z - caida], [x + w + a, m, z + h], [x - a, m, z + h])} fill={tono(c, -0.2)} />
      {pared && <polygon points={pts([x + w, y, z], [x + w, m, z + h], [x + w, y + d, z])} fill={tono(pared, -0.28)} />}
      <polygon points={pts([x - a, m, z + h], [x + w + a, m, z + h], [x + w + a, y + d + a, z - caida], [x - a, y + d + a, z - caida])} fill={c} />
      {[0.33, 0.66].map((k) => (
        <polyline key={k} points={pts([x - a, m + (d / 2 + a) * k, z + h - (h + caida) * k], [x + w + a, m + (d / 2 + a) * k, z + h - (h + caida) * k])} stroke={tono(c, -0.14)} strokeWidth={0.5} fill="none" />
      ))}
    </>
  );
}
/** Rectángulo sobre la cara izquierda (la que mira al frente, con y fijo). */
const Frente = ({ x, y, z, w, h, f }: { x: number; y: number; z: number; w: number; h: number; f: string }) => (
  <polygon points={pts([x, y, z + h], [x + w, y, z + h], [x + w, y, z], [x, y, z])} fill={f} />
);
/** Rectángulo sobre la cara derecha (con x fijo). */
const Costado = ({ x, y, z, d, h, f }: { x: number; y: number; z: number; d: number; h: number; f: string }) => (
  <polygon points={pts([x, y, z + h], [x, y + d, z + h], [x, y + d, z], [x, y, z])} fill={f} />
);
const Palo = ({ x, y, z = 0, h, c = '#fff', g = 0.9 }: { x: number; y: number; z?: number; h: number; c?: string; g?: number }) => (
  <polyline points={pts([x, y, z], [x, y, z + h])} stroke={c} strokeWidth={g} strokeLinecap="round" fill="none" />
);
const Linea = ({ a, b, g = 0.7, c = '#fff', dash, o = 0.9 }: { a: V; b: V; g?: number; c?: string; dash?: string; o?: number }) => (
  <polyline points={pts(a, b)} stroke={c} strokeWidth={g} strokeDasharray={dash} opacity={o} fill="none" />
);

/** Gente: cada persona es un cuerpo y una cabeza. Va todo junto por color para que el teléfono no se trabe. */
function Gente({ gente, colores }: { gente: V[]; colores: string[] }) {
  const puntos = (v: V[], dz: number) => v.map(([x, y, z = 0]) => `M${P(x, y, z + dz)}h0`).join('');
  return (
    <g strokeLinecap="round" fill="none">
      {colores.map((c, k) => <path key={k} d={puntos(gente.filter((_, i) => Math.floor(azar(i + 3) * colores.length) === k), 1.1)} stroke={c} strokeWidth={2.1} />)}
      {['#f0c39b', '#c98d62'].map((c, k) => <path key={c} d={puntos(gente.filter((_, i) => i % 3 === 0 === (k === 1)), 2.9)} stroke={c} strokeWidth={1.4} />)}
    </g>
  );
}

function Arbol({ x, y, t = 1 }: { x: number; y: number; t?: number }) {
  const [px, py] = P(x, y).split(',').map(Number);
  return (
    <g transform={`translate(${px} ${py}) scale(${t})`}>
      <ellipse cx="4" cy="0.5" rx="8" ry="3.2" fill="#0b2417" opacity="0.28" />
      <path d="M-0.8 0V-6H0.8V0Z" fill="#5b3d22" />
      <circle cx="0" cy="-10" r="6.2" fill="#1f6b39" />
      <circle cx="-3.6" cy="-7.4" r="4.2" fill="#1f6b39" />
      <circle cx="3.8" cy="-7.2" r="4" fill="#17552d" />
      <circle cx="-1.6" cy="-11.6" r="4" fill="#3b9152" />
    </g>
  );
}

function Torre({ x, y, h = 34 }: { x: number; y: number; h?: number }) {
  const [px, py] = P(x, y, h).split(',').map(Number);
  return (
    <g>
      <Palo x={x} y={y} h={h} c="#5f6a72" g={1.5} />
      <circle cx={px} cy={py - 1} r="13" fill="url(#cd-luz)" />
      <rect x={px - 5} y={py - 4} width="10" height="6" rx="1" fill="#39434a" />
      <path d={`M${px - 3.3} ${py - 2.4}h0M${px} ${py - 2.4}h0M${px + 3.3} ${py - 2.4}h0M${px - 3.3} ${py + 0.4}h0M${px} ${py + 0.4}h0M${px + 3.3} ${py + 0.4}h0`} stroke="#fffbe2" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

const Humo = ({ x, y, z }: { x: number; y: number; z: number }) => {
  const [px, py] = P(x, y, z).split(',').map(Number);
  return <path d={`M${px} ${py}q3 -3 0.5 -6t1.5 -7`} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" fill="none" />;
};

/** Cartelito con el nombre y un punto por nivel. Acá x e y son del dibujo ya proyectado. */
function Cartel({ x, y, n, lvl, max, obra }: { x: number; y: number; n: string; lvl: number; max: number; obra?: boolean }) {
  const w = Math.max(n.length * 4.05 + 8, 29);
  const paso = max > 8 ? 3 : 4.2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y="-6" width={w} height="14.6" rx="5" fill={obra ? '#ffd23e' : '#12161f'} opacity={lvl || obra ? 0.94 : 0.6} />
      <text y="1.6" textAnchor="middle" fontSize="8" fontWeight="700" fontFamily="Barlow, sans-serif" fill={obra ? '#1c1600' : '#fff'}>{n}</text>
      {obra ? (
        <text y="7" textAnchor="middle" fontSize="5" fontWeight="700" fontFamily="Barlow, sans-serif" fill="#1c1600">en obra</text>
      ) : (
        Array.from({ length: max }, (_, i) => <circle key={i} cx={(i - (max - 1) / 2) * paso} cy="5.4" r={paso * 0.32} fill={i < lvl ? '#c8f04b' : '#5d6675'} />)
      )}
    </g>
  );
}

/** Terreno sin construir. */
const Lote = ({ x, y, w, d }: { x: number; y: number; w: number; d: number }) => (
  <>
    <Piso x={x} y={y} w={w} d={d} f="#b79a68" o={0.55} />
    <polygon points={pts([x, y], [x + w, y], [x + w, y + d], [x, y + d])} fill="none" stroke="#fff" strokeWidth="0.7" strokeDasharray="3 2.4" opacity="0.7" />
  </>
);
/** Obra en marcha: andamio, arena y grúa. */
function EnObra({ x, y, w, d }: { x: number; y: number; w: number; d: number }) {
  const gx = x + w - 3, gy = y + 3;
  return (
    <g>
      <Caja x={x + 2} y={y + d - 6} w={6} d={4} h={2.5} c="#d8b878" />
      {[0, 0.33, 0.66, 1].map((k) => <Palo key={k} x={x + 2 + (w - 12) * k} y={y + d} h={11} c="#f0a51e" g={0.9} />)}
      {[4, 8, 11].map((z) => <Linea key={z} a={[x + 2, y + d, z]} b={[x + w - 10, y + d, z]} c="#f0a51e" g={0.9} o={1} />)}
      <Palo x={gx} y={gy} h={38} c="#f4b400" g={1.8} />
      <Linea a={[gx + 6, gy, 36]} b={[gx - 24, gy, 36]} c="#f4b400" g={1.6} o={1} />
      <Linea a={[gx, gy, 41]} b={[gx - 22, gy, 36]} c="#5b4a10" g={0.5} o={1} />
      <Linea a={[gx - 18, gy, 36]} b={[gx - 18, gy, 20]} c="#33383f" g={0.5} o={1} />
      <Caja x={gx - 20} y={gy - 1} z={17} w={4} d={2} h={3} c="#c5563a" />
    </g>
  );
}

// ---------- Tribunas ----------
const FILA = 3.3;
/** Tribuna del costado largo: la cancha queda hacia +y. */
function TribunaLarga({ x0, x1, filas, techo, color, gente, colores, banderas }: { x0: number; x1: number; filas: number; techo: boolean; color: string; gente: number; colores: string[]; banderas: boolean }) {
  const y0 = -7;
  const fondo = y0 - filas * FILA;
  const alto = (i: number) => 2.4 + i * 2.5;
  const capas: ReactNode[] = [];
  for (let i = filas - 1; i >= 0; i--) {
    const y = y0 - (i + 1) * FILA;
    const v: V[] = [];
    const n = Math.floor((x1 - x0 - 3) / 2.7);
    for (let k = 0; k < n; k++) if (azar(k * 7 + i * 131) < gente && k % 14 !== 7) v.push([x0 + 2 + k * 2.7 + azar(k + i * 17) * 0.7, y + 1.7, alto(i)]);
    capas.push(
      <g key={i}>
        <Caja x={x0} y={y} w={x1 - x0} d={FILA} h={alto(i)} c={i % 2 ? '#c7ccd2' : '#d6dade'} techo={i % 2 ? color : tono(color, 0.16)} />
        {Array.from({ length: Math.floor(n / 14) + 1 }, (_, k) => x0 + 2 + (7 + k * 14) * 2.7).filter((x) => x < x1 - 2).map((x) => <Piso key={x} x={x - 1} y={y} w={2.2} d={FILA} z={alto(i)} f="#e9ecef" />)}
        <Gente gente={v} colores={colores} />
      </g>,
    );
  }
  const top = alto(filas - 1);
  const zT = top + 11;
  return (
    <g>
      <Sombra x={x0} y={fondo} w={x1 - x0} d={filas * FILA} h={top * 0.9} />
      <Caja x={x0} y={fondo - 2} w={x1 - x0} d={2} h={top + 4} c={tono(color, -0.15)} />
      {capas}
      {techo && (
        <g>
          {Array.from({ length: 5 }, (_, i) => x0 + 2 + (i * (x1 - x0 - 4)) / 4).map((x) => <Palo key={x} x={x} y={fondo} z={top} h={11} c="#eef1f4" g={1.2} />)}
          <Caja x={x0 - 2} y={fondo - 3} z={zT} w={x1 - x0 + 4} d={filas * FILA * 0.5 + 3} h={1.8} c={color} techo="#f2f4f6" />
          {Array.from({ length: 9 }, (_, i) => x0 + ((i + 0.5) * (x1 - x0)) / 9).map((x) => <Linea key={x} a={[x, fondo - 3, zT + 1.8]} b={[x, fondo + filas * FILA * 0.5, zT + 1.8]} c="#c9ced4" g={0.5} />)}
        </g>
      )}
      {banderas && [x0 + 3, (x0 + x1) / 2, x1 - 3].map((x, i) => <Bandera key={x} x={x} y={fondo - 1} z={techo ? zT + 2 : top + 4} c={colores[i % 2]} />)}
    </g>
  );
}
function Bandera({ x, y, z = 0, c, h = 9 }: { x: number; y: number; z?: number; c: string; h?: number }) {
  const [px, py] = P(x, y, z + h).split(',').map(Number);
  return (
    <>
      <Palo x={x} y={y} z={z} h={h} c="#eef1f4" g={0.8} />
      <path d={`M${px} ${py}q3.5 -1.8 6 0t5 0v4.6q-3 1.4 -5.4 0t-5.6 0z`} fill={c} stroke="#0003" strokeWidth="0.3" />
    </>
  );
}
/** Tribuna detrás del ingoal: la cancha queda hacia +x. */
function TribunaCorta({ y0, y1, filas, color, gente, colores }: { y0: number; y1: number; filas: number; color: string; gente: number; colores: string[] }) {
  const capas: ReactNode[] = [];
  const alto = (i: number) => 2.4 + i * 2.5;
  for (let i = filas - 1; i >= 0; i--) {
    const x = -8 - (i + 1) * FILA;
    const v: V[] = [];
    for (let k = 0; k < Math.floor((y1 - y0 - 3) / 2.7); k++) if (azar(k * 11 + i * 71 + 5) < gente) v.push([x + 1.7, y0 + 2 + k * 2.7, alto(i)]);
    capas.push(
      <g key={i}>
        <Caja x={x} y={y0} w={FILA} d={y1 - y0} h={alto(i)} c="#d6dade" techo={i % 2 ? color : tono(color, 0.16)} />
        <Gente gente={v} colores={colores} />
      </g>,
    );
  }
  return <g>{capas}</g>;
}

// ---------- Edificios ----------
function Gimnasio({ x, y, n, c1 }: { x: number; y: number; n: number; c1: string }) {
  const w = 24 + n * 2.4, d = 17, h = 9 + n * 1.5;
  const f = y + d;
  const vanos = 3 + Math.ceil(n / 2);
  const paso = (w - 4) / vanos;
  return (
    <g>
      <Sombra x={x} y={y} w={w} d={d} h={h} />
      <Caja x={x} y={y} w={w} d={d} h={h} c="#3a414c" techo="#59626f" />
      <Caja x={x - 0.4} y={y - 0.4} z={h} w={w + 0.8} d={d + 0.8} h={1.6} c={c1} techo="#6b7582" />
      {Array.from({ length: vanos }, (_, i) => <Frente key={i} x={x + 2 + i * paso} y={f} z={1} w={paso - 1} h={h * 0.44} f="#ffe3a1" />)}
      {Array.from({ length: vanos }, (_, i) => <Frente key={i} x={x + 2.8 + i * paso} y={f} z={1} w={paso * 0.3} h={h * 0.26} f="#2a2f38" />)}
      {[2, 9].map((k) => <Costado key={k} x={x + w} y={y + k} z={h * 0.35} d={5} h={h * 0.3} f="#e0bd78" />)}
      <text transform={`matrix(${K} .5 0 1 ${P(x + w / 2, f, h * 0.62)})`} textAnchor="middle" fontSize={4.2 + n * 0.25} fontWeight="800" fontStyle="italic" fontFamily="Kanit, sans-serif" fill="#fff">CRIMINAL</text>
      {n >= 3 && <Caja x={x + 4} y={y + 4} z={h + 1.6} w={5} d={4} h={2.5} c="#aeb6bf" />}
      {n >= 3 && <Caja x={x + 13} y={y + 4} z={h + 1.6} w={5} d={4} h={2.5} c="#aeb6bf" />}
      {n >= 5 && <Piso x={x + w - 14} y={y + 3} z={h + 1.7} w={11} d={9} f="#234d7d" />}
    </g>
  );
}
function Quincho({ x, y, n }: { x: number; y: number; n: number }) {
  const w = 17 + n * 4, d = 15;
  const mesas = Array.from({ length: n + 1 }, (_, i) => x + 2 + (i * (w - 3)) / (n + 1));
  return (
    <g>
      <Sombra x={x} y={y} w={w} d={d} h={10} />
      <Piso x={x - 2} y={y - 2} w={w + 8} d={d + 5} f="#cfae80" />
      <Caja x={x} y={y} w={w} d={1.5} h={9} c="#a9683f" />
      <Caja x={x + 1} y={y + 2} w={6} d={2.5} h={5} c="#8a4a32" />
      <Frente x={x + 2} y={y + 4.5} z={1.5} w={4} h={2.2} f="#ff8a2a" />
      {mesas.map((m) => (
        <g key={m}>
          <Gente gente={[[m + 1, y + 7.4], [m + 3, y + 7.4]]} colores={['#2b62d9', '#f4f4f4', '#cf2f35']} />
          <Caja x={m} y={y + 8.6} z={1.8} w={4} d={2} h={0.6} c="#8b5a30" />
          <Gente gente={[[m + 0.6, y + 12], [m + 2.6, y + 12]]} colores={['#f5b301', '#17823f', '#eee']} />
        </g>
      ))}
      {[x, x + w / 2, x + w].map((k) => <Palo key={k} x={k} y={y + d} h={9} c="#6a4425" g={1.4} />)}
      <Palo x={x + w} y={y} h={9} c="#6a4425" g={1.4} />
      <DosAguas x={x} y={y} z={11.5} w={w} d={d * 0.72} h={5} c="#c99a4e" />
      <Caja x={x + 3} y={y + 1} z={12} w={2.6} d={2.6} h={7} c="#8a4a32" />
      <Humo x={x + 4.3} y={y + 2.3} z={20} />
      {n >= 3 && [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => <path key={k} d={`M${P(x + w * k, y + d, 9 - Math.sin(k * Math.PI) * 1.5)}h0`} stroke="#fff3b0" strokeWidth="1.8" strokeLinecap="round" />)}
    </g>
  );
}
function Viejos({ x, y, n, c1 }: { x: number; y: number; n: number; c1: string }) {
  const d = 14;
  if (n === 1) {
    return (
      <g>
        <Sombra x={x} y={y} w={22} d={d} h={9} />
        <Piso x={x - 1} y={y - 1} w={25} d={d + 3} f="#cdbb98" />
        {[x, x + 22].map((k) => <Palo key={k} x={k} y={y} h={10} c="#7a5230" g={1.4} />)}
        {[x + 3, x + 13].map((k) => (
          <g key={k}>
            <Gente gente={[[k + 1, y + 8], [k + 3.4, y + 8], [k + 5.6, y + 8]]} colores={['#7c8794', '#8a6a48', '#44566b']} />
            <Caja x={k} y={y + 9} z={1} w={7} d={2} h={0.8} c="#a9713f" />
          </g>
        ))}
        {[x, x + 22].map((k) => <Palo key={k} x={k} y={y + d} h={8} c="#7a5230" g={1.4} />)}
        <polygon points={pts([x - 1, y - 1, 12], [x + 23, y - 1, 12], [x + 23, y + 7, 9.6], [x - 1, y + 7, 9.6])} fill="#a7b0b8" />
        {[3, 7, 11, 15, 19].map((k) => <Linea key={k} a={[x + k, y - 1, 12]} b={[x + k, y + 7, 9.6]} c="#87919a" g={0.5} />)}
      </g>
    );
  }
  const w = [0, 0, 22, 25, 29][n];
  const pared = ['', '', '#efdcb4', '#bb6248', '#f4eee0'][n];
  const techo = ['', '', '#a5482f', '#6d3b2a', '#3b4a58'][n];
  const f = y + d;
  const h = 8.5;
  return (
    <g>
      <Sombra x={x} y={y} w={w} d={d} h={h + 3} />
      {n === 4 && <Piso x={x - 2} y={f} w={w + 4} d={9} f="#a97a4d" />}
      <Caja x={x} y={y} w={w} d={d} h={h} c={pared} />
      {Array.from({ length: n + 1 }, (_, i) => x + 2 + (i * (w - 3)) / (n + 1)).map((k, i) =>
        i === 1 ? <Frente key={k} x={k} y={f} z={0} w={3.6} h={6} f={c1} /> : <Frente key={k} x={k} y={f} z={2.4} w={3.8} h={3.6} f="#ffe08a" />,
      )}
      <Costado x={x + w} y={y + 4} z={2.4} d={5} h={3.6} f="#e0b860" />
      <DosAguas x={x} y={y} z={h} w={w} d={d} h={6} c={techo} pared={pared} />
      <Caja x={x + w - 6} y={y + 3} z={h + 3} w={n === 2 ? 1.4 : 3} d={n === 2 ? 1.4 : 3} h={6.5} c={n === 2 ? '#3a3f45' : '#96503a'} />
      <Humo x={x + w - 4.5} y={y + 4.5} z={h + 10.5} />
      {n === 4 && [2, 9, 18, 24].map((k) => (
        <g key={k}>
          <Caja x={x + k} y={f + 3} w={4} d={3} h={1.8} c="#8a4a22" />
          <Caja x={x + k} y={f + 2.4} w={4} d={0.9} h={3.8} c="#743b18" />
          <Gente gente={[[x + k + 2, f + 4.6, 0.8]]} colores={['#44566b']} />
        </g>
      ))}
    </g>
  );
}
function Casa({ x, y, n, c1 }: { x: number; y: number; n: number; c1: string }) {
  const w = 17, d = 20, p = 7.2;
  return (
    <g>
      <Sombra x={x} y={y} w={w} d={d} h={n * p} />
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <Caja x={x} y={y} z={i * p} w={w} d={d} h={p} c="#ecc9a0" />
          <Frente x={x} y={y + d} z={i * p} w={w} h={0.8} f="#c99a6b" />
          {[2, 7.2, 12.2].map((k, j) => (i === 0 && j === 1 ? <Frente key={k} x={x + k} y={y + d} z={0} w={3.2} h={5.4} f={c1} /> : <Frente key={k} x={x + k} y={y + d} z={i * p + 2} w={3.2} h={3.4} f={(i + j) % 3 ? '#ffe28f' : '#7fb0cf'} />))}
          {[2.5, 8.5, 14.5].map((k, j) => <Costado key={k} x={x + w} y={y + k} z={i * p + 2} d={3.2} h={3.4} f={(i + j) % 2 ? '#dcbb69' : '#5f8fae'} />)}
        </g>
      ))}
      <DosAguas x={x} y={y} z={n * p} w={w} d={d} h={6} c="#b5472f" pared="#ecc9a0" />
    </g>
  );
}
function Oficina({ x, y, n, c1 }: { x: number; y: number; n: number; c1: string }) {
  const pisos = 1 + Math.ceil(n / 3), w = 15, d = 17, p = 6.4;
  const h = pisos * p;
  return (
    <g>
      <Sombra x={x} y={y} w={w} d={d} h={h} />
      <Caja x={x} y={y} w={w} d={d} h={h} c="#dfe8ee" />
      {Array.from({ length: pisos }, (_, i) => (
        <g key={i}>
          <Frente x={x + 0.8} y={y + d} z={i * p + 1.3} w={w - 1.6} h={p - 2.2} f="#6fa9cf" />
          <polygon points={pts([x + 3, y + d, i * p + p - 0.9], [x + 6, y + d, i * p + p - 0.9], [x + 4, y + d, i * p + 1.3], [x + 1, y + d, i * p + 1.3])} fill="#fff" opacity="0.4" />
          <Costado x={x + w} y={y + 0.8} z={i * p + 1.3} d={d - 1.6} h={p - 2.2} f="#427697" />
        </g>
      ))}
      <Caja x={x - 0.4} y={y - 0.4} z={h} w={w + 0.8} d={d + 0.8} h={1.5} c={c1} techo="#b9c5ce" />
      <Caja x={x + 4} y={y + 4} z={h + 1.5} w={4} d={4} h={2} c="#9aa7b1" />
    </g>
  );
}

/** Cancha de entrenamiento: de un potrero a un centro con máquina de scrum y luces. */
function Entrenamiento({ x, y, n, c1 }: { x: number; y: number; n: number; c1: string }) {
  const w = 32, d = 38;
  return (
    <g>
      <Piso x={x} y={y} w={w} d={d} f={n === 0 ? '#93a552' : n === 1 ? '#55a350' : '#3c9a50'} />
      {n === 0 && [[6, 9], [15, 24], [22, 12]].map(([a, b]) => <Piso key={a} x={x + a} y={y + b} w={7} d={5} f="#a98b58" o={0.7} />)}
      {n >= 2 && [0, 2, 4].map((i) => <Piso key={i} x={x} y={y + (i * d) / 6} w={w} d={d / 6} f="#fff" o={0.09} />)}
      <polygon points={pts([x, y], [x + w, y], [x + w, y + d], [x, y + d])} fill="none" stroke="#fff" strokeWidth="0.8" opacity={n ? 0.9 : 0.4} />
      {n >= 1 && <Linea a={[x, y + d / 2]} b={[x + w, y + d / 2]} />}
      <path d={[0, 1, 2, 3, 4].map((i) => `M${P(x + 6 + i * 5, y + 30)}h0`).join('')} stroke="#ff7a1a" strokeWidth="1.9" strokeLinecap="round" />
      {n >= 2 && [5, 11, 17].map((k) => <Caja key={k} x={x + k} y={y + 7} w={2} d={2} h={5} c={c1} />)}
      {n >= 4 && (
        <g>
          <Caja x={x + 21} y={y + 20} w={7} d={2.5} h={4} c="#e0a31b" />
          <Caja x={x + 21} y={y + 22.5} w={7} d={1.3} h={3} c="#2f353d" />
        </g>
      )}
      <Gente gente={[[x + 8, y + 24], [x + 14, y + 25], [x + 20, y + 29], [x + 12, y + 13], [x + 25, y + 12]]} colores={[c1, '#f5b301']} />
      {n >= 5 && (
        <g>
          <Caja x={x + 2} y={y - 9} w={w - 4} d={7} h={6} c="#e8ecef" techo={c1} />
          {[4, 11, 18, 25].map((k) => <Frente key={k} x={x + k} y={y - 2} z={0.8} w={4} h={3.4} f="#7fb0cf" />)}
        </g>
      )}
      {n >= 3 && <Torre x={x + w + 1} y={y + 2} h={26} />}
      {n >= 4 && <Torre x={x + w + 1} y={y + d - 2} h={26} />}
    </g>
  );
}

const Auto = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <>
    <Piso x={x - 0.3} y={y - 0.3} w={4.4} d={8} f="#000" o={0.2} />
    <Caja x={x} y={y} z={0.5} w={3.8} d={7.2} h={1.8} c={c} />
    <Caja x={x + 0.3} y={y + 1.8} z={2.3} w={3.2} d={3.6} h={1.5} c="#2c3a47" techo={c} />
  </>
);

/** Palos en la línea x, mirando a lo largo de la cancha. */
const Hache = ({ x }: { x: number }) => (
  <g>
    {[29.2, 34.8].map((y) => <Palo key={y} x={x} y={y} h={17} g={1.3} />)}
    <Linea a={[x, 29.2, 5]} b={[x, 34.8, 5]} g={1.3} o={1} />
    {[29.2, 34.8].map((y) => <Palo key={y} x={x} y={y} h={3.4} c="#cf2f35" g={2.2} />)}
  </g>
);

export function ClubDibujo({ c }: { c: Club }) {
  const n = (k: InstKey) => nivelInst(c, k);
  const t = n('tribunas');
  const ofi = n('bolsa') + n('convenio') + n('marcas');
  const obra = new Set<InstKey>(c.obras.map((o) => o.tipo));
  const [c1, c2] = c.colores;
  const hinchas = [c1, c2, c.color3 ?? '#f4f4f4', '#39424e', c1];
  // Las tribunas crecen a lo largo y para arriba.
  const mitad = 27 + t * 3.2;
  const lleno = 0.5 + t * 0.045;
  const resumen = `El club desde arriba: tribunas nivel ${t}, gimnasio ${n('gimnasio')}, cancha de entrenamiento ${n('campo')}, quincho ${n('quincho')}, lugar de los viejos ${n('viejos')}, casa del club ${n('casa')}, oficina ${ofi}.`;
  const edificio = (k: InstKey, x: number, y: number, w: number, d: number, e: ReactNode) => (
    <>
      {n(k) ? e : <Lote x={x} y={y} w={w} d={d} />}
      {obra.has(k) && <EnObra x={x} y={y} w={w} d={d} />}
    </>
  );
  return (
    <svg viewBox="-122 -66 272 206" className="stadium" role="img" aria-label={resumen}>
      <defs>
        <linearGradient id="cd-pasto" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#8cc063" />
          <stop offset="1" stopColor="#5a9c4a" />
        </linearGradient>
        <linearGradient id="cd-sol" x1="0" y1="0" x2="1" y2="0.9">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.38" />
          <stop offset="0.45" stopColor="#ffe9a8" stopOpacity="0" />
          <stop offset="1" stopColor="#0c2a4a" stopOpacity="0.26" />
        </linearGradient>
        <radialGradient id="cd-luz">
          <stop offset="0" stopColor="#fff8cf" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff8cf" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-122" y="-66" width="272" height="206" fill="url(#cd-pasto)" />
      {/* calle y caminos */}
      <Piso x={-60} y={121} w={260} d={15} f="#5b636c" />
      <Linea a={[-60, 128.5]} b={[200, 128.5]} dash="6 5" g={0.8} o={0.8} />
      <Piso x={163} y={-60} w={11} d={181} f="#5b636c" />
      <Linea a={[168.5, -60]} b={[168.5, 118]} dash="6 5" g={0.8} o={0.8} />
      <Piso x={160} y={-60} w={3} d={181} f="#cfd3d0" />
      <Piso x={-60} y={118} w={223} d={3} f="#cfd3d0" />
      <Piso x={-14} y={71} w={162} d={5} f="#dccfae" />
      <Piso x={105} y={-26} w={5} d={145} f="#dccfae" />
      {/* arboleda del fondo */}
      {[[-52, 4], [-46, -12], [-34, -24], [-22, -40], [-6, -50], [14, -58], [-60, 22], [-44, 30], [-58, 40], [-38, 58], [-50, 66], [-34, 78]].map(([x, y], i) => <Arbol key={i} x={x} y={y} t={0.95 + azar(i) * 0.5} />)}

      {n('campo') >= 3 && [-5, 69].map((y) => <Torre key={y} x={-6} y={y} h={40} />)}
      {/* tribunas */}
      {t >= 2 && <Sombra x={-10 - Math.min(6, t - 1) * FILA} y={10} w={8} d={44} h={6} />}
      <TribunaLarga x0={50 - mitad} x1={50 + mitad} filas={2 + Math.min(6, t)} techo={t >= 4} color={c1} gente={lleno} colores={hinchas} banderas={t >= 6} />
      {obra.has('tribunas') && <EnObra x={50 + mitad - 22} y={-26} w={24} d={16} />}

      {/* cancha */}
      <Piso x={-5} y={-4} w={110} d={72} f="#3a8a45" />
      <Piso x={0} y={0} w={100} d={64} f="#45a055" />
      {Array.from({ length: 5 }, (_, i) => <Piso key={i} x={i * 20} y={0} w={10} d={64} f="#3b934b" />)}
      <polygon points={pts([0, 0], [100, 0], [100, 64], [0, 64])} fill="none" stroke="#fff" strokeWidth="1" />
      {[8, 92, 50].map((x) => <Linea key={x} a={[x, 0]} b={[x, 64]} g={0.9} o={1} />)}
      {[28, 72].map((x) => <Linea key={x} a={[x, 0]} b={[x, 64]} g={0.7} />)}
      {[41, 59, 13, 87].map((x) => <Linea key={x} a={[x, 0]} b={[x, 64]} g={0.6} dash="2.4 2.4" />)}
      {[5, 15, 49, 59].map((y) => <Linea key={y} a={[13, y]} b={[87, y]} g={0.5} dash="1.6 5" />)}
      {t >= 2 && <TribunaCorta y0={10} y1={54} filas={Math.min(6, t - 1)} color={c1} gente={lleno} colores={hinchas} />}
      <Hache x={8} />
      <Gente gente={[[30, 12], [33, 20], [36, 29], [39, 38], [43, 47], [30, 34], [26, 26]]} colores={[c1]} />
      <Gente gente={[[50, 14], [51, 23], [52, 33], [52, 42], [53, 51], [62, 30], [66, 44]]} colores={['#f4f4f4']} />
      <path d={`M${P(39, 30, 2)}l1.4 .5`} stroke="#8a4a1e" strokeWidth="2" strokeLinecap="round" />
      <Hache x={92} />
      {[[0, 0], [100, 0], [0, 64], [100, 64]].map(([x, y]) => <Palo key={`${x}${y}`} x={x} y={y} h={3.5} c="#ffd23e" g={1} />)}

      {/* a la derecha: entrenamiento, oficina y casa */}
      <Entrenamiento x={114} y={-22} n={n('campo')} c1={c1} />
      {obra.has('campo') && <EnObra x={116} y={-4} w={24} d={18} />}
      {ofi > 0 ? <Oficina x={115} y={30} n={ofi} c1={c1} /> : <Lote x={115} y={30} w={15} d={17} />}
      {edificio('casa', 115, 66, 17, 20, <Casa x={115} y={66} n={n('casa')} c1={c1} />)}

      {/* adelante: viejos, quincho y gimnasio */}
      {edificio('viejos', -12, 84, 24, 14, <Viejos x={-12} y={84} n={n('viejos')} c1={c1} />)}
      {edificio('quincho', 28, 84, 22, 15, <Quincho x={28} y={84} n={n('quincho')} />)}
      {edificio('gimnasio', 66, 82, 28, 17, <Gimnasio x={66} y={82} n={n('gimnasio')} c1={c1} />)}

      {/* estacionamiento y entrada */}
      <Piso x={138} y={62} w={22} d={44} f="#7d858d" />
      {[0, 1, 2, 3, 4, 5].map((i) => <Linea key={i} a={[139, 64 + i * 8]} b={[148, 64 + i * 8]} g={0.6} />)}
      <Auto x={141} y={64.5} c="#cf3b3b" />
      <Auto x={141} y={80.5} c="#eef0f2" />
      <Auto x={152} y={72} c="#2f6fb5" />
      <Auto x={152} y={94} c="#39424e" />
      <Auto x={20} y={124} c="#f0b429" />
      <Auto x={166} y={40} c="#eef0f2" />
      {[[12, 112], [57, 112], [-30, 112], [176, 20], [178, 52], [176, 84], [186, 66], [188, 34], [34, 146], [2, 150], [66, 150], [18, 158], [96, 148]].map(([x, y], i) => <Arbol key={i} x={x} y={y} t={i < 3 ? 0.6 : 0.8 + azar(i) * 0.4} />)}
      
      <rect x="-122" y="-66" width="272" height="206" fill="url(#cd-sol)" pointerEvents="none" />

      <Cartel x={112} y={-32} n="Tribunas" lvl={t} max={8} obra={obra.has('tribunas')} />
      <Cartel x={116} y={87} n="Entrenamiento" lvl={n('campo')} max={5} obra={obra.has('campo')} />
      <Cartel x={74} y={101} n="Oficina" lvl={ofi} max={11} />
      <Cartel x={41} y={119} n="Casa" lvl={n('casa')} max={3} obra={obra.has('casa')} />
      <Cartel x={-94} y={62} n="Los viejos" lvl={n('viejos')} max={4} obra={obra.has('viejos')} />
      <Cartel x={-55} y={82} n="Quincho" lvl={n('quincho')} max={3} obra={obra.has('quincho')} />
      <Cartel x={-15} y={106} n="Gimnasio" lvl={n('gimnasio')} max={5} obra={obra.has('gimnasio')} />
    </svg>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import type { CopaId } from '../engine/copas';

/*
 * Las copas de la vitrina, dibujadas en código. Cada una se arma con piezas torneadas: se escribe solo
 * el perfil derecho (radio desde el centro, altura) y Pieza lo espeja y le da brillo de metal.
 * Grilla de 100 x 130: el centro es x = 50 y el estante está en y = 128. Para una copa nueva, sumar una
 * función a DIBUJOS.
 */
type Metal = 'oro' | 'plata' | 'bronce' | 'madera' | 'cristal' | 'azul';
type Paso = [number, number] | [number, number, number, number];

const TONOS: Record<Metal, string[]> = {
  oro: ['#8a5a0c', '#f3c445', '#fff6c9', '#e0a21b', '#9c680f', '#dcae45'],
  plata: ['#68717f', '#d3dae4', '#ffffff', '#a9b3c1', '#717b8a', '#c9d1dc'],
  bronce: ['#64320f', '#cf8447', '#ffdcb8', '#b0642a', '#6f3812', '#bf7f4d'],
  madera: ['#2b1710', '#6b3d27', '#8d5638', '#55301f', '#2f1a12', '#4d2c1d'],
  cristal: ['#7fb2cf', '#dff3fc', '#ffffff', '#a9d4ea', '#7ba9c6', '#d3edf9'],
  azul: ['#0d2a55', '#2f6fc0', '#a9d2ff', '#1f569e', '#0c2650', '#2d63a6'],
};
const CORTES = [0, 0.2, 0.34, 0.58, 0.84, 1];

const url = (m: Metal) => `url(#trofeo-${m})`;

/** Los brillos de metal. Va una sola vez en la pantalla que muestra copas. */
export function TrofeoDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {(Object.keys(TONOS) as Metal[]).map((m) => (
          <linearGradient key={m} id={`trofeo-${m}`}>
            {TONOS[m].map((c, i) => <stop key={i} offset={CORTES[i]} stopColor={c} />)}
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

/** Una pieza torneada. Cada paso es [radio, y] o, con curva, [radio de control, y de control, radio, y]. */
function Pieza({ m, p }: { m: Metal; p: Paso[] }) {
  const pto = (r: number, y: number, s: 1 | -1) => `${50 + s * r} ${y}`;
  const fin = (s: Paso): [number, number] => (s.length === 2 ? s : [s[2], s[3]]);
  let d = `M${pto(...fin(p[0]), 1)}`;
  for (const s of p.slice(1)) d += s.length === 2 ? `L${pto(s[0], s[1], 1)}` : `Q${pto(s[0], s[1], 1)} ${pto(s[2], s[3], 1)}`;
  d += `L${pto(...fin(p[p.length - 1]), -1)}`;
  for (let i = p.length - 1; i > 0; i--) {
    const s = p[i];
    const hasta = pto(...fin(p[i - 1]), -1);
    d += s.length === 2 ? `L${hasta}` : `Q${pto(s[0], s[1], -1)} ${hasta}`;
  }
  return <path d={`${d}Z`} fill={url(m)} />;
}

/** La boca de la copa, vista apenas desde arriba. */
const Boca = ({ m, r, y, h = 4 }: { m: Metal; r: number; y: number; h?: number }) => (
  <>
    <ellipse cx="50" cy={y} rx={r} ry={h} fill={url(m)} />
    <ellipse cx="50" cy={y + 0.4} rx={r - 2.2} ry={h - 1.5} fill={TONOS[m][0]} />
  </>
);

/** Base de madera con su chapita. */
const Base = ({ y = 110, r = 24, chapa = 'oro' }: { y?: number; r?: number; chapa?: Metal }) => (
  <>
    <Pieza m="madera" p={[[r - 3, y], [r - 2, y + 3], [r, 124], [r + 2, 124], [r + 2, 128]]} />
    <rect x="39" y={y + 5} width="22" height={Math.max(5, 119 - y)} rx="1" fill={url(chapa)} />
  </>
);

/** Las dos asas. */
function Asas({ m, d, w = 4.5 }: { m: Metal; d: string; w?: number }) {
  const t = TONOS[m];
  return (
    <>
      {['', 'translate(100 0) scale(-1 1)'].map((tr) => (
        <g key={tr} transform={tr || undefined} fill="none" strokeLinecap="round">
          <path d={d} stroke={t[0]} strokeWidth={w} />
          <path d={d} stroke={t[1]} strokeWidth={w - 1.6} />
          <path d={d} stroke={t[2]} strokeWidth={w / 5} />
        </g>
      ))}
    </>
  );
}

const estrella = (cx: number, cy: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const k = i % 2 ? r * 0.42 : r;
    return `${(cx + Math.cos(a) * k).toFixed(2)} ${(cy + Math.sin(a) * k).toFixed(2)}`;
  }).join('L')}Z`;

const Ovalada = ({ m, cx = 50, cy, rx, ry, giro = 0 }: { m: Metal; cx?: number; cy: number; rx: number; ry: number; giro?: number }) => (
  <g transform={`rotate(${giro} ${cx} ${cy})`}>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={url(m)} />
    <path d={`M${cx - rx} ${cy}Q${cx} ${cy + ry * 0.7} ${cx + rx} ${cy}`} fill="none" stroke={TONOS[m][0]} strokeWidth="1" opacity="0.7" />
    <path d={`M${cx - rx * 0.32} ${cy - ry * 0.35}H${cx + rx * 0.32}`} stroke={TONOS[m][0]} strokeWidth="1.3" strokeDasharray="2 1.6" opacity="0.8" />
  </g>
);

const DIBUJOS: Record<CopaId, () => ReactNode> = {
  // Copa grande de oro con asas.
  top14: () => (
    <>
      <Asas m="oro" d="M25 24C3 18 2 52 32 60" />
      <Pieza m="oro" p={[[27, 15], [28, 44, 16, 62], [10, 71, 5, 74], [5, 78]]} />
      <Boca m="oro" r={27} y={15} />
      <path d="M24.5 32Q50 39 75.5 32" fill="none" stroke="#8a5a0c" strokeWidth="1.2" />
      <path d={estrella(50, 49, 8)} fill="#8a5a0c" opacity="0.75" />
      <Pieza m="oro" p={[[4, 78], [8, 81], [4, 84], [4, 96], [16, 100, 19, 108], [19, 111]]} />
      <Base />
    </>
  ),
  // Oro con tapa y corona.
  super: () => (
    <>
      <Asas m="oro" d="M28 40C8 32 10 66 34 70" />
      <Pieza m="oro" p={[[24, 36], [25, 62, 12, 74], [7, 79, 4, 80], [4, 84]]} />
      <path d="M27 50Q50 57 73 50" fill="none" stroke="#fff6c9" strokeWidth="3.4" />
      <path d="M27 50Q50 57 73 50" fill="none" stroke="#b3262e" strokeWidth="2" />
      <Pieza m="oro" p={[[6, 22], [20, 25, 26, 34], [26, 38]]} />
      <path d="M36 22L32 5L42 13L50 2L58 13L68 5L64 22Z" fill={url('oro')} stroke="#8a5a0c" strokeWidth="0.8" strokeLinejoin="round" />
      {[[32, 5], [50, 2.6], [68, 5]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.4" fill={url('oro')} stroke="#8a5a0c" strokeWidth="0.5" />)}
      {[41, 50, 59].map((x) => <circle key={x} cx={x} cy="17.5" r="1.8" fill="#b3262e" />)}
      <Pieza m="oro" p={[[3.5, 84], [8, 87], [3.5, 90], [3.5, 98], [14, 101, 17, 110]]} />
      <Base y={109} r={22} />
    </>
  ),
  // Jarra de plata con pico, tapa y una sola asa.
  copa: () => (
    <>
      <g fill="none" strokeLinecap="round">
        <path d="M62 26C92 22 88 66 69 72" stroke="#68717f" strokeWidth="5" />
        <path d="M62 26C92 22 88 66 69 72" stroke="#d3dae4" strokeWidth="3.2" />
        <path d="M62 26C92 22 88 66 69 72" stroke="#fff" strokeWidth="0.9" />
      </g>
      <path d="M40 24L24 17Q27 33 41 39Z" fill={url('plata')} />
      <Pieza m="plata" p={[[12, 22], [9, 36], [10, 44, 21, 54], [28, 68, 15, 84], [9, 90, 7, 92]]} />
      <Pieza m="plata" p={[[2, 12], [11, 14, 13, 22], [13, 24]]} />
      <circle cx="50" cy="9.5" r="4" fill={url('plata')} />
      <path d="M28 58Q50 66 72 58M27 70Q50 78 73 70" fill="none" stroke="#68717f" strokeWidth="1.1" />
      <Ovalada m="oro" cy={67.5} rx={8} ry={4.6} giro={-18} />
      <Pieza m="plata" p={[[5, 92], [5, 97], [15, 100, 18, 109]]} />
      <Base y={108} r={22} chapa="plata" />
    </>
  ),
  // Esfera azul con la Cruz del Sur, sobre una columna de oro.
  intl: () => (
    <>
      <circle cx="50" cy="32" r="25" fill={url('azul')} />
      <path d="M25 32H75M50 7Q30 32 50 57M50 7Q70 32 50 57M29 18Q50 26 71 18M29 46Q50 38 71 46" fill="none" stroke="#a9d2ff" strokeWidth="0.7" opacity="0.55" />
      {[[50, 16, 4.2], [51, 48, 4.8], [38, 30, 4], [63, 28, 4], [57, 37, 2.4]].map(([x, y, r]) => <path key={y} d={estrella(x, y, r)} fill="#fff6c9" />)}
      <Asas m="oro" d="M24 30C20 52 34 64 45 68" w={5} />
      <Pieza m="oro" p={[[12, 58], [11, 64, 5, 68], [4, 84], [6, 96, 18, 104], [18, 110]]} />
      <Pieza m="oro" p={[[7, 74], [8, 76], [7, 78]]} />
      <Base y={109} r={22} />
    </>
  ),
  // Copa alta de plata con espigas.
  pampA: () => (
    <>
      <Pieza m="plata" p={[[20, 12], [22, 40, 15, 62], [11, 74, 5, 78], [5, 82]]} />
      <Boca m="plata" r={20} y={12} h={3.4} />
      <Asas m="plata" d="M32 62C14 58 16 30 30 22" w={4} />
      {[1, -1].map((s) => (
        <g key={s} transform={s < 0 ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M50 66Q62 56 61 32" fill="none" stroke="#8a5a0c" strokeWidth="1.1" />
          {[34, 40, 46, 52].map((y) => <g key={y} fill="#d79a17"><ellipse cx="64" cy={y} rx="1.9" ry="3.8" transform={`rotate(28 64 ${y})`} /><ellipse cx="57.6" cy={y + 1} rx="1.9" ry="3.8" transform={`rotate(-28 57.6 ${y})`} /></g>)}
          <ellipse cx="61" cy="28.5" rx="1.9" ry="4" fill="#d79a17" />
        </g>
      ))}
      <Pieza m="plata" p={[[4, 82], [9, 85], [4, 88], [4, 98], [15, 101, 18, 111]]} />
      <Base chapa="plata" r={22} />
    </>
  ),
  // Copa de bronce, más baja.
  pampB: () => (
    <>
      <Asas m="bronce" d="M30 44C12 42 14 68 36 72" w={4} />
      <Pieza m="bronce" p={[[21, 37], [22, 62, 11, 74], [7, 79, 4, 81], [4, 85]]} />
      <Boca m="bronce" r={21} y={37} h={3.4} />
      <ellipse cx="50" cy="58" rx="3" ry="6" fill="#64320f" opacity="0.8" />
      {[1, -1].map((s) => <ellipse key={s} cx={50 + s * 6} cy="60" rx="2.3" ry="5" transform={`rotate(${s * 32} ${50 + s * 6} 60)`} fill="#64320f" opacity="0.8" />)}
      <Pieza m="bronce" p={[[3.5, 85], [7, 88], [3.5, 91], [3.5, 99], [13, 102, 16, 111]]} />
      <Base chapa="bronce" r={20} />
    </>
  ),
  // Plato de plata con el sol del verano, en su atril.
  seven: () => (
    <>
      <path d="M31 88L24 124M69 88L76 124" stroke="#2b1710" strokeWidth="6" strokeLinecap="round" />
      <circle cx="50" cy="66" r="37" fill={url('plata')} />
      <circle cx="50" cy="66" r="36" fill="none" stroke="#68717f" strokeWidth="1" />
      <circle cx="50" cy="66" r="27" fill="none" stroke="#68717f" strokeWidth="1.2" opacity="0.8" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M50 45L53 53H47Z" fill="#e0a21b" transform={`rotate(${i * 30} 50 66)`} />)}
      <circle cx="50" cy="66" r="12" fill={url('oro')} />
      <text x="50" y="72" textAnchor="middle" fontFamily="Kanit, sans-serif" fontWeight="800" fontStyle="italic" fontSize="17" fill="#6d4508">7</text>
      <Pieza m="madera" p={[[30, 119], [32, 128]]} />
    </>
  ),
  // Copa fina de oro con la pelota arriba.
  mundial: () => (
    <>
      <Ovalada m="oro" cy={15} rx={17} ry={10.5} giro={-24} />
      <Pieza m="oro" p={[[9, 25], [5, 30], [17, 34, 20, 44], [20, 66, 8, 80], [5, 84]]} />
      <Asas m="oro" d="M31 42C10 40 18 76 41 80" w={4.2} />
      <path d="M30 46Q50 53 70 46" fill="none" stroke="#8a5a0c" strokeWidth="1.1" />
      {[38, 46, 54, 62].map((x) => <path key={x} d={`M${x} 52Q${50 + (x - 50) * 0.75} 68 ${50 + (x - 50) * 0.3} 80`} fill="none" stroke="#8a5a0c" strokeWidth="0.9" opacity="0.7" />)}
      <Pieza m="oro" p={[[4, 84], [9, 87], [4, 90], [4, 97], [17, 100, 21, 110], [21, 113]]} />
      <Pieza m="azul" p={[[22, 112], [24, 124], [26, 124], [26, 128]]} />
      <rect x="39" y="115" width="22" height="7" rx="1" fill={url('oro')} />
    </>
  ),
  // Anillo de oro alrededor de una pelota de cristal.
  nations: () => (
    <>
      <circle cx="50" cy="42" r="33" fill="none" stroke={url('oro')} strokeWidth="8" />
      <circle cx="50" cy="42" r="37" fill="none" stroke="#8a5a0c" strokeWidth="0.8" />
      <circle cx="50" cy="42" r="29" fill="none" stroke="#8a5a0c" strokeWidth="0.8" />
      <Ovalada m="cristal" cy={42} rx={24} ry={14.5} giro={-32} />
      <Pieza m="oro" p={[[10, 74], [5, 82], [5, 94], [8, 102, 20, 108], [20, 112]]} />
      <Base r={25} />
    </>
  ),
  // Ponchera ancha de plata con seis gajos.
  seis: () => (
    <>
      <Asas m="plata" d="M17 46C2 42 6 66 24 68" w={4} />
      <Pieza m="plata" p={[[35, 38], [34, 66, 16, 80], [9, 85, 7, 86], [7, 90]]} />
      {[-26, -15.6, -5.2, 5.2, 15.6, 26].map((x, i) => <path key={x} d={`M${50 + x - 4} ${51 - Math.abs(x) * 0.07}h8v7a4 4.6 0 0 1 -8 0z`} fill={['#c8202f', '#1f5fb5', '#17823f', '#2a7fd0', '#14306b', '#a3162a'][i]} stroke="#fff" strokeWidth="0.8" />)}
      <Boca m="plata" r={35} y={38} h={5} />
      <Pieza m="plata" p={[[6, 90], [11, 93], [6, 96], [8, 103, 21, 109], [21, 112]]} />
      <Base chapa="plata" r={26} />
    </>
  ),
  // Copa de cristal facetado con pie de plata.
  rc: () => (
    <>
      <path d="M22 14H78L66 66L50 82L34 66Z" fill={url('cristal')} />
      <path d="M22 14L40 24L50 82L60 24L78 14M40 24H60M40 24L34 66M60 24L66 66M22 14L50 8L78 14" fill="none" stroke="#fff" strokeWidth="1" opacity="0.9" />
      <path d="M22 14L50 8L78 14L60 24H40Z" fill="#eaf8ff" opacity="0.85" />
      <path d="M40 24H60L50 82Z" fill="#5f9fc4" opacity="0.35" />
      <path d={estrella(50, 40, 7)} fill="#e0a21b" />
      <Pieza m="plata" p={[[12, 72], [10, 80, 5, 84], [5, 98], [16, 101, 19, 111]]} />
      <Base chapa="plata" r={23} />
    </>
  ),
  primB: () => <Simple m="plata" />,
  primC: () => <Simple m="bronce" />,
};

const Simple = ({ m }: { m: Metal }) => (
  <>
    <Pieza m={m} p={[[20, 28], [20, 58, 10, 70], [5, 76, 4, 80]]} />
    <Boca m={m} r={20} y={28} h={3.4} />
    <path d={estrella(50, 50, 8)} fill={TONOS[m][0]} opacity="0.7" />
    <Pieza m={m} p={[[4, 80], [8, 83], [4, 86], [4, 98], [14, 101, 17, 111]]} />
    <Base chapa={m} r={21} />
  </>
);

/** Una copa. Con `falta`, solo la silueta. */
export function Trofeo({ id, size = 90, falta, style }: { id: CopaId; size?: number; falta?: boolean; style?: CSSProperties }) {
  return (
    <svg className={`trofeo${falta ? ' falta' : ''}`} width={size / 1.3} height={size} viewBox="0 0 100 130" style={style} aria-hidden="true">
      {DIBUJOS[id]()}
    </svg>
  );
}

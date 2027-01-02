// La vitrina: todas las copas que ganó el DT, con el club o la selección que dirigía.
import { COPA_NOMBRE } from './cup';
import { INTL_NOMBRE } from './internacional';
import { SEVEN_NOMBRE } from './seven';
import type { Fixture, GameState, SeasonRecord } from './types';

export type CopaId = 'top14' | 'super' | 'pampA' | 'pampB' | 'copa' | 'intl' | 'seven' | 'mundial' | 'nations' | 'seis' | 'rc' | 'primB' | 'primC';

export interface CopaGanada {
  tipo: CopaId;
  temporada: number;
  clubId?: string;
  paisId?: string;
  /** Cómo fue la final: "24 - 17 a Tal club". */
  detalle?: string;
  /** Todavía no la viste en la vitrina. */
  nueva?: boolean;
}

export interface CopaInfo {
  id: CopaId;
  nombre: string;
  /** Cómo se gana. */
  como: string;
  estante: 'club' | 'seleccion';
  /** De categorías que ya no existen: se muestra solo si la ganaste. */
  vieja?: boolean;
}

export const COPAS: CopaInfo[] = [
  { id: 'top14', nombre: 'Top 14', como: 'Ganá la final del Top 14.', estante: 'club' },
  { id: 'super', nombre: 'Final de Campeones', como: 'Ganá el partido entre el campeón del Top 14 y el del Pampeano A.', estante: 'club' },
  { id: 'copa', nombre: COPA_NOMBRE, como: 'Ganá la copa por eliminación que se juega a mitad de semana.', estante: 'club' },
  { id: 'intl', nombre: INTL_NOMBRE, como: 'La juega el campeón del Top 14 contra clubes de afuera, en la temporada siguiente.', estante: 'club' },
  { id: 'pampA', nombre: 'Regional Pampeano A', como: 'Ganá la final del Regional Pampeano A.', estante: 'club' },
  { id: 'pampB', nombre: 'Regional Pampeano B', como: 'Terminá primero en el Regional Pampeano B.', estante: 'club' },
  { id: 'seven', nombre: 'Seven de Verano', como: 'Ganá el torneo de seven que se juega antes de la liga.', estante: 'club' },
  { id: 'primB', nombre: 'Primera B', como: 'Salí campeón de Primera B.', estante: 'club', vieja: true },
  { id: 'primC', nombre: 'Primera C', como: 'Salí campeón de Primera C.', estante: 'club', vieja: true },
  { id: 'mundial', nombre: 'Mundial', como: 'Dirigí una selección y ganá el Mundial, que se juega cada 4 años.', estante: 'seleccion' },
  { id: 'nations', nombre: 'Nations Championship', como: 'Ganá la final del Nations Championship con tu selección.', estante: 'seleccion' },
  { id: 'seis', nombre: 'Seis Naciones', como: 'Terminá primero en el Seis Naciones con una selección europea.', estante: 'seleccion' },
  { id: 'rc', nombre: 'Rugby Championship', como: 'Terminá primero en el Rugby Championship con una selección del sur.', estante: 'seleccion' },
];

/** Guarda una copa. La misma no entra dos veces en una temporada. */
export function sumarCopa(g: GameState, c: CopaGanada) {
  const lista = (g.copas ??= copasViejas(g));
  const ya = lista.find((x) => x.tipo === c.tipo && x.temporada === c.temporada);
  if (ya) return;
  lista.push({ ...c, nueva: true });
}

/** Después de un partido tuyo: si era una final y la ganaste, la copa va a la vitrina. */
export function copaTrasPartido(g: GameState, f: Fixture, ganador: string | null) {
  const me = g.userClubId;
  if (ganador !== me || !f.result) return;
  const final = f.etapa === 3;
  const tipo: CopaId | undefined =
    f.comp === 'FINAL' ? 'top14' : f.comp === 'PFINAL' ? 'pampA' : f.comp === 'SUPER' ? 'super' : f.comp === 'COPA' && final ? 'copa' : f.comp === 'INTL' && final ? 'intl' : undefined;
  if (!tipo) return;
  const local = f.home === me;
  const { ptsH, ptsA } = f.result;
  sumarCopa(g, { tipo, temporada: g.temporada, clubId: me, detalle: `${local ? ptsH : ptsA} - ${local ? ptsA : ptsH} a ${g.clubs[local ? f.away : f.home].nombre} en la final` });
}

/** Los campeonatos que se ganan por tabla. */
export function copasDeTabla(g: GameState, rec: SeasonRecord) {
  const me = g.userClubId;
  for (const [id, tipo] of [[rec.campeonQ, 'pampB'], [rec.campeonB, 'primB'], [rec.campeonC, 'primC']] as const)
    if (id === me) sumarCopa(g, { tipo, temporada: rec.temporada, clubId: me, detalle: 'Primero en la tabla' });
}

/** Las copas de las partidas que empezaron antes de que existiera la vitrina, sacadas del historial. */
export function copasViejas(g: GameState): CopaGanada[] {
  const out: CopaGanada[] = [];
  // El club con el que terminaste cada temporada.
  const clubEn = (t: number) => [...(g.career?.historial ?? [])].reverse().find((h) => h.temporada === t)?.clubId ?? g.userClubId;
  const conSeven = new Set((g.logros ?? []).filter((l) => l.id === 'seven').map((l) => l.temporada));
  for (const m of g.caja) if (m.concepto === `${SEVEN_NOMBRE}: campeón`) conSeven.add(m.temporada);
  if (g.seven?.campeon) conSeven.add(g.seven.temporada);
  for (const t of conSeven) out.push({ tipo: 'seven', temporada: t, clubId: clubEn(t) });
  for (const r of g.history) {
    const c = clubEn(r.temporada);
    const poner = (tipo: CopaId, gano: boolean, detalle?: string) => gano && out.push({ tipo, temporada: r.temporada, clubId: c, detalle });
    poner('copa', r.campeonCopa === c);
    poner('intl', !!r.campeonIntl && r.campeonIntl === g.clubs[c]?.nombre);
    poner('top14', r.campeonA === c, r.subcampeonA && g.clubs[r.subcampeonA] ? `Final ganada a ${g.clubs[r.subcampeonA].nombre}` : undefined);
    poner('pampA', r.campeonP === c, r.subcampeonP && g.clubs[r.subcampeonP] ? `Final ganada a ${g.clubs[r.subcampeonP].nombre}` : undefined);
    poner('pampB', r.campeonQ === c, 'Primero en la tabla');
    poner('primB', r.campeonB === c, 'Primero en la tabla');
    poner('primC', r.campeonC === c, 'Primero en la tabla');
    poner('super', r.superfinal?.ganador === c, r.superfinal?.texto);
  }
  // La temporada en marcha: las copas de mitad de semana ya jugadas.
  if (!g.history.some((r) => r.temporada === g.temporada)) {
    for (const f of g.fixtures) {
      if (!f.result || f.etapa !== 3 || (f.comp !== 'COPA' && f.comp !== 'INTL')) continue;
      const { ptsH, ptsA, triesH, triesA } = f.result;
      const gana = ptsH !== ptsA ? ptsH > ptsA : triesH >= triesA;
      if ((gana ? f.home : f.away) === g.userClubId) out.push({ tipo: f.comp === 'COPA' ? 'copa' : 'intl', temporada: g.temporada, clubId: g.userClubId });
    }
  }
  // Con selecciones: el historial dice cuáles fueron tuyas.
  const n = g.nacional;
  if (n) {
    const mia = (t: number, texto: string) => n.historial.some((h) => h.temporada === t && h.texto.startsWith(texto));
    for (const m of n.mundiales) if (m.tuyo?.endsWith(': campeón')) out.push({ tipo: 'mundial', temporada: m.temporada, paisId: m.campeon });
    for (const t of n.torneos ?? []) if (mia(t.temporada, `Campeón del ${t.nombre} con`)) out.push({ tipo: t.nombre.includes('Seis') ? 'seis' : 'rc', temporada: t.temporada, paisId: t.campeon });
    for (const c of n.nc) if (mia(c.temporada, 'Campeón del Nations Championship con')) out.push({ tipo: 'nations', temporada: c.temporada, paisId: c.campeon });
  }
  return out.sort((a, b) => a.temporada - b.temporada);
}

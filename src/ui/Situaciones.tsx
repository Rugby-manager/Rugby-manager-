import { Seg } from './common';
import {
  ATAQUE22_OPS, CUANDO_OPS, JUEGO_OPS, LINE_DEF_OPS, LINE_OPS, LINE_TIRO_OPS, SALIDA_OPS, MAUL_DEF_OPS, PENAL_LABEL, RUCK_DEF_OPS, SALIDA22_OPS, SCRUM_DEF_OPS, SCRUM_OPS, SIT_DEFAULT, ZONAS, ZONA_LABEL,
  lineJuegoDe, opcionesPenal, planPenal, tiroDe, type Opcion,
} from '../engine/situaciones';
import type { PenalPolicy, Tactics } from '../engine/types';

function Item<T extends string>({ titulo, ops, value, onChange }: { titulo: string; ops: Opcion<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className={`situ-item ${ops.length > 4 ? "muchas" : ""}`}>
      <div className="label">{titulo}</div>
      <Seg<T> label={titulo} value={value} onChange={onChange} options={ops} />
      <p className="small muted" style={{ margin: 0 }}>{ops.find((o) => o.v === value)?.d}</p>
    </div>
  );
}

/** Qué hace el equipo en cada situación: se usa antes del partido, en vivo y en la selección. */
export function Situaciones({ t, onChange, sinPreguntar }: { t: Tactics; onChange: (p: Partial<Tactics>) => void; sinPreguntar?: boolean }) {
  return (
    <div className="stack">
      {!sinPreguntar && <Item titulo="¿Cuándo te pregunto durante el partido?" ops={CUANDO_OPS} value={t.preguntar ?? 'importantes'} onChange={(v) => onChange({ preguntar: v })} />}
      <div className="situ-tit">Con la pelota</div>
      <Item titulo="Scrum a favor" ops={SCRUM_OPS} value={t.scrum ?? 'normal'} onChange={(v) => onChange({ scrum: v })} />
      <Item titulo="Line a favor" ops={LINE_OPS} value={lineJuegoDe(t)} onChange={(v) => onChange({ lineJuego: v, line: t.line === 'maul' ? 'medio' : t.line })} />
      <Item titulo="Dónde tirar el line" ops={LINE_TIRO_OPS} value={tiroDe(t)} onChange={(v) => onChange({ line: v, lineJuego: lineJuegoDe(t) })} />
      <Item titulo="En mitad de cancha" ops={JUEGO_OPS} value={t.juego ?? SIT_DEFAULT.juego} onChange={(v) => onChange({ juego: v })} />
      <Item titulo="Cerca del ingoal de ellos" ops={ATAQUE22_OPS} value={t.ataque22 ?? SIT_DEFAULT.ataque22} onChange={(v) => onChange({ ataque22: v })} />
      <Item titulo="Para salir de tus 22" ops={SALIDA22_OPS} value={t.salida22 ?? SIT_DEFAULT.salida22} onChange={(v) => onChange({ salida22: v })} />
      <Item titulo="Salidas" ops={SALIDA_OPS} value={t.salida ?? 'larga'} onChange={(v) => onChange({ salida: v })} />
      <div className="situ-tit">Defendiendo</div>
      <Item titulo="Scrum de ellos" ops={SCRUM_DEF_OPS} value={t.scrumDef ?? SIT_DEFAULT.scrumDef} onChange={(v) => onChange({ scrumDef: v })} />
      <Item titulo="Line de ellos" ops={LINE_DEF_OPS} value={t.lineDef ?? SIT_DEFAULT.lineDef} onChange={(v) => onChange({ lineDef: v })} />
      <Item titulo="Rucks" ops={RUCK_DEF_OPS} value={t.ruckDef ?? SIT_DEFAULT.ruckDef} onChange={(v) => onChange({ ruckDef: v })} />
      <Item titulo="Mauls" ops={MAUL_DEF_OPS} value={t.maulDef ?? SIT_DEFAULT.maulDef} onChange={(v) => onChange({ maulDef: v })} />
      <p className="small muted" style={{ margin: 0 }}>La bomba arriba en mitad de cancha, cruzar la torre y el contra ruck son arriesgados: si los dejás elegidos acá, los prueban una de cada tres veces.</p>
      <div className="situ-tit">Penales a favor</div>
      {ZONAS.map((z) => (
        <div className="situ-item" key={z}>
          <div className="label">{ZONA_LABEL[z]}</div>
          <Seg<PenalPolicy>
            label={`Penal: ${ZONA_LABEL[z]}`}
            value={planPenal(t, z)}
            onChange={(v) => onChange({ penales: { ...t.penales, [z]: v } })}
            options={[{ v: 'preguntar', l: sinPreguntar ? 'Capitán' : 'Preguntar' }, ...opcionesPenal(z).map((o) => ({ v: o, l: PENAL_LABEL[o] }))]}
          />
        </div>
      ))}
      <p className="small muted" style={{ margin: 0 }}>{sinPreguntar ? 'Con "Capitán", lo decide él en la cancha.' : 'Con "Preguntar", el partido para y elegís vos. Si no mirás el partido, decide el capitán.'} Desde tus 22 no se llega a los palos.</p>
    </div>
  );
}

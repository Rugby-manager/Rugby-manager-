// Ventanas emergentes para los momentos importantes, más el escudo de cada club y la carita del DT.
import { useState, type ReactNode } from 'react';
import type { Club, GameState } from '../engine/types';
import { ELIGE_FIGURA } from '../engine/names';
import { VerPlantel } from './VerPlantel';
import { NombreSheet, SIN_NOMBRE } from './Nombre';
import { useGame } from './App';
import { formatMoney, porAnio } from './common';
import { describirVida, resolverVida } from '../engine/vida';
import { describirEvento, resolverEvento } from '../engine/vestuario';
import { DIARIO_NOMBRE, RESPUESTAS_PRENSA, conferenciaPendiente, responderPrensa } from '../engine/diario';
import { HOTEL, HOTEL_NOMBRE, costoHotel, decidirHotel, hotelPendiente } from '../engine/hotel';
import { avisoQuincho, hacerTercer, opcionesTercer, tercerPendiente } from '../engine/tercer';
import { ALIENTO, alientoPendiente, darAliento } from '../engine/aliento';
import { CONVENIOS, firmarAcuerdo, nombreLugar, textoConvenio } from '../engine/acuerdos';
import { PAPELON, responderPapelon } from '../engine/prestigio';
import { SEVEN_NOMBRE, jugarSeven, rechazarSeven, sevenPendiente } from '../engine/seven';
import { acceptOffer, nombreOfertante, rejectOffer, tentado } from '../engine/offers';
import { textoBen, viaticoDe } from '../engine/propuesta';
import { dejarPuma, motivoVuelta, pumasEsperando, quedanFechas, quedarsePuma, sueldoPuma, venderPuma, ventaPuma } from '../engine/pumas';
import { LOGROS } from '../engine/logros';
import { PROPUESTA_FECHAS, aceptarPropuesta, makeObjective, prestigioTexto, propuestasVigentes, rechazarPropuesta } from '../engine/career';
import { artDiv } from '../engine/regional';
import { COMP_NAME, tablaDe, torneoDe } from '../engine/game';
import { isDerby } from '../engine/extras';
import { overall, posText, teamAverage } from '../engine/players';
import { cambiarSponsor, pierdeSponsor, plataCambio, signSponsor, contratosPorVencer, dejarIr, propuestaRenovar, puedeRenovar, renew, STAFF } from '../engine/club';
import { ESTILO_DIR, apoyar, directivaDe, hayCampana } from '../engine/elecciones';
import { PUESTOS_IDOLO, contratarIdolo, homenajeIdolo, idolosPendientes, sueldoIdolo } from '../engine/idolos';

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Escudo del club: sus colores, una banda y sus iniciales. Dibujo propio. */
export function Escudo({ club, size = 48 }: { club: Club; size?: number }) {
  const [a, b] = club.colores;
  const id = `esc${club.id}`;
  const forma = hash(club.codigo ?? club.id) % 3;
  const dentro = 'M10 9 H50 Q52 9 52 11 V34 C52 47 41 56.5 30 62 C19 56.5 8 47 8 34 V11 Q8 9 10 9 Z';
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 60 69" aria-label={`Escudo de ${club.nombre}`}>
      <defs>
        <clipPath id={id}>
          <path d={dentro} />
        </clipPath>
        <linearGradient id={`${id}-l`} x2="1">
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.5" stopColor="#000" stopOpacity="0.1" />
        </linearGradient>
      </defs>
      <path d="M9 3 H51 Q58 3 58 10 V34 C58 51 44 61.5 30 68 C16 61.5 2 51 2 34 V10 Q2 3 9 3 Z" fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <rect width="60" height="69" fill={a} />
        {forma === 0 && <path d="M0 53 L60 31 V43 L0 65 Z" fill={b} />}
        {forma === 1 && <path d="M0 44 H60 V69 H0 Z" fill={b} />}
        {forma === 2 && <path d="M30 24 H60 V45 H30 Z M0 45 H30 V69 H0 Z" fill={b} />}
        <rect width="60" height="69" fill={`url(#${id}-l)`} />
        <rect width="60" height="26" fill="#14171f" />
      </g>
      <text x="30" y="22.2" textAnchor="middle" fontFamily="Kanit, 'Arial Black', sans-serif" fontStyle="italic" fontWeight="800" fontSize="13" fill="#fff" {...(club.corto.length > 4 ? { textLength: 38, lengthAdjust: 'spacingAndGlyphs' } : {})}>
        {club.corto}
      </text>
      <g transform="rotate(-38 30 42.5)">
        <ellipse cx="30" cy="42.5" rx="12.4" ry="8" fill="#14171f" />
        <ellipse cx="30" cy="42.5" rx="10.6" ry="6.3" fill="#fff" />
        <path d="M25.5 42.5 H34.5 M27.5 40.7 V44.3 M30 40.7 V44.3 M32.5 40.7 V44.3" stroke="#14171f" strokeWidth="1.1" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** La carita del DT: tono de piel, pelo y bigote salen del nombre; la ropa es del club. Dibujo propio. */
export function Avatar({ nombre, size = 56 }: { nombre: string; size?: number }) {
  const h = hash(nombre || 'DT');
  const [piel, sombra] = [['#f3d2b3', '#e0b692'], ['#e8b98f', '#d19d70'], ['#c98d5e', '#b07647'], ['#a8693f', '#8f5530'], ['#7a4a2a', '#643a1f']][h % 5];
  const pelo = ['#2a1a10', '#5a3a1a', '#7a4d22', '#b98d48', '#4a4d55', '#c9ccd3'][(h >> 3) % 6];
  const pelado = (h >> 6) % 5 === 0;
  const bigote = (h >> 8) % 3 === 0;
  const barba = (h >> 10) % 4 === 0;
  const lentes = (h >> 12) % 4 === 0;
  const id = `av${h % 9999}-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <clipPath id={id}>
        <rect width="64" height="64" rx="18" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="64" height="64" style={{ fill: 'color-mix(in srgb, var(--club) 45%, #fff)' }} />
        <circle cx="50" cy="10" r="26" fill="#fff" opacity="0.16" />
        {/* campera del club con cuello */}
        <path d="M6 66 C6 53 17 48.5 32 48.5 C47 48.5 58 53 58 66 Z" style={{ fill: 'var(--club)' }} />
        <path d="M32 48.5 C47 48.5 58 53 58 66 H32 Z" fill="#000" opacity="0.13" />
        <path d="M25 41 H39 V50 C39 54.5 25 54.5 25 50 Z" fill={sombra} />
        <path d="M21.5 49.5 L26 46.5 L32 55 L38 46.5 L42.5 49.5 L35 60 L32 56.5 L29 60 Z" fill="#fff" />
        {/* cabeza */}
        <ellipse cx="18.6" cy="31" rx="3" ry="4" fill={sombra} />
        <ellipse cx="45.4" cy="31" rx="3" ry="4" fill={sombra} />
        <path d="M19 27 C19 15 45 15 45 27 V32 C45 41 38.5 46.5 32 46.5 C25.5 46.5 19 41 19 32 Z" fill={piel} />
        {barba && <path d="M19 31 C21 36 24 36.5 27 35.5 C30 34.6 34 34.6 37 35.5 C40 36.5 43 36 45 31 V33 C45 42.5 38.5 48 32 48 C25.5 48 19 42.5 19 33 Z" fill={pelo} />}
        {!pelado && <path d="M18 29 C15.5 13 24 9 33 9.5 C44 10 48.5 17 46 29 C44.5 24 43 21.5 40 20.5 C34 22 27 21.5 23.5 20 C20.5 22 19.5 25 18 29 Z" fill={pelo} />}
        <path d="M23.6 27 C25 25.9 27 25.9 28.4 26.8 M35.6 26.8 C37 25.9 39 25.9 40.4 27" stroke={pelado ? sombra : pelo} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        <circle cx="26.2" cy="31" r="1.7" fill="#1d1a1a" />
        <circle cx="37.8" cy="31" r="1.7" fill="#1d1a1a" />
        <path d="M32 31.5 V35.5" stroke={sombra} strokeWidth="2" strokeLinecap="round" />
        {lentes && <path d="M21.6 31 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 M33.2 31 a4.6 4.6 0 1 0 9.2 0 a4.6 4.6 0 1 0 -9.2 0 M30.8 30.5 H33.2" fill="none" stroke="#23262f" strokeWidth="1.4" />}
        {bigote && <path d="M25.5 39.4 C27 36.4 30.5 36.4 32 37.8 C33.5 36.4 37 36.4 38.5 39.4 C36 40 33.5 39.8 32 39.2 C30.5 39.8 28 40 25.5 39.4 Z" fill={pelo} />}
        <path d="M28.5 41.4 C30.4 43 33.6 43 35.5 41.4" stroke={barba ? '#fff' : '#8a3b2c'} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

/** Tu ficha de DT, arriba de todo en Inicio. */
export function FichaDT() {
  const { g, go } = useGame();
  const [editando, setEditando] = useState(false);
  const c = g.clubs[g.userClubId];
  const titulo = g.career ? `DT ${prestigioTexto(g.career.prestigio).toLowerCase()}` : 'Director técnico';
  return (
    <>
    <section className="ficha-dt">
      <Avatar nombre={g.manager} />
      <button className="fd-main fd-nombre" aria-label={`${g.manager}. Cambiar el nombre del manager`} onClick={() => setEditando(true)}>
        <b>
          {g.manager} <span aria-hidden="true">✏️</span>
        </b>
        <small>{g.manager === SIN_NOMBRE ? 'Tocá acá para ponerte nombre' : `${titulo} · ${g.dt?.partidos ?? 0} PJ`}</small>
      </button>
      <button className="fd-caja" onClick={() => go('club', 'caja')}>
        <span className={c.presupuesto >= 0 ? 'pos' : 'neg'}>{formatMoney(c.presupuesto)}</span>
        <small>Caja del club</small>
      </button>
    </section>
    {editando && <NombreSheet onClose={() => setEditando(false)} />}
    </>
  );
}

interface Opcion {
  texto: string;
  sub?: string;
  tono?: 'si' | 'no' | 'neutro';
  hacer: () => string;
}
interface Evento {
  key: string;
  banda: string;
  icono: string;
  titulo: string;
  club?: Club;
  texto: ReactNode;
  opciones: Opcion[];
  /** Te quieren como entrenador: se puede mirar el plantel de ese club antes de contestar. */
  plantelDe?: string;
}

function eventos(g: GameState): Evento[] {
  const out: Evento[] = [];
  const yo = g.clubs[g.userClubId];
  // Logros recién ganados.
  for (const l of (g.logros ?? []).filter((x) => x.nuevo)) {
    const info = LOGROS.find((x) => x.id === l.id);
    if (!info) continue;
    out.push({
      key: `logro-${l.id}`,
      banda: 'Logro desbloqueado',
      icono: info.icono,
      titulo: info.titulo,
      texto: info.desc,
      opciones: [{ texto: '¡Vamos!', tono: 'si', hacer: () => ((l.nuevo = false), '') }],
    });
  }
  // Otro club te quiere como entrenador.
  for (const o of propuestasVigentes(g).filter((x) => !x.vista)) {
    const club = g.clubs[o.clubId];
    const estrella = yo.plantel.map((id) => g.players[id]).find((p) => p?.estrella);
    const quedan = o.fecha + PROPUESTA_FECHAS - Math.ceil(g.round) + 1;
    if (o.confirmar) {
      out.push({
        key: `dt-${o.clubId}-${o.fecha}-si`,
        plantelDe: o.clubId,
        banda: 'Te vas a otro club',
        icono: '🤝',
        titulo: `¿Seguro que dejás ${yo.nombre}?`,
        club,
        texto: (
          <>
            Pasás a dirigir a <b>{club.nombre}</b> desde la próxima fecha, con su plantel y su caja. Lo que armaste en {yo.nombre} se queda ahí
            {estrella ? <>, también tu figura, <b>{estrella.nombre} {estrella.apellido}</b></> : ''}.
          </>
        ),
        opciones: [
          { texto: `Sí, me voy a ${club.nombre}`, tono: 'si', hacer: () => aceptarPropuesta(g, o.clubId) },
          { texto: 'No, volver', tono: 'neutro', hacer: () => ((o.confirmar = false), '') },
        ],
      });
      continue;
    }
    const puesto = tablaDe(g, club).findIndex((r) => r.clubId === club.id) + 1;
    out.push({
      key: `dt-${o.clubId}-${o.fecha}`,
      plantelDe: o.clubId,
      banda: 'Oferta para vos',
      icono: '🤝',
      titulo: `${club.nombre} te quiere como entrenador`,
      club,
      texto: (
        <>
          {isDerby(yo, club) && <><b>¡Es tu clásico rival!</b> </>}
          Va {puesto}.º en {artDiv(club.division)} {torneoDe(g, club)}. Su mejor XV vale <b>{Math.round(teamAverage(club, g.players))}</b> (el tuyo, {Math.round(teamAverage(yo, g.players))}).
          <br />
          Te piden: <b>{makeObjective(g, club).texto.toLowerCase()}</b>.
          <br />
          {quedan === 1 ? 'Es la última fecha para contestar.' : `Tenés ${quedan} fechas para contestar.`}
        </>
      ),
      opciones: [
        { texto: 'Aceptar', tono: 'si', hacer: () => ((o.confirmar = true), '') },
        { texto: 'Rechazar', sub: 'La comisión directiva lo valora', tono: 'no', hacer: () => rechazarPropuesta(g, o.clubId) },
        { texto: 'Pensarlo (queda en Inicio)', tono: 'neutro', hacer: () => ((o.vista = true), '') },
      ],
    });
  }
  // Un Puma volvió a tu club.
  for (const x of pumasEsperando(g)) {
    const j = x.jugador;
    const quedan = quedanFechas(g, x);
    out.push({
      key: `puma-${j.id}`,
      banda: 'Vuelve un Puma',
      icono: '🇦🇷',
      titulo: `¡${j.apellido} volvió a ${yo.nombre}!`,
      club: yo,
      texto: (
        <>
          {j.nombre} {j.apellido} {motivoVuelta(j)}. Lo tenés disponible.
          <br />
          {posText(j)}, {j.edad} años, <b>{overall(j)} de media</b>.
          <br />
          {quedan === 1 ? 'Es la última fecha para contestarle.' : `Te espera ${quedan} fechas.`}
        </>
      ),
      opciones: [
        { texto: 'Me lo quedo', sub: `Sin pagar pase. Viático de ${porAnio(sueldoPuma(g, j))}`, tono: 'si', hacer: () => quedarsePuma(g, j.id) },
        { texto: `Venderlo por ${formatMoney(ventaPuma(j))}`, sub: 'Se va a otro club', tono: 'neutro', hacer: () => venderPuma(g, j.id) },
        { texto: 'Dejarlo libre', sub: 'Lo puede fichar cualquiera', tono: 'no', hacer: () => dejarPuma(g, j.id) },
      ],
    });
  }
  // Ofertas por tus jugadores.
  for (const o of (g.ofertas ?? []).filter((x) => !x.vista)) {
    const p = g.players[o.playerId];
    if (!p) continue;
    if (o.prestamo) {
      const club = g.clubs[o.clubId];
      out.push({
        key: `oferta-${o.id}`,
        banda: 'Pedido de préstamo',
        icono: '🔁',
        titulo: `Piden a ${p.apellido} cedido`,
        club,
        texto: (
          <>
            {club?.nombre} quiere llevarse a {p.nombre} {p.apellido} ({overall(p)} de media, {p.edad} años) a préstamo{' '}
            <b>{o.prestamo >= 2 ? 'por dos temporadas' : 'hasta fin de temporada'}</b>. Te pagan <b>{formatMoney(o.monto)}</b>, ellos le pagan el viático y allá suma minutos.
          </>
        ),
        opciones: [
          { texto: 'Aceptar el préstamo', tono: 'si', hacer: () => acceptOffer(g, o.id) },
          { texto: 'Rechazar', sub: tentado(g, o) ? 'Se bajonea (−12 de moral)' : undefined, tono: 'no', hacer: () => rejectOffer(g, o.id) },
          { texto: 'Pensarlo (Mercado > Ofertas)', tono: 'neutro', hacer: () => ((o.vista = true), '') },
        ],
      });
      continue;
    }
    out.push({
      key: `oferta-${o.id}`,
      banda: o.exterior ? 'Oferta del exterior' : 'Oferta por un jugador',
      icono: '✉️',
      titulo: `Quieren a ${p.apellido}`,
      club: o.exterior ? undefined : g.clubs[o.clubId],
      texto: (
        <>
          {nombreOfertante(g, o)} ofrece <b>{formatMoney(o.monto)}</b> por {p.nombre} {p.apellido} ({overall(p)} de media, {p.edad} años).
          {o.ofrece && g.clubs[o.clubId] && (
            <>
              <br />
              A él le ofrecen: {textoBen(g.clubs[o.clubId], p, o.ofrece).join(' · ')}. <b>{tentado(g, o) ? 'Está tentado.' : 'No lo tienta.'}</b>
            </>
          )}
        </>
      ),
      opciones: [
        { texto: 'Aceptar', tono: 'si', hacer: () => acceptOffer(g, o.id) },
        { texto: 'Rechazar', sub: tentado(g, o) ? 'Se bajonea (−12 de moral)' : undefined, tono: 'no', hacer: () => rejectOffer(g, o.id) },
        { texto: 'Pensarlo (Mercado > Ofertas)', tono: 'neutro', hacer: () => ((o.vista = true), '') },
      ],
    });
  }
  // Contratos que se terminan.
  for (const p of contratosPorVencer(g)) {
    const x = propuestaRenovar(g, p);
    const puede = puedeRenovar(g, p);
    const pide = textoBen(yo, p, x.ben);
    const anios = p.edad >= 32 ? [1] : [2, 1];
    out.push({
      key: `contrato-${p.id}-${g.temporada}`,
      banda: 'Se termina su compromiso',
      icono: '📄',
      titulo: `${p.nombre} ${p.apellido}`,
      club: yo,
      texto: (
        <>
          {posText(p)}, {p.edad} años, {overall(p)} de media. Le queda <b>la última temporada</b>: si no le renovás, se va libre cuando termine el torneo.
          <br />
          {puede ? (
            <>
              Para seguir pide: {pide.length > 0 && <><b>{pide.join(' · ')}</b> y </>}un viático de <b>{porAnio(viaticoDe(g, p, x.viatico))}</b>.
            </>
          ) : (
            <>Con lo que hoy puede ofrecer tu club, no quiere seguir. Si le sube la moral puede cambiar de idea: miralo en su ficha.</>
          )}
        </>
      ),
      opciones: [
        ...(puede ? anios : []).map((n) => ({
          texto: `Renovar ${n} ${n === 1 ? 'temporada' : 'temporadas'}`,
          tono: (n === anios[0] ? 'si' : 'neutro') as Opcion['tono'],
          hacer: () => renew(g, p.id, n),
        })),
        { texto: 'Dejarlo ir', tono: 'no', hacer: () => dejarIr(g, p.id) },
      ],
    });
  }
  if (g.vestuario) {
    const d = describirEvento(g, g.vestuario);
    out.push({
      key: `vest-${g.vestuario.id}`,
      banda: g.vestuario.tipo === 'periodista' ? 'Salió en el diario' : 'Vestuario',
      icono: g.vestuario.tipo === 'periodista' ? '📰' : '🗣',
      titulo: d.titulo,
      club: yo,
      texto: d.texto,
      opciones: d.opciones.map((op, i) => ({ texto: op.texto, sub: op.efecto, hacer: () => resolverEvento(g, i) })),
    });
  }
  if (g.vida?.evento) {
    const d = describirVida(g, g.vida.evento);
    out.push({
      key: g.vida.evento.id,
      banda: d.banda,
      icono: d.icono,
      titulo: d.titulo,
      club: yo,
      texto: d.texto,
      opciones: d.opciones.map((op, i) => ({ texto: op.texto, sub: op.efecto, tono: i === 0 ? 'si' : undefined, hacer: () => resolverVida(g, i) })),
    });
  }
  if (g.papelon) {
    out.push({
      key: `papelon-${g.papelon.fixtureId}`,
      banda: 'Papelón de la hinchada',
      icono: '😳',
      titulo: g.papelon.titulo,
      club: yo,
      texto: <>{g.papelon.texto} El prestigio del club bajó <b>{PAPELON.baja}</b>. ¿Qué hace el club?</>,
      opciones: [
        { texto: 'Pedir disculpas', sub: `Prestigio +${PAPELON.disculpa}, hinchada −${PAPELON.hinchadaDisculpa}`, tono: 'si', hacer: () => responderPapelon(g, true) },
        { texto: 'Bancar a la hinchada', sub: `Hinchada +${PAPELON.hinchadaBancar}, prestigio −${PAPELON.bancar}`, tono: 'no', hacer: () => responderPapelon(g, false) },
      ],
    });
  }
  const fh = hotelPendiente(g);
  if (fh) {
    const rival = g.clubs[fh.home === yo.id ? fh.away : fh.home];
    const costo = costoHotel(yo);
    const alcanza = yo.presupuesto >= costo;
    out.push({
      key: `hotel-${fh.id}`,
      banda: 'Partido importante',
      icono: '🏨',
      titulo: `¿Concentramos en el hotel ${HOTEL_NOMBRE}?`,
      club: rival,
      texto: (
        <>
          Se viene <b>{rival.nombre}</b> ({COMP_NAME[fh.comp]}). Es un 5 estrellas: los jugadores descansan mejor y llegan con la moral por las nubes. En la caja hay <b>{formatMoney(yo.presupuesto)}</b>
          {alcanza ? '.' : ` y el hotel sale ${formatMoney(costo)}: no alcanza.`}
        </>
      ),
      opciones: [
        ...(alcanza
          ? [{ texto: `Ir al ${HOTEL_NOMBRE}: ${formatMoney(costo)}`, sub: `Energía +${HOTEL.energia}, moral de todos a ${HOTEL.moral} y el equipo rinde más en este partido`, tono: 'si' as const, hacer: () => decidirHotel(g, true) }]
          : []),
        { texto: 'Que duerman en su casa', sub: 'No gastás nada', tono: 'no', hacer: () => decidirHotel(g, false) },
      ],
    });
  }
  const grandes = g.sponsorOfertas.filter((o) => o.grande);
  if (grandes.length && !g.grandesVistas) {
    out.push({
      key: `grandes-${g.temporada}`,
      banda: 'Campeón del Top 14',
      icono: '🏆',
      titulo: 'Las empresas más grandes quieren tu camiseta',
      club: yo,
      texto: 'Saliste campeón y todos quieren estar con vos. Elegí uno para esta temporada, o mirá también las ofertas de siempre.',
      opciones: [
        ...grandes.map((o) => ({
          texto: `${o.nombre}: ${formatMoney(o.fijo)}`,
          sub: [o.porVictoria ? `${formatMoney(o.porVictoria)} más por cada partido ganado.` : '', o.extra ? `🎁 ${o.extra.texto}` : ''].filter(Boolean).join(' ') || 'Todo en plata, al firmar',
          tono: 'si' as const,
          hacer: () => signSponsor(g, g.sponsorOfertas.indexOf(o)),
        })),
        { texto: 'Ver todas (Club > Sponsors)', tono: 'neutro', hacer: () => ((g.grandesVistas = true), '') },
      ],
    });
  }
  const cs = g.cambioSponsor;
  if (cs && !cs.vista && yo.sponsor) {
    const pierde = pierdeSponsor(yo);
    out.push({
      key: 'cambio-sponsor',
      banda: 'Sponsor de la camiseta',
      icono: cs.oferta.grande ? '🏆' : '🍔',
      titulo: `${cs.oferta.nombre} quiere tu camiseta`,
      club: yo,
      texto: `${cs.oferta.grande ? 'Es una de las empresas más grandes del país y quiere al campeón del Top 14.' : cs.oferta.extra!.texto} Ocupan el lugar de ${yo.sponsor.nombre} hasta el final de la temporada. Lo que ya cobraste queda, ${cs.oferta.grande ? `y ellos ponen ${formatMoney(plataCambio(yo, cs.oferta))} más` : 'pero ellos no ponen plata este año'}${pierde ? `, y perdés ${pierde}` : ''}.`,
      opciones: [
        { texto: `Firmar con ${cs.oferta.nombre}`, sub: cs.oferta.grande ? `${formatMoney(plataCambio(yo, cs.oferta))} al firmar` : 'Terceros tiempos y comidas gratis', tono: 'si', hacer: () => cambiarSponsor(g) },
        { texto: `Seguir con ${yo.sponsor.nombre}`, sub: cs.oferta.grande ? 'Si volvés a salir campeón, vuelven a llamar' : `El año que viene ${cs.oferta.nombre} se ofrece de nuevo`, tono: 'no', hacer: () => (delete g.cambioSponsor, '') },
        { texto: 'Pensarlo (Club > Sponsors)', tono: 'neutro', hacer: () => ((cs.vista = true), '') },
      ],
    });
  }
  const ac = g.acuerdos;
  if (ac && !ac.vista && ac.ofertas.length) {
    // De a una clase por vez: si llegaron las dos, la otra aparece al contestar esta.
    const conv = !ac.ofertas.some((o) => o.sponsor);
    const os = ac.ofertas.filter((o) => (conv ? o.convenio : o.sponsor));
    out.push({
      key: `acuerdo-${os[0].id}`,
      banda: conv ? 'Propuesta de convenio' : 'Otro sponsor',
      icono: '🤝',
      titulo: conv ? (os[0].mejora ? 'Te mejoran un convenio' : 'Quieren hacer un convenio con el club') : `Quieren tu ${nombreLugar(os[0].sponsor!.lugar).toLowerCase()}`,
      club: yo,
      texto: os.length > 1 ? 'El equipo llama la atención. Podés firmar con uno.' : 'El equipo llama la atención.',
      opciones: [
        ...os.map((o) => ({
          texto: o.sponsor ? `${o.sponsor.nombre}: ${formatMoney(o.sponsor.fijo)}` : `${CONVENIOS[o.convenio!.tipo].icono} ${o.convenio!.nombre}`,
          sub: o.sponsor ? (o.sponsor.extra ? `🎁 ${o.sponsor.extra.texto}` : 'Todo en plata, al firmar') : textoConvenio(yo, o),
          tono: 'si' as const,
          hacer: () => firmarAcuerdo(g, o.id),
        })),
        { texto: 'Pensarlo (Club > Sponsors)', tono: 'neutro', hacer: () => ((ac.vista = true), '') },
      ],
    });
  }
  const fa = alientoPendiente(g);
  if (fa) {
    const rival = g.clubs[fa.home === yo.id ? fa.away : fa.home];
    out.push({
      key: `aliento-${fa.id}`,
      banda: 'Se viene el clásico',
      icono: '📣',
      titulo: `La hinchada pide una mano contra ${rival.nombre}`,
      club: rival,
      texto: fa.home === yo.id ? 'Quieren armar una fiesta en la tribuna. ¿Ponés plata del club?' : 'Quieren viajar a alentar. ¿Ponés plata del club?',
      opciones: [
        ...ALIENTO.map((a, i) => ({
          texto: `${a.texto}: ${formatMoney(a.costo)}`,
          sub: `${i ? 'Mucho' : 'Algo de'} empuje para el equipo y hinchada +${a.hinchada}. ${i ? 'Hay bastante más' : 'Hay un poco más de'} riesgo de que alguno se porte mal`,
          tono: (i ? 'si' : 'neutro') as Opcion['tono'],
          hacer: () => darAliento(g, (i + 1) as 1 | 2),
        })),
        { texto: 'Esta vez no', tono: 'no', hacer: () => darAliento(g, 0) },
      ],
    });
  }
  const fp = conferenciaPendiente(g);
  if (fp) {
    const rival = g.clubs[fp.home === yo.id ? fp.away : fp.home];
    out.push({
      key: `prensa-${fp.id}`,
      banda: isDerby(g.clubs[fp.home], g.clubs[fp.away]) ? 'Clásico · Conferencia' : 'Conferencia de prensa',
      icono: '🎤',
      titulo: `Antes de jugar con ${rival.nombre}`,
      club: rival,
      texto: `${ELIGE_FIGURA}, el periodista de ${DIARIO_NOMBRE}, te pregunta: "¿Qué le dice a la gente?"`,
      opciones: RESPUESTAS_PRENSA.map((r, i) => ({ texto: `"${r.texto}"`, sub: r.efecto, hacer: () => responderPrensa(g, i) })),
    });
  }
  const ft = tercerPendiente(g);
  if (ft) {
    const rival = g.clubs[ft.home === yo.id ? ft.away : ft.home];
    const r = ft.result!;
    out.push({
      key: `tercer-${ft.id}`,
      banda: 'Tercer tiempo',
      icono: '🍖',
      titulo: `${g.clubs[ft.home].corto} ${r.ptsH} - ${r.ptsA} ${g.clubs[ft.away].corto}`,
      club: rival,
      texto: (
        <>
          ¿Cómo sigue la noche?
          {avisoQuincho(g, ft) && <small style={{ display: 'block', marginTop: 6 }}>🔒 {avisoQuincho(g, ft)}</small>}
        </>
      ),
      opciones: opcionesTercer(g, ft).map((o) => ({ texto: o.texto, sub: o.efecto, hacer: () => hacerTercer(g, o.id) })),
    });
  }
  if (sevenPendiente(g)) {
    out.push({
      key: `seven-${g.temporada}`,
      banda: 'Invitación',
      icono: '🏖️',
      titulo: SEVEN_NOMBRE,
      club: yo,
      texto: 'Te invitan al seven de la playa antes de la liga. Van tus 10 más rápidos: suben velocidad y resistencia y hay premio en plata.',
      opciones: [
        {
          texto: 'Jugar el Seven',
          tono: 'si',
          hacer: () => {
            const s = jugarSeven(g);
            return s.campeon ? `¡Campeones del Seven! Cobraste ${formatMoney(s.premio)}.` : `Quedaron en ${s.partidos[s.partidos.length - 1].etapa.toLowerCase()}.${s.premio ? ` Cobraste ${formatMoney(s.premio)}.` : ''}`;
          },
        },
        { texto: 'No, gracias', tono: 'no', hacer: () => (rechazarSeven(g), 'Esta vez no van al Seven.') },
      ],
    });
  }
  // Ídolos que se retiraron y pueden volver al club.
  for (const i of idolosPendientes(g)) {
    out.push({
      key: `idolo-${i.id}`,
      banda: 'Colgó los botines',
      icono: '👴',
      titulo: i.nombre,
      club: yo,
      texto: (
        <>
          {i.puesto}, {i.temporadas} {i.temporadas === 1 ? 'temporada' : 'temporadas'} en el club, {i.partidos} partidos y {i.tries} tries. Se retiró a los {i.edad} y quiere seguir ligado al club. Como empleado
          sería de <b>{i.estrellas} {i.estrellas === 1 ? 'estrella' : 'estrellas'}</b> y cobraría {porAnio(sueldoIdolo(g, i))} (menos que cualquiera, porque vuelve a su casa). La hinchada lo adora.
        </>
      ),
      opciones: [
        ...PUESTOS_IDOLO.map((k, n) => ({
          texto: `Sumarlo como ${STAFF[k].nombre.toLowerCase()}`,
          tono: (n === 0 ? 'si' : 'neutro') as Opcion['tono'],
          hacer: () => contratarIdolo(g, i.id, k),
        })),
        { texto: 'Un homenaje y listo', tono: 'no', hacer: () => homenajeIdolo(g, i.id) },
      ],
    });
  }
  // Campaña electoral: ¿a quién apoyás?
  if (g.phase === 'regular' && hayCampana(g)) {
    const d = directivaDe(g);
    if (d.oposicion && !d.apoyo) {
      const of = ESTILO_DIR[d.estilo];
      const op = ESTILO_DIR[d.oposicion.estilo];
      out.push({
        key: `eleccion-${g.temporada}`,
        banda: 'Elecciones en el club',
        icono: '🗳',
        titulo: '¿A quién apoyás?',
        club: yo,
        texto: (
          <>
            Al terminar la temporada votan los socios. <b>{d.presidente}</b> va por la reelección ({of.icono} {of.label.toLowerCase()}: {of.pide.toLowerCase().replace(/\.$/, '')}) y enfrente está{' '}
            <b>{d.oposicion.presidente}</b> ({op.icono} {op.label.toLowerCase()}: {op.pide.toLowerCase().replace(/\.$/, '')}). Si apoyás a uno y gana, te banca. Si pierde, la otra comisión no se olvida.
          </>
        ),
        opciones: [
          { texto: `Apoyar a ${d.presidente}`, sub: 'El oficialismo', tono: 'neutro', hacer: () => apoyar(g, 'oficialismo') },
          { texto: `Apoyar a ${d.oposicion.presidente}`, sub: 'La oposición', tono: 'neutro', hacer: () => apoyar(g, 'oposicion') },
          { texto: 'No meterme', sub: 'Que voten los socios', tono: 'si', hacer: () => apoyar(g, 'neutral') },
        ],
      });
    }
  }
  // Volvió la gira de verano.
  if (g.gira && g.gira.temporada === g.temporada && !g.gira.vista) {
    const gi = g.gira;
    const ganados = gi.partidos.filter((x) => x.pf > x.pc).length;
    out.push({
      key: `gira-${gi.temporada}`,
      banda: 'Gira de verano',
      icono: '✈️',
      titulo: `Volvieron de ${gi.destino}`,
      club: yo,
      texto: (
        <>
          {gi.partidos.map((x) => (
            <span key={x.rival} style={{ display: 'block' }}>
              {x.pf > x.pc ? '✅' : x.pf < x.pc ? '❌' : '➖'} {yo.corto} {x.pf} - {x.pc} {x.rival}
            </span>
          ))}
          Ganaron {ganados} de 3. Cobraste <b>{formatMoney(gi.plata)}</b> y {gi.mejoraron} jugadores de 23 años o menos volvieron con más experiencia.
        </>
      ),
      opciones: [{ texto: '¡Buen viaje!', tono: 'si', hacer: () => ((gi.vista = true), '') }],
    });
  }
  return out;
}

/** Muestra de a una las ventanas pendientes. "Después" las deja para más tarde (siguen en Inicio). */
export function PopupEventos() {
  const { g, refresh, saveNow } = useGame();
  const [luego, setLuego] = useState<Set<string>>(new Set());
  const [resultado, setResultado] = useState<{ ev: Evento; texto: string } | null>(null);
  const [viendo, setViendo] = useState<string | null>(null);
  const ev = eventos(g).find((e) => !luego.has(e.key));
  const actual = resultado?.ev ?? ev;
  if (!actual) return null;
  if (viendo) return <VerPlantel g={g} clubId={viendo} onClose={() => setViendo(null)} />;
  return (
    <div className="pop-bg">
      <div className="pop" role="dialog" aria-modal="true">
        <div className="pop-hd">
          <span className="pop-banda">{actual.banda}</span>
          <div className="pop-dib">
            {actual.club && <Escudo club={actual.club} size={66} />}
            <span className="pop-ico" aria-hidden="true">{actual.icono}</span>
          </div>
        </div>
        <h3 className="pop-tit">{actual.titulo}</h3>
        {resultado ? (
          <>
            <p className="pop-txt">{resultado.texto}</p>
            <button
              className="pop-btn si"
              onClick={() => {
                setResultado(null);
                refresh();
                void saveNow();
              }}
            >
              OK
            </button>
          </>
        ) : (
          <>
            <p className="pop-txt">{actual.texto}</p>
            <div className="pop-ops">
              {actual.plantelDe && (
                <button className="pop-btn" onClick={() => setViendo(actual.plantelDe!)}>
                  Ver sus jugadores
                </button>
              )}
              {actual.opciones.map((o) => (
                <button
                  key={o.texto}
                  className={`pop-btn ${o.tono ?? ''}`}
                  onClick={() => {
                    let t = '';
                    try {
                      t = o.hacer();
                    } catch (e) {
                      t = (e as Error).message;
                    }
                    if (t) setResultado({ ev: actual, texto: t });
                    else {
                      refresh();
                      void saveNow();
                    }
                  }}
                >
                  {o.texto}
                  {o.sub && <small>{o.sub}</small>}
                </button>
              ))}
            </div>
            <button className="pop-luego" onClick={() => setLuego(new Set([...luego, actual.key]))}>
              Después
            </button>
          </>
        )}
      </div>
    </div>
  );
}

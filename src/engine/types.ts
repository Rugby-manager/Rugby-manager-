import type { Career } from './career';

export type Pos = 'PIL' | 'HOO' | 'SEG' | 'TER' | 'MSC' | 'APE' | 'CEN' | 'WIN' | 'FUL';
/** Lado del pilar: izquierdo (camiseta 1) o derecho (camiseta 3). */
export type Lado = 'I' | 'D';
export type AttrKey =
  // Ataque y manejo de pelota
  | 'velocidad' | 'penetracion' | 'pase' | 'recepcion'
  // Defensa y contacto
  | 'tackle' | 'ruck' | 'dureza'
  // Formaciones fijas
  | 'scrum' | 'salto' | 'fuerzaLine'
  // Patada y coordinación
  | 'precision' | 'potencia' | 'coordinacion'
  // Estado físico
  | 'resistencia'
  // Cabeza
  | 'liderazgo' | 'actitud';
export type Attrs = Record<AttrKey, number>;
/** 'P' y 'Q' = Regional Pampeano A y B. 'X' = club extranjero (solo juega la Copa Cruz del Sur). */
export type DivId = 'A' | 'B' | 'C' | 'P' | 'Q' | 'X';

/** Lo que el club le da a un jugador además (o en vez) de plata. */
export type BenKey = 'trabajo' | 'depto' | 'facultad' | 'marca' | 'salud';
/** Nivel de cada cosa: 1 a 3 (0 o nada = no se lo da). */
export type Beneficios = Partial<Record<BenKey, number>>;

export interface PlayerStats {
  partidos: number;
  tries: number;
  puntos: number;
}

export interface Player {
  id: string;
  nombre: string;
  apellido: string;
  pos: Pos;
  /** Puestos donde también puede jugar casi sin perder rendimiento. */
  pos2: Pos[];
  /** Solo pilares: de qué lado juega. */
  lado?: Lado;
  /** Pilar que juega igual de bien de los dos lados. */
  ambos?: boolean;
  edad: number;
  attrs: Attrs;
  potencial: number;
  moral: number; // 0-100
  energia: number; // 0-100
  lesion: number; // semanas que le faltan (0 = sano)
  clubId: string | null;
  temporada: PlayerStats;
  carrera: PlayerStats;
  /** Media al empezar la temporada (para mostrar cuánto mejoró). */
  ovrInicio: number;
  /** Atributos al empezar la temporada (el "previo"). */
  attrsInicio: Attrs;
  /** Número de camiseta en el plantel. */
  dorsal: number;
  /** Entrenamiento individual. null = el mismo que el equipo. */
  entreno: PlanEntreno | null;
  /** La súper estrella de la ayuda inicial (se marca con ⭐). */
  estrella?: boolean;
  /** Qué leyenda real es (id en leyendas.ts). Solo la estrella de la ayuda inicial. */
  leyenda?: string;
  /** La joya de la M19: el pibe que cada tanto sale mucho mejor que el resto (se marca con 💎). */
  joya?: boolean;
  /** Jugador con nombre fijo puesto por Luca (nombre y apellido). */
  amigo?: string;
  /** Es de los Pumas 7: se va cuando hay circuito de seven. */
  pumas7?: boolean;
  /** Volvió de jugar afuera con los Pumas a su club de origen. */
  puma?: boolean;
  /** Está de viaje con los Pumas 7: en qué etapa (no puede jugar en el club). */
  en7?: string;
  /** Avisó que no está (casamiento, viaje, un final…): por qué y cuántas fechas de fin de semana falta. */
  ausente?: { motivo: string; fechas: number };
  /** En la próxima fecha recién puede entrar en el segundo tiempo: rinde un final o durmió la mona. */
  llegaTarde?: 'final' | 'resaca';
  /** Finales que aprobó con vos y en qué temporada se recibió. */
  estudio?: { finales: number; recibido?: number };
  /** Ya se casó (no se casa dos veces). */
  casado?: boolean;
  /** Se puso de novio en un tercer tiempo extendido (le pasa una sola vez). */
  deNovio?: boolean;
  /** Viático por fecha. */
  sueldo: number;
  /** Trabajo, depto, facultad o marca que le consiguió tu club. */
  beneficios?: Beneficios;
  /** Partidos con la Selección. */
  caps?: number;
  /** Está en la lista de transferibles de su club. */
  transferible?: boolean;
  /** Cuándo y a cuánto lo compraste (para que no se pueda revender caro el mismo año). */
  compra?: { temporada: number; precio: number };
  /** Está a préstamo: de qué club es y hasta qué temporada. */
  /** A préstamo: clubId es el dueño; hasta = última temporada del préstamo (si falta, la misma en que empezó). */
  prestamo?: { clubId: string; temporada: number; hasta?: number };
  /** Lo pusiste en la lista de préstamos: le llegan ofertas de cesión. */
  listaPrestamo?: boolean;
  /** Qué lesión tiene (si está lesionado). */
  lesionTipo?: string;
  /** Lo que lleva jugado con su club actual (para el Salón de la Fama). */
  conClub?: { clubId: string; partidos: number; tries: number; temporadas: number };
  /** Fecha de la última charla individual con el DT. */
  ultimaCharla?: number;
  /** Cuántas veces le perdonaste hablar de más con el periodista. */
  perdones?: number;
  /** Temporada en que ya decidiste dejarlo ir (no te vuelve a avisar del contrato). */
  avisoContrato?: number;
  /** Volvió apurado de una lesión: puede recaer en los próximos partidos. */
  recaida?: { riesgo: number; partidos: number; semanas: number };
  /** Cómo terminó cada temporada (para ver cuánto mejoró). */
  historia?: { temporada: number; ovr: number; partidos: number; tries: number; clubId: string }[];
  /** Temporadas de contrato que le quedan (contando la actual). */
  contrato: number;
  /** Forma de ser: líder, conflictivo, de club ('' = normal). */
  personalidad?: import('./personalidad').Personalidad | '';
}

export type InstBase = 'tribunas' | 'gimnasio' | 'campo' | 'quincho';
/** Ampliaciones para poder ofrecerles más cosas a los jugadores (una por cada beneficio). */
export type InstContacto = 'bolsa' | 'casa' | 'convenio' | 'marcas';
/** El lugar de los viejos del club. */
export type InstSocial = 'viejos';
export type InstKey = InstBase | InstContacto | InstSocial;
/** Las partidas viejas no tienen las de contactos ni la de los viejos: leer siempre con nivelInst(). */
export type Instalaciones = Record<InstBase, number> & Partial<Record<InstContacto | InstSocial, number>>;
export type StaffKey = 'nutricionista' | 'kinesiologo' | 'medico' | 'ayudante' | 'ojeador' | 'juveniles' | 'pateo' | 'fisico' | 'psicologo';
export type Staff = Record<StaffKey, number>;

export interface Obra {
  tipo: InstKey;
  /** Fechas que faltan para terminarla. */
  fechas: number;
  total: number;
}

/** Sponsor que no es el principal: ocupa un lugar más chico y dura la temporada. */
export interface SponsorChico {
  nombre: string;
  lugar: 'manga' | 'short' | 'cartel';
  fijo: number;
  extra?: { tipo: 'trabajo' | 'ropa' | 'hinchada' | 'socios' | 'salud' | 'obras' | 'sano' | 'deptos' | 'gimnasio' | 'clinica'; monto?: number; texto: string };
}

export type ConvenioTipo = 'clinica' | 'gimnasio' | 'constructora' | 'universidad' | 'mutual' | 'micros' | 'colegio';
export interface Convenio {
  tipo: ConvenioTipo;
  nombre: string;
  /** 1 a 3. */
  nivel: number;
  /** Última temporada en la que vale. */
  hasta: number;
}
/** Una propuesta: de un sponsor chico o de un convenio. */
export interface OfertaAcuerdo {
  id: string;
  /** Última fecha para contestar. */
  hasta: number;
  sponsor?: SponsorChico;
  /** Ya era tu obra social y quiere seguir. */
  renueva?: boolean;
  convenio?: Convenio;
  /** Mejora un convenio que ya tenés. */
  mejora?: boolean;
  /** La obra que hace gratis la constructora al firmar. */
  obra?: InstKey;
}

export interface SponsorDeal {
  nombre: string;
  tipo: 'fijo' | 'victoria';
  /** Lo que paga al firmar. */
  fijo: number;
  /** Premio por cada partido ganado. */
  porVictoria: number;
  /** Algo más que plata: una obra, los sueldos de los empleados, un premio por título o camiseta nueva. */
  extra?: SponsorExtra;
  /** Empresa enorme que llega porque saliste campeón del Top 14. */
  grande?: boolean;
}

export interface SponsorExtra {
  tipo: 'obra' | 'sueldos' | 'titulo' | 'socios' | 'salud' | 'comida' | 'sano' | 'deptos' | 'gimnasio' | 'clinica';
  /** Qué obra paga (tipo 'obra'). */
  inst?: InstKey;
  /** Premio si salís campeón o ascendés (tipo 'titulo'), o socios nuevos (tipo 'socios'). */
  monto?: number;
  texto: string;
}

export type Ataque = 'forwards' | 'equilibrado' | 'abrir';
export type JuegoPie = 'poco' | 'medio' | 'mucho';
export type Defensa = 'conservadora' | 'equilibrada' | 'agresiva';

export type JugadaLine = 'corto' | 'medio' | 'fondo' | 'maul';
export type JugadaScrum = 'normal' | 'empujar' | 'rapida' | 'penal' | 'octavo' | 'despejar';
/** Qué se hace con el line una vez ganado. */
export type LineJuego = 'normal' | 'maul' | 'abrir' | 'jugada' | 'despejar';
export type ScrumDef = 'bancar' | 'empujar' | 'penal';
export type LineDef = 'saltar' | 'maul' | 'torre';
export type RuckDef = 'marcar' | 'comprometer' | 'contra';
export type MaulDef = 'detener' | 'meter' | 'desarmar';
/** Dónde es el penal a favor: en las 22 propias, mitad de cancha, 22 rivales o a 5 metros del ingoal. */
export type ZonaPenal = 'propias' | 'mitad' | 'rival22' | 'rival5';
export type PenalOpcion = 'palos' | 'line' | 'scrum' | 'jugar';
/** Situaciones en las que el partido en vivo te puede preguntar qué hacer. */
export type SituacionTipo = 'scrum' | 'lineJuego' | 'scrumDef' | 'lineDef' | 'ruckDef' | 'maulDef' | 'ataque22' | 'salida22' | 'juego';
/** Con la pelota cerca del ingoal rival. 'normal': lo deciden ellos en la cancha. */
export type Ataque22 = 'normal' | 'pick' | 'abrir' | 'cruzada' | 'drop';
/** Con la pelota en las 22 propias. */
export type Salida22 = 'normal' | 'patear' | 'cajon' | 'alta' | 'jugar';
/** Con la pelota en mitad de cancha. */
export type JuegoMedio = 'normal' | 'bomba' | 'pick' | 'abrir';
/** Momentos del partido en los que se cambia la manera de jugar por un rato. */
export type MomentoTipo = 'rumbo' | 'unoMenos' | 'unoMas' | 'finalArriba' | 'finalAbajo' | 'finalIgual';
export type CuandoPreguntar = 'pocas' | 'importantes' | 'todas' | 'nunca';
export type PenalPolicy = 'preguntar' | PenalOpcion;
export type JugadaSalida = 'larga' | 'corta' | 'alta';

export interface Tactics {
  ataque: Ataque;
  pie: JuegoPie;
  defensa: Defensa;
  /** Jugadas preparadas (si no están, se juega lo de siempre). */
  line?: JugadaLine;
  scrum?: JugadaScrum;
  salida?: JugadaSalida;
  /** Opciones por situación (si no están, valen las de SIT_DEFAULT en situaciones.ts). */
  lineJuego?: LineJuego;
  scrumDef?: ScrumDef;
  lineDef?: LineDef;
  ruckDef?: RuckDef;
  maulDef?: MaulDef;
  ataque22?: Ataque22;
  salida22?: Salida22;
  juego?: JuegoMedio;
  penales?: Partial<Record<ZonaPenal, PenalPolicy>>;
  /** Cuándo te pregunta en vivo por scrums, lines, rucks y mauls (si no está: 'importantes'). */
  preguntar?: CuandoPreguntar;
}

export type Patron = 'lisa' | 'rayas' | 'aros' | 'banda' | 'mitades' | 'cuartos' | 'cuadros' | 'franjas';

export type MerchKey = 'camiseta' | 'buzo' | 'gorra' | 'mate';
export type MarcaRopa = 'revoked' | 'sanmartin' | 'pajaritos' | 'tiras' | 'rayo';
export type MerchPrecio = 'barato' | 'normal' | 'caro';

export interface Club {
  id: string;
  nombre: string;
  corto: string;
  ciudad: string;
  apodo: string;
  /** Gasto fijo por fecha que ya está pagado para esta temporada (sueldos, empleados, mantenimiento). */
  pagadoFecha?: number;
  /** Cuentas de la temporada, cobradas y pagadas de una al arrancar. */
  cuentaAnual?: { temporada: number; fechas: number; socios: number; tv: number; sueldos: number; empleados: number; mant: number; banco?: number; plantel?: number; beneficios?: number; porFecha?: { sueldos: number; empleados: number; mant: number; plantel: number; beneficios: number } };
  /** Préstamo del banco: lo que pidió, en cuántas temporadas lo devuelve y las cuotas que faltan. */
  credito?: { interes?: number; monto: number; plazo: number; cuota: number; quedan: number; desde: number };
  colores: [string, string];
  /** Tercer color (los aros alternan el segundo y este). */
  color3?: string;
  patron: Patron;
  reputacion: number;
  division: DivId;
  plantel: string[];
  /** 15 lugares: índice 0 = camiseta 1. */
  xv: (string | null)[];
  /** Banco elegido por el DT (8 lugares: 16 a 23). null = lo completa el ayudante. Sin esto, lo arma solo. */
  banco?: (string | null)[];
  /** Castigado por hablar con el periodista: no puede ser titular en el próximo partido (y quién ocupa su lugar). */
  alBanco?: { id: string; slot: number; reemplazo: string | null };
  tactica: Tactics;
  presupuesto: number;
  entrenamiento: Training;
  socios: number;
  precioEntrada: number;
  inst: Instalaciones;
  staff: Staff;
  /** Quién ocupa cada puesto de empleado (nombre y estrellas de 1 a 5). */
  staffPersonas?: Partial<Record<StaffKey, { nombre: string; estrellas: number; idolo?: boolean }>>;
  /** Jugadores (hasta 3) que trabajan aparte con el entrenador de patadas. */
  pateadores?: string[];
  obras: Obra[];
  sponsor: SponsorDeal | null;
  /** Los otros sponsors (manga, short, cartel). */
  sponsorsChicos?: SponsorChico[];
  /** Acuerdos que no dan plata sino mejoras. Leer con nivelConvenio(). */
  convenios?: Convenio[];
  /** Interés de las empresas, 0 a 100 (leer con interesEmpresas). */
  interes?: number;
  /** El sponsor era una obra social: sigue gratis las primeras fechas, hasta que firmes. */
  saludGracia?: boolean;
  /** Gente en la cancha en el último partido de local. */
  ultimaAsistencia?: number;
  /** Código original del club (no cambia aunque lo renombres). */
  codigo?: string;
  /** Capitán elegido por el usuario (null = el de más liderazgo). */
  capitan?: string | null;
  /** Solo los clubes extranjeros. */
  pais?: string;
  /** Jugaba en la Primera B o la C y ya no existe: queda solo para el historial. */
  disuelto?: boolean;
  /** Humor de la hinchada, 0 a 100 (solo el club del usuario). */
  hinchada?: number;
  /** Prestigio del club, 0 a 100 (sin esto, 50). Leer con prestigioClub(). */
  prestigio?: number;
  /** Marca que viste al club esta temporada. Leer con marcaDe(). (La v115 usaba marcaRopa, con el orden al revés: no se lee.) */
  marcaClub?: { temporada: number; id: MarcaRopa };
  /** La tienda del club (sin esto, todavía no vendió nada). Leer con merchDe(). */
  merch?: {
    stock: Partial<Record<MerchKey, number>>;
    precio: MerchPrecio;
    /** Dónde se vende: lugar en TIENDAS. */
    tienda: number;
    /** Lo que se terminó y todavía no repusiste. */
    agotados?: MerchKey[];
    cuenta?: { temporada: number; vendidas: number; ventas: number; ropa: number };
  };
  /** Por qué subió o bajó el prestigio (lo más nuevo primero). */
  prestigioMotivos?: { d: number; motivo: string }[];
}

export interface RecordEntry {
  valor: number;
  texto: string;
  temporada: number;
}

export interface Convocatoria {
  temporada: number;
  ids: string[];
  rival: string;
  resultado: string;
}

/** Grupo de atributos que se entrena ('auto' = lo que más necesita su puesto). */
export type FocoEntreno = 'auto' | 'ataque' | 'defensa' | 'fijas' | 'pateo' | 'fisico';
/** Lo que entrena un jugador: un grupo o un atributo puntual. */
export type PlanEntreno = FocoEntreno | AttrKey;
export type Intensidad = 'descanso' | 'suave' | 'normal' | 'intenso';

export interface Training {
  foco: FocoEntreno;
  intensidad: Intensidad;
}

export interface Movimiento {
  temporada: number;
  round: number;
  concepto: string;
  monto: number; // positivo entra, negativo sale
}

export type Comp = 'AMISTOSO' | 'A' | 'B' | 'C' | 'SEMI' | 'FINAL' | 'COPA' | 'INTL'
  // Regional Pampeano: A, B, semis y final. El clasificatorio (CLA) y la reubicación (PROMOP) quedan para partidas viejas.
  | 'CLA' | 'P' | 'Q' | 'PSEMI' | 'PFINAL' | 'PROMOP1' | 'PROMOP2'
  /** Final de Campeones, en cancha neutral. */
  | 'SUPER';

export type EventKind =
  | 'inicio'
  | 'try'
  | 'conversion'
  | 'conversionErrada'
  | 'penal'
  | 'penalErrado'
  | 'drop'
  | 'amarilla'
  | 'lesion'
  | 'cambio'
  | 'entretiempo'
  | 'final'
  | 'roja'
  | 'tmo'
  | 'line'
  | 'jugada';

export interface MatchEvent {
  min: number;
  kind: EventKind;
  side: 'H' | 'A' | null;
  text: string;
  scoreH: number;
  scoreA: number;
  /** Jugador de la jugada (lesionado, amonestado o el que entra) y su camiseta. */
  pid?: string;
  slot?: number;
  /** En un cambio, el que sale. */
  out?: string;
}

export interface SideStats {
  penales: number; // penales cometidos
  scrumsG: number;
  scrumsP: number;
  linesG: number;
  linesP: number;
  quiebres: number;
  tackles: number;
  tacklesErrados: number;
  rojas: number;
  /** Pelotas robadas en el ruck (los partidos viejos no lo tienen). */
  robos?: number;
}

export interface ScoringEntry {
  playerId: string;
  side: 'H' | 'A';
  tries: number;
  puntos: number;
}

export interface MatchResult {
  ptsH: number;
  ptsA: number;
  triesH: number;
  triesA: number;
  posesionH: number; // %
  amarillasH: number;
  amarillasA: number;
  scorers: ScoringEntry[];
  /** Los que se lesionaron: cuántas fechas se pierden y qué tienen. */
  lesionados: { playerId: string; semanas: number; tipo?: string }[];
  jugaron: string[];
  events?: MatchEvent[];
  /** En eliminación, quién pasó si hubo empate. */
  definicion?: string;
  /** Formaciones al empezar (solo en el partido del usuario). */
  formaciones?: Record<'H' | 'A', Formacion>;
  /** Estadísticas del partido (solo en el del usuario). */
  stats?: Record<'H' | 'A', SideStats>;
  /** Figura del partido. */
  mvp?: string;
  /** Minutos jugados de cada uno (se borra después de aplicar el desgaste, salvo en el del usuario). */
  minutos?: Record<string, number>;
}

export interface Formacion {
  xv: (string | null)[];
  banco: string[];
  /** Energía de cada uno al arrancar. */
  energia: Record<string, number>;
}

export interface Fixture {
  id: string;
  round: number;
  comp: Comp;
  home: string;
  away: string;
  result?: MatchResult;
  /** En la copa: 0 octavos, 1 cuartos, 2 semis, 3 final. */
  etapa?: number;
  /** Repechaje: 0 = 3.º de abajo vs 8.º de arriba, 1 = 4.º vs 7.º. */
  serie?: number;
}

export interface StandingRow {
  clubId: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  pf: number;
  pc: number;
  tf: number;
  bo: number; // bonus ofensivo
  bd: number; // bonus defensivo
  pts: number;
}

export interface SeasonRecord {
  temporada: number;
  /** Lo que cobraste por la temporada: premio de la federación y del sponsor. */
  cobros?: { texto: string; monto: number }[];
  campeonA: string;
  /** Campeón de la Copa Cruz del Sur (texto, porque los extranjeros no quedan guardados). */
  campeonIntl?: string;
  subcampeonA: string;
  /** Final de Campeones: el del Top 14 contra el del Pampeano A. */
  superfinal?: { ganador: string; perdedor: string; texto: string };
  /** La Primera B y la C existieron hasta la versión 89: sus datos quedan en el historial de las partidas viejas. */
  campeonB?: string;
  /** Movimientos entre el Top 14 y la Primera B (vacío desde que no hay ascensos). */
  asciende: string[];
  desciende: string[];
  campeonC?: string;
  /** Movimientos entre Primera B y C. */
  ascC?: string[];
  descB?: string[];
  /** Regional Pampeano: campeones y movimientos entre el A y el B. */
  campeonP?: string;
  subcampeonP?: string;
  campeonQ?: string;
  ascP?: string[];
  descP?: string[];
  promocionC?: { primera: string; ascenso: string; ganador: string; global: string };
  promocion?: { primera: string; ascenso: string; ganador: string; global: string };
  /** Todos los repechajes de la temporada (desde que hay 2 por categoría). */
  repechajes?: { cual: 'A' | 'C' | 'P'; primera: string; ascenso: string; ganador: string; global: string }[];
  campeonCopa?: string;
  maxTrymanA?: { playerId: string; nombre: string; clubId: string; tries: number };
  posicionUsuario: { division: DivId; puesto: number };
}

export interface VestuarioEvento {
  id: string;
  tipo: 'minutos' | 'irse' | 'pelea' | 'aumento' | 'periodista';
  players: string[];
  round: number;
  /** Nota del periodista: qué contó y antes de qué partido. */
  tema?: number;
  contra?: string;
}

export interface Edicion {
  temporada: number;
  round: number;
  titulares: { titulo: string; bajada: string }[];
}

export interface NewsItem {
  id: string;
  temporada: number;
  round: number;
  titulo: string;
  texto: string;
}

export type Phase = 'regular' | 'playoffs' | 'fin';

export interface GameState {
  version: number;
  rng: number;
  temporada: number;
  round: number; // próxima fecha a jugar (fechas de la liga + 2 de playoffs)
  /** Fechas de la liga: 26 desde que la Primera es el Top 14 de la URBA; las temporadas viejas tienen 18. */
  fechas?: number;
  phase: Phase;
  userClubId: string;
  manager: string;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  fixtures: Fixture[];
  history: SeasonRecord[];
  news: NewsItem[];
  /** Ediciones del diario (la más nueva primero). */
  diario?: Edicion[];
  /** Algo que pasó en el vestuario y espera tu respuesta. */
  vestuario?: VestuarioEvento | null;
  /** Cuándo salió la última nota del periodista. */
  ultimaNota?: { temporada: number; round: number };
  /** Casamientos, viajes, finales y recibidas del plantel. */
  vida?: import('./vida').Vida;
  /** Minutos que le prometiste a alguien (tiene que jugar antes de la fecha "hasta"). */
  promesas?: { playerId: string; hasta: number; partidos: number }[];
  /** Conferencia de prensa antes de un partido grande. */
  prensa?: { fixtureId: string; eleccion: number; resuelta?: boolean };
  /** Premios de cada temporada (la más nueva primero). */
  premios?: { temporada: number; premios: { premio: string; playerId: string; nombre: string; clubId: string }[] }[];
  nextId: number;
  /** Jugadores sin club que se pueden fichar. */
  libres: string[];
  /** Movimientos de plata del club del usuario. */
  caja: Movimiento[];
  /** Mejoras de la última semana de entrenamiento (club del usuario). */
  ultimasMejoras: { playerId: string; attr: AttrKey }[];
  /** carrera: empezás desconocido y te pueden echar. libre: elegís cualquier club. */
  modo: 'carrera' | 'libre';
  career: Career;
  /** Sponsors que le ofrecen al club del usuario (para elegir). */
  sponsorOfertas: SponsorDeal[];
  /** Propuestas de sponsors chicos y convenios. `avisado`: hasta cuántos lugares ya se contó en las noticias. */
  /** Hollyfood quiere reemplazar a tu sponsor principal con la temporada empezada (partidas de antes de que existiera). `vista`: ya lo leíste. */
  /** Ya viste el cartel de las empresas que llegan por ser campeón. */
  grandesVistas?: boolean;
  cambioSponsor?: { oferta: SponsorDeal; vista?: boolean };
  acuerdos?: { ofertas: OfertaAcuerdo[]; vista?: boolean; avisado?: [number, number] };
  /** Pibes que encontró el ojeador y todavía no subiste al plantel. */
  juveniles: string[];
  /** Cartel de la ayuda inicial elegida, hasta que lo cerrás. */
  ayudaAviso?: { texto: string; playerId?: string };
  /** Récords de la liga desde que dirigís. */
  records?: Partial<Record<string, RecordEntry>>;
  /** Última lista de la Selección. */
  seleccion?: Convocatoria;
  /** Tu trabajo como DT de una selección, las ventanas y los Mundiales. */
  nacional?: import('./seleccion').Nacional;
  /** Los Pumas que juegan afuera y los que vuelven a su club. */
  pumas?: import('./pumas').PumasEstado;
  /** Ofertas de otros clubes por tus jugadores. */
  ofertas?: Oferta[];
  /** Si hay pretemporada con amistosos al empezar cada temporada. */
  amistosos?: boolean;
  pretemporada?: Pretemporada;
  /** Qué hace el plantel entre temporadas. */
  postemporada?: { temporada: number; plan: import('./postemporada').PlanPost };
  /** Último tercer tiempo resuelto. */
  tercerTiempo?: { fixtureId: string };
  /** Lo que le diste a la hinchada para el clásico (0 = nada). */
  aliento?: { fixtureId: string; nivel: 0 | 1 | 2 };
  /** Si concentraste en el hotel 5 estrellas antes del partido importante. */
  hotel?: { fixtureId: string; va: boolean };
  /** La hinchada se portó mal en el último partido y falta decidir qué hace el club. */
  papelon?: { fixtureId: string; titulo: string; texto: string };
  /** Las copas que ganaste, para la vitrina. */
  copas?: import('./copas').CopaGanada[];
  /** Logros del DT. */
  logros?: { id: string; temporada: number; round: number; nuevo?: boolean }[];
  /** Números del DT en partidos oficiales. */
  dt?: { partidos: number; ganados: number; racha: number; mejorRacha: number };
  /** Leyendas de los clubes que dirigiste. */
  salonFama?: { playerId: string; clubId: string; nombre: string; puesto: string; partidos: number; tries: number; temporadas: number; desde: number }[];
  /** Seven de verano de esta temporada (jugado o rechazado). */
  seven?: import('./seven').SevenEstado;
  /** Divisiones juveniles (M19) del club del usuario. */
  m19?: import('./m19').M19;
  /** Comisión directiva del club del usuario y sus elecciones. */
  directiva?: import('./elecciones').Directiva;
  /** Ídolos que se retiraron y pueden sumarse al cuerpo técnico. */
  idolos?: import('./idolos').Idolo[];
  /** Cómo salió la gira de verano. */
  gira?: import('./postemporada').GiraResultado;
}

export interface PropuestaAmistosa {
  tipo: 'fuerte' | 'gira' | 'clasico';
  nombre: string;
  texto: string;
  rivales: string[];
  premio: number;
}

export interface Pretemporada {
  temporada: number;
  propuestas: PropuestaAmistosa[];
  elegida: number | null;
  partidos: Fixture[];
  terminada: boolean;
}

export interface Oferta {
  id: string;
  playerId: string;
  clubId: string;
  monto: number;
  /** Lo máximo que están dispuestos a pagar (no se muestra). */
  max: number;
  /** Fecha en que llegó. */
  fecha: number;
  /** Lo que le ofrecen al jugador para que se vaya con ellos. */
  ofrece?: Beneficios;
  /** Ya le pediste más una vez. */
  contra: boolean;
  /** Club de afuera (Europa): no está en la liga. */
  exterior?: string;
  /** Ya la viste en la ventana emergente. */
  vista?: boolean;
  /** Es una oferta de préstamo por esta cantidad de temporadas (no de compra). */
  prestamo?: number;
}

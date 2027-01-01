import type { DivId, Patron } from './types';

export interface ClubSeed {
  nombre: string;
  corto: string;
  ciudad: string;
  apodo: string;
  colores: [string, string];
  color3?: string;
  patron: Patron;
  division: DivId;
  /** Código interno fijo (los clásicos lo usan aunque el club cambie de nombre). */
  codigo?: string;
  /** Fuerza fija del club (los de la URBA y el Pampeano); los demás la sortean. */
  rep?: number;
}

// Clubes inventados. Los de división B y C ya no juegan (Luca borró esas categorías): quedan en la lista para poder abrir
// partidas viejas. No cambiar el orden ni borrar ninguno: el id de cada club es su lugar en la lista.
export const CLUB_SEEDS: ClubSeed[] = [
  { nombre: 'Club Lobos de Mar', corto: 'LOB', codigo: 'ÑAN', ciudad: 'Puerto Lobos', apodo: 'Los Lobos', colores: ['#1f4fa3', '#f2c230'], patron: 'aros', division: 'B' },
  { nombre: 'Uvita RC', corto: 'UVI', codigo: 'CRN', ciudad: 'Uvita', apodo: 'Los Uveros', colores: ['#5b3a1e', '#f0e6d2'], patron: 'banda', division: 'C' },
  { nombre: 'Cucu RC', corto: 'CUC', codigo: 'OMB', ciudad: 'Monte Cucu', apodo: 'Los Cucos', colores: ['#1d7a3a', '#ffffff'], patron: 'cuartos', division: 'B' },
  { nombre: 'Club Lago Sur', corto: 'LSU', codigo: 'MOL', ciudad: 'Lago Sur', apodo: 'Los del Lago', colores: ['#7a1730', '#ffffff'], patron: 'cuartos', division: 'B' },
  { nombre: 'Lagartos RC', corto: 'LGT', codigo: 'SAU', ciudad: 'Laguna del Lagarto', apodo: 'Los Lagartos', colores: ['#6cb4e4', '#ffffff'], patron: 'aros', division: 'B' },
  { nombre: 'Cataratas RC', corto: 'CAT', codigo: 'CDS', ciudad: 'Saltos del Monte', apodo: 'Los de las Cataratas', colores: ['#5a2d82', '#ffffff'], patron: 'cuartos', division: 'B' },
  { nombre: 'Club Perito Moreno', corto: 'PER', codigo: 'CAL', ciudad: 'Perito Moreno', apodo: 'Los del Glaciar', colores: ['#151515', '#f2c230'], patron: 'cuartos', division: 'B' },
  { nombre: 'El Puerto RC', corto: 'PTO', codigo: 'PQU', ciudad: 'El Puerto', apodo: 'Los Portuarios', colores: ['#c62828', '#151515'], patron: 'aros', division: 'B' },
  { nombre: 'La Puna RC', corto: 'PUN', codigo: 'MED', ciudad: 'La Puna', apodo: 'Los Puneños', colores: ['#ef7d1a', '#151515'], patron: 'banda', division: 'B' },
  { nombre: 'Club Arroyitos', corto: 'ARR', codigo: 'ARH', ciudad: 'Arroyitos', apodo: 'Los del Arroyo', colores: ['#0f5132', '#151515'], patron: 'lisa', division: 'B' },
  { nombre: 'Deportivo Camet', corto: 'DCA', codigo: 'LAG', ciudad: 'Camet', apodo: 'Los Patos', colores: ['#ffffff', '#f2f2f2'], patron: 'lisa', division: 'B', rep: 56 },
  { nombre: 'Club Mataderos', corto: 'MAT', codigo: 'QUE', ciudad: 'Mataderos', apodo: 'Los Quebrachos', colores: ['#1f4fa3', '#ffffff'], patron: 'banda', division: 'B' },
  { nombre: 'Club Atlético El Puerto', corto: 'CEP', codigo: 'ESP', ciudad: 'El Puerto', apodo: 'El Espinillo', colores: ['#f2c230', '#1d7a3a'], patron: 'aros', division: 'B' },
  { nombre: 'Club Social Playa Grande', corto: 'PGR', codigo: 'CER', ciudad: 'Playa Grande', apodo: 'Los del Cerro', colores: ['#4a5560', '#ffffff'], patron: 'cuartos', division: 'C' },
  { nombre: 'Los Troncos RC', corto: 'TRO', codigo: 'PMO', ciudad: 'Los Troncos', apodo: 'Los Pedregosos', colores: ['#2c2c54', '#e0e0e0'], patron: 'cuartos', division: 'C' },
  { nombre: 'Club Atlético Chauvin', corto: 'CHV', codigo: 'CHA', ciudad: 'Chauvin', apodo: 'Los Chañares', colores: ['#d35400', '#ffffff'], patron: 'cuartos', division: 'C' },
  { nombre: 'Güemes RC', corto: 'GUE', codigo: 'PAH', ciudad: 'Güemes', apodo: 'Los del Bajo', colores: ['#1f4fa3', '#c62828'], patron: 'aros', division: 'C' },
  { nombre: 'La Perla RC', corto: 'LPE', codigo: 'JUN', ciudad: 'La Perla', apodo: 'Los Juncos', colores: ['#7cb342', '#151515'], patron: 'banda', division: 'B' },
  { nombre: 'Tandil Rugby', corto: 'TAN', codigo: 'BRR', ciudad: 'Tandil', apodo: 'Los Tandilenses', colores: ['#0b4d2c', '#ffffff'], patron: 'lisa', division: 'C' },
  { nombre: 'Valle Hermoso Rugby', corto: 'VHE', codigo: 'ALG', ciudad: 'Valle Hermoso', apodo: 'Los del Valle', colores: ['#3cb043', '#ffffff'], patron: 'lisa', division: 'C' },
];

/** Más clubes inventados (los que entraron con la Primera C). */
export const CLUB_SEEDS_C: ClubSeed[] = [
  { nombre: 'Mar Chiquita Rugby Club', corto: 'MCH', codigo: 'TOT', ciudad: 'Mar Chiquita', apodo: 'Los Totoraleros', colores: ['#2e7d32', '#f2c230'], patron: 'aros', division: 'C' },
  { nombre: 'Club Atlético Los Pinares', corto: 'PIN', codigo: 'VIZ', ciudad: 'Los Pinares', apodo: 'Las Vizcachas', colores: ['#6d4c41', '#ffffff'], patron: 'cuartos', division: 'C' },
  { nombre: 'Parque Luro Club', corto: 'PLU', codigo: 'TAL', ciudad: 'Parque Luro', apodo: 'Los del Tala', colores: ['#c62828', '#151515'], color3: '#ffffff', patron: 'aros', division: 'C' },
  { nombre: 'Pacheco Club', corto: 'PAC', codigo: 'CRE', ciudad: 'Pacheco', apodo: 'Los Camineros', colores: ['#b71c1c', '#f0e6d2'], patron: 'cuartos', division: 'C' },
  { nombre: 'Carupá RC', corto: 'CRP', codigo: 'CAÑ', ciudad: 'Carupá', apodo: 'Los de la Cañada', colores: ['#00838f', '#151515'], patron: 'cuartos', division: 'C' },
  { nombre: 'Santa Celina', corto: 'SCE', codigo: 'BAÑ', ciudad: 'Santa Celina', apodo: 'Los Celinenses', colores: ['#2e7d32', '#6d3b1a'], patron: 'aros', division: 'C' },
  { nombre: 'Galera RC', corto: 'GAL', codigo: 'MIS', ciudad: 'Galera', apodo: 'Los de Galera', colores: ['#151515', '#1f1f1f'], patron: 'lisa', division: 'B', rep: 56 },
  { nombre: 'Club Jarilla', corto: 'JAR', ciudad: 'Jarilla', apodo: 'Los Jarilleros', colores: ['#f9a825', '#151515'], patron: 'cuartos', division: 'C' },
  { nombre: 'Sierras de los Padres RC', corto: 'SDP', codigo: 'CUB', ciudad: 'Sierras de los Padres', apodo: 'Los Serranos', colores: ['#7ec8f0', '#ffffff'], patron: 'lisa', division: 'C' },
  { nombre: 'ODP RC', corto: 'ODP', codigo: 'PEN', ciudad: 'ODP', apodo: 'Los de ODP', colores: ['#151515', '#ffffff'], patron: 'aros', division: 'C' },
];

/** El Top 14 de la URBA 2027: los 12 que siguieron más San Luis y San Cirano, con la fuerza según la tabla 2026. */
export const CLUB_SEEDS_URBA: ClubSeed[] = [
  { nombre: 'Newman', corto: 'NEW', codigo: 'U-NEW', ciudad: 'Benavídez', apodo: 'Los Cardenales', colores: ['#6b1528', '#f08a24'], patron: 'lisa', division: 'A', rep: 78 },
  { nombre: 'CASI', corto: 'CASI', codigo: 'U-CASI', ciudad: 'San Isidro', apodo: 'Los de la Catedral', colores: ['#ffffff', '#151515'], patron: 'aros', division: 'A', rep: 76 },
  { nombre: 'Hindú', corto: 'HIN', codigo: 'U-HIN', ciudad: 'Don Torcuato', apodo: 'Los del Elefante', colores: ['#6cb4e4', '#f2c230'], patron: 'aros', division: 'A', rep: 76 },
  { nombre: 'Alumni', corto: 'ALU', codigo: 'U-ALU', ciudad: 'Manuel Alberti', apodo: 'Los de Alumni', colores: ['#c62828', '#ffffff'], patron: 'aros', division: 'A', rep: 75 },
  { nombre: 'SIC', corto: 'SIC', codigo: 'U-SIC', ciudad: 'Boulogne', apodo: 'Los Zanjeros', colores: ['#ffffff', '#6cb4e4'], color3: '#151515', patron: 'aros', division: 'A', rep: 75 },
  { nombre: 'Los Tilos', corto: 'TIL', codigo: 'U-TIL', ciudad: 'Tolosa', apodo: 'Los Tileros', colores: ['#1d7a3a', '#f2c230'], patron: 'lisa', division: 'A', rep: 72 },
  { nombre: 'Belgrano', corto: 'BAC', codigo: 'U-BAC', ciudad: 'Buenos Aires', apodo: 'Los de Virrey del Pino', colores: ['#5b3a1e', '#e0a82e'], patron: 'aros', division: 'A', rep: 71 },
  { nombre: 'Regatas', corto: 'RBV', codigo: 'U-RBV', ciudad: 'Bella Vista', apodo: 'Los de Regatas', colores: ['#f2c230', '#1f4fa3'], patron: 'aros', division: 'A', rep: 71 },
  { nombre: 'CUBA', corto: 'CUBA', codigo: 'U-CUBA', ciudad: 'Villa de Mayo', apodo: 'Los Villeros', colores: ['#1f3f8f', '#151515'], patron: 'cuartos', division: 'A', rep: 70 },
  { nombre: 'At. del Rosario', corto: 'ROS', codigo: 'U-ROS', ciudad: 'Rosario', apodo: 'Los de Plaza Jewell', colores: ['#8cc8ec', '#c8384a'], patron: 'aros', division: 'A', rep: 69 },
  { nombre: 'La Plata', corto: 'LPR', codigo: 'U-LPR', ciudad: 'Gonnet', apodo: 'Los Canarios', colores: ['#f2c230', '#1b2a5c'], patron: 'lisa', division: 'A', rep: 68 },
  { nombre: 'Buenos Aires', corto: 'BCR', codigo: 'U-BCR', ciudad: 'Victoria', apodo: 'Los del Biei', colores: ['#1b2a5c', '#22346e'], patron: 'lisa', division: 'A', rep: 68 },
  { nombre: 'San Luis', corto: 'SLU', codigo: 'U-SLU', ciudad: 'Tolosa', apodo: 'Los Maristas', colores: ['#1f4fa3', '#c62828'], patron: 'aros', division: 'A', rep: 67 },
  { nombre: 'San Cirano', corto: 'SCI', codigo: 'U-SCI', ciudad: 'Villa Celina', apodo: 'Los de San Cirano', colores: ['#1b2a5c', '#1d7a3a'], patron: 'aros', division: 'A', rep: 66 },
];

/**
 * Regional Pampeano 2027: los de la A de 2026 con Biguá en lugar de Argentino, y la B con Argentino.
 * Los colores de Sportiva, Sporting y Estudiantes son los publicados; los demás están puestos a ojo.
 */
export const CLUB_SEEDS_PAMPEANO: ClubSeed[] = [
  { nombre: 'Mar del Plata Club', corto: 'MDP', codigo: 'P-MDP', ciudad: 'Mar del Plata', apodo: '', colores: ['#1d6b35', '#6b3f1d'], patron: 'aros', division: 'P', rep: 66 },
  { nombre: 'Sociedad Sportiva', corto: 'SPO', codigo: 'P-SPO', ciudad: 'Bahía Blanca', apodo: '', colores: ['#ffffff', '#f2f2f2'], patron: 'lisa', division: 'P', rep: 66 },
  { nombre: 'Sporting', corto: 'SPR', codigo: 'P-SPR', ciudad: 'Mar del Plata', apodo: '', colores: ['#151515', '#ffffff'], patron: 'aros', division: 'P', rep: 65 },
  { nombre: 'Universitario MdP', corto: 'UMP', codigo: 'P-UMP', ciudad: 'Mar del Plata', apodo: '', colores: ['#6cb4e4', '#1b2a5c'], patron: 'aros', division: 'P', rep: 64 },
  { nombre: 'Comercial', corto: 'COM', codigo: 'P-COM', ciudad: 'Sierra de los Padres', apodo: '', colores: ['#6cb4e4', '#ffffff'], patron: 'lisa', division: 'P', rep: 62 },
  { nombre: 'Los Cardos', corto: 'CAR', codigo: 'P-CAR', ciudad: 'Tandil', apodo: '', colores: ['#14652f', '#ffffff'], patron: 'lisa', division: 'P', rep: 58 },
  { nombre: 'San Ignacio', corto: 'SIG', codigo: 'P-SIG', ciudad: 'Mar del Plata', apodo: '', colores: ['#2e9e4f', '#ffffff'], patron: 'lisa', division: 'P', rep: 57 },
  { nombre: 'Biguá', corto: 'BIG', codigo: 'P-BIG', ciudad: 'Mar del Plata', apodo: '', colores: ['#1f4fa3', '#c62828'], color3: '#ffffff', patron: 'aros', division: 'P', rep: 55 },
  { nombre: 'Unión del Sur', corto: 'UDS', codigo: 'P-UDS', ciudad: 'Mar del Plata', apodo: '', colores: ['#1f4fa3', '#ffffff'], color3: '#c62828', patron: 'franjas', division: 'Q', rep: 54 },
  { nombre: 'Argentino BB', corto: 'ARG', codigo: 'P-ARG', ciudad: 'Bahía Blanca', apodo: '', colores: ['#1f4fa3', '#1a4288'], patron: 'lisa', division: 'Q', rep: 53 },
  { nombre: 'Los 50', corto: 'L50', codigo: 'P-L50', ciudad: 'Tandil', apodo: '', colores: ['#1f4fa3', '#ffffff'], patron: 'cuartos', division: 'Q', rep: 53 },
  { nombre: 'Pueyrredón', corto: 'PUE', codigo: 'P-PUE', ciudad: 'Mar del Plata', apodo: '', colores: ['#ffffff', '#f2f2f2'], patron: 'lisa', division: 'Q', rep: 51 },
  { nombre: 'Uncas', corto: 'UNC', codigo: 'P-UNC', ciudad: 'Tandil', apodo: '', colores: ['#f2c230', '#151515'], patron: 'aros', division: 'Q', rep: 50 },
  { nombre: 'Los Miuras', corto: 'MIU', codigo: 'P-MIU', ciudad: 'Junín', apodo: '', colores: ['#7a1730', '#151515'], patron: 'lisa', division: 'Q', rep: 49 },
  { nombre: 'Universitario BB', corto: 'UBB', codigo: 'P-UBB', ciudad: 'Bahía Blanca', apodo: '', colores: ['#c62828', '#ffffff'], patron: 'aros', division: 'Q', rep: 48 },
  { nombre: 'Estudiantes (O)', corto: 'EST', codigo: 'P-EST', ciudad: 'Olavarría', apodo: '', colores: ['#ffffff', '#151515'], patron: 'aros', division: 'Q', rep: 46 },
];

export const NOMBRES = [
  'Santiago', 'Mateo', 'Joaquín', 'Tomás', 'Felipe', 'Facundo', 'Agustín', 'Nicolás', 'Lautaro', 'Bautista',
  'Juan Cruz', 'Ignacio', 'Francisco', 'Manuel', 'Benjamín', 'Gonzalo', 'Martín', 'Federico', 'Lucas', 'Matías',
  'Rodrigo', 'Julián', 'Ramiro', 'Valentín', 'Thiago', 'Pedro', 'Gerónimo', 'Simón', 'Bruno', 'Emiliano',
  'Juan Martín', 'Santino', 'Tobías', 'Marcos', 'Ezequiel', 'Augusto', 'Franco', 'Lisandro', 'Hernán', 'Esteban',
  'Patricio', 'Germán', 'Diego', 'Pablo', 'Iñaki', 'Juan Pedro', 'Máximo', 'Leandro', 'Rafael', 'Camilo',
];

/** Para las psicólogas del cuerpo técnico. */
export const NOMBRES_MUJER = [
  'Sofía', 'Valentina', 'Camila', 'Lucía', 'Julieta', 'Agustina', 'Florencia', 'Carolina', 'Mariana', 'Paula',
  'Victoria', 'Micaela', 'Rocío', 'Daniela', 'Milagros', 'Josefina', 'Constanza', 'Belén', 'Natalia', 'Verónica',
];
export const APELLIDOS = [
  'Arrieta', 'Bustamante', 'Carranza', 'Del Solar', 'Echeverría', 'Funes', 'Garmendia', 'Herrera', 'Iturbe', 'Juárez',
  'Larrea', 'Montenegro', 'Nazar', 'Olmos', 'Peralta', 'Quiroga', 'Rivarola', 'Saravia', 'Toledo', 'Urquiza',
  'Villafañe', 'Zabala', 'Achával', 'Barrionuevo', 'Cabral', 'Dellepiane', 'Elizalde', 'Ferreyra', 'Goñi', 'Heredia',
  'Ibarra', 'Lacroze', 'Maldonado', 'Ocampo', 'Paz', 'Rinaldi', 'Sosa', 'Tissera', 'Uriarte', 'Vidal',
  'Agüero', 'Benítez', 'Castro', 'Domínguez', 'Escudero', 'Figueroa', 'Gallardo', 'Ledesma', 'Molina', 'Navarro',
  'Ortiz', 'Pereyra', 'Ríos', 'Salinas', 'Taborda', 'Varela', 'Aguirre', 'Bianchi', 'Costa', 'Di Pietro',
  'Etchart', 'Frías', 'Giménez', 'Irigoyen', 'Lucero', 'Medina', 'Núñez', 'Oviedo', 'Ponce', 'Romero',
  'Sanz', 'Torres', 'Vera', 'Zárate', 'Albornoz', 'Bravo', 'Cornejo', 'Duarte', 'Espósito', 'Fontana',
];

/** El que elige la figura de cada partido (nombre que pidió Luca, sin tilde). */
export const ELIGE_FIGURA = 'Federico Almejun';

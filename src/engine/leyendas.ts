// Leyendas reales del rugby para la ayuda inicial "Un jugador estrella" (idea de Luca, 2027-01-01).
// Llegan jóvenes, todas con la misma media: lo que cambia es el puesto y en qué se destacan.
import { ATTR_KEYS, SHIRT_POS, W, ratingAs } from './players';
import { clamp } from './rng';
import type { AttrKey, Attrs, Lado, Pos } from './types';

export interface Leyenda {
  id: string;
  nombre: string;
  apellido: string;
  /** Código del país, el mismo que en seleccion.ts. */
  pais: string;
  pos: Pos;
  pos2: Pos[];
  lado?: Lado;
  ambos?: boolean;
  /** Por qué se lo recuerda. */
  historia: string;
  /** En qué se destaca, de lo mejor a lo menos. */
  fuerte: AttrKey[];
}

export const MEDIA_LEYENDA = 90;
export const EDAD_LEYENDA = 24;

const l = (pais: string, nombre: string, apellido: string, pos: Pos, pos2: Pos[], fuerte: AttrKey[], historia: string, extra: Pick<Leyenda, 'lado' | 'ambos'> = {}): Leyenda => ({
  id: `${nombre} ${apellido}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-'),
  nombre, apellido, pais, pos, pos2, fuerte, historia, ...extra,
});

export const LEYENDAS: Leyenda[] = [
  l('ARG', 'Rodrigo', 'Roncero', 'PIL', [], ['scrum', 'dureza', 'actitud'], 'Pilar izquierdo de Los Pumas del bronce en 2007.', { lado: 'I' }),
  l('ARG', 'Omar', 'Hasan', 'PIL', [], ['scrum', 'fuerzaLine', 'dureza'], 'Pilar de Los Pumas del bronce en 2007. Afuera de la cancha, cantante lírico.', { lado: 'D' }),
  l('RSA', 'Os', 'du Randt', 'PIL', [], ['scrum', 'penetracion', 'dureza'], 'Campeón del mundo dos veces, con doce años en el medio: 1995 y 2007.', { lado: 'I' }),
  l('RSA', 'Tendai', 'Mtawarira', 'PIL', [], ['scrum', 'penetracion', 'tackle'], '"La Bestia". Campeón del mundo en 2019.', { lado: 'I' }),
  l('WAL', 'Adam', 'Jones', 'PIL', [], ['scrum', 'fuerzaLine', 'ruck'], 'Ganó tres Grand Slams con Gales.', { lado: 'D' }),
  l('ENG', 'Jason', 'Leonard', 'PIL', [], ['scrum', 'resistencia', 'coordinacion'], 'Jugaba de los dos lados del scrum. Campeón del mundo en 2003.', { lado: 'I', ambos: true }),

  l('ARG', 'Mario', 'Ledesma', 'HOO', [], ['scrum', 'ruck', 'liderazgo'], 'Hooker de Los Pumas del bronce en 2007. Jugó cuatro Mundiales.'),
  l('RSA', 'John', 'Smit', 'HOO', ['PIL'], ['liderazgo', 'scrum', 'pase'], 'Capitán de Sudáfrica campeona del mundo en 2007.'),
  l('NZL', 'Keven', 'Mealamu', 'HOO', [], ['penetracion', 'tackle', 'ruck'], 'Campeón del mundo con los All Blacks en 2011 y 2015.'),
  l('ENG', 'Brian', 'Moore', 'HOO', [], ['scrum', 'pase', 'actitud'], 'El hooker de los tres Grand Slams de Inglaterra en los 90.'),

  l('ARG', 'Patricio', 'Albacete', 'SEG', [], ['tackle', 'salto', 'dureza'], 'Segunda línea de Los Pumas del bronce en 2007 y figura en Toulouse.'),
  l('RSA', 'Victor', 'Matfield', 'SEG', [], ['salto', 'coordinacion', 'liderazgo'], 'El rey del line. Campeón del mundo en 2007.'),
  l('ENG', 'Martin', 'Johnson', 'SEG', [], ['liderazgo', 'dureza', 'fuerzaLine'], 'Capitán de Inglaterra campeona del mundo en 2003.'),
  l('AUS', 'John', 'Eales', 'SEG', [], ['salto', 'liderazgo', 'precision'], 'Campeón del mundo en 1991 y 1999. Segunda línea que además pateaba a los palos.'),
  l('IRL', 'Paul', "O'Connell", 'SEG', [], ['salto', 'liderazgo', 'ruck'], 'Capitán de Irlanda y de los British & Irish Lions.'),

  l('ARG', 'Juan Martín', 'Fernández Lobbe', 'TER', ['SEG'], ['tackle', 'recepcion', 'liderazgo'], 'Tercera línea de Los Pumas del bronce en 2007, y después capitán.'),
  l('ARG', 'Gonzalo', 'Longo', 'TER', ['SEG'], ['salto', 'tackle', 'dureza'], 'El octavo de Los Pumas del bronce en 2007.'),
  l('NZL', 'Richie', 'McCaw', 'TER', [], ['ruck', 'tackle', 'liderazgo'], 'Capitán de los All Blacks campeones del mundo en 2011 y 2015.'),
  l('NZL', 'Zinzan', 'Brooke', 'TER', [], ['penetracion', 'recepcion', 'potencia'], 'Un octavo que metió un drop desde casi mitad de cancha en el Mundial 1995.'),
  l('ITA', 'Sergio', 'Parisse', 'TER', [], ['recepcion', 'penetracion', 'liderazgo'], 'Nació en La Plata y fue el gran capitán de Italia.'),
  l('FRA', 'Thierry', 'Dusautoir', 'TER', [], ['tackle', 'resistencia', 'liderazgo'], 'Hizo 38 tackles en un partido contra los All Blacks, en el Mundial 2007.'),
  l('AUS', 'David', 'Pocock', 'TER', [], ['ruck', 'dureza', 'tackle'], 'Uno de los mejores robando pelotas en el ruck.'),

  l('ARG', 'Agustín', 'Pichot', 'MSC', [], ['liderazgo', 'velocidad', 'pase'], 'Capitán de Los Pumas del bronce en 2007.'),
  l('RSA', 'Joost', 'van der Westhuizen', 'MSC', [], ['velocidad', 'tackle', 'pase'], 'Campeón del mundo en 1995 con Sudáfrica.'),
  l('RSA', 'Fourie', 'du Preez', 'MSC', [], ['precision', 'pase', 'coordinacion'], 'El cerebro de Sudáfrica campeona del mundo en 2007.'),
  l('AUS', 'George', 'Gregan', 'MSC', [], ['pase', 'tackle', 'liderazgo'], 'Campeón del mundo con Australia en 1999.'),
  l('WAL', 'Gareth', 'Edwards', 'MSC', [], ['velocidad', 'pase', 'coordinacion'], 'Para muchos, el mejor medio scrum de la historia.'),

  l('ARG', 'Juan Martín', 'Hernández', 'APE', ['FUL', 'CEN'], ['potencia', 'pase', 'recepcion'], '"El Mago". Figura de Los Pumas del bronce en 2007, con sus drops.'),
  l('ARG', 'Hugo', 'Porta', 'APE', [], ['precision', 'potencia', 'liderazgo'], 'El gran apertura y capitán de Los Pumas en los 70 y 80.'),
  l('ENG', 'Jonny', 'Wilkinson', 'APE', ['CEN'], ['precision', 'tackle', 'actitud'], 'Ganó el Mundial 2003 con un drop en el final del alargue.'),
  l('NZL', 'Dan', 'Carter', 'APE', ['CEN'], ['precision', 'pase', 'penetracion'], 'El máximo goleador de la historia de los test matches.'),

  l('ARG', 'Felipe', 'Contepomi', 'CEN', ['APE'], ['precision', 'pase', 'penetracion'], 'Centro, apertura y goleador de Los Pumas del bronce en 2007.'),
  l('IRL', 'Brian', "O'Driscoll", 'CEN', [], ['penetracion', 'tackle', 'liderazgo'], 'El gran capitán de Irlanda y su máximo tryman.'),
  l('AUS', 'Tim', 'Horan', 'CEN', [], ['pase', 'tackle', 'penetracion'], 'Campeón del mundo en 1991 y 1999 con Australia.'),
  l('NZL', 'Tana', 'Umaga', 'CEN', ['WIN'], ['penetracion', 'dureza', 'velocidad'], 'Centro y capitán de los All Blacks.'),
  l('FRA', 'Philippe', 'Sella', 'CEN', [], ['tackle', 'velocidad', 'dureza'], 'El primero en llegar a los 100 partidos internacionales.'),

  l('ARG', 'José María', 'Núñez Piossek', 'WIN', [], ['velocidad', 'penetracion', 'actitud'], 'Tucumano, uno de los máximos trymen de la historia de Los Pumas.'),
  l('RSA', 'Bryan', 'Habana', 'WIN', [], ['velocidad', 'recepcion', 'tackle'], 'Campeón del mundo en 2007, con ocho tries en ese Mundial.'),
  l('NZL', 'Jonah', 'Lomu', 'WIN', [], ['penetracion', 'velocidad', 'dureza'], 'Imparable: pasó por arriba a Inglaterra en el Mundial 1995.'),
  l('WAL', 'Shane', 'Williams', 'WIN', [], ['velocidad', 'coordinacion', 'recepcion'], 'Chiquito y muy rápido, máximo tryman de Gales. El mejor jugador del mundo en 2008.'),
  l('AUS', 'David', 'Campese', 'WIN', ['FUL'], ['velocidad', 'pase', 'recepcion'], 'La figura del Mundial 1991, que ganó con Australia.'),

  l('ARG', 'Ignacio', 'Corleto', 'FUL', ['WIN'], ['velocidad', 'recepcion', 'penetracion'], 'Le hizo el try a Francia en el partido inaugural del Mundial 2007.'),
  l('NZL', 'Christian', 'Cullen', 'FUL', ['WIN'], ['velocidad', 'penetracion', 'recepcion'], 'El fullback volador de los All Blacks de fines de los 90.'),
  l('FRA', 'Serge', 'Blanco', 'FUL', ['WIN'], ['velocidad', 'pase', 'potencia'], 'Le dio a Francia la semifinal del Mundial 1987 con un try en el final.'),
];

export const leyendaDe = (id?: string) => LEYENDAS.find((x) => x.id === id);

/** La que mejor viene si elegís "sorpresa": una cualquiera del puesto de esa camiseta (`azar` de 0 a 1). */
export function leyendaPara(camiseta: number, azar: number): Leyenda {
  const lado: Lado | null = camiseta === 0 ? 'I' : camiseta === 2 ? 'D' : null;
  const sirven = LEYENDAS.filter((x) => x.pos === SHIRT_POS[camiseta] && (!lado || x.ambos || x.lado === lado));
  return sirven[Math.min(sirven.length - 1, Math.floor(azar * sirven.length))];
}

/** Atributos fijos de la leyenda: siempre los mismos, y justos para llegar a la media. */
export function attrsLeyenda(x: Leyenda): Attrs {
  const w = W[x.pos];
  const base = {} as Attrs;
  for (const k of ATTR_KEYS) {
    const extra = x.fuerte.includes(k) ? [9, 7, 5][x.fuerte.indexOf(k)] : 0;
    // Lo que no es de su puesto solo sube si se destaca justo en eso.
    base[k] = (w[k] ?? 0) >= 0.06 ? 88 + extra : extra ? 80 + extra : 66;
  }
  base.actitud = 82 + (x.fuerte.includes('actitud') ? 10 : 0);
  const con = (d: number) => {
    const a = {} as Attrs;
    for (const k of ATTR_KEYS) a[k] = k === 'actitud' ? base[k] : Math.round(clamp(base[k] + d, 25, 97));
    return a;
  };
  const lejos = (d: number) => Math.abs(ratingAs(con(d), x.pos) - MEDIA_LEYENDA);
  let mejor = -15;
  for (let d = -15; d <= 15; d += 1) if (lejos(d) < lejos(mejor)) mejor = d;
  return con(mejor);
}

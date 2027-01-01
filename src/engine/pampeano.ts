// Planteles del Regional Pampeano, armados con las formaciones publicadas en 2026
// (La Nueva, La Capital de Mar del Plata, El Eco de Tandil, Democracia de Junín).
// Los nombres son los publicados. El nivel es estimado, y también el puesto de los suplentes.
// La versión 89 sumó nombres de temporadas anteriores (ver SUMADOS_V89): Comercial, final del Clasificatorio 2026;
// San Ignacio, formación de julio de 2023; Pueyrredón, campeón del B 2022; Biguá y Unión del Sur, goleadores de 2023 y 2024
// (Unión de Rugby de Mar del Plata), y Estudiantes, preselección de UROBA para el Seven de la República 2026.
// Cuando solo se publicó el nombre, el puesto también es estimado.
import { AMIGOS } from './amigos';
import { assignDorsal, bestXV, generatePlayer } from './players';
import { PUMAS } from './pumas';
import type { Rng } from './rng';
import type { GameState, Pos } from './types';
import { PLANTELES_URBA, type JugadorUrba } from './urba';

/** "Nombre Apellido", con _ si el nombre es compuesto. "+5" es el nivel contra la media del club, "/CEN" otro puesto, "(c)" capitán. */
type Lista = Partial<Record<Pos, string>>;

const LISTAS: Record<string, Lista> = {
  SPO: {
    PIL: 'Iñaki Azcoitía +5, Ignacio Lance +5, Lautaro Césari +1, Mauricio Torrisi -1, Uriel Troncoso -2',
    HOO: 'Santiago Báncora +3, Joaquín Giménez -1, Juan_Francisco Malanga +1',
    SEG: 'Francisco Cantalejos +6 (c), Federico Stein +2, Gerónimo Rivas Pompei +1 /TER, Luca Loiacono +0',
    TER: 'Thiago Loiacono +5, Agustín Antinori +3, Felipe Inchausti +3, Tomás Inchausti +0',
    MSC: 'Rafael Larrañaga Astibia +3, Ignacio Ficcadenti -2',
    APE: 'Tomás Bermúdez +3 /CEN, Mateo Köhler +2',
    CEN: 'Pedro Zorzano +5, Joaquín Rey Saravia +3, Juan_Cruz Samuel +0',
    WIN: 'Alan Martínez +3, Facundo Ferrandez +2 /FUL, Felipe Serrat +2, Mateo Cardoso Lopes +0, Agustín Machado -2',
    FUL: 'Patricio Cantalejos +5',
  },
  MDP: {
    PIL: 'Tomás Sestelo +3, Franco Bombini +2, Tomás Herrador +1, Guido Bertozzi -1',
    HOO: 'Sebastián Hernando +5, Mateo Arambarri +0',
    SEG: 'Lorenzo Castelli +2, Leandro Ahrndt +2, Ernesto Baaclini +0, Benjamín Jensen +0',
    TER: 'Joaquín Rojas +5, Genaro Ríos +2, Franco Salamone +2, Felipe Lizarraga +2, Joaquín Solovioff +0, Martín Leoz -1',
    MSC: 'Santiago Martínez Etayo +3, Francisco De_Angelis +0',
    APE: 'Tomás Catuogno +3',
    CEN: 'Gonzalo Recalde +4, Leopoldo Branderiz +2, Joaquín Vitale -1, Juan_Ignacio Larraburu -1',
    WIN: 'Guido Zingale +3, Facundo Castelfidardo +2, Valentín Recalde +2',
    FUL: 'Pedro Hernández Coste +5',
  },
  SPR: {
    PIL: 'Iván Ballesteros +2, Luca Amalfitani +2, Felipe Mayol +0, Luca Saracino -1, Josué Ballesteros +5',
    HOO: 'Guido Potente +2, Eliseo Esteban -1, Santiago Álvarez -1',
    SEG: 'Juan_Ignacio Cecive +5, Tomás García Fierro +2 /TER, Pedro Cedarry +2, Enzo Stocco +1, Manuel De_Dios +0',
    TER: 'Ignacio Castañón +4, Martín Naselli +2, Mateo Arabia +2, Bautista Dallan +1, Francisco Lombardo -1',
    MSC: 'Gregorio Del_Prete +2, Ignacio Fuscaldo +0',
    APE: 'Felipe Charles +5',
    CEN: 'Renato Abad +5 /APE, Lucas Cedarry +3, Agustín Zelezen -1',
    WIN: 'Agustín Area +4, Julián Soberón +2, Nicolás Figueroa -1, Joaquín González Argibay -1',
    FUL: 'Blas Zapiola +3 /CEN, Santiago Charles +0',
  },
  UMP: {
    PIL: 'Juan_Cruz Parra Videla +2, Benjamín Duarte Méndez +2, Tomás Juárez +1, Bruno Buresta -1, Juan Morales -1',
    HOO: 'Benjamín Victoria +3',
    SEG: 'Juan_Bautista Victoria +2, Nicolás Blanco +2, Joaquín Auzmendía -1',
    TER: 'Francisco Barreca +5, Gonzalo Pfister +3, Francisco Carricart Acosta +2, Francisco Morales +1',
    MSC: 'Ramón Layral Sanchiz +2, Fausto Poletti -1',
    APE: 'Benito Soler Villén +3',
    CEN: 'Franco Rodríguez Reinoso +2, Gonzalo Bustos +2 /WIN, José Arregui -1',
    WIN: 'Tomás Freiz_Di_Meglio +5, Ernesto Rocha +2 /CEN, Salvador Gerlero +1, Tomás Rocco -1',
    FUL: 'Gonzalo Acuña +3',
  },
  COM: {
    PIL: 'Joaquín Picasso +3, Valentino Di_Filippo +1',
    HOO: 'Kevin Polarolo +1, Rubén Ordoñez -1',
    SEG: 'Salvador Rugo +3, Juan_Manuel Roldán +1',
    TER: 'Gonzalo Mora +2, Emanuel Potis +1, Francisco Santos +2, Benjamín Vázquez -1',
    MSC: 'Felipe Jeckeln +3',
    APE: 'Rodrigo Oliver +4',
    CEN: 'Gonzalo Jáuregui +4 /FUL, Gaspar Jeckeln +3, Lorenzo Kloberdanz +2, Franco Cutrera +0, Ignacio Carea +0',
    WIN: 'Juan_Ignacio Kaspin +6, Jeremías Commins +1, Lucas Pérez +0',
    FUL: 'Matías Puebla +0',
  },
  CAR: {
    PIL: 'Facundo Sansot +2, Matías Olivera Aguirre +2, Benjamín Elissondo +1',
    HOO: 'Agustín Parodi Pérez +2',
    SEG: 'Francisco Llanos +3, Fermín Pereyra +1, Valentín Maturana +0',
    TER: 'Franco Palavecino +3, Valentín Melendi +2, Francisco Zubiaurre +2 /SEG, Sebastián Marcilla +1, Simón Gorelik +0, Francisco Vázquez Bosch +0',
    MSC: 'Fermín García Guerrero +4 (c), Francisco Linares +1',
    APE: 'Fermín González Montaner +2, Matías Mihura +0',
    CEN: 'Mateo Mesa +4, Tomás Bardi +2, Santiago Gascue +1',
    WIN: 'Marcos Migliore +2, Federico Sassou +1, Fernando Navarro +1, Fermín Adem +1',
    FUL: 'Ignacio Migliore +2, Braian Zar +1 /WIN, Agustín Schatz +0',
  },
  SIG: {
    PIL: 'Brandon Allamanda +2, Tobías Balcedo +1',
    HOO: 'Francisco Paklayan +3',
    SEG: 'Juan Elvira +2, Thomás Helguera +2',
    TER: 'Ezequiel Martínez Peralta +3, Pablo Bourdal +3, Manuel Riego +1',
    MSC: 'Felipe Forte +8, Mariano Puglia +0',
    APE: 'Emanuel Contino +4',
    CEN: 'Ignacio Costales +1, Valentín Delgado +2, Joaquín Delgado +2, Gonzalo Delgado +0',
    WIN: 'Fermín Pérez +4, Lautaro García +2, Juan Estavillo +1, Agustín Mías Amestoy +0',
    FUL: 'Elías Fernández +1',
  },
  BIG: {
    PIL: 'Ezequiel Bertino +0, Federico García +0',
    SEG: 'Gonzalo Correa +0, Marcos Quiroga +0',
    TER: 'Ezequiel Brischetto +2, Rodrigo Brischetto +2, Franco Elgueta +1',
    MSC: 'Hernán Eberett +2',
    APE: 'Raúl Brischetto +3, Alan González +0',
    CEN: 'Felipe Poli +5, Valentino Poli +2, Jeremías Valenzise +1',
    WIN: 'Joaquín Elgueta +5',
    FUL: 'Felipe Bruno +3',
  },
  PUE: {
    PIL: "Franco Núñez +2, Franco Pechia D'Orso +2, Facundo Galasso +0, Nicolás Poveda -1",
    HOO: 'Marcos Etchegoin +3 (c), Franco Appathie -1',
    SEG: 'Diego Furlán +2, Nicolás Salomón +2, Tomás Etchechury -1, Octavio Vicente +1',
    TER: 'Luciano Testini +4, Emanuel Iani +3, Tomás Cafiero +3, Agustín Simón +1',
    MSC: 'Martín Manzo +2',
    APE: 'Tomás Bianco +5 /FUL, Francisco Pedrosa +2',
    CEN: 'Julián Núñez +2, Tomás Quinteros Roura +2, Miguel Valenzuela +0',
    WIN: 'Santiago Juárez +2, Joaquín Zanini +1, Luca Gravelloni +2',
    FUL: 'Manuel Vaccaro +2, Dalmiro Alfonso -1',
  },
  UDS: {
    SEG: 'Aaron Hernández +1',
    TER: 'Martín Pelaez +2, Lucas Jury +2, Dino Almandoz +1',
    MSC: 'Ignacio Maiorana +1',
    APE: 'Ramiro Barco +3',
    CEN: 'Juan_Manuel Torres +3, Agustín Pirosanto +1',
    WIN: 'Ramiro Sagrado +2, Thiago Fuiji +1',
  },
  EST: {
    TER: 'Pedro Seveso +3',
    MSC: 'Simón Ressia +3',
    CEN: 'Valentino Giorgio +3, Juan Urrutia +1',
    WIN: 'Francisco Cooper +3, Agustín Fernández +3',
  },
  ARG: {
    PIL: 'Facundo Aristimuño +2, Pablo Cerlijenko +2, Manuel Otero +1, Guido Ermiaga -1, Braian Cardozo -2',
    HOO: 'Francisco Ramírez +2, Valentín Infante -1, Mauricio Centeno -2',
    SEG: 'Santiago Ramos +2, Martiniano Barsellini +2 /TER, Julián Gargiulo +0, Thiago Zaballa -2',
    TER: 'Nicolás Marengo +3, Francisco Maenza +2, Nicolás Hernández +2, Emiliano Barrera +1',
    MSC: "Pedro Selvarolo +5 (c), Matías d'Empaire -1, Franco Litterio -2",
    APE: 'Ramiro Correa +3, Juan Ferrino Cantarelli +2',
    CEN: 'Guido Marconi +4, Martín Olivero +2, Alejo Marconi +0, Manuel Molina -1',
    WIN: 'Agustín Grunewald +3, Tomás Moro +2, Francisco Muñiz Bullrich +1',
    FUL: 'Baltazar Montero +3, Tomás Expósito +2 /APE',
  },
  L50: {
    PIL: 'Benjamín Ferrari +2, Luis Schiaratura +2, Cristian Passarelli +3 /HOO, Mateo Bellido +0',
    HOO: 'Fermín Tellechea +2',
    SEG: 'Hugo Oxoby +2, José Jiménez +2 /TER, Marcos Torrisi +2 /TER, Facundo Ferrari +1 /PIL, Leonardo Canale -1',
    TER: 'Matías Cabral +3, Enzo Fezembeck +3, Santiago Centurión +0',
    MSC: 'Nicolás Di_Fonzo +3, Gregorio Bazterrica -1',
    APE: 'Jacinto Arrondo +2, Alejandro Benedetto +2',
    CEN: 'Nahuel Botto +3, Santiago Albornoz +2, Facundo Albornoz +1, Jerónimo Arrondo +0',
    WIN: "Agustín D'Andrea +3, Emiliano Haffner +1, Mateo Mauro +2 /FUL, Juan_Manuel Garra +1 /CEN",
    FUL: 'Lautaro Bazterrica +2, Segundo Haffner +0, Santiago Jiménez +2',
  },
  UNC: {
    PIL: 'Maximiliano Figueroa +2, David Marcelo +1, Nathanael Algañaraz +1, Iñaki Goñi +0',
    HOO: 'Federico Costantino +2, Yoshua Casco +0',
    SEG: 'Julián Nacaratti +2, Mauro Carlomagno +2, Tomás Domínguez +0',
    TER: 'Mateo Rodríguez +2, Emiliano Constanzo +3, Valentín Fravoli +1, Juan_Ignacio Conforti +1, Nicolás Loidi +1, Franco Frías -1',
    MSC: 'Federico Aroztegui +2, Agustín Collado +2 /WIN',
    APE: 'Mikel Figueroa +2',
    CEN: 'Franco Huarte +3, Mateo Mores +2, Román Domínguez +0',
    WIN: "Tomás Simi +2, Juan_Cruz D'Andrea +1, Felipe Jaureguiber +1, Martín Luján +0",
    FUL: 'Luca Scanone +3 /APE, Mateo Beneitez +0 /MSC',
  },
  UBB: {
    PIL: 'Michel Aquino +3, Juan_Ignacio Gil +2, Julio Nill +1, Ignacio Aguilera +0',
    HOO: 'Matías Lorenzo +2, Santino Verón +1, Dylan Williman -1',
    SEG: 'Ernesto Theaux +2, Aucan Morales +2 /TER, Valentín Gorla +0',
    TER: 'Mateo Pandolfi +3, Marcos Torresi +2, Santiago Farías +0, Lautaro Vera -1, Braian Winschu -1',
    MSC: "Emiliano D'Amico +2, Juan_Cruz Gómez +0, Giuliano Ghesla -1",
    APE: 'Tobías Andrade +6 /MSC/CEN (c), Francisco Castro +0, Juan_Manuel Garechana -1',
    CEN: 'Lautaro Carrio +3, Juan_Cruz Fernández +2',
    WIN: 'Joaquín Cariac +2, Facundo Freire +2 /CEN, Santiago González Lamponi +1, Donato Di_Carli -1',
    FUL: 'Álvaro Núñez +2 /CEN, Sebastián Barrera +1',
  },
  MIU: {
    PIL: 'Agustín Belossi +2, Joaquín Rojo +2, Nicolás Meccia -1, Valentino Sangiovani -1',
    HOO: 'Matías Salas +2, Valentino Borghetti -1',
    SEG: 'Ulises Amaya +2, Valentín Pelusso +2, Felipe Angellotti -1',
    TER: 'Franco Araya +2, Rodrigo Rolón +2, Martín Santos +3, Albano Mamani -1',
    MSC: 'Milo Luján +2, Bruno Tuñón -1',
    APE: 'Tiago Randone +3',
    CEN: 'Felipe Dángelo +2, Agustín Randone +3, Valentín Santanna -1',
    WIN: 'Santiago Martínez +2, Federico Gaab +2, Emmanuel Crego -1',
    FUL: 'Agustín Mangoni +2',
  },
};

function leer(l: Lista): JugadorUrba[] {
  return (Object.entries(l) as [Pos, string][]).flatMap(([pos, texto]) =>
    texto.split(', ').map((t): JugadorUrba => {
      const [, nombre, apellido, nivel, pos2, cap] = t.match(/^(\S+) (.+?) ([+-]\d+)(?: \/(\S+))?( \(c\))?$/)!;
      const limpio = (s: string) => s.replace(/_/g, ' ');
      return [limpio(nombre), limpio(apellido), pos, (pos2?.split('/') ?? []) as Pos[], Number(nivel), ...(cap ? [1 as const] : [])] as JugadorUrba;
    }),
  );
}

export const PLANTELES_PAMPEANO: Record<string, JugadorUrba[]> = Object.fromEntries(Object.entries(LISTAS).map(([k, l]) => [k, leer(l)]));

/** Los que se sumaron en la versión 89: en las partidas viejas ocupan el lugar de un inventado del mismo club y puesto. */
export const SUMADOS_V89: Record<string, string[]> = {
  COM: ['Valentino Di Filippo', 'Kevin Polarolo', 'Rubén Ordoñez', 'Juan Manuel Roldán', 'Gonzalo Mora', 'Emanuel Potis', 'Francisco Santos', 'Benjamín Vázquez', 'Felipe Jeckeln', 'Gaspar Jeckeln', 'Lorenzo Kloberdanz', 'Franco Cutrera', 'Ignacio Carea', 'Jeremías Commins', 'Lucas Pérez', 'Matías Puebla', 'Joaquín Picasso'],
  SIG: ['Brandon Allamanda', 'Tobías Balcedo', 'Francisco Paklayan', 'Juan Elvira', 'Thomás Helguera', 'Ezequiel Martínez Peralta', 'Pablo Bourdal', 'Manuel Riego', 'Mariano Puglia', 'Emanuel Contino', 'Ignacio Costales', 'Valentín Delgado', 'Joaquín Delgado', 'Gonzalo Delgado', 'Fermín Pérez', 'Lautaro García', 'Juan Estavillo', 'Agustín Mías Amestoy', 'Elías Fernández'],
  BIG: ['Ezequiel Bertino', 'Federico García', 'Gonzalo Correa', 'Marcos Quiroga', 'Ezequiel Brischetto', 'Rodrigo Brischetto', 'Franco Elgueta', 'Hernán Eberett', 'Raúl Brischetto', 'Alan González', 'Valentino Poli', 'Jeremías Valenzise', 'Felipe Bruno'],
  PUE: ['Franco Núñez', "Franco Pechia D'Orso", 'Facundo Galasso', 'Nicolás Poveda', 'Marcos Etchegoin', 'Franco Appathie', 'Diego Furlán', 'Nicolás Salomón', 'Tomás Etchechury', 'Octavio Vicente', 'Luciano Testini', 'Emanuel Iani', 'Tomás Cafiero', 'Agustín Simón', 'Martín Manzo', 'Tomás Bianco', 'Francisco Pedrosa', 'Julián Núñez', 'Tomás Quinteros Roura', 'Miguel Valenzuela', 'Santiago Juárez', 'Joaquín Zanini', 'Luca Gravelloni', 'Manuel Vaccaro', 'Dalmiro Alfonso'],
  UDS: ['Aaron Hernández', 'Martín Pelaez', 'Lucas Jury', 'Dino Almandoz', 'Ignacio Maiorana', 'Ramiro Barco', 'Juan Manuel Torres', 'Agustín Pirosanto', 'Ramiro Sagrado', 'Thiago Fuiji'],
  EST: ['Pedro Seveso', 'Simón Ressia', 'Valentino Giorgio', 'Juan Urrutia', 'Francisco Cooper', 'Agustín Fernández'],
  L50: ['Mateo Bellido', 'Facundo Ferrari', 'Leonardo Canale', 'Gregorio Bazterrica', 'Jerónimo Arrondo', 'Juan Manuel Garra', 'Santiago Jiménez'],
  UNC: ['Iñaki Goñi', 'Yoshua Casco', 'Tomás Domínguez', 'Nicolás Loidi', 'Franco Frías', 'Martín Luján', 'Mateo Beneitez'],
};

/**
 * Los nuevos nombres reales entran en una partida ya empezada. Cada uno toma el lugar de un inventado de su club y su puesto:
 * sigue el mismo jugador (nivel, contrato, partidos), con el nombre verdadero. Si ya no queda ninguno, se suma al plantel.
 * No toca a los reales, a la estrella ni a los que se fueron a otro club.
 */
export function sumarRealesV89(g: GameState, rng: Rng, nuevoId: () => string) {
  const nombre = (p: { nombre: string; apellido: string }) => `${p.nombre} ${p.apellido}`;
  const reales = new Set([...Object.values(PLANTELES_URBA), ...Object.values(PLANTELES_PAMPEANO), PUMAS].flat().map(([n, a]) => `${n} ${a}`));
  for (const a of AMIGOS) reales.add(nombre(a));
  for (const [clave, sumados] of Object.entries(SUMADOS_V89)) {
    const club = Object.values(g.clubs).find((c) => c.codigo === `P-${clave}`);
    if (!club) continue;
    const plantel = () => club.plantel.map((id) => g.players[id]);
    // En la 87 estos tres de Comercial estaban en otro puesto: dejan su lugar a los que de verdad juegan ahí.
    const corridos = new Set(clave === 'COM' ? plantel().filter((p) => p.pos === 'TER' && ['Gaspar Jecklen', 'Felipe Jecklen', 'Joaquín Picasso'].includes(nombre(p))).map((p) => p.id) : []);
    const faltan = PLANTELES_PAMPEANO[clave].filter(([n, a]) => sumados.includes(`${n} ${a}`) && !plantel().some((p) => nombre(p) === `${n} ${a}` && !corridos.has(p.id)));
    for (const [n, a, pos, pos2, nivel] of faltan) {
      const lugar = plantel()
        .filter((p) => p.pos === pos && !p.estrella && !p.joya && !p.amigo && !p.prestamo && (corridos.has(p.id) || !reales.has(nombre(p))))
        .sort((x, y) => Number(corridos.has(y.id)) - Number(corridos.has(x.id)) || y.ovrInicio - x.ovrInicio)[0];
      if (lugar) {
        corridos.delete(lugar.id);
        Object.assign(lugar, { nombre: n, apellido: a, pos2: [...new Set([...(lugar.pos2 ?? []), ...pos2])] });
      } else if (club.id !== g.userClubId && club.plantel.length < 36) {
        const p = generatePlayer(rng, nuevoId(), pos, club.reputacion + nivel + rng.normal(0, 2));
        Object.assign(p, { nombre: n, apellido: a, pos2: [...pos2], clubId: club.id });
        g.players[p.id] = p;
        club.plantel.push(p.id);
        assignDorsal(club, g.players, p);
      }
    }
    if (club.id !== g.userClubId) club.xv = bestXV(club, g.players);
  }
}

// Planteles del Regional Pampeano, armados con las formaciones publicadas en 2026
// (La Nueva, La Capital de Mar del Plata, El Eco de Tandil, Democracia de Junín).
// Los nombres son los publicados. El nivel es estimado, y también el puesto de los suplentes.
// De San Ignacio, Comercial y Biguá se publicaron pocos nombres; de Pueyrredón, Unión del Sur y Estudiantes, ninguno.
import type { Pos } from './types';
import type { JugadorUrba } from './urba';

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
    PIL: 'Iván Ballesteros +2, Luca Amalfitani +2, Felipe Mayol +0, Luca Saracino -1',
    HOO: 'Guido Potente +2, Eliseo Esteban -1, Santiago Álvarez -1',
    SEG: 'Juan_Ignacio Cecive +5, Tomás García Fierro +2, Pedro Cedarry +2, Enzo Stocco +1, Manuel De_Dios +0',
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
    SEG: 'Salvador Rugo +3',
    TER: 'Gaspar Jecklen +3, Felipe Jecklen +3, Joaquín Picasso +3',
    APE: 'Rodrigo Oliver +4',
    CEN: 'Gonzalo Jáuregui +4',
    WIN: 'Juan_Ignacio Kaspin +6',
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
  SIG: { MSC: 'Felipe Forte +8' },
  BIG: { CEN: 'Felipe Poli +5', WIN: 'Joaquín Elgueta +5' },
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
    PIL: 'Benjamín Ferrari +2, Luis Schiaratura +2, Cristian Passarelli +3 /HOO',
    HOO: 'Fermín Tellechea +2',
    SEG: 'Hugo Oxoby +2, José Jiménez +2 /TER, Marcos Torrisi +2 /TER',
    TER: 'Matías Cabral +3, Enzo Fezembeck +3, Santiago Centurión +0',
    MSC: 'Nicolás Di_Fonzo +3',
    APE: 'Jacinto Arrondo +2, Alejandro Benedetto +2',
    CEN: 'Nahuel Botto +3, Santiago Albornoz +2, Facundo Albornoz +1',
    WIN: "Agustín D'Andrea +3, Emiliano Haffner +1, Mateo Mauro +2 /FUL",
    FUL: 'Lautaro Bazterrica +2, Segundo Haffner +0',
  },
  UNC: {
    PIL: 'Maximiliano Figueroa +2, David Marcelo +1, Nathanael Algañaraz +1',
    HOO: 'Federico Costantino +2',
    SEG: 'Julián Nacaratti +2, Mauro Carlomagno +2',
    TER: 'Mateo Rodríguez +2, Emiliano Constanzo +3, Valentín Fravoli +1, Juan_Ignacio Conforti +1',
    MSC: 'Federico Aroztegui +2, Agustín Collado +2 /WIN',
    APE: 'Mikel Figueroa +2',
    CEN: 'Franco Huarte +3, Mateo Mores +2, Román Domínguez +0',
    WIN: "Tomás Simi +2, Juan_Cruz D'Andrea +1, Felipe Jaureguiber +1",
    FUL: 'Luca Scanone +3 /APE',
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

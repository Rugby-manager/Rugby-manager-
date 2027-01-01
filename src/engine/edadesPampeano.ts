// Edades de los jugadores del Regional Pampeano a fines de 2026, de la más segura a la menos segura.
// Del Pampeano A están todos; del B, solo los que aparecen en alguna lista juvenil.

/** Publicadas (calculadas a fines de 2026). */
export const EDADES_PAMPEANO: Record<string, Record<string, number>> = {
  SPO: { 'Francisco Cantalejos': 30, 'Patricio Cantalejos': 26 },
  MDP: { 'Tomás Herrador': 24, 'Juan Ignacio Larraburu': 24 },
};

/** Por año de nacimiento, según las listas de M16, M17 y M18 de las uniones de Mar del Plata y del Sur (2013 a 2024). Pueden fallar en 1. */
export const EDADES_PAMPEANO_POR_ANIO: Record<string, Record<string, number>> = {
  SPO: { 'Joaquín Rey Saravia': 25 },
  MDP: { 'Franco Bombini': 20, 'Lorenzo Castelli': 21, 'Genaro Ríos': 24, 'Gonzalo Recalde': 24, 'Facundo Castelfidardo': 24, 'Valentín Recalde': 24, 'Joaquín Vitale': 22, 'Mateo Arambarri': 27, 'Felipe Lizarraga': 27, 'Martín Leoz': 27, 'Santiago Martínez Etayo': 27, 'Pedro Hernández Coste': 27, 'Tomás Catuogno': 31 },
  SPR: { 'Iván Ballesteros': 31, 'Juan Ignacio Cecive': 31, 'Gregorio Del Prete': 31, 'Santiago Álvarez': 31, 'Joaquín González Argibay': 27, 'Luca Amalfitani': 25, 'Renato Abad': 25, 'Agustín Zelezen': 25, 'Julián Soberón': 25, 'Agustín Area': 24, 'Santiago Charles': 24, 'Lucas Cedarry': 24, 'Enzo Stocco': 24, 'Eliseo Esteban': 22, 'Luca Saracino': 21, 'Francisco Lombardo': 21, 'Blas Zapiola': 21 },
  UMP: { 'Francisco Morales': 20, 'Juan Morales': 20, 'Tomás Juárez': 20, 'Benito Soler Villén': 19, 'Francisco Barreca': 25, 'Salvador Gerlero': 28, 'Franco Rodríguez Reinoso': 28, 'Francisco Carricart Acosta': 29, 'Nicolás Blanco': 30 },
  COM: { 'Joaquín Picasso': 24, 'Kevin Polarolo': 24, 'Francisco Santos': 21, 'Felipe Jeckeln': 21, 'Gaspar Jeckeln': 27, 'Rodrigo Oliver': 29, 'Gonzalo Jáuregui': 23 },
  CAR: { 'Facundo Sansot': 27, 'Franco Palavecino': 21, 'Tomás Bardi': 23, 'Ignacio Migliore': 25, 'Marcos Migliore': 31, 'Braian Zar': 29 },
  SIG: { 'Mariano Puglia': 30, 'Tobías Balcedo': 25, 'Juan Estavillo': 25, 'Valentín Delgado': 25, 'Pablo Bourdal': 24, 'Thomás Helguera': 23, 'Fermín Pérez': 23, 'Joaquín Delgado': 22 },
  BIG: { 'Federico García': 24, 'Felipe Bruno': 24, 'Felipe Poli': 29, 'Raúl Brischetto': 29, 'Jeremías Valenzise': 29 },
  L50: { 'Benjamín Ferrari': 22, 'Facundo Ferrari': 27, 'Jerónimo Arrondo': 27, 'Santiago Centurión': 21, 'Alejandro Benedetto': 20, 'Gregorio Bazterrica': 20 },
  UNC: { 'Julián Nacaratti': 21, 'Mikel Figueroa': 21, 'Luca Scanone': 21, 'Federico Costantino': 21, 'Mateo Mores': 27, 'Martín Luján': 22 },
  UBB: { 'Julio Nill': 25, 'Tobías Andrade': 25 },
  ARG: { 'Martín Olivero': 25 },
  MIU: { 'Valentino Sangiovani': 19, 'Valentino Borghetti': 19, 'Felipe Angellotti': 19, 'Bruno Tuñón': 19, 'Agustín Mangoni': 19 },
  PUE: { 'Marcos Etchegoin': 30, 'Emanuel Iani': 29, 'Santiago Juárez': 29 },
  UDS: { 'Thiago Fuiji': 29 },
};

/** Deducidas de cuándo ya jugaban en Primera. Pueden fallar en 2 o 3. */
export const EDADES_PAMPEANO_DEDUCIDAS: Record<string, Record<string, number>> = {
  SPO: { 'Ignacio Lance': 33, 'Ignacio Ficcadenti': 29, 'Mateo Cardoso Lopes': 25, 'Iñaki Azcoitía': 28, 'Felipe Inchausti': 27, 'Luca Loiacono': 26, 'Mateo Köhler': 26, 'Agustín Antinori': 25, 'Pedro Zorzano': 25 },
  MDP: { 'Tomás Sestelo': 34, 'Guido Bertozzi': 34, 'Sebastián Hernando': 34, 'Guido Zingale': 33, 'Leopoldo Branderiz': 29, 'Francisco De Angelis': 30, 'Ernesto Baaclini': 26 },
  SPR: { 'Ignacio Castañón': 30, 'Pedro Cedarry': 27, 'Felipe Charles': 27, 'Bautista Dallan': 27, 'Felipe Mayol': 26, 'Manuel De Dios': 26, 'Ignacio Fuscaldo': 26, 'Mateo Arabia': 24, 'Tomás García Fierro': 24 },
  UMP: { 'Tomás Freiz Di Meglio': 27, 'Ernesto Rocha': 27, 'Benjamín Duarte Méndez': 26, 'Gonzalo Pfister': 27, 'Juan Cruz Parra Videla': 26, 'Bruno Buresta': 25, 'Tomás Rocco': 24 },
  COM: { 'Ignacio Carea': 29, 'Juan Ignacio Kaspin': 29, 'Franco Cutrera': 26 },
  CAR: { 'Matías Olivera Aguirre': 27, 'Fermín García Guerrero': 27, 'Fermín González Montaner': 27, 'Agustín Schatz': 27, 'Francisco Llanos': 25, 'Simón Gorelik': 25, 'Federico Sassou': 25, 'Matías Mihura': 25, 'Francisco Zubiaurre': 24 },
  SIG: { 'Ezequiel Martínez Peralta': 33, 'Francisco Paklayan': 30, 'Juan Elvira': 30, 'Emanuel Contino': 30, 'Lautaro García': 26, 'Brandon Allamanda': 26, 'Manuel Riego': 26, 'Felipe Forte': 24, 'Ignacio Costales': 26, 'Gonzalo Delgado': 26, 'Agustín Mías Amestoy': 26, 'Elías Fernández': 26 },
  BIG: { 'Ezequiel Bertino': 27, 'Marcos Quiroga': 27, 'Ezequiel Brischetto': 27, 'Rodrigo Brischetto': 25, 'Hernán Eberett': 26, 'Franco Elgueta': 25, 'Joaquín Elgueta': 24, 'Valentino Poli': 24 },
};

/** Sin ningún dato publicado: estimadas según cuándo aparecieron en Primera. */
export const EDADES_PAMPEANO_ESTIMADAS: Record<string, Record<string, number>> = {
  SPO: { 'Lautaro Césari': 24, 'Mauricio Torrisi': 23, 'Uriel Troncoso': 21, 'Santiago Báncora': 26, 'Joaquín Giménez': 22, 'Juan Francisco Malanga': 23, 'Federico Stein': 25, 'Gerónimo Rivas Pompei': 23, 'Thiago Loiacono': 24, 'Tomás Inchausti': 23, 'Rafael Larrañaga Astibia': 25, 'Tomás Bermúdez': 24, 'Juan Cruz Samuel': 23, 'Alan Martínez': 25, 'Facundo Ferrandez': 24, 'Felipe Serrat': 23, 'Agustín Machado': 21 },
  MDP: { 'Leandro Ahrndt': 25, 'Benjamín Jensen': 22, 'Joaquín Rojas': 24, 'Franco Salamone': 24, 'Joaquín Solovioff': 21 },
  SPR: { 'Josué Ballesteros': 27, 'Guido Potente': 24, 'Martín Naselli': 24, 'Nicolás Figueroa': 23 },
  UMP: { 'Benjamín Victoria': 22, 'Juan Bautista Victoria': 24, 'Joaquín Auzmendía': 22, 'Ramón Layral Sanchiz': 23, 'Fausto Poletti': 23, 'Gonzalo Bustos': 24, 'José Arregui': 23, 'Gonzalo Acuña': 23 },
  COM: { 'Valentino Di Filippo': 22, 'Rubén Ordoñez': 27, 'Salvador Rugo': 23, 'Juan Manuel Roldán': 25, 'Gonzalo Mora': 24, 'Emanuel Potis': 27, 'Benjamín Vázquez': 22, 'Lorenzo Kloberdanz': 22, 'Jeremías Commins': 23, 'Lucas Pérez': 24, 'Matías Puebla': 25 },
  CAR: { 'Benjamín Elissondo': 22, 'Agustín Parodi Pérez': 23, 'Fermín Pereyra': 22, 'Valentín Maturana': 23, 'Valentín Melendi': 22, 'Sebastián Marcilla': 24, 'Francisco Vázquez Bosch': 23, 'Francisco Linares': 23, 'Mateo Mesa': 22, 'Santiago Gascue': 23, 'Fernando Navarro': 25, 'Fermín Adem': 22 },
  BIG: { 'Gonzalo Correa': 25, 'Alan González': 25 },
};

const TABLAS = [EDADES_PAMPEANO, EDADES_PAMPEANO_POR_ANIO, EDADES_PAMPEANO_DEDUCIDAS, EDADES_PAMPEANO_ESTIMADAS];

/** Edad de un jugador del Pampeano, con la clave del club sin la "P-". */
export const edadPampeano = (club: string, nombre: string): number | undefined => TABLAS.map((t) => t[club]?.[nombre]).find((e) => e);

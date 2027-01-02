import { PROPIOS } from './iconos/glifos';

/*
 * Íconos de las pestañas y los accesos. Son letras de la tipografía de íconos del juego
 * (scripts/iconos.py), la misma que reemplaza a los emojis: un solo estilo, y toman el color del texto.
 */
const ico = (k: keyof typeof PROPIOS) =>
  function Ico({ size = 24 }: { size?: number }) {
    return (
      <span className="ico" aria-hidden="true" style={{ fontSize: size, width: size * 1.18, height: size * 1.1 }}>
        {PROPIOS[k]}
      </span>
    );
  };

export const IcoMarcador = ico('Marcador');
export const IcoTabla = ico('Tabla');
export const IcoDiario = ico('Diario');
export const IcoFormacion = ico('Formacion');
export const IcoTactica = ico('Tactica');
export const IcoRival = ico('Rival');
export const IcoCopa = ico('Copa');
export const IcoCarrera = ico('Carrera');
export const IcoContrato = ico('Contrato');
export const IcoCamisetas = ico('Camisetas');
export const IcoSilbato = ico('Silbato');
export const IcoCaja = ico('Caja');
export const IcoMerch = ico('Merch');
export const IcoEntrada = ico('Entrada');
export const IcoEstadio = ico('Estadio');
export const IcoCalendario = ico('Calendario');
export const IcoPesas = ico('Pesas');
export const IcoLibro = ico('Libro');
export const IcoBanco = ico('Banco');
export const IcoPelota = ico('Pelota');
export const IcoBandera = ico('Bandera');
export const IcoMercado = ico('Mercado');
export const IcoSponsor = ico('Sponsor');
export const IcoJuveniles = ico('Juveniles');

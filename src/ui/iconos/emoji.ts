import { GLIFOS } from './glifos';

// Un emoji con sus variantes (color, género, unido a otro). Las banderas quedan como son.
const EMOJI = /(?!\u{1f3f4}\u{e0067})(?:7\ufe0f\u20e3|[\u2190-\u21ff\u2300-\u23ff\u2460-\u27bf\u2900-\u2bff]|[\u{1f300}-\u{1faff}])[\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}]*(?:\u200d[\u2640\u2642\u2695\u2696\u{1f300}-\u{1faff}]\ufe0f?)*/gu;
const HAY = /[\u2190-\u2bff\u{1f300}-\u{1faff}\u20e3]/u;

/** Cambia los emojis de un texto por los íconos del juego. El que no tiene ícono queda como está. */
export function conIconos(t: string): string {
  if (!HAY.test(t)) return t;
  return t.replace(EMOJI, (e) => GLIFOS[String.fromCodePoint(e.codePointAt(0)!)] ?? e);
}

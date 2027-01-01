// Todo lo que el juego escribe en pantalla pasa por acá: los textos salen con los íconos propios en vez de
// los emojis del teléfono, también los que vienen de una partida vieja. Lo usa vite.config.ts (jsxImportSource).
import { Fragment, jsx as jsxR, jsxs as jsxsR } from 'react/jsx-runtime';
import { conIconos } from './emoji';

const SIN = new Set(['option', 'title', 'textarea', 'style']);
const hijo = (c) => {
  if (typeof c === 'string') return conIconos(c);
  if (Array.isArray(c) && c.some((x) => typeof x === 'string')) return c.map((x) => (typeof x === 'string' ? conIconos(x) : x));
  return c;
};
export const props = (type, p) => {
  if (!p || p.children === undefined || SIN.has(type)) return p;
  const c = hijo(p.children);
  return c === p.children ? p : { ...p, children: c };
};
export { Fragment };
export const jsx = (type, p, key) => jsxR(type, props(type, p), key);
export const jsxs = (type, p, key) => jsxsR(type, props(type, p), key);

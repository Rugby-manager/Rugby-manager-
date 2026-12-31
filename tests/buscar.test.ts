import { describe, it, expect } from 'vitest';
import { SIN_FILTROS, coincideNombre, filtrar, ordenar } from '../src/engine/buscar';
import { createGame } from '../src/engine/game';
import { overall } from '../src/engine/players';
import { askingPrice } from '../src/engine/market';

describe('búsqueda del mercado', () => {
  it('encuentra por nombre sin importar acentos, mayúsculas ni el orden', () => {
    const p = { nombre: 'Tomás', apellido: 'Núñez Ruiz' };
    for (const t of ['', ' ', 'nunez', 'NÚÑ', 'tomas ruiz', 'ruiz tom']) expect(coincideNombre(p, t)).toBe(true);
    for (const t of ['unez', 'tomas perez']) expect(coincideNombre(p, t)).toBe(false);
  });

  it('combina club, puesto y edad', () => {
    const g = createGame({ seed: 5 });
    const todos = Object.values(g.players);
    const club = Object.values(g.clubs).find((c) => c.id !== g.userClubId)!;
    expect(filtrar(todos, { ...SIN_FILTROS, club: club.id }).length).toBe(club.plantel.length);
    const r = filtrar(todos, { ...SIN_FILTROS, club: club.id, pos: 'PIL', edad: 'medio' });
    expect(r).toEqual(todos.filter((p) => p.clubId === club.id && p.pos === 'PIL' && p.edad >= 22 && p.edad <= 28));
  });

  it('ordena por media, precio y edad', () => {
    const g = createGame({ seed: 5 });
    const l = Object.values(g.players).slice(0, 80);
    const precio = (p: (typeof l)[number]) => askingPrice(p, g);
    const sube = (v: number[]) => v.every((x, i) => !i || v[i - 1] <= x);
    expect(sube(ordenar(l, 'media', precio).map((p) => -overall(p)))).toBe(true);
    expect(sube(ordenar(l, 'barato', precio).map(precio))).toBe(true);
    expect(sube(ordenar(l, 'caro', precio).map((p) => -precio(p)))).toBe(true);
    expect(sube(ordenar(l, 'joven', precio).map((p) => p.edad))).toBe(true);
  });
});

import { conIconos } from '../src/ui/iconos/emoji';
import { GLIFOS } from '../src/ui/iconos/glifos';

describe('íconos del juego', () => {
  it('cambia los emojis por los dibujos propios, también con variantes', () => {
    expect(conIconos('🏆 Campeón')).toBe(`${GLIFOS['🏆']} Campeón`);
    expect(conIconos('❄️ Frío')).toBe(`${GLIFOS['❄']} Frío`);
    expect(conIconos('🧑‍⚖️ Arbitra')).toBe(`${GLIFOS['🧑']} Arbitra`);
    expect(conIconos('7️⃣ Seven')).toBe(`${GLIFOS['7']} Seven`);
  });
  it('deja igual los números, las banderas y lo que no tiene dibujo', () => {
    for (const t of ['Fecha 7 de 26', '🇦🇷 Argentina', '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Inglaterra', 'a → b', '★★★ ▲ 4']) expect(conIconos(t)).toBe(t);
  });
});

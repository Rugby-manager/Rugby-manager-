"""Arma la letra de íconos del juego (src/ui/iconos/iconos.woff2) y la tabla que los usa (glifos.ts).

Cada emoji del juego se muestra con un dibujo de esta letra, así todos tienen el mismo estilo y color.
Los dibujos son de Phosphor Icons (licencia MIT, ver LICENCIA-phosphor.txt); los de rugby son propios.
Para sumar un ícono: agregar la línea acá abajo (emoji, dibujo) y correr
  pip install fonttools brotli skia-pathops && npm pack @phosphor-icons/web@2 && tar xzf phosphor*.tgz
  python3 scripts/iconos.py package/src/fill
Un emoji que no está en la lista se ve como siempre, no se rompe nada.
"""
import json, math, sys
from fontTools.ttLib import TTFont, newTable
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.colorLib.builder import buildCOLR, buildCPAL
import pathops

ORO, VERDE, ROJO, AMARILLO, FUEGO, CELESTE = range(6)
PALETA = ['#e5a50a', '#1f9d57', '#d93a2b', '#f2b705', '#ef6c1a', '#3f9be0']

# emoji: (dibujo, color fijo o None para el color del texto)
M = {}
def m(linea, color=None):
    for par in linea.split():
        e, n = par.split('=')
        M[e] = (n, color)

m('🏆=trophy 🏅=medal 🥇=medal ⭐=star 👑=crown ☀=sun 🌟=star 🪙=coin-vertical', ORO)
m('🥈=medal 🥉=medal')
m('✅=check-circle', VERDE)
m('❌=x-circle ❤=heart 💘=heart 🟥=*tarjeta 💔=heart-break', ROJO)
m('🟨=*tarjeta', AMARILLO)
m('🔥=fire', FUEGO)
m('🌎=globe-hemisphere-west 🌍=globe-hemisphere-east 🌏=globe ✈=airplane-tilt 🛫=airplane-takeoff 🛬=airplane-landing 🏉=*pelota 🤝=handshake 🎁=gift 🔒=lock-key 🔓=lock-key-open')
m('🩹=bandaids 💪=hand-fist 🏋=barbell 📣=megaphone 📢=megaphone 🏖=island 🧠=brain 🔁=repeat 🔄=arrows-clockwise 🎓=graduation-cap 🗣=user-sound 🗳=*urna')
m('🌱=plant 🌾=grains 🚑=ambulance 📚=books ✚=first-aid 🩺=stethoscope ⚠=warning 💰=*bolsa 💵=money-wavy 💸=money-wavy 🏗=crane-tower 👕=t-shirt 🎽=t-shirt')
m('😟=smiley-sad 😳=smiley-nervous 😬=smiley-nervous 😌=smiley 😤=smiley-angry 😠=smiley-angry 😡=smiley-angry 😐=smiley-meh 🙂=smiley 🤩=smiley-sticker 😵=smiley-x-eyes 🤔=smiley-meh 😃=smiley 😄=smiley 😢=smiley-sad')
m('🎯=target 🏷=tag 🚌=bus 🧢=baseball-cap 🏨=bed 📰=newspaper 💎=sketch-logo ☁=cloud 🍺=beer-stein 🍻=cheers ⏱=timer 🏴=flag 🏳=flag 🔋=battery-low ⚡=lightning ⚖=scales')
m('📝=note-pencil ✉=envelope-simple 📩=envelope-simple 🎤=microphone-stage 🍖=*parrilla 🔎=magnifying-glass 🔍=magnifying-glass 🍔=hamburger 👍=thumbs-up 👎=thumbs-down ✏=pencil-simple 💬=chat-circle-dots')
m('🏦=bank 📈=chart-line-up 📉=chart-line-down 📊=chart-bar 🌧=cloud-rain 💨=wind ❄=snowflake 🏺=trophy 💍=*anillo ⛷=person-simple-ski 🏠=house 📺=television-simple 🧉=*mate 📞=phone')
m('⚙=gear-six 🛡=shield ⛓=link 👏=hands-clapping 🎟=ticket 🎫=ticket 💾=floppy-disk 📂=folder-open 📄=file-text 👴=user-circle 🧓=user-circle 🏥=hospital 🏫=chalkboard-teacher 🏟=*cancha')
m('☄=meteor ⚔=sword 💥=boxing-glove 📋=clipboard-text ⬆=arrow-fat-up ⬇=arrow-fat-down 👟=sneaker-move 📆=calendar-dots 📅=calendar-dots 💈=scissors ⚽=soccer-ball 🪩=disco-ball 🎾=tennis-ball 🔪=knife 🧳=suitcase-rolling')
m('🥀=flower-tulip 💼=briefcase 🥃=brandy 🍷=wine 🥂=champagne 🧥=hoodie 🦁=shield-star 💣=bomb 🥗=bowl-food 🎉=confetti 🎊=confetti 🚀=rocket-launch 🔔=bell 💡=lightbulb 📷=camera 🎥=video-camera 🎵=music-notes 🚗=car 🔧=wrench 🔨=hammer 📍=map-pin 🕒=clock ⏰=alarm ⏳=hourglass 🧊=snowflake 🚨=siren 🩸=drop 🦵=sneaker 🦶=footprints 👀=eyes 🙌=hands-clapping 🧤=hand 🏃=person-simple-run 🛠=wrench 🏡=house 👶=baby 🐶=dog 🍕=pizza 🍽=fork-knife 🎂=cake 🎮=game-controller 📱=device-mobile 💳=credit-card 🧾=receipt 🗓=calendar-dots 🛋=couch 🔑=key')
m('🧑=*silbato 👨=user 👩=user 👥=users 🏪=storefront 🎒=backpack ⛔=prohibit 🚫=prohibit ❓=question ❗=warning-circle ℹ=info 🔗=link')
m('▶=play ⏩=fast-forward ⏸=pause ❚=*barra ✓=check-fat ✕=*cruz ✖=*cruz ➖=minus 7=number-square-seven')
# Sin emoji: los usan las pestañas y los accesos (icons.tsx).
PROPIOS = dict(Marcador='monitor-play', Tabla='ranking', Diario='newspaper', Formacion='*formacion', Tactica='strategy', Rival='binoculars', Copa='trophy',
               Contrato='user-plus', Camisetas='t-shirt', Silbato='*silbato', Caja='vault', Merch='storefront', Entrada='ticket', Estadio='*cancha',
               Calendario='calendar-dots', Pesas='barbell', Libro='book-open-text', Banco='bank', Pelota='*pelota', Bandera='flag-banner-fold',
               Mercado='arrows-left-right', Sponsor='handshake', Juveniles='student', Lapiz='pencil-simple', Carrera='briefcase')

carpeta = sys.argv[1]
ph = TTFont(f'{carpeta}/Phosphor-Fill.ttf')
cmap, gs = ph.getBestCmap(), ph.getGlyphSet()
codigo = {}
for i in json.load(open(f'{carpeta}/selection.json'))['icons']:
    for n in i['properties']['name'].split(','):
        codigo[n.strip().removesuffix('-fill')] = i['properties']['code']
PH_UPM, PH_ASC = ph['head'].unitsPerEm, ph['hhea'].ascent

# ---- Dibujos propios, en una grilla de 256 con la y para abajo (igual que Phosphor) ----
def elipse(cx, cy, rx, ry, giro=0):
    p = pathops.Path(); pen = p.getPen(); k = 0.5522847; c, s = math.cos(giro), math.sin(giro)
    f = lambda x, y: (cx + x * rx * c - y * ry * s, cy + x * rx * s + y * ry * c)
    pen.moveTo(f(1, 0)); pen.curveTo(f(1, k), f(k, 1), f(0, 1)); pen.curveTo(f(-k, 1), f(-1, k), f(-1, 0))
    pen.curveTo(f(-1, -k), f(-k, -1), f(0, -1)); pen.curveTo(f(k, -1), f(1, -k), f(1, 0)); pen.closePath(); return p
def caja(x, y, w, h, r=0):
    p = pathops.Path(); q = p.getPen(); k = r * 0.4477
    q.moveTo((x + r, y)); q.lineTo((x + w - r, y)); q.curveTo((x + w - k, y), (x + w, y + k), (x + w, y + r))
    q.lineTo((x + w, y + h - r)); q.curveTo((x + w, y + h - k), (x + w - k, y + h), (x + w - r, y + h))
    q.lineTo((x + r, y + h)); q.curveTo((x + k, y + h), (x, y + h - k), (x, y + h - r)); q.lineTo((x, y + r)); q.curveTo((x, y + k), (x + k, y), (x + r, y)); q.closePath(); return p
def poli(*pts):
    p = pathops.Path(); q = p.getPen(); q.moveTo(pts[0]); [q.lineTo(a) for a in pts[1:]]; q.closePath(); return p
def linea(ancho, *pts, curva=False):
    p = pathops.Path(); q = p.getPen(); q.moveTo(pts[0])
    if curva: q.curveTo(*pts[1:])
    else: [q.lineTo(a) for a in pts[1:]]
    q.endPath(); p.stroke(ancho, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4); p.convertConicsToQuads(); return p
def suma(*ps):
    o = ps[0]
    for p in ps[1:]: o = pathops.op(o, p, pathops.PathOp.UNION)
    return o
def resta(a, *ps): return pathops.op(a, suma(*ps), pathops.PathOp.DIFFERENCE)
def cruza(a, b): return pathops.op(a, b, pathops.PathOp.INTERSECTION)

G = -math.pi / 4
def rot(x, y): return (128 + x * math.cos(G) - y * math.sin(G), 128 + x * math.sin(G) + y * math.cos(G))
def pelota():
    b = elipse(128, 128, 116, 72, G)
    return resta(b, linea(11, rot(-34, 0), rot(34, 0)), *[linea(11, rot(x, -15), rot(x, 15)) for x in (-22, 0, 22)],
                 linea(11, rot(-72, -80), rot(-52, -30), rot(-52, 30), rot(-72, 80), curva=True), linea(11, rot(72, -80), rot(52, -30), rot(52, 30), rot(72, 80), curva=True))
def silbato():
    return suma(resta(suma(elipse(96, 148, 68, 68), caja(96, 80, 136, 54, 12), caja(60, 80, 100, 40, 12)), elipse(96, 148, 26, 26)),
                linea(16, (128, 24), (128, 48)), linea(16, (82, 34), (92, 54)), linea(16, (174, 34), (164, 54)))
def cancha():
    return resta(caja(20, 52, 216, 152, 18), linea(11, (128, 52), (128, 204)), linea(11, (64, 52), (64, 204)), linea(11, (192, 52), (192, 204)),
                 linea(9, (96, 84), (96, 100)), linea(9, (96, 120), (96, 136)), linea(9, (96, 156), (96, 172)), linea(9, (160, 84), (160, 100)), linea(9, (160, 120), (160, 136)), linea(9, (160, 156), (160, 172)))
def formacion():
    return suma(*[elipse(x, y, 19, 19) for x, y in [(74, 46), (128, 46), (182, 46), (101, 92), (155, 92), (101, 142), (40, 210), (84, 184), (143, 180), (196, 196)]])
def mate():
    cuerpo = suma(caja(48, 100, 128, 30, 15), resta(elipse(112, 156, 68, 76), caja(0, 0, 256, 112)))
    return suma(resta(cuerpo, linea(10, (64, 142), (160, 142))), linea(17, (132, 100), (172, 34), (210, 34)))
def parrilla():
    return suma(resta(elipse(128, 100, 100, 92), caja(0, 0, 256, 104)), caja(22, 78, 212, 20, 10), linea(18, (92, 180), (66, 232)), linea(18, (164, 180), (190, 232)),
                *[linea(13, (x, 56), (x - 14, 42), (x + 14, 34), (x, 18), curva=True) for x in (88, 128, 168)])
def urna():
    return suma(resta(caja(28, 132, 200, 92, 16), linea(13, (88, 156), (168, 156))), resta(caja(72, 28, 112, 90, 12), linea(14, (100, 74), (120, 94), (156, 54))))
def anillo():
    return suma(resta(elipse(128, 160, 76, 76), elipse(128, 160, 52, 52)), poli((96, 26), (160, 26), (182, 52), (128, 96), (74, 52)))
def bolsa():
    b = suma(elipse(128, 158, 92, 76), poli((96, 78), (160, 78), (206, 140), (50, 140)), caja(84, 22, 88, 40, 14))
    return resta(b, linea(13, (150, 128), (128, 118), (104, 124), (106, 142), curva=True), linea(13, (106, 142), (108, 162), (152, 152), (152, 174), curva=True), linea(13, (152, 174), (150, 194), (118, 194), (104, 182), curva=True), linea(12, (128, 110), (128, 204)))
def tarjeta(): return caja(66, 30, 124, 196, 20)
def cruz(): return suma(linea(26, (64, 64), (192, 192)), linea(26, (192, 64), (64, 192)))
def barra(): return caja(84, 44, 60, 168, 14)
DIBUJOS = dict(pelota=pelota, silbato=silbato, cancha=cancha, formacion=formacion, mate=mate, parrilla=parrilla, urna=urna, anillo=anillo, bolsa=bolsa, tarjeta=tarjeta, barra=barra, cruz=cruz)

# ---- Letra ----
UPM, LADO = 1000, 1180                      # un poco más grande que la mayúscula, para que pese igual que el texto
SUBE = 350 - LADO / 2                       # centrado a la altura de las mayúsculas
def glifo(n, ancho=LADO):
    pen = TTGlyphPen(None); c = Cu2QuPen(pen, 1.0, reverse_direction=False)
    if n[0] == '*':
        k = LADO / 256
        p = DIBUJOS[n[1:]](); p.simplify(fix_winding=True, clockwise=False)
        p.draw(TransformPen(c, (k, 0, 0, -k, 0, SUBE + LADO)))
    else:
        k = LADO / PH_UPM
        g = gs[cmap[codigo[n]]]; g.draw(TransformPen(c, (k, 0, 0, k, 0, SUBE - (PH_ASC - PH_UPM) * k)))
    return pen.glyph()

orden, glifos, mapa, capas, tabla, hechos = ['.notdef', 'space'], {'.notdef': TTGlyphPen(None).glyph(), 'space': TTGlyphPen(None).glyph()}, {32: 'space'}, {}, {}, {}
sig = 0xE000
def sumar(n, color):
    global sig
    if (n, color) in hechos: return hechos[(n, color)]
    base = 'i_' + n.replace('-', '_').replace('*', 'rm_')
    if base not in glifos: orden.append(base); glifos[base] = glifo(n)
    nombre = base
    if color is not None:
        nombre = f'{base}_{color}'; orden.append(nombre); glifos[nombre] = glifos[base]; capas[nombre] = [(base, color)]
    mapa[sig] = nombre; hechos[(n, color)] = chr(sig); sig += 1
    return hechos[(n, color)]
for e, (n, c) in M.items():
    tabla[e] = sumar(n, c)
propios = {k: sumar(n, None) for k, n in PROPIOS.items()}

fb = FontBuilder(UPM, isTTF=True)
fb.setupGlyphOrder(orden); fb.setupCharacterMap(mapa); fb.setupGlyf(glifos)
fb.setupHorizontalMetrics({g: (LADO if g not in ('.notdef', 'space') else 250, 0) for g in orden})
for g in orden: fb.font['hmtx'][g] = (fb.font['hmtx'][g][0], getattr(fb.font['glyf'][g], 'xMin', 0) or 0)
fb.setupHorizontalHeader(ascent=800, descent=-200)
fb.setupNameTable({'familyName': 'RM Iconos', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=950, usWinDescent=260); fb.setupPost()
rgb = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1.0,)
fb.font['COLR'] = buildCOLR(capas, version=0); fb.font['CPAL'] = buildCPAL([[rgb(h) for h in PALETA]])
fb.font.flavor = 'woff2'; fb.font.save('src/ui/iconos/iconos.woff2')

esc = lambda d: '{\n' + ''.join(f"  {json.dumps(k, ensure_ascii=False)}: '\\u{ord(v):04x}',\n" for k, v in d.items()) + '}'
open('src/ui/iconos/glifos.ts', 'w').write(
    '// Generado por scripts/iconos.py: no editar a mano.\n'
    f'/** Emoji (sin variantes) a su dibujo en la letra de íconos. */\nexport const GLIFOS: Record<string, string> = {esc(tabla)};\n\n'
    f'/** Íconos de las pestañas y los accesos. */\nexport const PROPIOS = {esc(propios)};\n')
print(len(tabla), 'emojis,', len(glifos), 'dibujos')

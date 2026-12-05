"""Erzeugt alle eigenen Medien. Aufruf im Projektordner: python3 scripts/medien.py
Benötigt: fonttools, brotli, pillow, ffmpeg."""
import math, struct, subprocess, wave, tempfile
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "media"
TMP = Path(tempfile.mkdtemp())
PINE, OCHRE, PAPER, INK, MIST = "#17433B", "#9A4F12", "#F7F4EE", "#1F2A27", "#DCE5E0"

def font(wght):
    f = TTFont(ROOT / "node_modules/@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2")
    f.flavor = None
    s = instantiateVariableFont(f, {"wght": wght})
    p = TMP / f"s{wght}.ttf"
    s.save(p)
    return p

BOLD, REG = font(700), font(400)

# ---------- Logo ----------
def wordmark_path(text, size, x, y, track=0.06):
    f = TTFont(BOLD)
    gs, cmap, upm = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
    k, cx, parts = size / upm, x, []
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(pen)
        parts.append(f'<path transform="translate({cx:.1f} {y}) scale({k:.4f} {-k:.4f})" d="{pen.getCommands()}"/>')
        cx += gs[g].width * k + track * size
    return "".join(parts), cx

# Bildmarke: Senklot ("Lot") über drei Bausteinen ("Werk")
SIGN = (f'<path d="M30 2h4v20h-4z" fill="{PINE}"/>'
        f'<path d="M22 22h20v8L32 44 22 30z" fill="{OCHRE}"/>'
        f'<path d="M4 50h16v12H4zM24 50h16v12H24zM44 50h16v12H44z" fill="{PINE}"/>')

def svg(name, body, w, h):
    (OUT / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>\n')

svg("bildmarke.svg", SIGN, 64, 64)
paths, end = wordmark_path("WERKLOT", 40, 0, 31)
svg("wortmarke.svg", f'<g fill="{PINE}">{paths}</g>', math.ceil(end), 36)
paths, end = wordmark_path("WERKLOT", 40, 78, 46)
svg("logo.svg", SIGN + f'<g fill="{PINE}">{paths}</g>', math.ceil(end), 64)

# ---------- Startbild: schematische Darstellung der Module ----------
def card(x, y, w, h, accent):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#fff" stroke="{MIST}" stroke-width="2"/>'
            f'<rect x="{x+18}" y="{y+18}" width="{w*0.4:.0f}" height="10" rx="5" fill="{accent}"/>'
            f'<rect x="{x+18}" y="{y+42}" width="{w-36}" height="8" rx="4" fill="{MIST}"/>'
            f'<rect x="{x+18}" y="{y+60}" width="{w*0.62:.0f}" height="8" rx="4" fill="{MIST}"/>')

hero = f'<rect width="640" height="420" rx="16" fill="#EAF0EC"/>'
hero += f'<path d="M165 120H320V210M475 120H320M320 210V300H165M320 300H475" fill="none" stroke="{PINE}" stroke-width="3"/>'
hero += card(60, 60, 210, 100, PINE) + card(370, 60, 210, 100, OCHRE) + card(60, 260, 210, 100, OCHRE) + card(370, 260, 210, 100, PINE)
hero += f'<circle cx="320" cy="210" r="52" fill="{PAPER}" stroke="{PINE}" stroke-width="3"/><g transform="translate(288 178)">{SIGN}</g>'
svg("module.svg", hero, 640, 420)

# ---------- Klangmarke: vier Töne D5 A4 Fis4 D4 ----------
RATE = 44100
NOTES = [(587.33, 0.00, 0.5), (440.00, 0.28, 0.5), (369.99, 0.56, 0.5), (293.66, 0.84, 1.3)]
buf = [0.0] * int(RATE * 2.3)
for freq, start, dur in NOTES:
    for i in range(int(RATE * dur)):
        t = i / RATE
        env = min(1, t / 0.008) * math.exp(-t * 4.2) * min(1, (dur - t) / 0.05)
        v = math.sin(2*math.pi*freq*t) + 0.35*math.sin(2*math.pi*freq*4*t)*math.exp(-t*9) + 0.12*math.sin(2*math.pi*freq*2*t)
        buf[int(start * RATE) + i] += v * env
peak = max(map(abs, buf))
with wave.open(str(TMP / "k.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
    w.writeframes(b"".join(struct.pack("<h", int(v / peak * 0.6 * 32767)) for v in buf))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(TMP/"k.wav"), "-b:a", "128k", str(OUT/"klangmarke.mp3")], check=True)

# ---------- Produktvideo (stumm, 16 s, ohne Blitzen) ----------
W, H, FPS = 1280, 720, 24
SCENES = [
    ("1 · Angebot", "Angebot A-1042 für Tischlerei Beispiel", [("Eichenbrett 2 m", "40 Stk."), ("Beschläge", "80 Stk."), ("Montage", "6 Std.")], "Angebot angenommen"),
    ("2 · Lager", "Bestand wird automatisch reserviert", [("Eichenbrett 2 m", "frei: 112"), ("Beschläge", "frei: 40"), ("Nachbestellen", "40 Stk.")], "Bestellvorschlag erstellt"),
    ("3 · Auftrag", "Zeiten und Material auf einem Auftrag", [("Zuschnitt", "erledigt"), ("Oberfläche", "erledigt"), ("Montage", "geplant")], "Auftrag im Plan"),
    ("4 · Rechnung", "Aus dem Auftrag wird die Rechnung", [("Netto", "3.200,00 €"), ("20 % USt.", "640,00 €"), ("Gesamt", "3.840,00 €")], "Export für die Buchhaltung"),
]
def F(p, s): return ImageFont.truetype(str(p), s)

def frame(idx):
    step, head, rows, done = SCENES[idx]
    im = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 96], fill=PINE)
    d.text((64, 26), "WERKLOT ERP", font=F(BOLD, 36), fill="#fff")
    d.text((W-64, 30), step, font=F(REG, 32), fill="#fff", anchor="ra")
    d.text((64, 148), head, font=F(BOLD, 46), fill=INK)
    for i, (a, b) in enumerate(rows):
        y = 250 + i*100
        d.rounded_rectangle([64, y, W-64, y+80], 12, fill="#fff", outline=MIST, width=2)
        d.text((100, y+19), a, font=F(REG, 34), fill=INK)
        d.text((W-100, y+19), b, font=F(BOLD, 34), fill=PINE, anchor="ra")
    d.rounded_rectangle([64, 580, 640, 650], 35, fill=OCHRE)
    d.text((352, 615), done, font=F(BOLD, 32), fill="#fff", anchor="mm")
    d.text((W-64, 615), "Beispieldaten", font=F(REG, 26), fill=INK, anchor="rm")
    return im

frames = [frame(i) for i in range(4)]
frames[0].save(OUT / "video-poster.jpg", quality=88)
proc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
    "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-movflags", "+faststart", str(OUT/"produktvideo.mp4")], stdin=subprocess.PIPE)
for i, cur in enumerate(frames):
    for n in range(4 * FPS):
        im = Image.blend(frames[i-1], cur, n / 12) if i and n < 12 else cur
        proc.stdin.write(im.tobytes())
proc.stdin.close(); proc.wait()
print("Medien erzeugt:", sorted(p.name for p in OUT.iterdir()))

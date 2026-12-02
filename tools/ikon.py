# Appikonen: mätaren (båge grönt -> gult -> rött) med markören på det gröna och en blixt i mitten.
# 1024x1024 RGB utan alfa (Apples krav), ritas i 4x och skalas ner.
#   python tools/ikon.py  -> ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png + store/ikon.png
import math, os
from PIL import Image, ImageDraw

S = 4096
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img = Image.new('RGB', (S, S), (11, 18, 32))
d = ImageDraw.Draw(img)

# svag ljusare ton uppifrån
for y in range(S):
    k = y / S
    d.line([(0, y), (S, y)], fill=(int(20 - 9 * k), int(32 - 14 * k), int(58 - 26 * k)))

def blanda(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
GRON, GUL, ROD = (34, 197, 94), (234, 179, 8), (239, 68, 68)
def skala(t):
    return blanda(GRON, GUL, t * 2) if t < .5 else blanda(GUL, ROD, (t - .5) * 2)

cx, cy, r, w = S / 2, S * 0.67, S * 0.34, S * 0.085
# bågen: många små cirklar längs halvcirkeln ger runda ändar och mjuk färgövergång
N = 900
for i in range(N + 1):
    t = i / N
    a = math.pi * (1 - t)
    x, y = cx + r * math.cos(a), cy - r * math.sin(a)
    d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=skala(t))

# markören på det billiga (25 %)
t = 0.25
a = math.pi * (1 - t)
x, y = cx + r * math.cos(a), cy - r * math.sin(a)
m = w * 0.78
d.ellipse([x - m - 60, y - m - 60, x + m + 60, y + m + 60], fill=(11, 18, 32))
d.ellipse([x - m, y - m, x + m, y + m], fill=(240, 245, 255))

# blixt i mitten
k = S * 0.34 / 660                      # blixten blir ungefär en tredjedel av ikonens höjd
blixt = [(70, -330), (-150, 50), (-15, 50), (-70, 330), (150, -50), (15, -50)]
d.polygon([(cx + px * k, cy - r * 0.42 + py * k) for px, py in blixt], fill=(240, 245, 255))

ut = img.resize((1024, 1024), Image.LANCZOS)
ios = os.path.join(APP, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png')
ut.save(ios)
os.makedirs(os.path.join(APP, 'store'), exist_ok=True)
ut.save(os.path.join(APP, 'store', 'ikon.png'))
print('ikon:', ios, ut.size, ut.mode)

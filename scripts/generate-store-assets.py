#!/usr/bin/env python3
"""Generate Play feature graphic + 512 icon + screenshot headline frames.
Synthetic marketing frames only; replace phone area with real captures."""
from PIL import Image, ImageDraw, ImageFont
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "docs", "store-assets")
os.makedirs(OUT, exist_ok=True)
BG, ACC, FG = (11, 15, 20), (52, 211, 153), (230, 237, 243)
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p, s)
    return ImageFont.load_default()
# Feature graphic 1024x500
im = Image.new("RGB", (1024, 500), BG); d = ImageDraw.Draw(im)
d.rounded_rectangle([60, 110, 340, 390], 48, outline=ACC, width=10)
d.text((150, 200), "VF", font=font(110), fill=ACC)
d.text((400, 150), "VaultFind", font=font(84), fill=FG)
d.text((400, 260), "Never Uploaded.", font=font(48), fill=ACC)
d.text((400, 330), "Always Findable.", font=font(48), fill=FG)
im.save(f"{OUT}/feature-graphic-1024x500.png")
# Play icon 512 from source icon if present
src = os.path.join(os.path.dirname(__file__), "..", "frontend/assets/icon-only.png")
if os.path.exists(src):
    Image.open(src).convert("RGB").resize((512, 512)).save(f"{OUT}/play-icon-512.png")
# Screenshot frames 1080x1920
heads = ["Never Uploaded.", "Find any page\nin seconds", "Government · Medical\nFinance · Family",
         "Expiry reminders", "Encrypted vault", "No account.\nNo watermark."]
for i, h in enumerate(heads, 1):
    im = Image.new("RGB", (1080, 1920), BG); d = ImageDraw.Draw(im)
    d.multiline_text((80, 140), h, font=font(92), fill=FG, spacing=16)
    d.rounded_rectangle([140, 560, 940, 1760], 64, outline=ACC, width=8)
    d.text((300, 1100), "VaultFind", font=font(64), fill=ACC)
    d.text((240, 1200), "synthetic demo data", font=font(36), fill=FG)
    im.save(f"{OUT}/screenshot-{i}-1080x1920.png")
print("wrote", sorted(os.listdir(OUT)))

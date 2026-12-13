#!/usr/bin/env python3
"""Generate app icon/splash PNGs (binary files are not committed).
Run: python3 scripts/generate-icons.py && cd frontend && npx capacitor-assets generate --android --ios
Requires Pillow: pip install pillow"""
from PIL import Image, ImageDraw
import os
out = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'assets')
os.makedirs(out, exist_ok=True)
for name, size in [('icon-only.png',1024),('splash.png',2732),('splash-dark.png',2732)]:
    im = Image.new('RGB',(size,size),(11,15,20)); d = ImageDraw.Draw(im); s = float(size)
    d.rounded_rectangle([s*.30,s*.18,s*.70,s*.82],radius=int(s*.05),fill=(22,32,44),outline=(94,234,212),width=max(4,int(s*.012)))
    for i,y in enumerate([.34,.46,.58]):
        d.rectangle([s*.38,s*y,s*(.62 if i<2 else .55),s*(y+.035)],fill=(148,184,205))
    cx,cy,r = s*.63,s*.72,s*.13
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(13,148,136))
    d.rectangle([cx-r*.45,cy-r*.05,cx+r*.45,cy+r*.55],fill=(255,255,255))
    d.arc([cx-r*.35,cy-r*.65,cx+r*.35,cy+r*.15],180,360,fill=(255,255,255),width=max(4,int(s*.018)))
    d.ellipse([cx-r*.12,cy+r*.12,cx+r*.12,cy+r*.36],fill=(13,148,136))
    im.save(os.path.join(out,name))
print('icons written to frontend/assets/')

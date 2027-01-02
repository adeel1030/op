# ROUND 221 -- makes the fake-camera videos for scan221.js (clean / plastic / far .y4m); needs pip python-barcode + Pillow, ffmpeg:
#   python3 scan221mk.py && for s in clean plastic far; do ffmpeg -framerate 15 -i f_${s}_%03d.png -pix_fmt yuv420p $s.y4m; done
import barcode, io, random, math
from barcode.writer import ImageWriter
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
def label(code, w):
    b = barcode.get('code128', code, writer=ImageWriter())
    im = b.render({'module_width':0.33,'module_height':14,'quiet_zone':4,'font_size':7,'text_distance':3,'dpi':300,'background':'white'}).convert('RGB')
    return im.resize((w, int(im.height*w/im.width)))
def box_bg(W,H):
    bg = Image.new('RGB',(W,H),(176,138,92)); d=ImageDraw.Draw(bg)
    for i in range(0,W,37): d.line([(i,0),(i+80,H)],fill=(160,124,80),width=3)
    return bg
def frames(name, code, W=1280, H=720, lw=560, plastic=False, n=60):
    out=[]
    for f in range(n):
        bg=box_bg(W,H); lab=label(code, lw)
        if plastic:
            lab=ImageEnhance.Contrast(lab).enhance(0.35); lab=ImageEnhance.Brightness(lab).enhance(1.25)
        ang = 4*math.sin(f/9)
        lab=lab.rotate(ang, expand=True, fillcolor=(176,138,92))
        x=(W-lab.width)//2+int(14*math.sin(f/7)); y=(H-lab.height)//2+int(10*math.cos(f/5))
        bg.paste(lab,(x,y))
        if plastic:
            # haze + a moving shine band and blob (the plastic)
            haze=Image.new('RGB',(W,H),(235,235,235)); bg=Image.blend(bg,haze,0.25)
            m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
            cxp=int(W*0.3+W*0.4*((f%30)/30)); d.ellipse([cxp-90,H//2-160,cxp+90,H//2+160],fill=255)
            m=m.filter(ImageFilter.GaussianBlur(40))
            bg=Image.composite(Image.new('RGB',(W,H),(255,255,255)),bg,m.point(lambda v:int(v*0.8)))
            bg=bg.filter(ImageFilter.GaussianBlur(1.6))
        else:
            bg=bg.filter(ImageFilter.GaussianBlur(0.8))
        bg.save('f_%s_%03d.png'%(name,f))
frames('clean','MAP000231')
frames('plastic','MAP000232',plastic=True)
frames('far','MAP000233',lw=300)

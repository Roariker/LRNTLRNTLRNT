import sys,os
from PIL import Image,ImageFilter,ImageEnhance,ImageChops
O='/home/user/india/img/india/'; B='/home/user/b3d/'
def feather(im,px):   # fade the alpha out at the borders so shadows never end in a line
    w,h=im.size; m=Image.new('L',(w,h),0); m.paste(255,(px,px,w-px,h-px)); m=m.filter(ImageFilter.GaussianBlur(px*.45)); im.putalpha(ImageChops.multiply(im.getchannel('A'),m)); return im
def tone(im,b=1,c=1,s=1):
    a=im.getchannel('A') if im.mode=='RGBA' else None; r=im.convert('RGB')
    r=ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(r).enhance(b)).enhance(c)).enhance(s)
    if a: r.putalpha(a)
    return r
def save(im,n,q): im.save(O+n,'WEBP',quality=q,method=6); print(n,im.size,os.path.getsize(O+n)//1024,'KB')
W=set(sys.argv[1:]) or {'cup','pen','frame','desk','wall','hand'}
if 'cup' in W: save(feather(tone(Image.open(B+'a_cup.png'),1.12,1.08,1.05),50),'cup.webp',86)
if 'pen' in W: save(feather(Image.open(B+'a_pen.png'),14),'pen.webp',86)
if 'frame' in W: save(feather(tone(Image.open(B+'a_frame.png'),.92,1.05,.6),16),'frame.webp',86)
if 'desk' in W: save(tone(Image.open(B+('a_desk.png' if os.path.exists(B+'final') else 'dcrop.png')).convert('RGB'),.86,1.28,1.08),'desk.webp',80)
if 'wall' in W: save(tone(Image.open(B+'a_wall.png').convert('RGB'),.95,1.15,.9),'wall.webp',80)
if 'hand' in W:
    C=720; sh=Image.new('RGBA',(C*5,C*3))
    for i in range(15):
        f=B+('hand_open.png' if i==14 else 'hand_%02d.png'%i)
        if not os.path.exists(f): f=B+'hand_00.png'
        im=tone(Image.open(f).convert('RGBA').resize((C,C),Image.LANCZOS),1.04,1.1,.93); a=im.getchannel('A')
        if i<5: a.paste(0,(0,0,int(C*83/320),int(C*101/350))); im.putalpha(a)   # the index finger is under the page
        s=Image.new('L',(C,C),0); s.paste(a,(16,22)); s=s.filter(ImageFilter.GaussianBlur(15)).point(lambda v:int(v*.42))
        base=Image.new('RGBA',(C,C),(18,7,2,0)); base.putalpha(s); base.alpha_composite(im); sh.paste(base,(i%5*C,i//5*C))
    save(sh,'hand.webp',80)

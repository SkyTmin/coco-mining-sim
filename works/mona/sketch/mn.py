from px import *
from PIL import ImageDraw
S=4; HH,WW=H*S,W*S
def tone(a): # темнее, чем было: чёрное платье, сливовые тени, янтарное лицо
    a=np.clip(a,0,1); m=(a@[.3,.59,.11])[...,None]; b=a*(np.power(np.maximum(m,1e-3),1.20)*1.04/np.maximum(m,1e-3)); m=(b@[.3,.59,.11])[...,None]; c=m+(b-m)*.98
    # свет: из горчичного в тёплый персик, как у кожи; небо и даль глуше
    h=np.clip((m-.42)/.35,0,1)*np.clip((c[...,:1]-c[...,2:]-.12)/.2,0,1); c=c+h*np.array([.0,-.012,.075])
    g=np.clip((c[...,1:2]-c[...,:1]+.02)/.06,0,1); c=c*(1-g*.16)+g*np.array([-.01,.0,.018]); return np.clip(c,0,1)
base=lift(np.asarray(r.resize((WW,HH),Image.LANCZOS)).astype(float))
yy,xx=np.mgrid[:HH,:WW].astype(np.float32)
# потёртости лака справа внизу и бирюзовые точки убрать
low=np.asarray(Image.fromarray((base*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(31))).astype(float)/255
k=np.clip((yy-1080)/60,0,1)*np.clip((xx-700)/60,0,1); base=base*(1-k[...,None])+low*k[...,None]
bgm=np.asarray(Image.fromarray((base*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(13))).astype(float)/255
hx=np.abs(xx-520)/(np.where(yy<560,235,np.where(yy<700,235+(yy-560)*1.0,375+(yy-700)*.55))); kb=np.clip((hx-1)/.08,0,1)*(yy<950); base=base*(1-kb[...,None])+bgm*kb[...,None]
def patch(cx,cy,rx,ry,sx,sy):
    global base
    g=np.clip(1.6-1.6*np.sqrt(((xx-cx)/rx)**2+((yy-cy)/ry)**2),0,1)[...,None]; q=np.roll(base,(-sy,-sx),(0,1)); base=base*(1-g)+q*g
patch(893,1224,60,60,75,-120); patch(30,480,70,95,85,-40); patch(765,385,38,60,70,20)
def samp(im,x,y):
    x=np.clip(x,0,WW-1.01);y=np.clip(y,0,HH-1.01);x0=x.astype(int);y0=y.astype(int);fx=(x-x0)[...,None];fy=(y-y0)[...,None]
    return (im[y0,x0]*(1-fx)+im[y0,x0+1]*fx)*(1-fy)+(im[y0+1,x0]*(1-fx)+im[y0+1,x0+1]*fx)*fy
def warp(im,bl):
    dx=np.zeros((HH,WW),np.float32);dy=dx.copy()
    for cx,cy,rx,ry,ux,uy in bl: g=np.exp(-((xx-cx)/rx)**2-((yy-cy)/ry)**2); dx+=g*ux; dy+=g*uy
    return samp(im,xx-dx,yy-dy)
def lay(im,pts,col,blur=2.,al=1.,clip=None,line=0):
    m=Image.new('L',(WW,HH)); d=ImageDraw.Draw(m)
    if line: d.line([tuple(p) for p in pts],fill=255,width=line,joint='curve')
    else: d.polygon([tuple(p) for p in pts],fill=255)
    m=np.asarray(m.filter(ImageFilter.GaussianBlur(blur))).astype(float)/255*al
    if clip is not None: m=m*clip
    return im*(1-m[...,None])+np.array(col)*m[...,None]
def ell(cx,cy,rx,ry,n=40): t=np.linspace(0,2*np.pi,n); return np.c_[cx+rx*np.cos(t),cy+ry*np.sin(t)]
def mask(pts,blur=1.5):
    m=Image.new('L',(WW,HH)); ImageDraw.Draw(m).polygon([tuple(p) for p in pts],fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur))).astype(float)/255
def arc(x0,y0,x1,y1,bow,n=24,sk=0): t=np.linspace(0,1,n); return np.c_[x0+(x1-x0)*t, y0+(y1-y0)*t+bow*4*t*(1-t)*(1+sk*(t-.5))]
EY=[dict(a=(378,287),b=(428,290),up=-11,dn=9,ix=404,iy=285),dict(a=(480,290),b=(556,284),up=-11,dn=13,ix=518,iy=285)]
INK=(.13,.05,.09); IR=(.40,.17,.09); WH=(.93,.79,.47); LID=(.90,.66,.30); SK=(.86,.60,.25)
def eyes(im,gx=0,gy=0,wide=0,shut=0,painted=False,happy=0):
    calm=max(0,1-wide*3)*(not shut and not happy)
    for e in EY:
        a,b=e['a'],e['b']; up=arc(*a,*b,e['up']+calm*2.5-wide*7); dn=arc(*a,*b,e['dn']+wide*3); sh=np.r_[up,dn[::-1]]; c=mask(sh,1.2)
        if happy: 
            im=lay(im,np.r_[arc(*a,*b,-15),dn[::-1]],SK,3); im=lay(im,arc(a[0]+2,a[1]+3,b[0]-2,b[1]+3,-15),INK,1.2,1,None,6); continue
        if shut:
            im=lay(im,sh,LID,2.5); im=lay(im,dn,INK,1.2,1,None,5)
            if painted:
                cx,cy=(a[0]+b[0])/2,(a[1]+b[1])/2; k=1 if e is EY[0] else -1
                im=lay(im,ell(cx,cy-3,25,13),(.96,.93,.84),1); im=lay(im,ell(cx,cy-3,25,13),INK,1,1,None,4); im=lay(im,ell(cx+k*5,cy-3,8.5,9),(.16,.36,.55),1); im=lay(im,ell(cx+k*5,cy-3,4,5),INK,.8)
            continue
        im=lay(im,sh,tuple(np.array(WH)*(1-.10*calm)),1.5); ix,iy=e['ix']+gx*13,e['iy']+gy*5
        im=lay(im,ell(ix,iy,13,13),IR,1.4,1,c); im=lay(im,ell(ix,iy,5,6),INK,1.4,.9,c); im=lay(im,ell(ix-4,iy-4.5,2.8,2.8),(1,.95,.78),.8,1,c)
        im=lay(im,up,tuple(np.array(INK)+calm*np.array([.12,.05,0])),1.6,.95,None,5); im=lay(im,dn,(.55,.28,.14),2,.6,None,3)
    return im
P=None;PB=None
def out(im,name):
    global P,PB
    a=np.asarray(Image.fromarray((np.clip(tone(im),0,1)*255).astype(np.uint8)).resize((W,H),Image.BOX).filter(ImageFilter.UnsharpMask(.8,70,1))).astype(float)/255
    if P is None:
        rs=a[58:122,86:152].reshape(-1,3); P=kmeans(np.concatenate([a.reshape(-1,3)[::11],rs[::3]]),34); P=np.concatenate([P,[tone(np.array([[[.97,.93,.80]]]))[0,0],[.16,.36,.55],[.66,.16,.20]]]); PB=P[:-3]
    q=quant(a,PB,.022); f=quant(a[60:130,86:152],P,.022); q[60:130,86:152]=f; q=(q*255).astype(np.uint8); Image.fromarray(q).save(name+'.png'); return q
if __name__=='__main__':
    A=eyes(base); out(A,'s_a')
    # вернулась с усами вора
    b=warp(base,[(500,405,34,26,3,-7),(400,410,26,22,-2,2)]); b=eyes(b,gx=-.9,wide=.55)
    M=(.10,.045,.07)
    for s in (1,-1):
        c=np.array([450,409]); top=arc(450,401,450+s*66,398,9,sk=-s*0); bot=arc(450,416,450+s*66,398,17); b=lay(b,np.r_[top,bot[::-1]],M,1.6)
        t=np.linspace(0,4.6,30); cur=np.c_[450+s*(66+10*np.sin(t)*np.exp(-t*.16)),398-12+12*np.cos(t)*np.exp(-t*.12)]; b=lay(b,cur,M,1.2,1,None,6)
    out(b,'s_b')
    # не выдержала, хохочет
    c=warp(base,[(405,345,44,34,-3,-13),(520,345,50,36,5,-13),(450,470,80,34,0,20),(410,417,16,18,-10,-9),(498,412,18,18,14,-13)]); c=eyes(c,happy=1)
    up=arc(394,404,516,396,20); dn=arc(394,404,516,396,72); mo=np.r_[up,dn[::-1]]; cl=mask(mo,1)
    c=lay(c,np.r_[arc(388,402,522,394,15),arc(388,402,522,394,82)[::-1]],(.70,.30,.18),3,.85); c=lay(c,mo,(.20,.04,.07),1.2); c=lay(c,ell(458,462,30,17),(.72,.22,.18),2,1,cl); c=lay(c,np.r_[up,arc(394,404,516,396,38)[::-1]],(.97,.92,.78),1.2,1,cl)
    out(c,'s_c')
    # спит на работе: глаза нарисованы на веках
    d=eyes(base,shut=1,painted=True); out(d,'s_d')
    q=[Image.open(f's_{k}.png') for k in 'abcd']; q[0].resize((W*4,H*4),0).save('A4.png'); q[0].resize((W*3,H*3),0).save('mona_1.png')
    f=Image.new('RGB',(W*3+20+528,H*3),(20,10,24)); f.paste(q[0].resize((W*3,H*3),0),(0,0))
    for i,im in enumerate(q[1:]): f.paste(im.crop((66,44,186,125)).resize((528,356),0),(W*3+20,i*362))
    f.save('mona_show.png')

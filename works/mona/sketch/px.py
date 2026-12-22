import numpy as np
from PIL import Image, ImageFilter
W,H=256,360
r=Image.open('ref.jpg').convert('RGB')
# кадр: руки и голова, лицо крупнее, чем в оригинале
w=880; h=w*H/W; x0,y0=40,86
r=r.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2))
r=r.crop((x0,y0,x0+w,int(y0+h)))
print(r.size)
def lift(a,g=.80,sat=1.16):
    a=a/255.; Y=(a@[.3,.59,.11])[...,None]
    Y2=np.clip(Y,1e-3,1)**g; Y2=np.clip(Y2*1.06-.03,0.02,1)
    b=a*(Y2/np.maximum(Y,.012)); m=(b@[.3,.59,.11])[...,None]; b=m+(b-m)*sat
    # тени уводим в сливово-синий, свет в янтарь
    k=np.clip(1-m/.30,0,1); b=b+k*np.array([.012,-.004,.034]); return np.clip(b,0,1)
def small(img,s=1):
    a=img.resize((W*s,H*s),Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.1,90,2)); return np.asarray(a).astype(float)
def kmeans(X,k,it=30,seed=1):
    rs=np.random.RandomState(seed); C=X[rs.choice(len(X),k,replace=False)]
    for _ in range(it):
        d=((X[:,None]-C[None])**2).sum(-1); l=d.argmin(1)
        for j in range(k):
            if (l==j).any(): C[j]=X[l==j].mean(0)
    return C
B=np.array([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5]).reshape(4,4)/15-.5
def quant(a,P,amp=.030):
    y,x=np.mgrid[:a.shape[0],:a.shape[1]]; b=a+(B[y&3,x&3]*amp)[...,None]
    wt=np.sqrt([.35,.5,.25]); d=(((b[:,:,None]-P[None,None])*wt)**2).sum(-1); return P[d.argmin(-1)]
if __name__=='__main__':
    a=lift(small(r)); X=a.reshape(-1,3)
    face=a[60:150,85:160].reshape(-1,3); S=np.concatenate([X[::9],face[::2]]); P=kmeans(S,40)
    o=(quant(a,P)*255).astype(np.uint8); np.save('pal.npy',P)
    Image.fromarray(o).resize((W*4,H*4),0).save('q.png')

"""Étalonnage : halo, traînées anamorphiques, contraste, grain. Entrée linéaire, sortie 8 bits."""
import os; os.environ["OPENCV_IO_ENABLE_OPENEXR"]="1"
import cv2, numpy as np
def tone(x): # courbe filmique (ajustement ACES de K. Narkowicz)
    return np.clip(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0,1)
def grade(img,seed=0,exposure=1.0,streak=1.0):
    img=np.clip(np.nan_to_num(img[:,:,:3]),0,200).astype(np.float32)*exposure; h,w=img.shape[:2]
    q=cv2.resize(img,(w//4,h//4),interpolation=cv2.INTER_AREA); hi=np.clip(q-1.1,0,14)
    bloom=sum(k*cv2.GaussianBlur(hi,(0,0),s) for s,k in ((2,.22),(7,.13),(24,.09)))
    sc=np.clip(q-6,0,9); st=cv2.GaussianBlur(sc,(0,0),sigmaX=w/26,sigmaY=.7)*1.9*streak
    glow=bloom+st*.3
    img=img+cv2.resize(glow,(w,h),interpolation=cv2.INTER_LINEAR)
    y,x=np.mgrid[0:h,0:w].astype(np.float32); r=((x/w-.5)**2*1.1+(y/h-.5)**2*.9); img*=(1-.95*r)[...,None]
    c=tone(img*.92)**(1/2.2)
    # ombres sarcelle, lumières chaudes
    l=c.mean(2,keepdims=True); c=c+(1-l)**3*np.array([.022,.012,-.008],np.float32)+l**2*np.array([-.03,.0,.025],np.float32); c=(c-.5)*1.07+.495
    g=np.random.default_rng(seed).normal(0,.007,(h//1,w//1,1)).astype(np.float32); c=c+cv2.GaussianBlur(g,(0,0),.7)[...,None]*1.6*(1-l*.6)
    return (np.clip(c,0,1)*255).astype(np.uint8)
import OpenEXR
def read(p):
    with OpenEXR.File(p) as f:
        c=f.channels(); k=next(iter(c)); a=c['RGB'].pixels if 'RGB' in c else c['RGBA'].pixels if 'RGBA' in c else np.dstack([c[x].pixels for x in 'RGB'])
    return a[:,:,:3].astype(np.float32)
def save(p,rgb,q=95): cv2.imwrite(p,rgb[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,q])

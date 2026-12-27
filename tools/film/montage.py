"""Montage : étalonne les images calculées, recadre pour le téléphone, assemble les films et les images fixes."""
import sys,glob,subprocess,os; sys.path.insert(0,'/home/claude/film')
from post import *
EX='/home/claude/film/ex'; OUT='/home/claude/relais-vtc/apps/web/src/film'; TMP='/home/claude/film/tmp'; os.makedirs(TMP,exist_ok=True)
EXPO={'a':1.12,'b':1.35,'c':1.0,'d':1.08}
W,H=1280,720; NW,NH=576,720
CX={'a':(.44,.50),'b':(.50,.42),'c':(.56,.56),'d':(.45,.48)}   # centre du recadrage vertical, début et fin du plan
def shot(k):
    fs=sorted(glob.glob(f'{EX}/{k}/[0-9][0-9][0-9].exr')); out=[]
    for i,f in enumerate(fs):
        im=cv2.resize(grade(read(f),i+ord(k)*1000,EXPO[k],{'c':.28}.get(k,.8)),(W,H),interpolation=cv2.INTER_LANCZOS4)
        bl=cv2.GaussianBlur(im,(0,0),1.3); out.append(cv2.addWeighted(im,1.35,bl,-.35,0))
    return out
def aerial(n):
    im=cv2.resize(grade(read(f'{EX}/e/000.exr'),1,1.08,.3),(2560,1440),interpolation=cv2.INTER_LANCZOS4); out=[]
    for i in range(n):
        u=i/(n-1); z=.5+.085*(1-u); w,h=int(2560*(z)),0; w=2560*z; h=w*9/16; x=(2560-w)*(.40+.04*u); y=(1440-h)*.52
        out.append(cv2.warpAffine(im,np.float32([[W/w,0,-x*W/w],[0,W/w,-y*W/w]]),(W,H),flags=cv2.INTER_AREA if False else cv2.INTER_LINEAR))
    return out
def narrow(fr,c):
    n=len(fr); out=[]
    for i,im in enumerate(fr):
        cx=(c[0]+(c[1]-c[0])*i/max(1,n-1))*W; x=int(np.clip(cx-NW/2,0,W-NW)); out.append(im[:,x:x+NW])
    return out
def fade(fr,n,out=True):
    fr=list(fr)
    for i in range(n):
        j=len(fr)-1-i if out else i; fr[j]=cv2.convertScaleAbs(fr[j],alpha=(i+1)/(n+1))
    return fr
def cross(a,b,n):
    m=[cv2.addWeighted(a[len(a)-n+i],1-(i+1)/(n+1),b[i],(i+1)/(n+1),0) for i in range(n)]; return a[:-n]+m+b[n:]
def enc(name,fr,crf):
    h,w=fr[0].shape[:2]; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','24','-i','-','-c:v','libx264','-preset','slow','-crf',str(crf),'-profile:v','high','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-movflags','+faststart',f'{TMP}/{name}.mp4'],stdin=subprocess.PIPE)
    for f in fr: p.stdin.write(np.ascontiguousarray(f).tobytes())
    p.stdin.close(); assert p.wait()==0; os.replace(f'{TMP}/{name}.mp4',f'{OUT}/{name}.mp4'); print(name,len(fr),os.path.getsize(f'{OUT}/{name}.mp4')//1024,'Ko')
def jpg(name,f,q=80): save(f'{OUT}/{name}.jpg',f,q)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    A,B,C,D=(shot(k) for k in 'abcd'); E=aerial(96)
    na,nb,nc,nd=(narrow(x,CX[k]) for k,x in zip('abcd',(A,B,C,D))); ne=narrow(E,(.5,.5))
    # accueil : les phares s'allument, la voiture part, le jour se lève
    enc('accueil',fade(A,8,False)+D+B+fade(C,12),25); enc('accueil-etroit',fade(na,8,False)+nd+nb+fade(nc,12),26)
    enc('nantes',cross(fade(E,10,False),fade(C,12),14),25); enc('nantes-etroit',cross(fade(ne,10,False),fade(nc,12),14),26)
    enc('chauffeur',fade(D,8,False)+B+fade(A[12:],10),25); enc('chauffeur-etroit',fade(nd,8,False)+nb+fade(na[12:],10),26)
    enc('plan-ville',E,27); enc('plan-phares',A,27); enc('plan-route',B,27); enc('plan-arrivee',D[:40],27)
    jpg('accueil',D[24]); jpg('accueil-etroit',nd[24]); jpg('nantes',C[44]); jpg('nantes-etroit',nc[44]); jpg('chauffeur',B[30]); jpg('chauffeur-etroit',nb[30])
    jpg('plan-ville',E[-1]); jpg('plan-phares',A[-1]); jpg('plan-route',B[34]); jpg('plan-arrivee',D[39])

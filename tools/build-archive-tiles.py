"""Generate independently decodable 256px WebP tiles, lossless to existing source crop RGB pixels."""
from pathlib import Path
from PIL import Image, ImageChops
from concurrent.futures import ProcessPoolExecutor
import json, shutil, sys
root=Path('assets')
patches=json.loads((root/'patches.json').read_text())
T=256
def process(p):
 name=p['name'];im=Image.open(root/p['file']).convert('RGB');w,h=im.size
 dest=root/'archive-tiles'/name;dest.mkdir(parents=True,exist_ok=True)
 count=total=0;tileBytes=[]
 for ty,y in enumerate(range(0,h,T)):
  for tx,x in enumerate(range(0,w,T)):
   f=dest/f'{tx}_{ty}.webp'; crop=im.crop((x,y,min(w,x+T),min(h,y+T)))
   cached=Path('../brana-load-lab/tiles')/name/str(T)/f.name
   if not f.exists():
    if cached.is_file():shutil.copyfile(cached,f)
    else:crop.save(f,'WEBP',lossless=True,method=2)
   with Image.open(f) as decoded:
    assert decoded.size==crop.size and not ImageChops.difference(decoded.convert('RGB'),crop).getbbox(),f
   count+=1;total+=f.stat().st_size;tileBytes.append(f.stat().st_size)
 print(name,count,total,flush=True)
 return name,dict(width=w,height=h,tile=T,cols=(w+T-1)//T,rows=(h+T-1)//T,bytes=total,sourceBytes=(root/p['file']).stat().st_size,tileBytes=tileBytes)
if __name__=='__main__':
 (root/'archive-medium').mkdir(exist_ok=True)
 for p in patches:
  im=Image.open(root/p['file']).convert('RGB');im.thumbnail((2048,2048),Image.Resampling.LANCZOS);im.save(root/'archive-medium'/p['file'],quality=87,method=5)
 with ProcessPoolExecutor(max_workers=6) as pool: result=dict(pool.map(process,patches))
 (root/'archive-tiles.json').write_text(json.dumps(result,separators=(',',':')))
 print('Total',sum(x['bytes'] for x in result.values()))

from pathlib import Path
from PIL import Image
a=Path('assets');(a/'boot').mkdir(exist_ok=True)
spec={'parchment.webp':(768,79),'fiber-normal.jpg':(128,75),'wood.jpg':(256,76),'wood-normal.jpg':(128,78),'wood-rough.jpg':(128,75),'leather.jpg':(192,78),'leather-normal.jpg':(128,76),'leather-rough.jpg':(128,75),'wood-end-grain.jpg':(256,76),'wood-end-normal.jpg':(128,78),'wood-end-rough.jpg':(128,75)}
for n,(limit,q) in spec.items():
 im=Image.open(a/n).convert('RGB');im.thumbnail((limit,limit),Image.Resampling.LANCZOS);im.save(a/'boot'/Path(n).with_suffix('.webp'),quality=q,method=6)
print('Opening maps:',sum(p.stat().st_size for p in (a/'boot').glob('*.webp')))

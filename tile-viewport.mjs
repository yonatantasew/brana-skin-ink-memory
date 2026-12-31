// Visible tile planning in original-source pixel coordinates.
export function visibleTiles({width,height,tile,cols,rows},viewportWidth,viewportHeight,scale,left,top){
 if(!Number.isFinite(scale)||scale<=0||viewportWidth<=0||viewportHeight<=0)return [];
 const x0=Math.max(0,-left/scale),y0=Math.max(0,-top/scale);
 const x1=Math.min(width,(viewportWidth-left)/scale),y1=Math.min(height,(viewportHeight-top)/scale);
 if(x1<=x0||y1<=y0)return [];
 const i0=Math.max(0,Math.floor(x0/tile)),j0=Math.max(0,Math.floor(y0/tile));
 const i1=Math.min(cols-1,Math.ceil(x1/tile)-1),j1=Math.min(rows-1,Math.ceil(y1/tile)-1);
 const cx=(x0+x1)/2,cy=(y0+y1)/2,out=[];
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const x=i*tile,y=j*tile,w=Math.min(tile,width-x),h=Math.min(tile,height-y);
  out.push({id:i+'_'+j,i,j,x,y,w,h,priority:Math.hypot(x+w/2-cx,y+h/2-cy)});
 }
 return out.sort((a,b)=>a.priority-b.priority);
}
export class ArchiveTiles{
 constructor(layer,onState,onError){this.layer=layer;this.onState=onState;this.onError=onError;this.records=new Map();this.wanted=[];this.stamp=0;this.pending=0;this.generation=0;this.name='';}
 clear(){
  this.generation++;this.name='';this.wanted=[];this.pending=0;
  for(const r of this.records.values()){r.img.onload=r.img.onerror=null;if(r.loading)r.img.removeAttribute('src');r.img.remove()}
  this.records.clear();this.layer.hidden=true;
 }
 set(name,meta){this.clear();this.name=name;this.meta=meta;this.layer.style.width=meta.width+'px';this.layer.style.height=meta.height+'px';}
 show(view,enabled){
  if(!this.name)return;
  const {scale,left,top,width,height}=view;
  this.layer.style.transform='translate('+left+'px,'+top+'px) scale('+scale+')';
  this.layer.hidden=!enabled;
  this.wanted=enabled?visibleTiles(this.meta,width,height,scale,left,top):[];
  const ids=new Set(this.wanted.map(t=>t.id));this.stamp++;
  for(const [id,r] of this.records){
   if(ids.has(id))r.last=this.stamp;
   else if(r.loading){r.img.onload=r.img.onerror=null;r.img.removeAttribute('src');r.img.remove();this.records.delete(id);this.pending--}
  }
  if(this.records.size>64){for(const [id,r] of [...this.records].sort((a,b)=>a[1].last-b[1].last)){if(this.records.size<=48)break;if(!ids.has(id)){r.img.remove();this.records.delete(id)}}}
  this.pump();this.report();
 }
 report(){const n=this.wanted.length;this.onState(n>0&&this.wanted.every(t=>this.records.get(t.id)?.ready),n);}
 pump(){
  const gen=this.generation,name=this.name;
  for(const t of this.wanted){
   if(this.pending>=6)break;if(this.records.has(t.id))continue;
   const img=new Image();img.alt='';img.draggable=false;img.decoding='async';
   Object.assign(img.style,{left:t.x+'px',top:t.y+'px',width:t.w+'px',height:t.h+'px',visibility:'hidden'});
   const r={img,ready:false,loading:true,last:this.stamp};this.records.set(t.id,r);this.pending++;
   img.onload=()=>{if(gen!==this.generation||this.records.get(t.id)!==r)return;r.loading=false;r.ready=true;this.pending--;img.style.visibility='visible';this.pump();this.report()};
   img.onerror=()=>{if(gen!==this.generation||this.records.get(t.id)!==r)return;r.loading=false;this.pending--;img.remove();this.records.delete(t.id);this.onError(name)};
   this.layer.append(img);img.src='assets/archive-tiles/'+name+'/'+t.id+'.webp';
  }
 }
}

import {shots,patches,poseAt,lightAt} from './camera-rig.mjs';
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('artifact-canvas'),sections=[...document.querySelectorAll('main section')],panels=[...document.querySelectorAll('[data-panel]')],nav=[...document.querySelectorAll('.timeline [data-jump]')];
const info=['The whole object','Parchment surface','Leather through skin','Cross-lashed timber','Harag headpiece','Genuine Ge’ez hand','The whole object'];
const annotations=['','Shallow surface crease','Leather passes through skin','Cross-lashing at the joint','Interwoven ornament','Genuine Ge’ez ink',''];
const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile=()=>innerWidth<750;
let live=false,liveJourney=true,explore=false,archive=false,active=-1,progress=0,displayProgress=0,anchors=[],savedScroll=0,currentPatch='ornament',metadataReady=true;
let THREE,scene,camera,renderer,model,modelBounds,lightRig,materials={},texLoader,currentDetail=null,detailEpoch=0,requestedDetail='',detailUniforms=null;
let currentPose=null,orbitPose=null,desiredPose=null,archiveZoom=1,archiveX=0,archiveY=0,archiveNatural={w:1,h:1},pointerMap=new Map(),lastPinch=0;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));const smooth=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
const getAsset=name=>'assets/'+name;
const pad=(x,n=3)=>String(x).padStart(n,'0');
let lastFrame=0,drawn=false,dirty=true,lastLit=-1,inspectionLight=0;

function computeAnchors(){anchors=sections.map(el=>el.offsetTop);anchors[0]=0}
function measureProgress(){if(!anchors.length)computeAnchors();let scroll=window.scrollY,i=0;while(i<anchors.length-2&&scroll>=anchors[i+1])i++;return clamp(i+(scroll-anchors[i])/Math.max(1,anchors[i+1]-anchors[i]),0,6)}
function setStage(i){if(active===i)return;active=i;document.body.dataset.chapter=String(i);
 panels.forEach((p,j)=>{p.classList.toggle('active',j===i);p.setAttribute('aria-hidden',String(j!==i));p.inert=j!==i});
 nav.forEach((n,j)=>{n.classList.toggle('current',j===i);n.setAttribute('aria-current',j===i?'step':'false')});
 $('annotationText').textContent=annotations[i];
 if(live&&liveJourney&&!explore){updateDetail(detailNames[i]);upgradeFrame(i)}
}
function updateScroll(){if(explore)return;progress=measureProgress();dirty=true}
function jump(i){if(!anchors.length)computeAnchors();window.scrollTo({top:anchors[i],behavior:'instant'})}
document.querySelectorAll('[data-jump]').forEach(b=>b.addEventListener('click',()=>jump(Number(b.dataset.jump))));
document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();jump(0)});
window.addEventListener('scroll',updateScroll,{passive:true});
window.addEventListener('resize',()=>{computeAnchors();updateScroll();if(renderer)resize3D();dirty=true;if(archive)applyArchiveTransform()});
computeAnchors();updateScroll();displayProgress=progress;setStage(Math.round(progress));
function setFallback(message='Live 3D needs WebGL 2',detail='Open this exhibition in a GPU-enabled browser, or explore the original artwork directly.'){
 live=false;stage.classList.remove('live');document.body.classList.remove('camera-loading');document.body.classList.add('camera-unavailable');
 $('orbitMode').disabled=true;$('loadStatus').hidden=false;$('loadTitle').textContent=message;$('loadDetail').textContent=detail;$('modelMeter').hidden=true;
 $('explore').querySelector('span').textContent='Explore archival detail';if(explore&&!archive)switchMode(true)
}
function loop(now=performance.now()){
 requestAnimationFrame(loop);
 const dt=lastFrame?Math.min(.05,(now-lastFrame)/1000):1/60;lastFrame=now;
 if(explore){if(live&&!archive&&orbitPose)renderLive(orbitPose,dt,true);return}
 const desired=prefersReduced?Math.round(progress):progress;
 const prev=displayProgress;
 displayProgress=Math.abs(displayProgress-desired)<.0005?desired:mix(displayProgress,desired,1-Math.exp(-dt*11));
 const i=Math.round(displayProgress),dist=Math.abs(displayProgress-i);
 if(i!==active||Math.abs(prev-displayProgress)>.00005||dirty){
  setStage(i);panels[i].style.opacity=String(clamp((.43-dist)/.24,0,1));panels[i].style.pointerEvents=dist<.36?'auto':'none';
  $('annotation').classList.toggle('visible',dist<.08&&i>0&&i<6);
 }
 if(live&&(dirty||prev!==displayProgress||!drawn)){renderLive(poseAt(displayProgress),dt);dirty=false;drawn=true;}
}
function resize3D(){
 if(!renderer)return;let w=Math.max(2,stage.clientWidth),h=Math.max(2,stage.clientHeight);
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
function assetTexture(name,color=false,repeat=null){
 return new Promise((resolve,reject)=>texLoader.load(getAsset(name),tex=>{
  tex.flipY=false;tex.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(repeat){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(repeat[0],repeat[1])}
  tex.needsUpdate=true;resolve(tex)
 },undefined,reject));
}
function makeMat(opts){return new THREE.MeshStandardMaterial(opts)}
function installDetail(mat){
 detailUniforms={detailMap:{value:mat.map},detailRect:{value:new THREE.Vector4(0,0,1,1)},detailMix:{value:0}};
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,detailUniforms);
  shader.fragmentShader='uniform sampler2D detailMap;\nuniform vec4 detailRect;\nuniform float detailMix;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
   '#ifdef USE_MAP','vec4 baseColor = texture2D( map, vMapUv );',
   'vec2 duv=(vMapUv-detailRect.xy)/detailRect.zw;',
   'float edge=min(min(duv.x,duv.y),min(1.0-duv.x,1.0-duv.y));',
   'float blend=detailMix*smoothstep(0.001,0.035,edge);',
   'vec4 crop=texture2D(detailMap,clamp(duv,0.0,1.0));',
   'diffuseColor*=mix(baseColor,crop,blend);','#endif'
  ].join('\n'));
 };
 mat.customProgramCacheKey=()=> 'brana-detail-v1';
}
const detailNames=['','central','edge','','ornament','script-right',''];
let previewCache=new Map();
function previewTexture(name){if(!previewCache.has(name)){
 const promise=assetTexture('detail-preview/'+name+'.webp',true).catch(e=>{previewCache.delete(name);throw e});
 previewCache.set(name,promise);
 }return previewCache.get(name)}
function showPatch(tex,p,name,hd){
 if(currentDetail?.hd&&currentDetail.tex!==tex)currentDetail.tex.dispose();
 currentDetail={tex,name,hd};detailUniforms.detailMap.value=tex;detailUniforms.detailRect.value.set(p.rect[0],1-p.rect[1]-p.rect[3],p.rect[2],p.rect[3]);detailUniforms.detailMix.value=1;dirty=true;
}
async function updateDetail(name){
 if(!detailUniforms||!live||requestedDetail===name)return;
 requestedDetail=name;const epoch=++detailEpoch;
 if(!name){detailUniforms.detailMix.value=0;dirty=true;return}
 if(currentDetail?.name===name&&currentDetail.hd){detailUniforms.detailMix.value=1;dirty=true;return}
 const p=patches.find(p=>p.name===name);if(!p)return;
 detailUniforms.detailMix.value=0;dirty=true;
 try{const tex=await previewTexture(name);if(epoch===detailEpoch)showPatch(tex,p,name,false)}catch(e){console.warn('Preview detail unavailable',name)}
 await new Promise(r=>setTimeout(r,550));
 if(epoch!==detailEpoch||navigator.connection?.saveData)return;
 try{const tex=await assetTexture(p.file,true);if(epoch!==detailEpoch){tex.dispose();return}showPatch(tex,p,name,true)}catch(e){console.warn('Optional source detail unavailable',name)}
}
function prefetchDetail(i){const next=detailNames[i+1];if(next&&!navigator.connection?.saveData)previewTexture(next).catch(()=>{});}
function copyPose(p){return {pos:p.pos.slice(),target:p.target.slice(),fov:p.fov,roll:p.roll||0}}
function applyPose(p){
 let pos=p.pos.slice(),target=p.target.slice(),fov=p.fov;
 const portrait=mobile()&&camera.aspect<.95&&!explore;
 if(portrait){
  // The desktop path deliberately frames the folio off-centre beside its
  // captions. On a tall screen, fit the physical model inside the upper
  // optical field and keep the bottom available for the narrative.
  const q=clamp(displayProgress,0,6),edge=smooth(clamp(1-Math.min(q,6-q)/.85,0,1));
  if(edge>0&&modelBounds){
   const c=modelBounds.getCenter(new THREE.Vector3()),size=modelBounds.getSize(new THREE.Vector3());
   const distance=Math.max(.42,Math.hypot(...p.pos.map((v,i)=>v-p.target[i])));
   const wideTarget=[c.x,c.y,c.z],widePos=[c.x+.018,c.y-.018,c.z+distance];
   target=target.map((v,i)=>mix(v,wideTarget[i],edge));pos=pos.map((v,i)=>mix(v,widePos[i],edge));
   const fit=THREE.MathUtils.radToDeg(2*Math.atan(Math.max(size.x/(camera.aspect*.88),size.y/.48)/(2*distance)));
   fov=mix(Math.min(57,p.fov+7),Math.min(108,fit),edge);
  }else fov=Math.min(57,p.fov+7);
 }
 camera.position.fromArray(pos);camera.up.set(0,1,0);camera.lookAt(...target);if(p.roll)camera.rotateZ(p.roll);
 camera.fov=fov;
 if(portrait){const w=Math.max(2,stage.clientWidth),h=Math.max(2,stage.clientHeight);camera.setViewOffset(w,h,0,h*.15,w,h)}
 else if(camera.view?.enabled)camera.clearViewOffset();
 else camera.updateProjectionMatrix();
}
function renderLive(dst,dt=1/60,orbit=false){
 if(!renderer||!live||!dst)return;
 if(!currentPose)currentPose=copyPose(dst);
 const e=orbit?1-Math.exp(-dt*13):1;
 currentPose.pos=currentPose.pos.map((v,j)=>mix(v,dst.pos[j],e));currentPose.target=currentPose.target.map((v,j)=>mix(v,dst.target[j],e));currentPose.fov=mix(currentPose.fov,dst.fov,e);currentPose.roll=mix(currentPose.roll||0,dst.roll||0,e);
 if(lightRig&&(lastLit!==displayProgress||orbit)){
  const k=lightAt(displayProgress),{key,fill,rim}=lightRig;
  key.position.set(k.x+(orbit?inspectionLight*.56:0),k.y,k.z);key.intensity=k.key;fill.intensity=k.fill;rim.intensity=k.rim;lastLit=displayProgress;
 }
 applyPose(currentPose);renderer.render(scene,camera);
}
async function modelBytes(name,progress=false){
 const r=await fetch(getAsset(name));if(!r.ok)throw Error('Model download '+r.status);
 const total=Number(r.headers.get('content-length')),reader=r.body?.getReader();
 if(!reader)return r.arrayBuffer();
 let n=0,chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);n+=value.byteLength;
  if(progress&&total>0){$('modelMeter').max=total;$('modelMeter').value=Math.min(n,total);$('loadDetail').textContent=Math.round(Math.min(1,n/total)*100)+'% of the 3D model downloaded';}
 }
 return new Blob(chunks).arrayBuffer();
}
async function unzip(buf){if(new Uint8Array(buf)[0]===31&&new Uint8Array(buf)[1]===139)return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return buf}
async function loadCompressedModel(loader,decoder,optimised){
 const gltf=new loader.GLTFLoader();gltf.setMeshoptDecoder(decoder.MeshoptDecoder);
 if(typeof DecompressionStream!=='undefined'){
  try{return await gltf.parseAsync(await unzip(await optimised),'assets/')}catch(e){console.warn('Optimized model fallback',e)}
  try{return await gltf.parseAsync(await unzip(await modelBytes('brana-refined-ends.glb.gz',true)),'assets/')}catch(e){console.warn('Gzip model fallback',e)}
 }
 return gltf.loadAsync(getAsset('brana-refined-ends.glb'));
}
function first(name,color=false,repeat=null){const webp=name.replace(/\.[^.]+$/,'.webp');return assetTexture('first/'+webp,color,repeat).catch(()=>assetTexture('lod/'+webp,color,repeat));}
const mapSpecs=[
 ['parchment','map','parchment.webp',true],['wood','map','wood.jpg',true,[1,1]],['leather','map','leather.jpg',true,[1,1]],['wood_end','map','wood-end-grain.jpg',true],
 ['parchment','normalMap','fiber-normal.jpg',false,[4,4]],['wood','normalMap','wood-normal.jpg',false,[1,1]],['wood_end','normalMap','wood-end-normal.jpg',false],['leather','normalMap','leather-normal.jpg',false,[1,1]],
 ['wood','roughnessMap','wood-rough.jpg',false,[1,1]],['wood_end','roughnessMap','wood-end-rough.jpg',false],['leather','roughnessMap','leather-rough.jpg',false,[1,1]]
];
const requestedHD=new Set(),queue=[];let upgrading=0;
function upgrade(name){const spec=mapSpecs.find(x=>x[2]===name);if(!spec||requestedHD.has(name)||navigator.connection?.saveData)return;requestedHD.add(name);queue.push(spec);pumpUpgrades();}
function pumpUpgrades(){while(live&&upgrading<2&&queue.length){upgrading++;const [m,k,n,c,r]=queue.shift();
 assetTexture(n,c,r).then(tex=>{const old=materials[m][k];materials[m][k]=tex;materials[m].needsUpdate=true;
 if(m==='parchment'&&k==='map'&&detailUniforms.detailMap.value===old)detailUniforms.detailMap.value=tex;
 if(old&&detailUniforms.detailMap.value!==old)old.dispose();dirty=true;
 }).catch(e=>console.warn('Optional high resolution surface unavailable',n)).finally(()=>{upgrading--;pumpUpgrades()});
}}
function upgradeFrame(i){if(i===1)upgrade('fiber-normal.jpg');if(i===2||i===3){['wood.jpg','wood-normal.jpg','wood-end-grain.jpg','wood-end-normal.jpg','leather.jpg','leather-normal.jpg','wood-rough.jpg','leather-rough.jpg','wood-end-rough.jpg'].forEach(upgrade)}if(i===4||i===5)upgrade('parchment.webp');prefetchDetail(i)}
function idleUpgrade(){const f=()=>{['parchment.webp','wood.jpg','leather.jpg','wood-end-grain.jpg'].forEach(upgrade);prefetchDetail(active)};if('requestIdleCallback' in window)requestIdleCallback(f,{timeout:1800});else setTimeout(f,1200)}
async function init3D(){
 let phase='renderer';
 try{
  const [t,loader,decoder]=await Promise.all([import('three'),import('three/addons/loaders/GLTFLoader.js'),import('./assets/three/meshopt_decoder.mjs')]);THREE=t;
  renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  if(renderer.capabilities.maxTextureSize<4096)throw Error('Texture dimensions unsupported');
  renderer.setClearColor(0x000000,0);renderer.setPixelRatio(Math.min(devicePixelRatio||1,matchMedia('(max-width:800px)').matches?1.4:1.8));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(39,1,.001,5);resize3D();
  const hemi=new THREE.HemisphereLight(0xffe9cd,0x6a5442,1.75);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xffe4c4,2.05);key.position.set(-.36,.30,.46);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-.27;key.shadow.camera.right=.27;key.shadow.camera.top=.28;key.shadow.camera.bottom=-.28;key.shadow.camera.near=.02;key.shadow.camera.far=1.4;key.shadow.normalBias=.00022;key.shadow.bias=-.00004;scene.add(key,key.target);
  const fill=new THREE.DirectionalLight(0xe6eeff,.68);fill.position.set(.33,-.24,.45);scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffd8a1,.8);rim.position.set(.17,.28,-.2);scene.add(rim);lightRig={key,fill,rim};
  phase='assets';
  texLoader=new THREE.TextureLoader();
  
  const optimised=typeof DecompressionStream!=='undefined'?modelBytes('brana-meshopt.glb.gz',true):null;if(optimised)optimised.catch(()=>{});
  const [gltf,parch,fiber,wood,woodNormal,woodRough,leather,leatherNormal,leatherRough,woodEnd,woodEndNormal,woodEndRough]=await Promise.all([
   loadCompressedModel(loader,decoder,optimised),first('parchment.webp',true),first('fiber-normal.jpg',false,[4,4]),first('wood.jpg',true,[1,1]),first('wood-normal.jpg',false,[1,1]),first('wood-rough.jpg',false,[1,1]),first('leather.jpg',true,[1,1]),first('leather-normal.jpg',false,[1,1]),first('leather-rough.jpg',false,[1,1]),first('wood-end-grain.jpg',true),first('wood-end-normal.jpg'),first('wood-end-rough.jpg')
  ]);
  materials.parchment=makeMat({color:0xffffff,map:parch,normalMap:fiber,normalScale:new THREE.Vector2(.21,.21),roughness:.82,metalness:0,side:THREE.DoubleSide});installDetail(materials.parchment);
  materials.edge=makeMat({color:0x89633a,roughness:.9,side:THREE.DoubleSide});
  materials.wood=makeMat({color:0xffffff,map:wood,normalMap:woodNormal,normalScale:new THREE.Vector2(.85,.85),roughnessMap:woodRough,roughness:1,side:THREE.DoubleSide});
  materials.wood_end=makeMat({color:0xffffff,map:woodEnd,normalMap:woodEndNormal,normalScale:new THREE.Vector2(.70,.70),roughnessMap:woodEndRough,roughness:1,side:THREE.DoubleSide});
  materials.leather=makeMat({color:0xffffff,map:leather,normalMap:leatherNormal,normalScale:new THREE.Vector2(.48,.48),roughnessMap:leatherRough,roughness:1,side:THREE.DoubleSide});
  model=gltf.scene;model.rotation.x=Math.PI/2;model.traverse(o=>{if(o.isMesh){let all=Array.isArray(o.material)?o.material:[o.material];let repl=all.map(m=>materials[m.name.replace(/^web_/,'')]||m);o.material=Array.isArray(o.material)?repl:repl[0];o.castShadow=true;o.receiveShadow=true}});
  scene.add(model);model.updateMatrixWorld(true);modelBounds=new THREE.Box3().setFromObject(model);
  $('loadTitle').textContent='Revealing the artifact';$('loadDetail').textContent='Applying the first material layers…';
  live=true;currentPose=poseAt(displayProgress);renderLive(currentPose);drawn=true;dirty=true;
  stage.classList.toggle('live',!explore||!archive);document.body.classList.remove('camera-loading','camera-unavailable');$('loadStatus').hidden=true;$('orbitMode').disabled=false;upgradeFrame(active);updateDetail(detailNames[active]);idleUpgrade();
  $('artifact-canvas').addEventListener('webglcontextlost',e=>{e.preventDefault();setFallback()});
  document.documentElement.dataset.renderer='webgl-live';
  if(explore&&!archive){stage.classList.add('live')}

 }catch(e){console.warn('3D initialization failed:',e);if(renderer){renderer.dispose();renderer=null}document.documentElement.dataset.renderer=phase==='assets'?'asset-unavailable':'webgl-unavailable';if(phase==='assets')setFallback('The live model could not load','Try reloading, or inspect the genuine archival artwork below.');else setFallback()}
}
function initOrbit(index=0){if(shots.length){orbitPose=copyPose(shots[index]);}}
function openExplore(useArchive=false,patch='ornament'){
 if(explore)return;explore=true;$('loadStatus').classList.add('inspecting');savedScroll=window.scrollY;document.body.classList.add('explore');$('orbitControls').hidden=false;
 $('explore').disabled=true;initOrbit(Math.max(0,active));if(live)resize3D()
 switchMode(useArchive||!live,patch);$('exitExplore').focus({preventScroll:true});
}
function closeExplore(){
 if(!explore)return;explore=false;inspectionLight=0;$('lightAngle').value=0;lastLit=-1;$('loadStatus').classList.remove('inspecting');archive=false;stage.classList.remove('archive-mode');stage.classList.toggle('live',liveJourney&&live);$('archivePane').hidden=true;$('archivePicker').hidden=true;$('orbitControls').hidden=true;document.body.classList.remove('explore');$('explore').disabled=false;
 window.scrollTo({top:savedScroll,behavior:'instant'});active=-1;updateScroll();displayProgress=progress;setStage(Math.round(progress));if(renderer)resize3D();dirty=true;$('explore').focus({preventScroll:true});
}
function switchMode(toArchive,patch=currentPatch){
 if(!live)toArchive=true;archive=toArchive;stage.classList.toggle('archive-mode',archive);stage.classList.toggle('live',!archive&&live);$('archivePane').hidden=!archive;$('archivePicker').hidden=!archive;
 $('archiveMode').classList.toggle('selected',archive);$('orbitMode').classList.toggle('selected',!archive);$('archiveMode').setAttribute('aria-pressed',String(archive));$('orbitMode').setAttribute('aria-pressed',String(!archive));$('focusControls').hidden=archive;$('lightControl').hidden=archive;$('nativePixels').hidden=!archive;
 $('orbitHint').textContent=archive?'Original archival artwork at high resolution. Drag to pan and use + / − to zoom.':'Drag to rotate. Scroll or use the zoom controls to move closer. Shift-drag to pan.';
 if(archive)setArchiveImage(patch);else if(!orbitPose)initOrbit(0);
}
let archiveEpoch=0,archiveFull=false;
async function setArchiveImage(name){
 const p=patches.find(p=>p.name===name);if(!p)return;
 const epoch=++archiveEpoch;currentPatch=name;archiveZoom=1;archiveX=archiveY=0;archiveFull=false;
 document.querySelectorAll('[data-patch]').forEach(btn=>btn.classList.toggle('selected',btn.dataset.patch===name));
 const im=$('archiveImage'),msg=$('archiveMessage');$('archiveSource').hidden=true;msg.hidden=false;msg.textContent='Revealing the manuscript detail…';$('nativePixels').disabled=true;
 const load=src=>new Promise((resolve,reject)=>{const next=new Image();next.onload=()=>resolve(next);next.onerror=reject;next.src=src;});
 const paint=(next,full)=>{if(epoch!==archiveEpoch)return;archiveFull=full;im.src=next.src;archiveNatural={w:next.naturalWidth,h:next.naturalHeight};msg.hidden=true;$('nativePixels').disabled=!full;applyArchiveTransform()};
 try{paint(await load(getAsset('detail-preview/'+p.file)),false)}catch{}
 try{paint(await load(getAsset(p.file)),true)}catch{if(epoch===archiveEpoch&&!archiveFull){msg.hidden=false;msg.textContent='Full-resolution scan unavailable. View the original in the Walters Art Museum catalogue.';$('archiveSource').hidden=false}}
}
function applyArchiveTransform(){
 const pane=$('archivePane'),im=$('archiveImage');if(!pane.clientWidth)return;
 const fit=Math.min(pane.clientWidth/archiveNatural.w,pane.clientHeight/archiveNatural.h),scale=fit*archiveZoom,w=archiveNatural.w*scale,h=archiveNatural.h*scale;
 archiveX=clamp(archiveX,-Math.max(0,(w-pane.clientWidth)/2),Math.max(0,(w-pane.clientWidth)/2));
 archiveY=clamp(archiveY,-Math.max(0,(h-pane.clientHeight)/2),Math.max(0,(h-pane.clientHeight)/2));
 im.style.width=w+'px';im.style.height=h+'px';im.style.transform='translate(calc(-50% + '+archiveX+'px), calc(-50% + '+archiveY+'px))';
 $('archiveScale').textContent=Math.round(scale*100)+(archiveFull?'% SOURCE PIXELS':'% PREVIEW PIXELS');
}
function orbitZoom(factor){
 if(archive){archiveZoom=clamp(archiveZoom/factor,1,Math.max(10,1/Math.min($('archivePane').clientWidth/archiveNatural.w,$('archivePane').clientHeight/archiveNatural.h)));applyArchiveTransform();return}
 if(!live||!orbitPose)return;
 const offset=orbitPose.pos.map((v,i)=>v-orbitPose.target[i]),length=Math.hypot(...offset),newLength=clamp(length*factor,.035,1.4);orbitPose.pos=offset.map((v,i)=>orbitPose.target[i]+v*newLength/length);
 if(newLength<.21){const [x,y]=orbitPose.target;let name=y>.035?'ornament':x<-.025?'script-left':x>.035?'script-right':'central';updateDetail(name)}else updateDetail('');
}
function moveOrbit(dx,dy,pan){
 if(!live||!orbitPose)return;
 const pos=new THREE.Vector3(...orbitPose.pos),target=new THREE.Vector3(...orbitPose.target),off=pos.clone().sub(target);
 if(pan){let right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),off).normalize(),up=new THREE.Vector3().crossVectors(off,right).normalize(),rate=off.length()*0.0015;let delta=right.multiplyScalar(-dx*rate).add(up.multiplyScalar(dy*rate));pos.add(delta);target.add(delta);orbitPose.target=target.toArray()}
 else {const spherical=new THREE.Spherical().setFromVector3(off);spherical.theta-=dx*.006;spherical.phi=clamp(spherical.phi+dy*.006,.10,Math.PI-.10);pos.copy(target).add(new THREE.Vector3().setFromSpherical(spherical))}
 orbitPose.pos=pos.toArray();
}
function attachDrag(el,isArchive){
 el.addEventListener('pointerdown',e=>{if(!explore||archive!==isArchive)return;e.preventDefault();el.setPointerCapture(e.pointerId);pointerMap.set(e.pointerId,{x:e.clientX,y:e.clientY});lastPinch=0});
 el.addEventListener('pointermove',e=>{if(!pointerMap.has(e.pointerId)||archive!==isArchive)return;const last=pointerMap.get(e.pointerId);pointerMap.set(e.pointerId,{x:e.clientX,y:e.clientY});const points=[...pointerMap.values()];if(points.length===2){const d=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);if(lastPinch>0)orbitZoom(lastPinch/d);lastPinch=d;return}
 const dx=e.clientX-last.x,dy=e.clientY-last.y;if(isArchive){archiveX+=dx;archiveY+=dy;applyArchiveTransform()}else moveOrbit(dx,dy,e.shiftKey||e.buttons===2)});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,e=>{pointerMap.delete(e.pointerId);lastPinch=0});
 el.addEventListener('wheel',e=>{if(!explore||archive!==isArchive)return;e.preventDefault();orbitZoom(Math.exp(clamp(e.deltaY,-160,160)*.002))},{passive:false});
 el.addEventListener('contextmenu',e=>{if(explore)e.preventDefault()});
}
attachDrag(canvas,false);attachDrag($('archivePane'),true);
$('inspectWhileLoading').addEventListener('click',()=>openExplore(true));$('explore').addEventListener('click',()=>openExplore());$('exploreEnd').addEventListener('click',()=>openExplore());$('inspectScript').addEventListener('click',()=>openExplore(true,'script-left'));$('exitExplore').addEventListener('click',closeExplore);
$('lightAngle').addEventListener('input',e=>{inspectionLight=Number(e.target.value)/100;lastLit=-1;dirty=true});$('orbitMode').addEventListener('click',()=>switchMode(false));$('archiveMode').addEventListener('click',()=>switchMode(true));
$('nativePixels').addEventListener('click',()=>{const pane=$('archivePane');archiveZoom=1/Math.min(pane.clientWidth/archiveNatural.w,pane.clientHeight/archiveNatural.h);archiveX=archiveY=0;applyArchiveTransform()});
$('zoomIn').addEventListener('click',()=>orbitZoom(.77));$('zoomOut').addEventListener('click',()=>orbitZoom(1.3));$('resetView').addEventListener('click',()=>{if(archive){archiveZoom=1;archiveX=archiveY=0;applyArchiveTransform()}else{orbitPose=copyPose(shots[0]);updateDetail('')}});
document.querySelectorAll('[data-focus]').forEach(btn=>btn.addEventListener('click',()=>{let idx=Number(btn.dataset.focus);if(!shots.length)return;orbitPose=copyPose(shots[idx]);updateDetail(['','central','edge','','ornament','script-left'][idx])}));
document.querySelectorAll('[data-patch]').forEach(btn=>btn.addEventListener('click',()=>setArchiveImage(btn.dataset.patch)));
window.addEventListener('keydown',e=>{if(!explore)return;if(e.key==='Escape'){closeExplore();return}if(e.target instanceof HTMLButtonElement&&['Enter',' '].includes(e.key))return;if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();if(e.key==='+'||e.key==='=')orbitZoom(.77);else if(e.key==='-')orbitZoom(1.3);else{const dx=e.key==='ArrowLeft'?25:e.key==='ArrowRight'?-25:0,dy=e.key==='ArrowUp'?25:e.key==='ArrowDown'?-25:0;if(archive){archiveX+=dx;archiveY+=dy;applyArchiveTransform()}else moveOrbit(dx,dy,false)}}});


for(const id of ['creditsButton'])$(id).addEventListener('click',()=>{$('credits').showModal()});
$('closeCredits').addEventListener('click',()=>$('credits').close());
$('credits').addEventListener('click',e=>{if(e.target===$('credits'))$('credits').close()});
requestAnimationFrame(loop);init3D();

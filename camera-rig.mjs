// Seven art-directed stops; all in-between camera poses are now calculated in JavaScript.
export const shots = [
  {
    "id": "reveal",
    "pos": [
      0.01,
      -0.018,
      0.64
    ],
    "target": [
      -0.135,
      0,
      0
    ],
    "fov": 41,
    "roll": 0,
    "focus": 0.67
  },
  {
    "id": "skin",
    "pos": [
      -0.115,
      -0.092,
      0.18
    ],
    "target": [
      -0.04,
      -0.02,
      0
    ],
    "fov": 39,
    "roll": -0.018,
    "focus": 0.206
  },
  {
    "id": "lacing",
    "pos": [
      -0.22,
      0.035,
      0.112
    ],
    "target": [
      -0.126,
      0.025,
      -0.002
    ],
    "fov": 37,
    "roll": -0.035,
    "focus": 0.147
  },
  {
    "id": "joinery",
    "pos": [
      -0.212,
      0.207,
      0.12
    ],
    "target": [
      -0.157,
      0.169,
      -0.006
    ],
    "fov": 35,
    "roll": -0.028,
    "focus": 0.141
  },
  {
    "id": "harag",
    "pos": [
      -0.018,
      0.044,
      0.205
    ],
    "target": [
      0.028,
      0.075,
      0
    ],
    "fov": 38,
    "roll": 0.012,
    "focus": 0.213
  },
  {
    "id": "script",
    "pos": [
      0.022,
      -0.048,
      0.112
    ],
    "target": [
      0.028,
      -0.042,
      0
    ],
    "fov": 32,
    "roll": 0.004,
    "focus": 0.112
  },
  {
    "id": "return",
    "pos": [
      0.045,
      -0.028,
      0.655
    ],
    "target": [
      0.015,
      0,
      0
    ],
    "fov": 41,
    "roll": 0,
    "focus": 0.654
  }
];
export const patches = [{"name": "ornament", "file": "ornament.webp", "rect": [0.22307202039515614, 0.5064904689509999, 0.5162523900573613, 0.4642731844228745]}, {"name": "script-left", "file": "script-left.webp", "rect": [0.06118546845124283, 0.14863758624722256, 0.5124282982791587, 0.47012045374809963]}, {"name": "script-right", "file": "script-right.webp", "rect": [0.4270235818992989, 0.14863758624722256, 0.5124282982791587, 0.47012045374809963]}, {"name": "central", "file": "central.webp", "rect": [0.24219247928616955, 0.2632440650216349, 0.5162523900573613, 0.4736288153432347]}, {"name": "edge", "file": "edge.webp", "rect": [0.5863607393244105, 0.18722956379370836, 0.41363926067558954, 0.45023973804233425]}, {"name": "lower", "file": "lower.webp", "rect": [0.2676864244741874, 0.0, 0.5162523900573613, 0.47374576072973923]}];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>t*t*(3-2*t);
export function poseAt(p){
 const at=clamp(p,0,shots.length-1),i=Math.min(shots.length-2,Math.floor(at)),t=smooth(at-i),a=shots[i],b=shots[i+1];
 return {pos:a.pos.map((v,j)=>mix(v,b.pos[j],t)+(j===2?[0,.018,.026,.026,.018,0][i]*Math.sin(Math.PI*t):0)),target:a.target.map((v,j)=>mix(v,b.target[j],t)),fov:mix(a.fov,b.fov,t),roll:mix(a.roll||0,b.roll||0,t)};
}
// Light levels are artistic, not historical claims. Keep original opening illumination.
const lightStops=[
 {key:2.05,fill:.68,rim:.8,x:-.36,y:.30,z:.46},
 {key:2.12,fill:.55,rim:.82,x:-.47,y:.21,z:.3},
 {key:2.08,fill:.56,rim:.9,x:-.44,y:.34,z:.38},
 {key:2.06,fill:.62,rim:.92,x:-.35,y:.40,z:.40},
 {key:2.10,fill:.73,rim:.72,x:-.30,y:.32,z:.48},
 {key:2.08,fill:.76,rim:.68,x:-.24,y:.23,z:.52},
 {key:2.05,fill:.68,rim:.8,x:-.36,y:.30,z:.46}
];
export function lightAt(p){
 const at=clamp(p,0,6),i=Math.min(5,Math.floor(at)),t=smooth(at-i);
 return Object.fromEntries(Object.keys(lightStops[0]).map(k=>[k,mix(lightStops[i][k],lightStops[i+1][k],t)]));
}

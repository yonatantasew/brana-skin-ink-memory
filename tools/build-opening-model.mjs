/* Run with @gltf-transform/core, extensions, functions and meshoptimizer installed.
 * Preserve original geometry; opening model is a wide-view-only mesh derived from it. */
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,meshopt} from '@gltf-transform/functions';
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const input=process.argv[2]||'assets/brana-refined-ends.glb',output=process.argv[3]||'assets/brana-opening.glb.gz';
const doc=await io.read(input);
const stats=d=>({nodes:d.getRoot().listNodes().filter(n=>n.getMesh()).length,vertices:d.getRoot().listMeshes().flatMap(x=>x.listPrimitives()).reduce((s,p)=>s+p.getAttribute('POSITION').getCount(),0),indices:d.getRoot().listMeshes().flatMap(x=>x.listPrimitives()).reduce((s,p)=>s+p.getIndices().getCount(),0),materials:d.getRoot().listMaterials().map(x=>x.getName()).sort()});
const original=stats(doc);
await doc.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.04,error:.012,lockBorder:false}),meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:16,quantizeNormal:12,quantizeTexcoord:14}));
const glb=await io.writeBinary(doc),opening=stats(await io.readBinary(glb));
if(original.nodes!==opening.nodes||JSON.stringify(original.materials)!==JSON.stringify(opening.materials))throw Error('Opening LOD lost parts or materials');
const gz=gzipSync(glb,{level:9});fs.writeFileSync(output,gz);console.log({original,opening,bytes:gz.length});

import { buildVehicleModel } from './model-workshop.mjs'
import { modelUnitMetadata, refreshModelUnits } from './model-unit-export.mjs'
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {modelThumbnail} from './model-thumbnail.mjs';
import {writeScienceFlightPortrait} from './science-flight-portrait.mjs';
import sharp from 'sharp';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'public','models');await mkdir(out,{recursive:true});
const args=process.argv.slice(2),requestedIds=new Set();
const unitsOnly=args[0]==='--units-only';
if(unitsOnly)args.shift();
for(let i=0;i<args.length;i+=2){
 if(args[i]!=='--vehicle' || !args[i+1] || !/^[a-z0-9-]+$/.test(args[i+1]))
   throw Error('Usage: node scripts/export-models.mjs [--units-only] [--vehicle <id> ...]');
 requestedIds.add(args[i+1]);
}
// The exporter only needs Blob -> ArrayBuffer here; no images or browser API.
globalThis.FileReader=class{result=null;onloadend=null;onerror=null;readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.({target:this});}).catch(e=>this.onerror?.(e));}readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result=`data:${blob.type};base64,${Buffer.from(b).toString('base64')}`;this.onloadend?.({target:this});});}};
{
 const vehicles=JSON.parse(await readFile(path.join(root,'research','vehicles.json'),'utf8')).filter(v=>v.model);
 const batch=requestedIds.size?vehicles.filter(v=>requestedIds.has(v.id)):vehicles;
 if(!batch.length || (requestedIds.size && batch.length!==requestedIds.size))throw Error('No matching vehicle model for one or more requested IDs');
 const indexPath=path.join(out,'index.json');
 const previous=requestedIds.size?JSON.parse(await readFile(indexPath,'utf8')):null;
 const otherIds=list=>list.filter(row=>!requestedIds.has(row.id)).map(row=>row.id);
 if(previous && JSON.stringify(otherIds(previous.models))!==JSON.stringify(otherIds(vehicles)))
   throw Error('The model catalogue changed. Run a full export to rebuild its index.');
 if(unitsOnly){
  await refreshModelUnits(out,batch);
 } else {
 const exporter=new GLTFExporter(),index=[];
 for(const v of batch){const built=buildVehicleModel(v,new THREE.Plane(new THREE.Vector3(-1,0,0),0));
  const coordinates=modelUnitMetadata(v);
  built.root.name=v.name;built.root.userData={vehicleId:v.id,classification:'PARAMETRIC EDUCATIONAL SCHEMATIC; NOT ENGINEERING CAD',units:coordinates.units,physicalScaleKnown:false,disclaimer:v.model.disclaimer,provenance:[...v.sources,...(v.model.review?.sources||[])],modelMetadata:v.model,coordinateScale:coordinates.coordinateScale};
  for(const m of built.meshes){const pos=m.geometry.getAttribute('position');for(let i=0;i<pos.count;i++){if(!Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)))throw Error(`${v.id}: non-finite mesh geometry`);}if(!Number.isFinite(m.position.lengthSq()))throw Error(`${v.id}: non-finite placement`);}
  const result=await exporter.parseAsync(built.root,{binary:true,onlyVisible:false});if(!(result instanceof ArrayBuffer))throw Error('Expected GLB');
  const bytes=Buffer.from(result);if(bytes.readUInt32LE(0)!==0x46546c67)throw Error('Invalid GLB magic');
  await writeFile(path.join(out,`${v.id}.glb`),bytes);
  await writeFile(path.join(out,`${v.id}.json`),JSON.stringify({vehicleId:v.id,name:v.name,classification:'研究示意模型，非制造CAD',physicalScaleKnown:false,review:v.model.review,parts:v.model.parts,...coordinates},null,2));
  const previewPath=path.join(out,`${v.id}.webp`);
  if(!await writeScienceFlightPortrait(built,v.id,previewPath))
    await sharp(Buffer.from(modelThumbnail(built,v)),{density:144}).resize(800,640).webp({quality:88}).toFile(previewPath);
  index.push({id:v.id,name:v.name,kind:v.model.kind,file:`/models/${v.id}.glb`,preview:`/models/${v.id}.webp`,record:`/models/${v.id}.json`,bytes:bytes.length,groups:built.parts.map(p=>p.id),sources:v.sources,classification:'研究示意模型，非制造CAD'});
  built.meshes.forEach(m=>m.geometry.dispose());built.materials.forEach(m=>m.dispose());
 }
 const byId=new Map([...(previous?.models||[]),...index].map(model=>[model.id,model]));
 const models=vehicles.map(v=>byId.get(v.id));
 await writeFile(indexPath,JSON.stringify({generatedOn:new Date().toISOString().slice(0,10),count:models.length,models},null,2));
 console.log(`Exported and checked ${index.length} GLB files (${(index.reduce((s,m)=>s+m.bytes,0)/1024/1024).toFixed(1)} MiB).`);
 }
}

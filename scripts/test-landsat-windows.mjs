import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fromArrayBuffer} from 'geotiff';

const base=new URL('../public/data/landsat7-delta/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('provenance.json',base),'utf8'));
const metadata=await readFile(new URL('MTL.json',base));
const mtl=JSON.parse(metadata).LANDSAT_METADATA_FILE;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(mtl.PRODUCT_CONTENTS.LANDSAT_PRODUCT_ID,manifest.product);
assert.equal(Number(mtl.IMAGE_ATTRIBUTES.CLOUD_COVER),manifest.sceneCloudCover);
assert.equal(mtl.IMAGE_ATTRIBUTES.SCENE_CENTER_TIME,manifest.time);
assert.equal(digest(metadata),manifest.sourceFiles.find(f=>f.key==='mtl.json').sha256);
assert.deepEqual(manifest.bands,['SR_B3','SR_B2','SR_B1','QA_PIXEL','QA_RADSAT']);
assert.equal(manifest.crs,'EPSG:32649');
assert.deepEqual(manifest.windows.map(w=>w.id),['east','center']);
// Independent Rasterio reads of the source bands at the centre of each window.
const references={
  east:{sample:[8478,9005,8447,5440,0],fill:58716,origin:[829485,2525715,0]},
  center:{sample:[9765,10679,9479,5440,0],fill:40,origin:[743985,2525715,0]}
};
for(const window of manifest.windows){
  const file=await readFile(new URL(window.file,base));
  assert.equal(digest(file),window.sha256);assert.equal(file.byteLength,window.bytes);
  const tiff=await fromArrayBuffer(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  const image=await tiff.getImage();
  assert.equal(image.getWidth(),384);assert.equal(image.getHeight(),384);assert.equal(image.getSamplesPerPixel(),5);
  assert.equal(image.getGeoKeys().ProjectedCSTypeGeoKey,32649);
  assert.deepEqual(image.getResolution(),[30,-30,0]);
  const expected=references[window.id];assert.deepEqual(image.getOrigin(),expected.origin);
  const values=await image.readRasters({interleave:true});
  assert.ok(values instanceof Uint16Array);assert.equal(values.length,window.pixels*5);
  const middle=(192*window.width+192)*5;
  assert.deepEqual(Array.from(values.slice(middle,middle+5)),expected.sample);
  const tally={fill:0,water:0,cloud:0,dropped:0};
  for(let i=0;i<values.length;i+=5){
    const qa=values[i+3],fill=(qa&1)!==0;
    if(fill){tally.fill++;assert.equal(values[i],0);}
    if(!fill&&(qa&128))tally.water++;
    if(!fill&&(qa&8))tally.cloud++;
    if(values[i+4]&512)tally.dropped++;
  }
  for(const [key,count] of Object.entries(tally))assert.equal(count,window[key],window.id+' '+key);
  assert.equal(tally.fill,expected.fill);
}
console.log('PASS Landsat: both raw GeoTIFF windows, 294912 pixels, original projection, band order, QA fields and SHA-256.');

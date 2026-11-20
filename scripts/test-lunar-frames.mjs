import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fromArrayBuffer} from 'geotiff';

const base=new URL('../public/data/lunar-frames/',import.meta.url);
const read=name=>readFile(new URL(name,base));
const digest=b=>createHash('sha256').update(b).digest('hex');
const [manifest,kernel,coordinates]=await Promise.all(['report.json','moon_de440_250416.tf','reflectors.csv'].map(read));
const report=JSON.parse(manifest);
assert.equal(digest(kernel),report.kernelSha256);
assert.equal(digest(coordinates),report.coordinatesSha256);
const rows=coordinates.toString().trim().split(/\r?\n/).slice(1).map(line=>line.split(','));
assert.equal(rows.length,5);
assert.equal(report.sites.length,rows.length);
const radians=Math.PI/180;
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} differs from ${b}`);
const angles=/TKFRAME_31009_ANGLES\s*=\s*\(\s*([^)]*)\)/.exec(kernel)[1].trim().split(/\s+/).map(n=>Number(n)*radians/3600);
assert.match(kernel.toString(),/TKFRAME_31009_AXES\s*=\s*\(\s*3,\s*2,\s*1\s*\)/);
// Use the elementary rotations, independently of CSPICE, against both published columns.
function toMapAxes([x,y,z]){
  const [a,b,c]=angles;
  const x1=Math.cos(a)*x-Math.sin(a)*y,y1=Math.sin(a)*x+Math.cos(a)*y;
  const x2=Math.cos(b)*x1+Math.sin(b)*z,z2=-Math.sin(b)*x1+Math.cos(b)*z;
  return [x2,Math.cos(c)*y1-Math.sin(c)*z2,Math.sin(c)*y1+Math.cos(c)*z2];
}
const reference={apollo11:[830.65,-3855,0,1461],apollo14:[843.22,-2126,1,1127],apollo15:[824.32,-3844,1,1681],lunokhod2:[673.62,-5517,0,833],lunokhod1:[872.10,-4951,0,456]};
const numberFrom=(label,key)=>Number(new RegExp('^\\s*'+key+'\\s*=\\s*([-+.\\d]+)','m').exec(label)[1]);
for(const [id,,...fields] of rows){
  const site=report.sites.find(s=>s.id===id);
  const pa=fields.slice(0,3).map(Number),published=fields.slice(3,6).map(Number),me=toMapAxes(pa);
  assert.deepEqual(site.paXYZ,pa);
  me.forEach((n,i)=>near(n,site.meXYZ[i]));
  const chord=Math.hypot(...me.map((n,i)=>n-pa[i]));
  near(chord,site.chordM);near(chord,reference[id][0],0.005);
  const residual=Math.hypot(...me.map((n,i)=>n-published[i]));
  near(residual*1000,site.referenceErrorMm,1e-6);
  assert.ok(residual<.002);
  const [elevation,counts]=await Promise.all(site.labels.map(read));
  const west=numberFrom(elevation,'WESTERNMOST_LONGITUDE'),north=numberFrom(elevation,'MAXIMUM_LATITUDE');
  assert.match(elevation.toString(),/MEAN EARTH\/POLAR AXIS OF DE421/);
  for(const [i,label] of [elevation,counts].entries()){
    const bits=numberFrom(label,'SAMPLE_BITS'),columns=numberFrom(label,'LINE_SAMPLES'),lines=numberFrom(label,'LINES');
    const bytes=columns*bits/8,span=site.sourceRanges[i];
    assert.equal(span.sampleBits,bits);assert.equal(span.bytes,lines*bytes);
    assert.equal(span.start,site.top*bytes);assert.equal(span.end,(site.top+site.size)*bytes-1);
    assert.equal(numberFrom(label,'RECORD_BYTES'),61440);
    assert.equal(bytes,i===0?61440:30720);
    assert.match(span.stripSha256,/^[a-f\d]{64}$/);
  }
  const tiff=await read(id+'.tif');
  assert.equal(digest(tiff),site.sha256);
  const image=await(await fromArrayBuffer(tiff.buffer.slice(tiff.byteOffset,tiff.byteOffset+tiff.byteLength))).getImage();
  assert.deepEqual([image.getWidth(),image.getHeight(),image.getSamplesPerPixel()],[96,96,2]);
  const geo=image.getGeoKeys(),radius=1737400,step=radius*radians/1024;
  assert.equal(geo.GeogSemiMajorAxisGeoKey,radius);assert.equal(geo.GeogSemiMinorAxisGeoKey,radius);
  assert.equal(geo.ProjCenterLongGeoKey,180);assert.equal(geo.ProjLinearUnitsGeoKey,9001);
  assert.match(geo.GTCitationGeoKey,/Moon.*DE421/);
  assert.equal((await image.getGDALMetadata()).FRAME,'MEAN EARTH/POLAR AXIS OF DE421');
  assert.match((await image.getGDALMetadata(0)).DESCRIPTION,/LDEM/);assert.match((await image.getGDALMetadata(1)).DESCRIPTION,/LDEC/);
  const [ox,oy]=image.getOrigin(),[sx,sy]=image.getResolution();
  near(sx,step);near(sy,-step);
  near(ox,(west+site.left/1024-180)*radians*radius);near(oy,(north-site.top/1024)*radians*radius);
  const [heights,hits]=await image.readRasters();
  const pixelFile=await read(id+'-pixels.json'),pixels=JSON.parse(pixelFile);
  assert.equal(digest(pixelFile),site.pixelsSha256);
  assert.deepEqual([pixels.width,pixels.height,pixels.order],[96,96,'row-major']);
  assert.deepEqual(pixels.elevationDn,Array.from(heights));
  assert.deepEqual(pixels.counts,Array.from(hits));
  assert.ok(heights instanceof Int16Array);assert.ok(hits instanceof Int16Array);
  assert.equal(Math.min(...heights)/2,site.minM);assert.equal(Math.max(...heights)/2,site.maxM);
  assert.ok(hits.every(n=>n>=0));assert.equal(Math.max(...hits),site.maxCount);
  assert.equal(hits.filter(n=>n>0).length,site.sampledCells);assert.equal(site.sampledCells,reference[id][3]);
  for(const [xyz,point] of [[pa,site.unrotated],[me,site.projected]]){
    const [x,y,z]=xyz,lon=(Math.atan2(y,x)/radians+360)%360,lat=Math.atan2(z,Math.hypot(x,y))/radians;
    near(point.lon,lon);near(point.lat,lat);
    assert.equal(Math.floor((lon-west)*1024),point.col);assert.equal(Math.floor((north-lat)*1024),point.row);
    const px=((lon-180)*radians*radius-ox)/sx,py=(lat*radians*radius-oy)/sy;
    near(px,point.x);near(py,point.y);
    const index=Math.floor(py)*96+Math.floor(px);
    assert.equal(heights[index],point.dn);assert.equal(hits[index],point.count);
  }
  assert.deepEqual([site.projected.dn,site.projected.count],reference[id].slice(1,3));
  for(const kind of ['height','counts']){
    const png=await read(id+'-'+kind+'.png');
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(png.readUInt32BE(16),96);assert.equal(png.readUInt32BE(20),96);
  }
}
const kit=await read('lunar-frame-kit.zip');
assert.equal(kit.readUInt32LE(0),0x04034b50);
console.log('PASS lunar frames: five JPL Table 1 pairs, independent rotations and projections, ten PDS labels, 92,160 raster values, both map positions and ten previews.');

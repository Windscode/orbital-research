import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {observedPeriod,specimenCentroid,swingFit,swingPrediction} from '../src/ProjectSwingData.ts';

const base=new URL('../public/data/project-swing/',import.meta.url);
const review=JSON.parse(await readFile(new URL('../research/project-review-v20.json',import.meta.url)));
for(const [name,hash] of Object.entries(review.files)){
  const bytes=await readFile(new URL(name,base));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,name);
  if(!name.endsWith('.webp'))assert.doesNotMatch(bytes.toString(),/(?:^|[^a-z])[a-z]:[\\/]|file:\/\//i);
}
const input=JSON.parse(await readFile(new URL('measurements.json',base)));
const near=(actual,expected,eps=1e-9)=>assert.ok(Math.abs(actual-expected)<eps,`${actual} vs ${expected}`);
assert.equal(input.stlTriangles,57858);
assert.equal(input.stlSha256,'697daa78e4ecff98fc891638db231cbfb7417ebbb0bb87e73c10c4954a92ddcb');
assert.equal(input.paper,'https://doi.org/10.3390/app11125345');
assert.equal(input.geometry,'https://doi.org/10.7488/ds/3043');
assert.equal(input.pivots.P1.table,6);
assert.equal(input.pivots.P2.table,5);
assert.deepEqual(input.pivots.P1.runs.map(r=>r.period),[7.3083,7.2809,7.2878]);
assert.deepEqual(input.pivots.P2.runs.map(r=>r.period),[2.8455,2.8460,2.8463]);
near(observedPeriod(input,'P1'),7.292333333333333);
near(observedPeriod(input,'P2'),2.8459333333333334);
const fit=swingFit(input,'all');
near(fit.depth,review.checks.p1DepthM);
near(fit.inertia,review.checks.centralXInertia);
const pairs=input.pivots.P1.runs.flatMap(a=>input.pivots.P2.runs.map(b=>swingFit(input,[a.run,b.run])));
near(Math.min(...pairs.map(r=>r.depth)),.07133261777335072);
near(Math.max(...pairs.map(r=>r.depth)),.07196181868243658);
near(Math.min(...pairs.map(r=>r.inertia)),39.79998285716452);
near(Math.max(...pairs.map(r=>r.inertia)),39.8701391080236);
near(specimenCentroid(input.staticSpecimen),review.checks.staticSpecimenHeightM);
assert.equal(input.staticSpecimen.sets.reduce((sum,s)=>sum+s.settings,0),input.staticSpecimen.pooledSettings);
near(input.pivots.P2.staticDepth-input.pivots.P1.staticDepth-input.axisSpacing,.0054);
assert.deepEqual(input.meshes.map(m=>m.cells),[96204,329582]);
assert.equal(input.solids.length,5);
const nominal=swingPrediction(input,2700),sensitivity=swingPrediction(input,2770);
near(nominal.mass,42.20986384386193);
near(nominal.inertia,39.472430287634644);
near(sensitivity.mass,43.15789919433914);
near(sensitivity.P1-nominal.P1,-.1036734214955426);
near(sensitivity.P2-nominal.P2,.0008044619274154563);
for(const [index,mesh] of input.meshes.entries()){
  const differences=[];
  for(const [label,rho] of [['nominal',2700],['sensitivity',2770]]){
    const model=swingPrediction(input,rho,mesh.solids),cad=swingPrediction(input,rho);
    for(const key of ['mass','P1','P2'])near(model[key],mesh.recorded[label][key]);
    for(const axis of ['P1','P2'])differences.push(Math.abs(model[axis]-cad[axis])*1000);
  }
  near(Math.max(...differences),review.checks.maxTetraPeriodErrorMs[index],1e-7);
}
console.log('PASS: six published swing fits, nine cross-pivot pairs, two CAD density cases, eight mesh periods and a static specimen.');

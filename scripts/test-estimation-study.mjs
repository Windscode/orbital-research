import assert from 'node:assert/strict';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {loadTypeScript} from './load-typescript.mjs';
const {runEstimator,estimatorScenarios,processCovariance,filterStep,estimationPacket,estimationCsv}=loadTypeScript('src/estimationStudy.ts');
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
// Existing article's independent one-step example, not the Monte Carlo initial conditions.
const step=filterStep(0,0,100,0,1,.2,25,10);near(step.position,8.016922263352723,1e-6);near(step.velocity,.08725542041248,1e-6);
const q=processCovariance(.1,2);near(q[0],.8/3);near(q[1],.2);near(q[2],.2);
const base=runEstimator(),gap=runEstimator('gap');
assert.deepEqual(base,runEstimator());assert.notDeepEqual(base.trace,runEstimator('matched',31).trace);
for(let k=0;k<=120;k++){
 near(base.trace[k].truthPosition,gap.trace[k].truthPosition);near(base.trace[k].truthVelocity,gap.trace[k].truthVelocity);
 if(k>=20&&k<=40){assert.equal(gap.trace[k].measurement,null);assert.equal(gap.trace[k].nis,null);assert.equal(gap.ensemble[k].anis,null);assert.ok(gap.trace[k].p00>gap.trace[k-1].p00);}
}
assert.ok(gap.trace[41].p00<gap.trace[40].p00);assert.ok(estimationCsv(gap).split('\n')[21].includes(',,'));
// Pointwise ensemble tests fluctuate: do not assert every epoch is inside its 95% interval.
assert.ok(base.ensemble[120].anees>1.5&&base.ensemble[120].anees<2.6);
assert.ok(runEstimator('bias').ensemble[120].anees>base.ensemble[120].anees*5);
assert.ok(runEstimator('zero-q').ensemble[120].anees>100);
assert.throws(()=>runEstimator('invalid'));assert.throws(()=>runEstimator('matched',-1));assert.throws(()=>processCovariance(-1,1));
const temp=mkdtempSync(path.join(tmpdir(),'orbital-estimation-v16-'));
try{
 for(const scenario of Object.keys(estimatorScenarios)){
  const result=runEstimator(scenario);for(const p of result.trace)assert.ok(p.p00>0&&p.p11>0&&p.p00*p.p11-p.p01*p.p01>0);
  const file=path.join(temp,scenario+'.json');writeFileSync(file,JSON.stringify(estimationPacket(result)));
  const ref=JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['public/repro/estimation_reference.py',file],{encoding:'utf8'}));
  for(const value of Object.values(ref.comparison))assert.ok(value<1e-7);
 }
}finally{assert.ok(path.resolve(temp).startsWith(path.resolve(tmpdir())+path.sep)&&path.basename(temp).startsWith('orbital-estimation-v16-'));rmSync(temp,{recursive:true,force:true});}
console.log('PASS estimation: published one-step example, correlated process covariance, missing measurements, deterministic/common draws, covariance positivity, biased and mis-specified models, independent dense-matrix Python replay of all 5 scenarios.');

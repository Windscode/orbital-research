import assert from 'node:assert/strict';
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {loadTypeScript} from './load-typescript.mjs';
const {thermalDefaults:p,solveThermal,thermalPowers,thermalRates,thermalPacket,thermalEquilibrium}=loadTypeScript('src/thermalCycle.ts');
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} differs from ${b} > ${tol}`);
const base=solveThermal(p,30),fine=solveThermal(p,1),coarse=solveThermal(p,300),medium=solveThermal(p,120);
near(base.inputEnergy,p.cycles*(p.internalPower*p.period+p.alpha*p.solarFlux*p.solarArea*p.sunDuration+p.epsilon*p.earthFlux*p.area*p.earthView*p.period),1e-6);
for(let n=0;n<p.cycles;n++){assert.ok(base.points.some(s=>s.time===n*p.period+p.sunDuration&&!s.sun&&s.solar===0));assert.ok(base.points.some(s=>s.time===(n+1)*p.period&&s.sun));}
assert.ok(Math.abs(base.energyResidual)<Math.abs(medium.energyResidual)&&Math.abs(medium.energyResidual)<Math.abs(coarse.energyResidual));
near(base.finalBus,fine.finalBus,1e-6);near(base.finalRadiator,fine.finalRadiator,1e-6);
const rates=thermalRates(p,310,270,true),q=thermalPowers(p,310,270,true);near(p.busCapacity*rates[0]+p.radiatorCapacity*rates[1],p.internalPower+q.solar+q.earth-q.radiated,1e-12);
// An isolated bus with constant heating has an exact linear solution.
const isolated=solveThermal({...p,conductance:0},30);near(isolated.finalBus,p.initialBus+p.internalPower*p.period*p.cycles/p.busCapacity,1e-8);
// With constant illumination power removed, the exact stationary state stays stationary.
const dark={...p,solarFlux:0},eq=thermalEquilibrium(dark,0),stationary=solveThermal({...dark,initialBus:eq.bus,initialRadiator:eq.radiator},127);near(stationary.finalBus,eq.bus,1e-10);near(stationary.finalRadiator,eq.radiator,1e-10);
assert.throws(()=>solveThermal({...p,epsilon:0}));assert.throws(()=>solveThermal(p,0));assert.throws(()=>thermalEquilibrium({...p,conductance:0},0));assert.throws(()=>solveThermal({...p,busCapacity:NaN}));
const temp=mkdtempSync(path.join(tmpdir(),'orbital-thermal-v14-'));
try{
 for(const candidate of [p,{...p,conductance:5,busCapacity:2000,alpha:.8,epsilon:.2},{...p,conductance:.2,internalPower:10,alpha:.05,epsilon:.95}]){
  const r=solveThermal(candidate,5),packet=path.join(temp,'input.json');writeFileSync(packet,JSON.stringify(thermalPacket(candidate,5,r)));
  const got=JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['public/repro/thermal_cycle_reference.py',packet,'--step','0.5'],{encoding:'utf8'}));near(got.finalBus,r.finalBus,2e-5);near(got.finalRadiator,r.finalRadiator,2e-5);
 }
}finally{assert.ok(path.resolve(temp).startsWith(path.resolve(tmpdir())+path.sep)&&path.basename(temp).startsWith('orbital-thermal-v14-'));rmSync(temp,{recursive:true,force:true});}
console.log('PASS thermal cycle: event splitting, exact energy input, independent energy quadrature, steady and linear limits, step refinement, invalid inputs, 3 independent implicit-Python comparisons.');
console.log(JSON.stringify({finalBus_K:base.finalBus,finalRadiator_K:base.finalRadiator,minBus_K:base.minBus,maxBus_K:base.maxBus,cycleDifference_K:base.periodicDifference,energyResidual_J:base.energyResidual}));

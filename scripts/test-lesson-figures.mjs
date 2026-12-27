import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const {residuals,allocateTorque,discharge}=loadTypeScript('src/lessonFigures/physics.ts')
const {relayFlow,sampleFlow,lessonPlan}=loadTypeScript('src/relay/queue.ts')
const file=(name)=>readFileSync(new URL('../public/data/'+name,import.meta.url),'utf8')
const close=(a,b,tol=1e-7)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' != '+b)
const o=JSON.parse(file('lro/orbit.json')),c=JSON.parse(file('lro/control.json'))
const errors=residuals(o,c.control)
assert.equal(errors.length,240)
close(errors[0].dc[0],-5.001346,1e-5)
close(errors[0].dr[0]*1000,.225,.001)
close(Math.max(...errors.map(e=>e.hermite)),.00321592)
assert.ok(errors.every(e=>e.linear>160&&e.linear<170&&e.hermite>.001&&e.hermite<.004))
for(const [wh,offset,expected] of [[600,0,162.75],[650,0,0],[650,5,3.61]]){
 const {gap,sun}=discharge(o,850,wh,.9,offset)
 close(gap,expected,.1)
 close(gap,Math.max(0,sun.duration-wh*3600*.9/850))
}
const crd=loadTypeScript('src/slrObservations.ts')
const session=name=>crd.readSession(file('lageos-slr/'+name+'-20261201.crd'))
const {points}=session('simosato'),{shots}=session('simosato-full')
const deltas=points.map(p=>{
 const bin=crd.binShots(p,shots)
 assert.equal(bin.shots.length,p.returns)
 const shot=bin.shots.find(s=>s.seconds===p.seconds)
 return Math.round((shot.flightSeconds-p.flightSeconds)*1e12)
})
assert.deepEqual(deltas,[99,1,-151,-2,248])
let cases=0
for(const loss of ['none','X','Y','Z','D']){
 for(let demand=0;demand<=10;demand+=.5)for(let limit=4;limit<=12;limit++){
   const {applied,wanted,actual,maxZ,feasible}=allocateTorque(loss,demand,limit)
   for(const [set,target] of [[applied,actual],[wanted,demand]]){
    const [x,y,z,s]=set
    close(x+s/Math.sqrt(3),0)
    close(y+s/Math.sqrt(3),0)
    close(-z-s/Math.sqrt(3),target)
    if(loss!=='none')close(set['XYZD'.indexOf(loss)],0)
   }
   assert.ok(applied.every(v=>Math.abs(v)<=limit+1e-8))
   close(actual,Math.min(demand,maxZ))
   assert.equal(feasible,demand<=maxZ)
   cases++
 }
}
const nominal=relayFlow(lessonPlan())
close(nominal.overflow,600);close(nominal.final.lost,60)
close(relayFlow(lessonPlan(15,360)).lastBit,1020)
let plans=0
for(let m=6;m<=20;m+=.5)for(let cap=60;cap<=420;cap+=15){
 const {points,minimum,peak,final,complete}=relayFlow(lessonPlan(m,cap))
 const needed=Math.min(m,12)*30
 close(minimum,needed);close(final.queue,0);close(final.arrived,360)
 close(peak,Math.min(needed,cap));close(final.lost,Math.max(0,needed-cap))
 assert.equal(complete,cap>=needed)
 for(let t=0;t<=1560;t+=13){
   const s=sampleFlow(points,t)
   close(s.arrived,Math.min(t,720)*.5)
   close(s.arrived,s.lost+s.queue+s.sent)
   assert.ok(s.queue<=cap+1e-7&&s.queue>=-1e-7)
 }
 plans++
}
assert.throws(()=>relayFlow(lessonPlan(25,120)),RangeError)
console.log('PASS six lesson figures: lunar ephemerides, battery margins, all five CRD bins, '+cases+' torque allocations, '+plans+' buffer scenarios.')

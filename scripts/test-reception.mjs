import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {loadTypeScript} from './load-typescript.mjs'
const {groundPass,groundCsv,baseline,recordSize,hz,lastTick,queueLimit,lineOfSight,terrain,profileAt,vehicleAt,reception}=loadTypeScript('src/relay/ground.ts')
const {relayFlow,relayCsv,planFrom,sampleFlow,rateAt}=loadTypeScript('src/relay/queue.ts')
const {inertia,conduction,sampleAge}=loadTypeScript('src/project/experiments.ts')
const json=name=>JSON.parse(readFileSync(new URL('../research/'+name+'.json',import.meta.url),'utf8'))
const notes=json('project-public-review-v26'),lessons=json('learning')
assert.ok(notes.stages.length===4&&notes.limits.length===3)
assert.match(notes.scope,/没有启动 UE/)
assert.doesNotMatch(JSON.stringify(notes),/[a-z]:[\\/](?!\/)|\.cpp\b|\.h\b|\.py\b|[a-f0-9]{24,}|@[a-z0-9]/i)
for(const e of notes.stages){
 assert.ok(lessons.find(l=>l.id===e.lesson))
 assert.ok(e.body.length>=3&&e.reference.url.startsWith('https://'))
}
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const a=groundPass(baseline),b=groundPass({...baseline,mast:36})
assert.deepEqual([a.visible,a.link,a.transmitting,a.final.sent,a.final.complete,a.final.partial],[23.4,22.6,22.6,361600,7,25600])
assert.deepEqual([b.visible,b.link,b.transmitting,b.final.queued,b.final.complete,b.reports[7].complete],[26,25.2,24,0,8,32.6])
assert.equal(groundPass({...baseline,rate:136}).reports[7].complete,32.7)
assert.equal(groundPass({...baseline,interrupt:true}).final.partial,12800)
assert.equal(groundCsv(a,b).trim().split('\r\n').length,723)
assert.equal(a.frames[327].visible,false)
assert.equal(a.frames[326].visible,true)
const statuses=new Set()
let checks=0
for(const mast of [2,8,16,36,60])for(const mask of [1,6,10,15])for(const rate of [64,120,128,136,256])for(const interrupt of [false,true]){
 const run=groundPass({mast,mask,rate,interrupt})
 let prev=null
 for(const [k,p] of run.frames.entries()){
  assert.equal(p.t,k/hz)
  assert.ok(p.queued>=0&&p.queued<=queueLimit)
  assert.equal(p.captured*recordSize,p.sent+p.queued+(p.dropped+p.pending)*recordSize)
  assert.equal(p.sent,p.complete*recordSize+p.partial)
  assert.equal(p.sent,p.reports.reduce((s,r)=>s+r.sent,0))
  assert.equal(p.reports.filter(r=>r.sent>0&&r.sent<recordSize).length,p.partial>0?1:0)
  if(prev){
    assert.equal(p.sent,prev.sent+prev.transfer)
    assert.ok(prev.transfer<=rate*1000/(8*hz))
  }
  const powered=p.t<16||p.t>=19||!interrupt
  const aboveMask=p.height-mast>=p.range*Math.tan(mask*Math.PI/180)
  const clear=terrain.every(([x,z])=>x>=p.range||p.height>mast+(z-mast)*p.range/x||x===0)
  assert.equal(p.visible,aboveMask&&clear)
  assert.equal(p.linked,k>=8&&run.frames.slice(k-8,k+1).every(f=>f.visible&&f.powered))
  assert.equal(p.powered,powered)
  if(p.transfer)assert.ok(p.visible&&p.linked&&powered)
  if(k===lastTick)assert.equal(p.transfer,0)
  statuses.add(reception(p));prev=p;checks++
 }
 for(const r of run.reports){
  close(r.ready-r.sample,.6)
  if(r.admitted)assert.ok(!r.dropped)
  if(r.complete!==null)assert.ok(r.complete>r.begin&&r.begin>=r.ready&&r.sent===recordSize)
 }
}
assert.equal(statuses.size,6)
for(const t of [0,3.2,7.8,9.3,17,25.8,32.7,36]){
 const site={...baseline,mast:36}
 const {range,height}=vehicleAt(t),s=lineOfSight(site,t)
 let coarse=Infinity
 for(let x=0;x<range;x+=1)coarse=Math.min(coarse,site.mast+x*(height-site.mast)/range-profileAt(x))
 close(s.clearance,coarse,.01)
}
// Independent one-second accumulation. The test windows start on integer
// seconds; the production code instead splits only at rate and queue events.
let scenarios=0
for(const start of [0,4.5,12,15,20])for(const capacity of [0,50,300,720])for(const up of [1,4,8])for(const down of [2,6,24,40])for(const minutes of [2,6,12])for(const pause of [true,false]){
 const plan=planFrom({start,capacity,up,down,minutes,pause}),flow=relayFlow(plan)
 let q=0,sent=0,lost=0,next=1
 for(let t=0;t<plan.span;t++){
   const active=t>=start*60&&t<(start+minutes)*60&&(!pause||Math.abs((t+.5)-(start+minutes/2)*60)>30)
   q+=t<720?up/8:0
   const moved=Math.min(q,active?down/8:0)
   q-=moved;sent+=moved;lost+=Math.max(q-capacity,0);q=Math.min(q,capacity)
   if(t%61===0||t===plan.span-1){
     const p=sampleFlow(flow.points,t+1)
     close(q,p.queue);close(lost,p.lost);close(sent,p.sent)
   }
 }
 if(scenarios%200===0){
  const csv=relayCsv(plan).trim().split('\r\n').slice(1)
  assert.ok(csv.length>=plan.span+1)
  for(const row of csv){
    const [t,rin,rout,c,a,s,l,q]=row.split(',').map(Number)
    close(a,s+l+q,1e-6)
    close(rateAt(plan.up,t)*8,rin);close(rateAt(plan.down,t)*8,rout)
    assert.equal(c,capacity)
  }
 }
 scenarios++
}
for(let i=0;i<=22;i++)for(let j=0;j<=40;j++){
 const r=.9+i*.05,off=-1+j*.05,m=inertia(r,off)
 close(m.centroid,2.12+5*r*r)
 close(m.origin,m.centroid+36*m.center**2)
}
for(let t=0;t<=600;t+=5)for(let delay=0;delay<=160;delay+=5){
 const p=sampleAge(t,delay)
 if(!p){assert.ok(t<delay);continue}
 assert.ok(p.published<=t&&p.published+100>t)
 assert.equal(p.stale,t-p.sampled>120)
}
for(let power=20;power<=160;power+=20){
 let error=Infinity
 for(const h of [10,5,2,1,.5]){
   const {final,samples}=conduction(power,h)
   for(const p of samples){
     close(p.balance,0,1e-7)
     close(p.difference,power/4*(1-(1+.08*h)**(-p.t/h)))
   }
   assert.ok(final.error<error)
   error=final.error
 }
}
console.log('PASS independent examples: '+checks+' ground frames, '+scenarios+' relay plans, sight, contact, byte accounting, CSV, translated inertia, sample ages & thermal convergence.')

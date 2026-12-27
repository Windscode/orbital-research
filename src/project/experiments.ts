/** Self-contained teaching models. SI units. No original project inputs. */
export function inertia(x:number,offset=0) {
  const a=offset,b=x+offset
  const center=(30*a+6*b)/36
  const own=2+.12
  const shift=30*(a-center)**2+6*(b-center)**2
  return {center,own,shift,centroid:own+shift,origin:own+30*a*a+6*b*b}
}

/** Milliseconds. Same-time publication is available to a read. */
export function sampleAge(read:number,latency:number){
 const id=Math.floor((read-latency)/100)
 if(id<0)return null
 const sampled=100*id,published=sampled+latency,age=read-sampled
 return {sampled,published,age,stale:age>120}
}

/** Backward Euler for two identical heat capacities. Solve both coupled
 * temperatures together and compare the temperature split with the ODE. */
export function conduction(power:number,step:number){
 if(!Number.isFinite(step)||step<=0||step>30||step<.01||!Number.isFinite(power))throw new RangeError('非法的时间步或功率')
 const C=50,G=2,duration=30,initial=300
 const initialState={t:0,a:initial,b:initial,energy:0,balance:0,difference:0,exact:0,error:0}
 const samples=[initialState]
 for(let k=1;k<=Math.ceil(duration/step);k++){
   const t=Math.min(duration,k*step),prev=samples.at(-1)!,h=t-prev.t
   const d=G*h/C,rhs=prev.a+h*power/C
   const a=((1+d)*rhs+d*prev.b)/(1+2*d)
   const b=(d*rhs+(1+d)*prev.b)/(1+2*d)
   const energy=C*((a-initial)+(b-initial))
   const balance=energy-power*t
   const exact=power/(2*G)*(1-Math.exp(-2*G*t/C))
   samples.push({t,a,b,energy,balance,difference:a-b,exact,error:Math.abs(a-b-exact)})
 }
 return {samples,final:samples.at(-1)!}
}

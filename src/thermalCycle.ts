/** Educational two-node model. SI units; prescribed illumination, not mission geometry. */
export const SIGMA=5.670374419e-8;
export const thermalDefaults={busCapacity:12000,radiatorCapacity:3000,conductance:1.2,internalPower:55,area:0.35,solarArea:0.16,alpha:0.2,epsilon:0.8,solarFlux:1361,earthFlux:237,earthView:0.25,sink:3,initialBus:293.15,initialRadiator:293.15,period:5400,sunDuration:3600,cycles:6};
export type ThermalInput=typeof thermalDefaults;
export type ThermalPoint={time:number;bus:number;radiator:number;sun:boolean;solar:number;earth:number;conducted:number;radiated:number};
export function thermalPowers(p:ThermalInput,bus:number,radiator:number,sun:boolean){return {solar:sun?p.alpha*p.solarFlux*p.solarArea:0,earth:p.epsilon*p.earthFlux*p.area*p.earthView,conducted:p.conductance*(bus-radiator),radiated:p.epsilon*SIGMA*p.area*(radiator**4-p.sink**4)};}
export function thermalRates(p:ThermalInput,b:number,r:number,sun:boolean){const q=thermalPowers(p,b,r,sun);return [(p.internalPower-q.conducted)/p.busCapacity,(q.conducted+q.solar+q.earth-q.radiated)/p.radiatorCapacity];}
export function solveThermal(p:ThermalInput,dt=30){
 for(const v of Object.values(p))if(!Number.isFinite(v))throw new Error('Non-finite thermal input');
 if(!(dt>0&&dt<=600&&p.busCapacity>0&&p.radiatorCapacity>0&&p.conductance>=0&&p.area>0&&p.solarArea>=0&&p.alpha>=0&&p.alpha<=1&&p.epsilon>0&&p.epsilon<=1&&p.earthView>=0&&p.earthView<=1&&p.sink>=0&&p.initialBus>0&&p.initialRadiator>0&&p.internalPower>=0&&p.solarFlux>=0&&p.earthFlux>=0&&p.period>=60&&p.sunDuration>0&&p.sunDuration<p.period&&Number.isInteger(p.cycles)&&p.cycles>=1&&p.cycles<=12))throw new Error('Invalid thermal input');
 if(p.period*p.cycles/dt>500000)throw new Error('Too many integration steps');
 let b=p.initialBus,r=p.initialRadiator,t=0,inputEnergy=0,radiationEnergy=0;
 const points:ThermalPoint[]=[];
 const record=(sun:boolean)=>points.push({time:t,bus:b,radiator:r,sun,...thermalPowers(p,b,r,sun)});
 record(true);
 // Explicit event boundaries: all RK stages use the same segment illumination,
 // including the end stage immediately before entry/exit. Stored samples are right-continuous.
 for(let orbit=0;orbit<p.cycles;orbit++)for(const sun of [true,false]){
  const end=orbit*p.period+(sun?p.sunDuration:p.period);
  while(t<end-1e-8){
   const h=Math.min(dt,end-t),q0=thermalPowers(p,b,r,sun),k1=thermalRates(p,b,r,sun),k2=thermalRates(p,b+h*k1[0]/2,r+h*k1[1]/2,sun),k3=thermalRates(p,b+h*k2[0]/2,r+h*k2[1]/2,sun),k4=thermalRates(p,b+h*k3[0],r+h*k3[1],sun);
   b+=h*(k1[0]+2*k2[0]+2*k3[0]+k4[0])/6;r+=h*(k1[1]+2*k2[1]+2*k3[1]+k4[1])/6;
   if(!Number.isFinite(b+r)||b<=0||r<=0)throw new Error('Time step produced nonphysical temperatures');
   t=Math.min(end,t+h);const q1=thermalPowers(p,b,r,sun);
   inputEnergy+=h*(p.internalPower+q0.solar+q0.earth);radiationEnergy+=h*(q0.radiated+q1.radiated)/2;
   record(Math.abs(t-end)<1e-8?!sun:sun);
  }
 }
 const storedEnergy=p.busCapacity*(b-p.initialBus)+p.radiatorCapacity*(r-p.initialRadiator);
 const last=points.filter(s=>s.time>=(p.cycles-1)*p.period),prior=points.find(s=>Math.abs(s.time-(p.cycles-1)*p.period)<1e-6)!;
 return {points,last,inputEnergy,radiationEnergy,storedEnergy,energyResidual:inputEnergy-radiationEnergy-storedEnergy,periodicDifference:Math.max(Math.abs(b-prior.bus),Math.abs(r-prior.radiator)),finalBus:b,finalRadiator:r,minBus:last.reduce((a,s)=>Math.min(a,s.bus),Infinity),maxBus:last.reduce((a,s)=>Math.max(a,s.bus),-Infinity)};
}
export function thermalEquilibrium(p:ThermalInput,sunFraction:number){if(!(p.conductance>0))throw new Error('Positive conductance required for this coupled steady solution');const q=thermalPowers(p,0,0,true),radiator=((p.internalPower+q.earth+q.solar*sunFraction)/(p.epsilon*SIGMA*p.area)+p.sink**4)**.25;return {radiator,bus:radiator+p.internalPower/p.conductance};}
export function thermalPacket(p:ThermalInput,dt:number,result:ReturnType<typeof solveThermal>){return {format:'orbital-thermal-cycle',version:1,model:'Constructed two-node prescribed-illumination model; not flight telemetry',units:'SI: seconds, kelvin, watts, joules; capacities J/K, conductance W/K, areas m2',method:'RK4, split at illumination events; radiation energy independently trapezoidal',parameters:p,stepSeconds:dt,source:'https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/',assumptions:['All parameter values are author-selected teaching inputs, not a particular spacecraft.','No albedo, internal gradients, view-factor solution, temperature-dependent properties, heater or measured validation.','237 W/m2 is a prescribed effective IR irradiance before multiplying Earth view factor.'],result};}

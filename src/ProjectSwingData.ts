export type Pivot = 'P1' | 'P2';
export type SwingRun = {run:number; period:number; decay:number; amplitude:number};
export type SwingSolid = {id:string; density:number; volume:number; centerY:number; centerZ:number; centralXPerMass:number};
export type SwingRecord = {
  paper:string; geometry:string; license:string; authors:string; stlSha256:string; stepSha256:string;
  stlTriangles:number; gravity:number; axisSpacing:number; bareMass:number; sensorMass:number; sensorDepth:number; frameDensityCase:number;
  pivots:Record<Pivot,{table:number; axisHeight:number; staticDepth:number; runs:SwingRun[]}>;
  solids:SwingSolid[];
  meshes:{cells:number; originalSha256:string; solids:SwingSolid[]; recorded:Record<'nominal'|'sensitivity',Record<Pivot|'mass',number>>}[];
  staticSpecimen:{side:number; height:number; wall:number; base:number; mass:number; pooledHeight:number; pooledSettings:number;
    sets:{id:string;settings:number;lever:number;maxMass:number;height:number}[]};
};

function mean(values:number[]) {
  return values.reduce((sum,value)=>sum+value,0)/values.length;
}

export function observedPeriod(input:SwingRecord, axis:Pivot) {
  return mean(input.pivots[axis].runs.map(run=>run.period));
}

export function swingFit(input:SwingRecord, selection:'all'|[number,number]) {
  const lengths=(['P1','P2'] as const).map((axis,index)=>{
    const all=input.pivots[axis].runs;
    const runs=selection==='all'?all:all.filter(run=>run.run===selection[index]);
    return mean(runs.map(run=>input.gravity/(Math.pow(2*Math.PI/run.period,2)+run.decay*run.decay)));
  });
  const [shortAxis,highAxis]=lengths;
  const h=input.axisSpacing;
  const depth=h*(highAxis-h)/(shortAxis-highAxis+2*h);
  const inertia=(input.bareMass+input.sensorMass)*depth*(shortAxis-depth);
  return {depth,inertia};
}

export function swingPrediction(input:SwingRecord, density:number, solids=input.solids) {
  const pieces=solids.map(s=>({
    mass:s.volume*(s.id==='frame-aluminium'?density:s.density),
    y:s.centerY,z:s.centerZ,j:s.centralXPerMass
  }));
  pieces.push({mass:input.sensorMass,y:0,z:input.pivots.P1.axisHeight-input.sensorDepth,j:0});
  const mass=pieces.reduce((sum,s)=>sum+s.mass,0);
  const cy=pieces.reduce((sum,s)=>sum+s.mass*s.y,0)/mass;
  const cz=pieces.reduce((sum,s)=>sum+s.mass*s.z,0)/mass;
  const inertia=pieces.reduce((sum,s)=>sum+s.mass*(s.j+(s.y-cy)**2+(s.z-cz)**2),0);
  const period=(pivot:Pivot)=>{
    const radius=Math.hypot(cy,input.pivots[pivot].axisHeight-cz);
    return 2*Math.PI*Math.sqrt((inertia+mass*radius*radius)/(mass*input.gravity*radius));
  };
  return {mass,depth:input.pivots.P1.axisHeight-cz,inertia,P1:period('P1'),P2:period('P2')};
}

export function specimenCentroid(s:SwingRecord['staticSpecimen']) {
  const outerArea=3*Math.sqrt(3)*s.side**2/2;
  const innerSide=s.side-2*s.wall/Math.sqrt(3);
  const cavityVolume=3*Math.sqrt(3)*innerSide**2/2*(s.height-s.base);
  const outerVolume=outerArea*s.height;
  return (outerVolume*s.height/2-cavityVolume*(s.height+s.base)/2)/(outerVolume-cavityVolume);
}

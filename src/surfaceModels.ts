import * as THREE from 'three';
import type {ModelBuilderContext, Point3} from './modelTypes';

/** Documented configuration topology; dimensions and internal packages remain illustrative. */
export function buildSurfaceModel(c:ModelBuilderContext):boolean {
  const {vehicle,group,mesh,box,cylinder,sphere,detailRod,face,loft,engine,SILVER,DARK,GOLD,BLUE,GREEN}=c;
  const id=vehicle.id;
  if(!['change-3','change-5','slim','chandrayaan-3'].includes(id))return false;
  const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const named=(m:THREE.Mesh,name:string)=>{m.name=name;return m;};
  const disk=(g:THREE.Group,p:Point3,r:number,axis:Point3,color=DARK,name='docking-ring')=>{const d=cylinder(g,r,.09,p,color,r,true);d.quaternion.setFromUnitVectors(v(0,1,0),new THREE.Vector3(...axis).normalize());d.name=name;return d;};
  const panel=(g:THREE.Group,center:Point3,w:number,h:number,name:string,color=BLUE)=>{
    named(box(g,[w,.035,h],center,color,true),name);
    for(let i=0;i<=8;i++)box(g,[.007,.041,h],[center[0]-w/2+i*w/8,center[1],center[2]],'#7189a1',true);
    for(let j=0;j<=Math.max(2,Math.round(h*3));j++){const n=Math.max(2,Math.round(h*3));box(g,[w,.041,.007],[center[0],center[1],center[2]-h/2+j*h/n],'#7189a1',true);}
  };
  const dish=(g:THREE.Group,p:Point3,r:number,axis:Point3,name:string)=>{
    const points=Array.from({length:13},(_,i)=>new THREE.Vector2(r*i/12,.24*r*(i/12)**2));
    const d=mesh(g,new THREE.LatheGeometry(points,32),SILVER,p,true);d.quaternion.setFromUnitVectors(v(0,1,0),new THREE.Vector3(...axis).normalize());d.name=name;
    const end=new THREE.Vector3(...p).addScaledVector(new THREE.Vector3(...axis).normalize(),r*.55);
    detailRod(g,p,end.toArray() as Point3,.014,DARK,true);sphere(g,.03,end.toArray() as Point3,GOLD,true);
  };
  const legs4=(g:THREE.Group,spread=1.7,deckY=.25)=>{
    for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2,cos=Math.cos(a),sin=Math.sin(a);const foot:Point3=[cos*spread,-.9,sin*spread];
      named(detailRod(g,[cos*.8,deckY,sin*.8],foot,.052,'#cdbb91',true),'landing-leg-'+(i+1));
      for(const offset of [-.22,.22])detailRod(g,[cos*.65-sin*offset,-.05,sin*.65+cos*offset],foot,.023,SILVER,true);
      named(cylinder(g,.23,.055,foot,SILVER,.19,true),'landing-footpad-'+(i+1));
    }
  };
  const camera=(g:THREE.Group,p:Point3,r=.065)=>{const m=cylinder(g,r,.11,p,DARK);m.rotation.x=Math.PI/2;const lens=disk(g,[p[0],p[1],p[2]+.07],r*.7,[0,0,1],'#759db6','camera-aperture');lens.scale.y=.3;};

  if(id==='slim'){
    // Nominal pre-touchdown attitude. Actual 2024 final attitude is intentionally not reconstructed.
    const body=group('body',v(-1,0,0));
    loft(body,[[[-.68,-.75,-.55],[.68,-.75,-.55],[.68,-.75,.55],[-.68,-.75,.55]],[[-.52,1.03,-.47],[.52,1.03,-.47],[.52,1.03,.47],[-.52,1.03,.47]]],GOLD,true).name='SLIM-tapered-main-body';
    sphere(body,.47,[0,.1,0],'#bdc9c8').name='structural-propellant-tank-schematic';
    const legs=group('legs',v(0,-.7,.7));
    const contacts:Point3[]=[[0,-1.04,.42],[-.78,.12,.63],[.78,.12,.63],[-.6,1.17,.58],[.6,1.17,.58]];
    contacts.forEach((p,i)=>{const q:Point3=[p[0]*.75,Math.max(-.7,Math.min(.95,p[1])),p[2]-.23];detailRod(legs,q,p,.04,SILVER,true);const pad=mesh(legs,new THREE.IcosahedronGeometry(i===0?.17:.13,1),'#a79b84',p,true);pad.name=i===0?'primary-crush-pad':'auxiliary-crush-pad-'+i;});
    const prop=group('propulsion',v(0,-1.15,0));for(const x of [-.32,.32]){engine(prop,.18,-.79,x,-.15);}for(const x of [-.57,.57]){disk(prop,[x,.72,0],.045,[Math.sign(x),0,0],DARK,'RCS-nozzle');}
    const solar=group('solar',v(0,0,-1));
    box(solar,[1.07,1.46,.025],[0,.16,-.54],BLUE,true).name='SLIM-body-mounted-solar-array';for(let i=0;i<7;i++)box(solar,[.008,1.46,.03],[-.48+i*.16,.16,-.56],'#8ca4ba',true);for(let j=0;j<10;j++)box(solar,[1.07,.008,.03],[0,-.52+j*.15,-.56],'#8ca4ba',true);
    const ins=group('instruments',v(1,.3,.6));camera(ins,[.38,-.64,.53],.09);camera(ins,[-.30,-.64,.53],.065);box(ins,[.25,.24,.21],[.44,.30,.53],SILVER,true).name='multiband-camera-package';disk(ins,[.44,.30,.66],.075,[0,0,1],DARK,'MBC-aperture');
    const av=group('avionics',v(1,.6,-.5));box(av,[.32,.24,.44],[-.24,.58,0],GREEN);box(av,[.30,.25,.40],[.22,.58,0],DARK);return true;
  }
  // Chinese sample-return landers and Vikram have separate, identifiable decks and deployment hardware.
  const ce3=id==='change-3',ch3=id==='chandrayaan-3';
  const body=group('body',v(-1,.25,0));
  const outline:Point3[]=[[-.70,0,-.82],[.70,0,-.82],[.90,0,-.58],[.90,0,.58],[.7,0,.82],[-.7,0,.82],[-.9,0,.58],[-.9,0,-.58]];
  loft(body,[outline.map(([x,,z]):Point3=>[x,-.22,z]),outline.map(([x,,z]):Point3=>[x,.64,z])],GOLD,true).name=ch3?'Vikram-cut-corner-body':'Change-lander-octagonal-deck';
  for(const x of [-.38,.38])sphere(body,.29,[x,.15,0],SILVER).name='lander-tank-functional-volume';
  if(!ch3){if(!ce3)engine(body,.26,-.23);box(body,[1.55,.055,1.4],[0,.66,0],SILVER,true).name='upper-deck';}
  const legs=group('legs',v(0,-.9,0));legs4(legs,ch3?1.9:1.85,.50);
  const ins=group('instruments',v(1,.5,.5));
  if(ch3){
    const prop=group('propulsion',v(0,-1.3,0));for(const x of [-.53,.53])for(const z of [-.45,.45])engine(prop,.15,-.21,x,z);
    for(const x of [-.76,.76])for(const z of [-.57,.57]){disk(prop,[x,.35,z],.035,[Math.sign(x),0,0],DARK,'attitude-thruster');disk(prop,[x*.85,.35,z*1.33],.035,[0,0,Math.sign(z)],DARK,'attitude-thruster');}
    camera(ins,[-.45,.4,.83],.07);camera(ins,[.45,.4,.83],.06);detailRod(ins,[.6,.65,.45],[.92,.85,.65],.012,SILVER,true).name='Langmuir-probe';
    box(ins,[.28,.18,.21],[-.76,.62,-.42],SILVER,true).name='ChaSTE-functional-package';
    const payload=group('payload',v(0,0,1.3));
    for(const x of [-.27,.27]){const ramp=box(payload,[.20,.04,1.65],[x,-.27,1.37],SILVER,true);ramp.rotation.x=.55;ramp.name='Pragyan-deployment-ramp';}
    box(payload,[.42,.22,.48],[0,-.46,1.83],GOLD,true).name='Pragyan-rover-envelope';
    for(const s of [-1,1])for(const z of [1.66,1.84,2.02]){const w=cylinder(payload,.07,.045,[s*.24,-.58,z],DARK,.07,true);w.rotation.z=Math.PI/2;}
    const solar=group('solar',v(0,0,-1));box(solar,[1.40,.70,.028],[0,.18,-.84],BLUE,true).name='Vikram-side-solar-array';
    for(let i=0;i<8;i++)box(solar,[.008,.7,.032],[-.66+i*.19,.18,-.86],'#91a7bb',true);for(const x of [-.91,.91])box(solar,[.025,.63,.6],[x,.22,.05],BLUE,true).name='Vikram-side-cell-surface';
    return true;
  }
  const solar=group('solar',v(1.25,.2,-.6));
  for(const s of [-1,1]){detailRod(solar,[s*.8,.55,0],[s*1.12,.55,0],.025,SILVER,true);panel(solar,[s*1.65,.55,0],1.05,ce3?1.45:1.35,'deployed-lander-solar-wing');}
  if(ce3){
    const prop=group('propulsion',v(0,-1.35,.5));for(const x of [-.8,.8])disk(prop,[x,.3,.5],.04,[Math.sign(x),0,0],DARK,'attitude-thruster');engine(prop,.25,-.24);
    const payload=group('payload',v(0,1.1,.65));box(payload,[.68,.24,.72],[0,.84,0],GOLD,true).name='Yutu-rover-body';
    for(const side of [-1,1])panel(payload,[side*.54,.98,0],.38,.65,'Yutu-deployed-solar-wing');
    for(const s of [-1,1])for(const z of [-.27,0,.27]){const w=cylinder(payload,.10,.07,[s*.38,.73,z],DARK,.10,true);w.rotation.z=Math.PI/2;}
    detailRod(payload,[0,.96,.23],[0,1.34,.23],.025,SILVER,true);box(payload,[.29,.10,.11],[0,1.34,.23],SILVER,true);
    for(const x of [-.27,.27]){const ramp=box(payload,[.19,.045,1.65],[x,.07,1.25],SILVER,true);ramp.rotation.x=.68;ramp.name='Yutu-transfer-ramp';}
    camera(ins,[.55,.75,.42],.07);box(ins,[.32,.25,.32],[-.55,.76,-.30],SILVER,true).name='lunar-ultraviolet-telescope-envelope';dish(ins,[.60,.9,-.28],.22,[.3,.8,-.4],'lander-communication-antenna');
  }else{
    const ascent=group('stage-2',v(0,1.25,0));
    loft(ascent,[outline.map(([x,,z]):Point3=>[x*.65,.69,z*.65]),outline.map(([x,,z]):Point3=>[x*.60,1.39,z*.60])],GOLD,true).name='sample-return-ascent-stage';
    box(ascent,[.68,.045,.60],[0,1.42,0],SILVER,true);engine(ascent,.16,.70);
    const dock=group('docking',v(0,1.8,.4));cylinder(dock,.22,.12,[0,1.52,0],DARK,.22,true).name='ascent-docking-interface';cylinder(dock,.10,.12,[0,1.63,0],SILVER,.10,true).name='sample-container-functional-volume';
    detailRod(ins,[.67,.67,.38],[1.1,.78,.9],.05,SILVER,true).name='surface-sampling-arm-upper';detailRod(ins,[1.1,.78,.9],[1.34,-.26,1.30],.035,SILVER,true);box(ins,[.25,.12,.17],[1.34,-.32,1.30],DARK,true).name='sample-scoop';
    detailRod(ins,[-.7,.8,.48],[-.7,-.74,.48],.035,SILVER,true).name='drill-sampling-mechanism';box(ins,[.25,.28,.22],[-.7,.56,.48],DARK,true).name='drill-drive-envelope';camera(ins,[-.50,1.0,.62],.07);
    const shield=group('heatshield',v(1.4,0,0));cylinder(shield,.44,.07,[3.1,-.72,0],DARK,.44,true).name='separate-Earth-return-capsule-heatshield';cylinder(shield,.43,.55,[3.1,-.42,0],SILVER,.20,true).name='separate-return-capsule-reference';
  }
  return true;
}

import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

type P = Point3
export const vec = (x:number,y:number,z:number) => new THREE.Vector3(x,y,z)

// A gridded cell sheet with clipped outboard corners. All the cell lines are
// in one draw call, and share the clipping / picking semantics of the panel.
export function hardware(c:ModelBuilderContext){
  const {mesh,face,cylinder,detailRod,SILVER,DARK,GOLD}=c
  function panel(group:THREE.Group,at:P,width:number,depth:number,
    {rotation=new THREE.Euler(),cols=12,rows=6,near=0,far=0,color='#203e69',name='photovoltaic-panel'}={}) {
    const u=width/2,v=depth/2
    const points:P[]=[[-u,0,-v],[-u,0,v],[u-far,0,v]]
    if(far)points.push([u,0,v-far])
    points.push([u,0,-v+near])
    if(near)points.push([u-near,0,-v])
    const root=face(group,points,'#a7b2b8',true)
    root.name=name
    // Draw the front and back at distinct depths to avoid coplanar flicker.
    const front=face(group,points.map(([x,,z])=>[x*.981,.008,z*.979]),color,true)
    root.add(front)
    const grid:number[]=[]
    const stripe=(x:number,z:number,x2:number,z2:number)=>{
      grid.push(x,.010,z,x,.010,z2,x2,.010,z2,x,.010,z,x2,.010,z2,x2,.010,z)
    }
    for(let i=1;i<cols;i++){
      const x=i*width/cols-u,w=width*(i%3===0?.0017:.00074)
      stripe(x-w,-v+.014+Math.max(0,x-u+near),x+w,v-.014-Math.max(0,x-u+far))
    }
    for(let j=1;j<rows;j++){
      const z=j*depth/rows-v,w=depth*(j%3===0?.002:.001)
      stripe(.012-u,z-w,u-.012-Math.max(0,near-z-v,far+z-v),z+w)
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(grid,3))
    geo.computeVertexNormals()
    root.add(mesh(group,geo,'#7590a5',undefined,true))
    points.forEach((p,i)=>root.add(detailRod(group,p,points[(i+1)%points.length],.008,SILVER,true)))
    for(const f of [-.34,.34])root.add(detailRod(group,[-u,-.015,depth*f],[u-Math.max(0,far+depth*f-v,near-depth*f-v),-.015,depth*f],.012,'#b7ab86',true))
    root.position.set(...at)
    root.rotation.copy(rotation)
    return root
  }
  // +Y is boresight before the two-axis gimbal transformation.
  function reflector(group:THREE.Group,at:P,r:number,axis:P,color='#dbded7',ribs=0) {
    const section=Array.from({length:19},(_,i)=>new THREE.Vector2(r*i/18,.333*r*(i/18)**2))
    const dish=mesh(group,new THREE.LatheGeometry(section,72),color,at,true)
    dish.name='parabolic-reflector'
    const lip=mesh(group,new THREE.TorusGeometry(r,r*.014,8,72),ribs?'#dfbe70':SILVER,[0,r/3,0],true)
    lip.rotation.x=Math.PI/2;dish.add(lip)
    for(let i=0;i<(ribs||3);i++){
      const a=i*Math.PI*2/(ribs||3),cs=Math.cos(a),sn=Math.sin(a)
      if(ribs){
        const profile=[0,.21,.4,.6,.8,1].map(t=>vec(r*t*cs,r*(.333*t*t+.005),r*t*sn))
        dish.add(mesh(group,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(profile),12,r*.004,6),'#604428',undefined,true))
      }
      if(!ribs||i%(ribs/4)===0)dish.add(detailRod(group,[r*.94*cs,.304*r,r*.94*sn],[0,.79*r,0],.012*r,DARK,true))
    }
    dish.add(cylinder(group,.075*r,.19*r,[0,.84*r,0],GOLD,r*.05,true))
    dish.add(cylinder(group,.18*r,.12*r,[0,0,0],DARK,r*.155,true))
    dish.quaternion.setFromUnitVectors(vec(0,1,0),vec(...axis).normalize())
    return dish
  }
  function lens(group:THREE.Group,at:P,r:number,length:number,axis:P=[0,0,1],color=SILVER) {
    const tube=cylinder(group,r,length,at,color,r*1.16)
    tube.add(cylinder(group,r*1.17,r*.14,[0,length/2,0],'#354354'))
    tube.add(cylinder(group,r,r*.025,[0,length/2+r*.077,0],'#0d1a22'))
    tube.add(cylinder(group,r*.68,r*.025,[0,length/2+r*.096,0],'#30566e'))
    tube.quaternion.setFromUnitVectors(vec(0,1,0),vec(...axis).normalize())
    return tube
  }
  return {panel,reflector,lens}
}

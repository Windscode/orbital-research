import * as THREE from 'three'
import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'

export type Profile=[number,number][]
export type Pose=readonly (readonly number[])[]
export const X:P=[1,0,0],Y:P=[0,1,0],Z:P=[0,0,1],zero:P=[0,0,0]
export const signs=[-1,1] as const
export const span=(a:P,b:P,t:number):P=>[0,1,2].map(i=>a[i]+t*(b[i]-a[i])) as P
export const add=(a:P,b:P):P=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const move=(p:P,v:P,length:number):P=>[p[0]+length*v[0],p[1]+length*v[1],p[2]+length*v[2]]
export const col=(r:Pose,j:number):P=>[r[0][j],r[1][j],r[2][j]]
export const unit=(a:P,b:P):P=>vec(b).sub(vec(a)).normalize().toArray()
export const cross=(a:P,b:P):P=>vec(a).cross(vec(b)).normalize().toArray()
export const reference=(origin:P,u:P,v:P,w:P)=>(a:number,b:number,c:number):P=>
  move(move(move(origin,u,a),v,b),w,c)
const vec=(p:P)=>new THREE.Vector3(...p)
const {PI}=Math

// Group the fittings of one material and one named assembly in one draw call.
// Keep the mutable origins in model metres so hiding a module does not move
// any attached equipment. All parent transforms share a single display scale.
export class Detail {
  positions:number[]=[]
  indices:number[]=[]
  normals:number[]=[]
  constructor(readonly name:string,readonly colour:string,readonly internal:boolean){}
  put(geo:THREE.BufferGeometry,p:P=zero,axis:P=Y){
    const q=new THREE.Quaternion().setFromUnitVectors(vec(Y),vec(axis).normalize())
    geo.applyQuaternion(q).translate(...p)
    const base=this.positions.length/3
    const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal')
    for(let i=0;i<pos.count;i++){
      this.positions.push(pos.getX(i),pos.getY(i),pos.getZ(i))
      this.normals.push(norm.getX(i),norm.getY(i),norm.getZ(i))
    }
    const index=geo.index
    for(let i=0;i<(index?.count??pos.count);i++)this.indices.push(base+(index?index.getX(i):i))
    geo.dispose()
  }
  // Radius first, then longitudinal station. Closed profiles allow hollow
  // shells and concentric collars without opaque discs across the tunnel.
  lathe(profile:Profile,p:P=zero,axis:P=Y,n=64){
    const geo=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),n)
    // A pole has one copy on every meridian. Remove only the triangles
    // whose two pole vertices coincide before exporting the indexed mesh.
    if(profile.some(([r])=>r===0)){
      const idx=geo.index!,keep:number[]=[]
      for(let i=0;i<idx.count;i+=3){
        const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]
        if(tri.filter(k=>profile[k%profile.length][0]===0).length<2)keep.push(...tri)
      }
      geo.setIndex(keep)
    }
    this.put(geo,p,axis)
  }
  band(bottom:number,top:number,minR:number,maxR:number,n=64){
    this.tube([0,bottom,0],[0,top,0],maxR,maxR,n,true)
    this.tube([0,top,0],[0,bottom,0],minR,minR,n,true)
    this.put(new THREE.RingGeometry(minR,maxR,n).rotateX(-PI/2),[0,top,0])
    this.put(new THREE.RingGeometry(minR,maxR,n).rotateX(PI/2),[0,bottom,0])
  }
  box(p:P,d:P,yaw=0,tilt=0){
    this.put(new THREE.BoxGeometry(...d).rotateX(tilt).rotateY(yaw),p)
  }
  // Unit directions and full edge lengths, in the caller's reference frame.
  block(p:P,d:P,u:P,v:P,w:P=cross(u,v)){
    const basis=new THREE.Matrix4().makeBasis(vec(u),vec(v),vec(w))
    if(basis.determinant()<0)basis.scale(new THREE.Vector3(1,1,-1))
    this.put(new THREE.BoxGeometry(...d).applyMatrix4(basis),p)
  }
  cable(points:P[],r:number,n=6){
    for(let i=1;i<points.length;i++)this.tube(points[i-1],points[i],r,r,n)
  }
  // A convex polygon extruded in its positive normal direction.
  plate(vertices:P[],depth:P){
    const a=vertices.slice(),b=vertices.map(p=>add(p,depth))
    if(vec(depth).dot(vec(cross(unit(a[0],a[1]),unit(a[1],a[2]))))<0){a.reverse();b.reverse()}
    this.face(...b)
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.face(a[i],a[j],b[j],b[i])
    }
    this.face(...a.reverse())
  }
  tube(a:P,b:P,r:number,end=r,n=12,open=false){
    const u=vec(b).sub(vec(a))
    this.put(new THREE.CylinderGeometry(end,r,u.length(),n,1,open),span(a,b,.5),u.toArray())
  }
  disc(y:number,h:number,r:number,n=48){this.tube([0,y-h/2,0],[0,y+h/2,0],r,r,n)}
  // Wound polygons with a flat face normal, useful for angular insulation
  // blankets, conformal covers and the solar-cell bus bars.
  face(...p:P[]){
    const k=this.positions.length/3
    const normal=vec(p[1]).sub(vec(p[0])).cross(vec(p[2]).sub(vec(p[0]))).normalize().toArray()
    for(const v of p){this.positions.push(...v);this.normals.push(...normal)}
    for(let i=2;i<p.length;i++)this.indices.push(k,k+i-1,k+i)
  }
  geometry(){
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3))
    geo.setIndex(this.indices)
    return geo
  }
}
export class Part {
  details=new Map<string,Detail>()
  constructor(readonly id:string,readonly direction:P){}
  add(name:string,colour:string,internal=false,displayName?:string){
    const tag=this.id+'-'+name
    let detail=this.details.get(tag)
    if(!detail){detail=new Detail(displayName??tag,colour,internal);this.details.set(tag,detail)}
    return detail
  }
  finish(c:Context,size:number){
    const g=c.group(this.id,vec(this.direction))
    g.scale.setScalar(size)
    for(const d of this.details.values()){
      const mesh=c.mesh(g,d.geometry(),d.colour,zero,!d.internal)
      if(d.internal)mesh.userData.layer='internal'
      mesh.name=d.name
    }
    return g
  }
}

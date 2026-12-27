import * as THREE from 'three'
import { Part, X, Y, Z } from '../modelDetail'
import { type Context, type P, vec } from '../modelAssembly'
import { addSoyuzTM } from './soyuzExterior'
import { coreArrays, mcsa } from './mirArrays'
import { transferNode, coreModule, crewQuarters, kvantOne, trusses } from './mirCore'
import { kvantTwo, kristall, dockingModule, spektr, priroda } from './mirRadial'

// NASA TM-107502 fig.2 (Mir axes), TP-1998-208920 pp.49–50 (occupancy).
// Right-handed display vector [-X_Mir, Z_Mir, Y_Mir]. The origin is the
// transfer node. +X display looks at the front Soyuz; +Y at Priroda.
// The docking planes are visual reference stations, not surveyed datums.
export const MIR_SCALE=.171
const nose=1.45
const rear=nose-13.13
const aft=rear-5.80
const base:P=[nose,0,0],kvant:P=[rear,0,0],back:P=[-1,0,0]

export function buildMir(c:Context) {
  // All transforms live on part groups. Local +Y for each module points
  // out from its docking face. Exploded directions use display axes.
  function mount(id:string,offset:P,p:P,x:P,y:P,draw:(g:Part)=>void) {
    const part=new Part(id,offset)
    draw(part)
    const group=part.finish(c,MIR_SCALE)
    const u=vec(x),v=vec(y)
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,v,u.clone().cross(v)))
    group.position.copy(vec(p).multiplyScalar(MIR_SCALE))
  }
  mount('body',[-.66,.06,.14],base,Y,back,coreModule)
  mount('docking',[.19,0,0],base,Y,back,transferNode)
  mount('solar',[-.61,-.33,-1.14],base,Y,back,coreArrays)
  mount('crew',[-.5,.11,1.47],base,Y,back,crewQuarters)
  mount('kvant',[-1.37,0,0],kvant,Y,back,kvantOne)
  mount('propulsion',[-1.39,.16,1.38],kvant,Y,back,trusses)
  mount('mcsa',[-1.56,-1.17,-.56],kvant,Y,back,mcsa)
  mount('kvant-2',[0,0,1.66],[0,0,nose],Y,Z,kvantTwo)
  mount('spektr',[0,0,-1.71],[0,0,-nose],Y,[0,0,-1],spektr)
  mount('instruments',[0,1.69,.03],[0,nose,0],Z,Y,priroda)
  mount('kristall',[0,-1.58,0],[0,-nose,0],X,[0,-1,0],kristall)
  mount('shuttle-dock',[0,-2.49,0],[0,-nose-13.73,0],X,[0,-1,0],dockingModule)
  addSoyuzTM(c,'tm23',MIR_SCALE,[aft,0,0],X,Y)
  addSoyuzTM(c,'tm24',MIR_SCALE,base,back,Y)
  return true
}

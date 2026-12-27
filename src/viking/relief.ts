import {clamp,eyes} from './stereo'
import {leg,pivot,sampler,type Operation} from './kinematics'
import type {Pixel,TerrainPoint,V} from './stereo'

export type Place='all'|'103'|'107'|'site'
export type View={place:Place;az:number;alt:number;colour:boolean}
export const start:View={place:'all',az:-26,alt:47,colour:true}
const centres:Record<Place,V>={
  all:[.958,-1.11,3.06],'103':[.963,-1.08,2.592],'107':[.929,-1.47,2.846],site:[.62,-.2,1.23],
}
const extents:Record<Place,Pixel>={all:[2.18,1.7],'103':[.96,.65],'107':[.78,.52],site:[6.35,4.9]}
const sizes:Record<Place,number>={all:.5,'103':.2,'107':.2,site:1}
export const viewAt=(place:Place):View=>({...start,place,az:place==='site'?-33:place==='all'?-26:-27,
  alt:place==='site'?42:place==='all'?47:57})
export function frame(view:View,width:number,height:number){
  const {place,az,alt}=view,a=az*Math.PI/180,e=alt*Math.PI/180
  const [x,y,z]=centres[place],c=Math.cos(a),s=Math.sin(a),se=Math.sin(e),ce=Math.cos(e)
  const [w,h]=extents[place]
  const scale=Math.min((width-28)/w,(height-54)/h)
  function xy(p:V):V{
    const u=y-p[1],v=p[2]-z,d=u*s+v*c,up=x-p[0]
    return [width*.5+scale*(u*c-v*s),height*.48-scale*(se*d+ce*up),se*up-ce*d]
  }
  return {xy,scale,size:sizes[place],centre:centres[place]}
}

const ramps=[[51,104,148],[68,153,168],[157,202,195],[244,188,114],[252,234,175]]
export const stops=ramps.map(rgb=>'rgb('+rgb.join(',')+')').join(',')
function rgb(v:number){
  const f=clamp(v,0,1)*4,i=Math.min(3,Math.floor(f))
  return ramps[i].map((v,k)=>Math.round(v+(ramps[i+1][k]-v)*(f-i)))
}
const palette=Array.from({length:256},(_,j)=>rgb(j/255))
const grey=Array.from({length:256},(_,i)=>Array(3).fill(clamp(Math.round((i-21)*2.1),12,255)))

/** Orthographic projection with a per-pixel depth buffer. No surface
 * interpolated over occlusions. Each splat is a display mark only. */
export function draw(
  canvas:HTMLCanvasElement,view:View,cloud:TerrainPoint[],selected:V|null,
  markers:V[],mark:number,arm?:{op:Operation;extension:number},
){
  const context=canvas.getContext('2d',{willReadFrequently:true})
  if(!context)return
  const ctx=context
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(width<60||height<60)return
  const ratio=Math.min(window.devicePixelRatio||1,1.6)
  const w=canvas.width=Math.round(width*ratio),h=canvas.height=Math.round(height*ratio)
  const {xy,scale,size,centre}=frame(view,width,height)
  ctx.scale(ratio,ratio)
  ctx.fillStyle='#0b2130';ctx.fillRect(0,0,width,height)
  function line(points:V[],colour:string,stroke=1,fill?:string){
    ctx.beginPath()
    points.forEach((p,i)=>{const [x,y]=xy(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)})
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    ctx.strokeStyle=colour;ctx.lineWidth=stroke;ctx.stroke()
  }
  function circle(p:V,r:number,stroke:string,fill='',lw=1.5){
    const [x,y]=xy(p)
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI)
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.stroke()
  }
  const isSite=view.place==='site'
  const increment=isSite?.5:view.place==='all'?.2:.1
  for(let i=-12;i<=12;i++){
    const y=Math.round(centre[1]/increment)*increment+i*increment
    const z=Math.round(centre[2]/increment)*increment+i*increment
    line([[1.06,y,-5],[1.06,y,9]],'#244052',.65)
    line([[1.06,-6,z],[1.06,5,z]],'#244052',.65)
  }
  if(isSite){
    // Use the three gauge readings, not an equilateral footprint.
    const deck:V[]=[]
    for(const i of [0,1,2] as const){
      const a=i*2*Math.PI/3,c=Math.cos(a),s=Math.sin(a)
      const p=(x:number,y:number,z:number):V=>[x,y*c-z*s,y*s+z*c]
      for(const sign of [-1,1])deck.push(p(0,sign*.545,.638))
      const gear=leg(i)
      line([gear.inner,gear.joint,gear.outer],'#98acb3',1.6)
      line([gear.station(.79,0),gear.upper,gear.joint],'#f2d0a2',2)
      const pad=Array.from({length:28},(_,j)=>gear.station(gear.radius+.19*Math.cos(j*Math.PI/14),
        gear.x+.017,.225*Math.sin(j*Math.PI/14)))
      line(pad,'#b5c9c8',1.3,'#415566')
    }
    // Sort the six perimeter vertices in the LSCS Y/Z plane.
    deck.sort((a,b)=>Math.atan2(a[1],a[2])-Math.atan2(b[1],b[2]))
    const bottom=deck.map(([,y,z]):V=>[.46,y,z])
    line(bottom,'#69808a',1,'#2d4351')
    deck.forEach((a,i)=>line([a,bottom[i]],'#b7c4c6'))
    line(deck,'#e7dcc3',1.7,'#4a6270')
    const antenna:V=[-.65,0,-.43]
    line([[0,0,-.43],antenna],'#e8dfca',2)
    line(Array.from({length:32},(_,j):V=>[antenna[0]-.31*Math.sin(j*Math.PI/16),
      .38*Math.cos(j*Math.PI/16),antenna[2]-.22*Math.sin(j*Math.PI/16)]),'#ced7d8',1,'#aeb9b7')
    for(const [i,e] of eyes.entries()){
      line([[0,e[1],e[2]],e],'#e8e1d1',4)
      circle(e,4.5,'#071c2b',i?'#77e2ef':'#ffb36a')
    }
  }
  const raster=ctx.getImageData(0,0,w,h),d=raster.data
  const depths=new Float32Array(w*h).fill(-Infinity)
  const hit=new Int32Array(w*h).fill(-1)
  const radius=Math.max(1.2,Math.min(5.2,scale*.0034))*ratio
  const delta:[number,number][]=[]
  for(let y=-Math.floor(radius);y<=radius;y++)for(let x=-Math.floor(radius);x<=radius;x++){
    if(x*x+y*y<=radius*radius)delta.push([x,y])
  }
  for(let i=0;i<cloud.length;i++){
    const p=cloud[i],v=p.position
    const [a,b,z]=xy(v),x=Math.round(a*ratio),y=Math.round(b*ratio)
    if(x<0||x>=w||y<0||y>=h)continue
    const [red,green,blue]=view.colour?palette[clamp(Math.round((1.02-v[0])*2125),0,255)]:grey[p.dn]
    for(let n=0;n<delta.length;n++){
      const px=x+delta[n][0],py=y+delta[n][1]
      if(px<0||px>=w||py<0||py>=h)continue
      const j=py*w+px
      if(z<=depths[j])continue
      depths[j]=z;hit[j]=i
      d[4*j]=red;d[4*j+1]=green;d[4*j+2]=blue
    }
  }
  ctx.putImageData(raster,0,0)
  if(isSite&&selected){
    line([eyes[0],selected],'#ffb36a',1.5);line([eyes[1],selected],'#77e2ef',1.5)
  }
  // Marks are the printed map heights, before any comparison with the cloud.
  for(let i=0;i<markers.length;i++){
    circle(markers[i],i===mark?7:3.6,'#0b1e2e',i===mark?'#ffb262':'#fcf8dc',1.5)
    if(i===mark)circle(markers[i],10,'#ffe7bc')
  }
  if(selected&&mark<0){
    circle(selected,8,'#071620','',4)
    circle(selected,8,'#fff6cc')
    circle(selected,2,'#151f2a','#ffac60',1)
  }
  if(arm){
    const {op,extension}=arm
    const {axis,hinge,tip,station,D}=sampler(op,extension)
    const initial=sampler(op,op.initial).tip,end=sampler(op,op.end).tip
    // Always draw on top so the nominal trajectory remains visible even
    // below the apparent surface. No interpolation of terrain holes.
    line([pivot,hinge,axis,tip],'#081728',isSite?5:3)
    line([pivot,hinge,axis,tip],'#f7d29d',isSite?2.5:1.5)
    if(view.place===op.fig){
      line([station(D-.2,.215),station(D-.07,.215),station(D-.07,.247),tip,
        station(D-.07,.183),station(D-.07,.215)],'#fffff1',1.5,'#6e402ec2')
    }
    line([initial,end],'#091522',4)
    ctx.setLineDash([5,4]);line([initial,end],'#ffc695',2);ctx.setLineDash([])
    for(const p of [initial,end])circle(p,4.5,'#ffdda4','#0b2234')
    circle(tip,7,'#071b29','#ff9760',2)
    circle(tip,10,'#ffce9e')
  }
  const len=size*scale
  ctx.fillStyle='#071a29de';ctx.fillRect(9,height-44,len+26,34)
  ctx.beginPath();ctx.moveTo(21,height-24);ctx.lineTo(21,height-18);ctx.lineTo(21+len,height-18)
  ctx.lineTo(21+len,height-24);ctx.lineWidth=1.6;ctx.strokeStyle='#e8efe8';ctx.stroke()
  ctx.fillStyle='#e8efe8';ctx.font='12px sans-serif';ctx.textAlign='center'
  ctx.fillText(size===1?'1 m':Math.round(size*100)+' cm',21+len/2,height-25)
  // Horizontal direction of travel from the deck towards +Z.
  const sx=width-38,sy=38
  const dir=xy([centre[0],centre[1],centre[2]+1])
  const dx=(dir[0]-width*.5)/scale,dy=(dir[1]-height*.48)/scale
  ctx.beginPath();ctx.moveTo(sx-14*dx,sy-14*dy);ctx.lineTo(sx+14*dx,sy+14*dy)
  ctx.strokeStyle='#cee9e8';ctx.stroke()
  ctx.fillText('+Z',sx+26*dx,sy+26*dy+4)
  return (x:number,y:number)=>{
    const index=markers.findIndex(p=>{
      const [a,b]=xy(p)
      return Math.hypot(a-x,b-y)<10
    })
    if(index>=0)return {index,point:null}
    for(let r=0;r<=8;r++)for(let k=0;k<Math.max(1,8*r);k++){
      const a=k*Math.PI/Math.max(1,4*r)
      const i=Math.round((x+r*Math.cos(a))*ratio),j=Math.round((y+r*Math.sin(a))*ratio)
      if(i>=0&&i<w&&j>=0&&j<h&&hit[i+j*w]>=0)return {point:cloud[hit[i+j*w]],index:-1}
    }
    return null
  }
}

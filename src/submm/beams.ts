/** HGBS TAN samples and Planck NESTED pixel centres. All map coordinates
 * are zero-based displayed SPIRE pixels, x to the right and y down.
 * The binary layout and the reference values are built by submm_beams.py. */
export type Field = 'aquila'|'polaris'
export type Position = {x:number;y:number}
export type Sample = Position & {id:number;intensity:number;hits:number;variance:number}
type Pair = [number,number]
export interface Meta {
  field:Field; side:number; pad:number; scale:number; divisor:number; pixelArcsec:number
  spireFwhm:number; hfiFwhm:number; bytes:number; sha256:string; count:number; centres:number
  spire:{
    url:string; sha256:string; offset:number|null; obs:number[]
    crval:Pair; crpix:Pair; cdelt:Pair; origin:Pair
  }
  hfi:{url:string; headerSha256:string; spans:[number,number,string][]}
  sourcePeak:[number,number,number]; maxError:number; rmsError:number
  checks:[number,number,number,number,number,number][]
  metrics:{correlation:number; bias:number; scatter:number; peak:number}[]
}

export const native=24.9, match=278.4, limit=360
export const names:Record<Field,string>={aquila:'天鹰座分子云',polaris:'北极星弥漫云'}
/** Round once before assigning a sign. A rounded zero has no sign. */
export const reading=(value:number,digits=2,plus=false)=>{
  const rounded=Math.abs(value).toFixed(digits)
  return (Number(rounded)===0?'':value<0?'−':plus?'+':'')+rounded
}
export const minutes=(arcsec:number)=>reading(arcsec/60,3).replace(/0$/,'')
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
const ok=(condition:boolean)=>{if(!condition)throw new Error('星图数据与索引不符')}
export const isCentre=(p:Position,n:number)=>p.x>=-.5&&p.y>=-.5&&p.x<n-.5&&p.y<n-.5
const rad=Math.PI/180

/** Invert the two undistorted RA---TAN/DEC--TAN, FK5 J2000 WCS.
 * East is left only at the projection origin; this matters near Polaris. */
export function equatorial({spire:s}:Meta,p:Position){
  const a0=s.crval[0]*rad,d0=s.crval[1]*rad
  const x=(s.origin[0]+p.x+1-s.crpix[0])*s.cdelt[0]*rad
  const y=(s.origin[1]-p.y+1-s.crpix[1])*s.cdelt[1]*rad
  const q=Math.cos(d0)-y*Math.sin(d0)
  const ra=((a0+Math.atan2(x,q))/rad+360)%360
  const dec=Math.atan2(Math.sin(d0)+y*Math.cos(d0),Math.hypot(q,x))/rad
  return {ra,dec}
}

export function unpack(meta:Meta,buffer:ArrayBuffer){
  const {side:n,pad,count,scale,divisor}=meta
  ok(buffer.byteLength===meta.bytes&&n===360&&pad===64&&count<2048&&meta.pixelArcsec===10
    &&meta.spireFwhm===native&&meta.hfiFwhm===match)
  const data=new DataView(buffer),width=n+2*pad
  const raster=new Float32Array(width*width)
  let k=0
  for(let i=0;i<raster.length;i++,k+=2)raster[i]=scale*Math.sinh(data.getInt16(k,true)/divisor)
  const pixels:Sample[]=[]
  for(let j=0;j<count;j++,k+=24){
    const p={id:data.getUint32(k,true),x:data.getFloat32(k+4,true),y:data.getFloat32(k+8,true),
      intensity:data.getFloat32(k+12,true),hits:data.getUint32(k+16,true),variance:data.getFloat32(k+20,true)}
    ok(p.hits>0&&p.variance>0&&Number.isFinite(p.intensity)&&Math.abs(p.x-n/2)<n/2+16
      &&Math.abs(p.y-n/2)<n/2+16&&(!j||p.id>pixels[j-1].id))
    pixels.push(p)
  }
  const cells=new Uint16Array(n*n)
  for(let y=0;y<n;y++){
    let x=0
    while(x<n){
      const len=data.getUint8(k),index=data.getUint16(k+1,true)
      ok(len>0&&len<=n-x&&index<count)
      cells.fill(index,n*y+x,n*y+x+len)
      x+=len;k+=3
    }
  }
  const centres=pixels.filter(p=>isCentre(p,n))
  ok(k===buffer.byteLength&&centres.length===meta.centres)
  return {meta,width,raster,cells,pixels,centres}
}
export type Dataset=ReturnType<typeof unpack>

/** Difference of circular Gaussian variances, in SPIRE pixels. */
export function kernel(target:number){
  const sigma=Math.sqrt(Math.max(0,target*target-native*native)/(8*Math.LN2))/10
  const radius=Math.ceil(4*sigma)
  const weights=Float64Array.from({length:radius*2+1},(_,i)=>
    radius?Math.exp(-.5*((i-radius)/sigma)**2):1)
  const norm=weights.reduce((a,b)=>a+b,0)
  return {sigma,radius,weights:weights.map(v=>v/norm)}
}

/** The extra halo is real sky. Leave a one-pixel border for bilinear
 * interpolation of HEALPix centres up to half a pixel outside the grid. */
export function smooth({raster,width,meta:{pad}}:Dataset,target:number){
  if(!Number.isFinite(target)||target<native||target>limit)throw new RangeError('角尺度超出范围')
  if(target===native)return raster
  const {radius:r,weights:w}=kernel(target)
  ok(r<pad)
  const row=new Float32Array(raster.length),out=new Float32Array(raster.length)
  const left=pad-1,right=width-left,len=w.length
  for(let j=left-r;j<right+r;j++)for(let x=left;x<right;x++){
    const i=j*width+x
    let a=0
    for(let h=0;h<len;h++)a+=w[h]*raster[i+h-r]
    row[i]=a
  }
  for(let j=left;j<right;j++)for(let x=left;x<right;x++){
    const i=j*width+x
    let a=0
    for(let h=0;h<len;h++)a+=w[h]*row[i+(h-r)*width]
    out[i]=a
  }
  return out
}

export function at(d:Dataset,map:Float32Array,p:Position){
  const {width:w,meta:{pad}}=d
  const i=Math.floor(p.x),j=Math.floor(p.y),x=p.x-i,y=p.y-j,a=(j+pad)*w+i+pad
  return (map[a]*(1-x)+map[a+1]*x)*(1-y)+(map[a+w]*(1-x)+map[a+w+1]*x)*y
}

export function compare(d:Dataset,target:number){
  const map=smooth(d,target)
  const rows=d.centres.map(p=>({...p,raw:at(d,d.raster,p),value:at(d,map,p)}))
  const n=rows.length
  let mean=0,hfi=0
  for(const t of rows){mean+=t.value/n;hfi+=t.intensity/n}
  let xx=0,xy=0,yy=0,error=0
  for(const t of rows){
    const x=t.value-mean,y=t.intensity-hfi
    xx+=x*x;xy+=x*y;yy+=y*y;error+=(x-y)**2
  }
  return {map,rows,target,mean,hfi,bias:mean-hfi,correlation:xy/Math.sqrt(xx*yy),scatter:Math.sqrt(error/n)}
}
export type Comparison=ReturnType<typeof compare>
export type Selected=Comparison['rows'][number]

/** Grid hit first. If a cropped sliver is from an out-of-frame centre,
 * snap to the nearest displayed centre instead. */
export function select(rows:Selected[],d:Dataset,x:number,y:number){
  const n=d.meta.side
  const j=d.cells[clamp(Math.round(y),0,n-1)*n+clamp(Math.round(x),0,n-1)]
  const direct=rows.find(p=>p.id===d.pixels[j].id)
  if(direct)return direct
  const dist=(p:Position)=>(p.x-x)**2+(p.y-y)**2
  return rows.reduce((a,p)=>dist(p)<dist(a)?p:a)
}

export function step(rows:Selected[],here:Selected,dx:number,dy:number){
  let best=here,min=Infinity
  for(const p of rows){
    const x=p.x-here.x,y=p.y-here.y,along=x*dx+y*dy,across=x*dy-y*dx
    if(along<=0||Math.abs(across)>along+1e-7)continue
    const weight=along**2+1.8*across**2
    if(weight<min){min=weight;best=p}
  }
  return best
}

export type State={field:Field;target:number;offset:boolean;id:number}
export function state(hash:string):State{
  const q=new URLSearchParams(hash.split('?')[1])
  const f=q.get('field')==='polaris'?'polaris':'aquila'
  const v=Number(q.get('fwhm')),id=Number(q.get('hp'))
  return {field:f,target:v>=native&&v<=limit?Math.round(v*10)/10:match,
    offset:f==='aquila'&&q.get('offset')!=='0',id:Number.isInteger(id)&&id>0&&id<12*2048**2?id:0}
}
export function address({field,target,offset,id}:State){
  const q=new URLSearchParams({view:'submm',field,fwhm:String(target)})
  if(field==='aquila')q.set('offset',offset?'1':'0')
  if(id>0)q.set('hp',String(id))
  return '#/research?'+q
}

export function csv(meta:Meta,comparison:Comparison,offset:number){
  const header='field,hfi_galactic_nested_nside2048,ra_fk5_deg,dec_fk5_deg,spire_fits_pixel1,spire_fits_pixel2,hfi_857_MJy_sr,hfi_hits,hfi_var_MJy2_sr2,spire_350_original_MJy_sr,fwhm_arcsec,added_MJy_sr,spire_blurred_plus_offset_MJy_sr,difference_MJy_sr'
  return [header,...comparison.rows.map(p=>{
    const {ra,dec}=equatorial(meta,p)
    return [meta.field,p.id,ra.toFixed(7),dec.toFixed(7),(meta.spire.origin[0]+p.x+1).toFixed(4),
      (meta.spire.origin[1]-p.y+1).toFixed(4),p.intensity,p.hits,p.variance,p.raw.toFixed(6),
      comparison.target,offset,(p.value+offset).toFixed(6),(p.value+offset-p.intensity).toFixed(6)].join(',')
  })].join('\r\n')+'\r\n'
}

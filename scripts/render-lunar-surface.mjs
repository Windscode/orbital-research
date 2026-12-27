/**
 * Generate the Moon for the orbit player from the SVS #4720 height field and
 * WAC albedo. These are rendered illustrations, never inputs to the contacts.
 * Run lro_pass.py first, then node scripts/render-lunar-surface.mjs <cache>.
 */
import {readFile, mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import sharp from 'sharp'
import {loadTypeScript} from './load-typescript.mjs'
import orbit from '../public/data/lro/orbit.json' with {type:'json'}
const {cameraAxes, coverCamera, stateAt, norm} = loadTypeScript('src/lunar/geometry.ts')
const cache = process.argv[2] ?? 'kernels', dir = 'public/images/lro'
await mkdir(dir,{recursive:true})
async function file(name, digest) {
  const bytes = await readFile(join(cache,name))
  if (createHash('sha256').update(bytes).digest('hex')!==digest) throw Error('Check SVS #4720 file '+name)
  return sharp(bytes)
}
const tif = await file('ldem_16_uint.tif','45a2b32d56e81ed30db07fead8abc842b249b6511219d9ca2c53f81bc2dc5d62')
const color = await file('lroc_color_poles_4k.tif','918649a7f8ed2f1329b2cd95bb0d25483befdcb60ae1a66db681a637cc21344f')
const dem = await tif.toColourspace('grey16').raw({depth:'ushort'}).toBuffer()
const z = new Uint16Array(dem.buffer,dem.byteOffset,dem.length/2)
const W=5760,H=2880, da=Math.PI/H, cell=1737400*da
const albedo = await color.resize(W,H).removeAlpha().raw().toBuffer()
const map = Buffer.alloc(W*H*3)
const sun = stateAt(orbit,3600).sun
const [sx,sy,sz] = sun.map(x=>x/norm(sun))
// Approximate single-scattering relief. East/west gradient baseline widens
// near the poles to keep the differentiation scale close to 1.9 km.
for(let j=0; j<H; j++) {
  const lat=Math.PI/2-(j+0.5)*da, cl=Math.cos(lat), sl=Math.sin(lat)
  const stride=Math.min(300,Math.max(1,Math.round(1/cl)))
  const n=Math.max(0,j-1)*W, s=Math.min(H-1,j+1)*W
  for(let i=0; i<W; i++) {
    const lon=(i+0.5)*da-Math.PI, co=Math.cos(lon), si=Math.sin(lon)
    const p=j*W+i, k=3*p
    const dzE=(z[j*W+(i+stride)%W]-z[j*W+(i-stride+W)%W])/(4*cell*stride*cl)
    const dzN=(z[n+i]-z[s+i])/(4*cell)
    const f=sx*co+sy*si
    const normalLight=cl*f+sl*sz
    const e=-sx*si+sy*co, a=-sl*f+cl*sz
    const light=(normalLight-dzE*e-dzN*a)/Math.sqrt(1+dzE*dzE+dzN*dzN)
    let lit = normalLight>-.067 && light>0
    // Local tangent-plane horizon test for shadows near the terminator.
    if (lit && normalLight<.34 && cl>.03) {
      for (let t=1;t<72;t=t*1.28+1) {
        const row=Math.round(j-a*t)
        if(row<0 || row>=H) break
        const q=row*W+(Math.round(i+e*t/cl)+W)%W
        if((z[q]-z[p])*.5>cell*t*(normalLight+.5*t*da)) {lit=false;break}
      }
    }
    const intensity=lit?1.38*Math.pow(light,.47):0
    const ambient=.069+.07*Math.max(0,co*cl)
    for(let channel=0;channel<3;channel++){
      const base=albedo[k+channel], c=(base-145)*1.2+145
      const blue=channel===2?1.055:channel===1?1.011:.985
      map[k+channel]=Math.min(255, Math.max(0,Math.round(c*blue*(intensity+ambient*(.75+.28*channel)))))
    }
  }
}
const surface = sharp(map,{raw:{width:W,height:H,channels:3}})
await surface.clone().resize(4096).webp({quality:93,effort:5}).toFile(dir+'/lunar-surface.webp')
await surface.clone().resize(1440).webp({quality:89}).toFile(dir+'/track-map.webp')
const {right,up,out} = cameraAxes(coverCamera)
const size=2880
const rgba=Buffer.alloc(size*size*4)
for(let j=0;j<size;j++) for(let i=0;i<size;i++){
  const x=2*(i+.5)/size-1, y=1-2*(j+.5)/size, zz=1-x*x-y*y
  if(zz<0) continue
  const z=Math.sqrt(zz)
  const component=k=>x*right[k]+y*up[k]+z*out[k]
  const u=(Math.atan2(component(1),component(0))+Math.PI)/da-.5
  const v=(Math.PI/2-Math.asin(component(2)))/da-.5
  const a=Math.floor(u),b=Math.floor(v),fx=u-a,fy=v-b
  const idx=4*(j*size+i)
  const p=(i,j)=>(Math.min(H-1,Math.max(0,j))*W+(i+W)%W)*3
  const p00=p(a,b),p10=p(a+1,b),p01=p(a,b+1),p11=p(a+1,b+1)
  for (let c=0;c<3;c++) {
    const sample=(1-fy)*((1-fx)*map[p00+c]+fx*map[p10+c])+fy*((1-fx)*map[p01+c]+fx*map[p11+c])
    rgba[idx+c] = Math.round(sample*(.88+.12*z))
  }
  rgba[idx+3]=255
}
for(const width of [688,1440]) {
  const image=await sharp(rgba,{raw:{width:size,height:size,channels:4}}).resize(width)
    .sharpen({sigma:.86,m1:.56,m2:1.3}).webp({quality:95,effort:6}).toFile(dir+'/globe-'+width+'.webp')
  console.log(width,image.size)
}
// The inline first paint uses exactly the same projection, lighting and data.

const placeholder = await sharp('public/images/lro/globe-688.webp')
  .resize(104).webp({ quality: 70, effort: 6 })
  .toFile('src/lunar/globe-first.webp')
console.log('inline moon', placeholder.size)

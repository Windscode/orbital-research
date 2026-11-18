import {fromArrayBuffer} from 'geotiff';
import {assetUrl} from './assetUrl';

export interface SceneWindow {
  id: string; col: number; row: number; width: number; height: number; lon: number; lat: number;
  pixels: number; fill: number; cloud: number; water: number; dropped: number;
  file: string; bytes: number; sha256: string;
}
export interface SceneManifest {
  product: string; scene: string; item: string; date: string; time: string; crs: string; sceneCloudCover: number;
  width: number; height: number; transform: number[]; bands: string[]; windows: SceneWindow[];
  sourceFiles: {key: string; file: string; sha256: string; bytes: number}[];
}
export const sceneAsset=(file:string)=>assetUrl('/data/landsat7-delta/'+file);
export const windowTitle=(id:string)=>id==='east'?'东侧条带':'近中线';

export async function loadWindow(tile:SceneWindow, signal:AbortSignal) {
  const response=await fetch(sceneAsset(tile.file),{signal});
  if (!response.ok) throw new Error('未取得 GeoTIFF');
  const bytes=await response.arrayBuffer();
  if (bytes.byteLength!==tile.bytes) throw new Error('GeoTIFF 长度有误');
  if (crypto.subtle) {
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    if (Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==tile.sha256) throw new Error('GeoTIFF 摘要不符');
  }
  const image=await (await fromArrayBuffer(bytes,signal)).getImage();
  if(image.getWidth()!==tile.width||image.getHeight()!==tile.height||image.getSamplesPerPixel()!==5) throw new Error('波段或尺寸有误');
  const samples=await image.readRasters({interleave:true,signal});
  if (!(samples instanceof Uint16Array)||samples.length!==tile.width*tile.height*5) throw new Error('像元类型有误');
  return samples;
}
export function reflectance(dn:number) { return dn*0.0000275-0.2; }
export function displayByte(dn:number) { return Math.round(255*Math.pow(Math.max(0,Math.min(1,reflectance(dn)/0.27)),1/1.55)); }

export function drawWindow(canvas:HTMLCanvasElement, data:Uint16Array, overlay:boolean) {
  const context=canvas.getContext('2d');
  if (!context) return;
  const image=context.createImageData(canvas.width,canvas.height);
  for(let k=0, p=0;k<data.length;k+=5,p+=4){
    const fill=!!(data[k+3]&1);
    for(let c=0;c<3;c++) image.data[p+c]=fill?(overlay?[234,141,84][c]:0):displayByte(data[k+c]);
    image.data[p+3]=255;
  }
  context.putImageData(image,0,0);
}

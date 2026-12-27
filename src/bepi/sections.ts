export type Projection = {
  axes: string
  area: number
  drawingTolerance: number
  paths: number[][]
}

export type Shape = {
  id: string
  file: string
  vertices: number
  plates: number
  center: number
  frame: number
  surface: number
  low: number[]
  high: number[]
  axes: string[]
}

export type Catalog = {
  host: string
  files: Record<string, string>
  parts: Shape[]
}

export type Range = [number,number]
export type Span = {low:number; high:number; length:number}

export function span(shape:Shape,axis:string):Span {
  const index = 'XYZ'.indexOf(axis)
  if (axis.length !== 1 || index < 0) throw new RangeError('Unknown shape axis')
  const low=shape.low[index], high=shape.high[index]
  return {low, high, length:high-low}
}

// The plotted outlines are already unioned in Python. Even-odd parity also
// handles holes and disconnected contours. A half-open x interval counts
// shared vertices only once. At the rightmost edge take the left-hand limit.
export function sweep(paths:number[][],x:number):Range[] {
  const hits:number[]=[]
  for (const ring of paths) {
    for (let i=0,j=ring.length-2;i<ring.length;j=i,i+=2) {
      const a=ring[j],b=ring[i]
      if ((a<=x && x<b)||(b<=x && x<a)) hits.push(ring[j+1]+(x-a)/(b-a)*(ring[i+1]-ring[j+1]))
    }
  }
  hits.sort((a,b)=>a-b)
  const ranges:Range[]=[]
  for(let i=0;i+1<hits.length;i+=2) {
    if(hits[i+1]-hits[i]>1e-10)ranges.push([hits[i],hits[i+1]])
  }
  return ranges
}

export function chord(paths:number[][],horizontal:Span,cursor:number) {
  const x=horizontal.low+horizontal.length*cursor/1000
  const ranges=sweep(paths,cursor===1000?horizontal.high-horizontal.length*1e-9:x)
  return {x,ranges,length:ranges.reduce((s,[a,b])=>s+b-a,0)}
}

export function readShape(query:string, shapes:Shape[]) {
  const q=new URLSearchParams(query)
  const shape=shapes.find(s=>s.id===q.get('shape')) ?? shapes[0]
  const axes=shape.axes.find(a=>a===q.get('plane')) ?? shape.axes[0]
  const raw=q.get('cursor')||''
  const cursor=/^\d{1,4}$/.test(raw) && Number(raw)<=1000 ? Number(raw) : 604
  return {shape,axes,cursor}
}

export function toPath(paths:number[][]) {
  return paths.map(ring=>'M'+ring.join(' ')+'Z').join('')
}

export function cursorFromX(value:number, offset:number, width:number) {
  return Math.max(0,Math.min(1000,Math.round((value-offset)*1000/width)))
}

export function scaleMark(visible:number) {
  const initial=visible*.21
  const base=10**Math.floor(Math.log10(initial))
  return ([5,2,1].find(k=>base*k<=initial)??1)*base
}

import type { KnowledgeGraphData } from './types'
import type { Edge } from './graphLayout'

export type Hop = { at: string; next: string; edge: Edge; reversed: boolean }
type Adjacency = Map<string, Hop[]>
export type PathMode = 'all' | 'prerequisite'

/** In exploration mode keep the source orientation even when the reader walks backwards. */
export function conceptNetwork(graph:KnowledgeGraphData,mode:PathMode): Adjacency {
  const network:Adjacency = new Map(graph.nodes.map(n=>[n.id,[]]))
  for(const edge of graph.edges){
    if(mode==='prerequisite'&&edge.type!=='prerequisite')continue
    if(!network.has(edge.from)||!network.has(edge.to))continue
    network.get(edge.from)!.push({at:edge.from,next:edge.to,edge,reversed:false})
    if(mode==='all')network.get(edge.to)!.push({at:edge.to,next:edge.from,edge,reversed:true})
  }
  const weight=({edge,reversed}:Hop)=>(edge.type==='prerequisite'?0:edge.type==='coupling'?1:2)+(reversed?3:0)
  for(const [id,hops] of network){
    // Several arguments can connect the same two lessons. Prefer an original
    // direction, and count a given lesson sequence only once.
    const unique=new Set<string>()
    network.set(id,hops.sort((a,b)=>weight(a)-weight(b)||(a.next<b.next?-1:a.next>b.next?1:0)).filter(h=>{
      if(unique.has(h.next))return false
      unique.add(h.next);return true
    }))
  }
  return network
}

/** Breadth-first distances + a shortest-path DAG. Count every shortest route,
 * enumerate just enough to show alternatives without materialising them all. */
export function traceConcepts(network:Adjacency,from:string,to:string,limit=4){
  const paths:Hop[][]=[]
  if(!network.has(from)||!network.has(to))return {paths,count:0}
  const depth=new Map([[from,0]]),counts=new Map([[from,1]]),parents=new Map<string,Hop[]>()
  const queue=[from]
  for(let i=0;i<queue.length;i++){
    const at=queue[i],d=depth.get(at)!
    if(d>=(depth.get(to)??Infinity))break
    for(const hop of network.get(at)!){
      const {next}=hop
      if(!depth.has(next)){
        depth.set(next,d+1)
        parents.set(next,[])
        queue.push(next)
      }
      if(depth.get(next)!==d+1)continue
      parents.get(next)!.push(hop)
      counts.set(next,(counts.get(next)??0)+counts.get(at)!)
    }
  }
  function collect(id:string,tail:Hop[]){
    if(paths.length>=limit)return
    if(id===from){paths.push(tail);return}
    for(const hop of parents.get(id)??[])collect(hop.at,[hop,...tail])
  }
  collect(to,[])
  return {paths,count:counts.get(to)??0}
}

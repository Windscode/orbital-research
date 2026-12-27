import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const {conceptNetwork,traceConcepts}=loadTypeScript('src/conceptPaths.ts')
const graph=JSON.parse(readFileSync(new URL('../research/knowledge-graph.json',import.meta.url),'utf8'))
const ids=graph.nodes.map(n=>n.id)
let tested=0
for (const mode of ['all','prerequisite']){
 const net=conceptNetwork(graph,mode)
 const backwards=conceptNetwork({...graph,edges:graph.edges.slice().reverse()},mode)
 const d=ids.map((_,i)=>ids.map((_,j)=>i===j?0:Infinity))
 for(const e of graph.edges){
  if(mode==='prerequisite'&&e.type!=='prerequisite')continue
  const a=ids.indexOf(e.from),b=ids.indexOf(e.to)
  assert.ok(a>=0&&b>=0&&a!==b)
  d[a][b]=1
  if(mode==='all')d[b][a]=1
 }
 for(let k=0;k<ids.length;k++)
  for(let i=0;i<ids.length;i++)
   for(let j=0;j<ids.length;j++)d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j])
 const ways=ids.map((_,i)=>ids.map((_,j)=>Number(i===j)))
 const maxDepth=Math.max(...d.flat().filter(Number.isFinite))
 for(let depth=1;depth<=maxDepth;depth++)
  for(let i=0;i<ids.length;i++)
   for(let j=0;j<ids.length;j++){
    if(d[i][j]!==depth)continue
    for(let k=0;k<ids.length;k++)if(d[k][j]===1&&d[i][k]===depth-1)ways[i][j]+=ways[i][k]
   }
 for(const [i,a] of ids.entries())for(const [j,b] of ids.entries()){
  const result=traceConcepts(net,a,b)
  assert.equal(result.count,ways[i][j])
  assert.equal(result.paths.length,Math.min(4,ways[i][j]))
  assert.deepEqual(result,traceConcepts(backwards,a,b))
  assert.equal(new Set(result.paths.map(p=>p.map(h=>h.next).join('/'))).size,result.paths.length)
  if(mode==='all')assert.ok(result.count>0)
  for(const path of result.paths){
    assert.equal(path.length,d[i][j])
    let id=a
    for(const h of path){
      assert.equal(h.at,id)
      assert.equal(h.at,h.reversed?h.edge.to:h.edge.from)
      assert.equal(h.next,h.reversed?h.edge.from:h.edge.to)
      assert.ok(graph.edges.includes(h.edge)&&h.edge.reason.length>0)
      if(mode==='prerequisite')assert.ok(!h.reversed&&h.edge.type==='prerequisite')
      id=h.next
    }
    assert.equal(id,b)
  }
  tested++
 }
 assert.equal(traceConcepts(net,'missing','missing').count,0)
}
console.log('PASS concept paths: '+tested+' endpoint pairs and modes, independent all-pairs distances, shortest path counts, direction, stable alternatives and evidence.')

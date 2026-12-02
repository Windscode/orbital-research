import plates from '../research/instrument-plates-v23.json'

export const mesh = {
  id: 'optical-ring',
  image: 'data/tool-atlas/optical-ring.webp',
  title: '光学转接环的体网格',
  resourceIds: ['gmsh'],
  caption: '旋转转接环，沿轴线剖切并检查四面体单元。',
  credit: '本站 Gmsh 教学样件',
  method: '',
  units: '',
  sources: [{ label: 'Gmsh 项目', url: 'https://gmsh.info/' }],
}
const order = ['mro-groundtrack', 'su2-mach', mesh.id, 'landsat-delta']
export const items = order.map((id) => [...plates.plates, mesh].find((p) => p.id === id)!)
export const names = ['SPICE', 'SU2', 'Gmsh', 'GDAL']
export function plateAddress(id: string, keepTask = true) {
  const p = new URLSearchParams(location.hash.split('?')[1])
  p.delete('read')
  p.delete('bench')
  p.delete('step')
  if (!keepTask) p.delete('task')
  if (id) p.set('plate', id)
  else p.delete('plate')
  return '#/resources' + (p.size ? '?' + p : '')
}

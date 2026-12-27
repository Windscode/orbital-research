import type { BuiltModel } from '../modelGeometry'

// NASA TP-1998-208920, pp. 49–50. These are snapshots of connected
// vehicles only, between the two dockings of Progress M-32.
export type MirEra = 'tm23' | 'handover' | 'tm24'

export function mirRemoved(era:MirEra):string[] {
  if(era==='tm23')return ['tm24']
  if(era==='tm24')return ['tm23']
  return []
}

// For standalone viewers. The main viewer merges mirRemoved with its
// own assembly filters, so that a manual isolation remains reversible.
export function setMirConfiguration(model:Pick<BuiltModel,'parts'>,era:MirEra) {
  const removed=mirRemoved(era)
  for(const {id,group} of model.parts) {
    if(id==='tm23'||id==='tm24')group.visible=!removed.includes(id)
  }
}

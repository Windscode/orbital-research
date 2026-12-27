const editorialOrder=['sdo-may14-flare','viking-12a001-bb1','insight-seis-shield','webb-lights-out-inspection','apollo11-eagle-descent','clipper-array-deployed','landsat7-pearl-delta-scene','diagram-six-dof-coupling']
export function compareMedia(a: {id:string},b:{id:string}){
 const ai=editorialOrder.indexOf(a.id),bi=editorialOrder.indexOf(b.id)
 return (ai<0?100:ai)-(bi<0?100:bi)
}

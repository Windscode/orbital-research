import {cachedResource} from './cachedResource'
import {assetUrl} from './assetUrl'
import {checkedObservations,readSession,snapshotFile,type StationId,type Dataset} from './slrObservations'

export const folder=assetUrl('/data/lageos-slr/')
async function loadRecord(id:StationId|'simosato-full'){
  const response=await fetch(folder+snapshotFile(id))
  if(!response.ok)throw new Error('无法读取 '+snapshotFile(id))
  return readSession(await response.text())
}
export const observations=cachedResource<Dataset>(async()=>{
  const [greenbelt,tsukuba,simosato,full]=await Promise.all([
    loadRecord('greenbelt'),loadRecord('tsukuba'),loadRecord('simosato'),loadRecord('simosato-full')
  ])
  return checkedObservations({normal:{greenbelt,tsukuba,simosato},full})
})

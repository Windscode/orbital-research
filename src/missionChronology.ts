import archive from '../research/mission-bulletins-v20.json'
import update from '../research/mission-updates-v26.json'
import type {Source} from './types'

interface Mission {
 id:string; name:string; scope:string; headline:string; summary:string
 briefings:string[]
 reviewedOn:string
 measures:{label:string; value:string; source:string}[]
 entries:{date:string; label:string; kind:string; title:string; detail:string; sources:string[]}[]
 related?:{label:string;href:string}|null
 image?:NonNullable<typeof archive.missions[number]['image']>
}

// The December 2 material is a frozen snapshot, including plans current on
// that date. Keep later evidence beside it without backdating the review.
export const missionSources:Record<string,Source>={...archive.sources,...update.sources}
const records=new Map<string,Mission>()
for(const {briefing,...m} of archive.missions){
 records.set(m.id,{...m,reviewedOn:archive.reviewedOn,briefings:[briefing]})
}
for (const change of update.missions) {
 const prior=records.get(change.id)
 if (!prior && !(change.name && change.scope && change.headline && change.summary && change.measures))
   throw Error('Missing initial mission record: '+change.id)
 const events=[...(prior?.entries||[]),...change.entries].sort((a,b)=>a.date.localeCompare(b.date))
 records.set(change.id,{
   ...prior,...change,
   name:change.name??prior!.name,
   scope:change.scope??prior!.scope,
   headline:change.headline??prior!.headline,
   summary:change.summary??prior!.summary,
   measures:change.measures??prior!.measures,
   reviewedOn:update.reviewedOn,
   briefings:[...change.briefings,...(prior?.briefings||[])],
   entries:events,
 })
}
export const missions=Array.from(records.values())
export const briefingMissions=new Map<string,string>(missions.flatMap(m=>m.briefings.map(id=>[id,m.id] as const)))
export const missionHref=(id:string)=>'#/intelligence?view=missions&mission='+encodeURIComponent(id)
export const hasSupersedingEvent=(mission:Mission,index:number)=>{
 const row=mission.entries[index]
 return row.kind==='planned'&&row.date<=mission.reviewedOn&&mission.entries.some((e,i)=>i>index&&e.kind==='confirmed'&&e.date>=row.date)
}

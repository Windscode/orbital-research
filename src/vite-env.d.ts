/// <reference types="vite/client" />

declare module 'virtual:orbital-references' {
  const references: import('./catalog').ResearchCatalog['references'];
  export default references;
}
declare module 'virtual:orbital-route-links' {
  const links: import('./catalog').ResearchCatalog['routeLinks'];
  export default links;
}
declare module 'virtual:orbital-profiles' {
  const profiles: ReadonlyMap<string,()=>Promise<import('./types').Vehicle>>
  export default profiles
}
declare module 'virtual:orbital-fleet' {
  const fleet: import('./missionIndexData').MissionVehicle[];
  export default fleet;
}
declare module 'virtual:orbital-review-flags' {
  type Status = 'verified'|'blocked'|'pending'|'na'
  const flags: Record<string,{homepage:Status; docs:Status; application:Status; license:Status}>
  export default flags
}
declare module 'virtual:orbital-directory' {
  const records: import('./fleetDirectoryData').DirectoryVehicle[]
  export default records
}
declare module 'virtual:orbital-fleet-terms' {
  const terms: Record<string,string>
  export default terms
}
declare module 'virtual:orbital-search-headings' {
  const headings: import('./search/documents').SearchHeading[]
  export default headings
}
declare module 'virtual:orbital-search-text' {
  const terms: Record<string,string>
  export default terms
}

import TerrainScene from './TerrainScene'
import {baseline,lineOfSight} from './ground'
export default function ProfileCover(){
 return <TerrainScene site={baseline} p={lineOfSight(baseline,17)} labels={false}/>
}

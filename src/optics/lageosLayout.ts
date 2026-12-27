import * as THREE from 'three'
import { reflectorSites, deg } from './geometry'
// Model X,Y,Z correspond to the report's x,z,−y. East and north on the
// tangent plane determine the orientation even at the poles (longitude 0).
export function lageosLayout() {
  return reflectorSites.map((site) => {
    const az = site.longitude * deg,
      lat = site.latitude * deg
    const direction = new THREE.Vector3(
      Math.cos(lat) * Math.cos(az),
      Math.sin(lat),
      -Math.cos(lat) * Math.sin(az),
    )
    const east = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az))
    return { ...site, direction, east, north: direction.clone().cross(east) }
  })
}

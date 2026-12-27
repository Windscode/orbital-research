import * as THREE from 'three'
import sharp from 'sharp'

const viewpoints = {
  'mercury': [2.09, 1.39, 2.79],
  'gemini': [1.92, 1.59, 3.08],
  'starliner': [-2.32, 1.68, 2.47],
  'dragon-2': [2.816, 2.2, 0.97],
  'orion': [-2.92, 2.16, 0.77],
  'apollo-lm': [1.55, 1.15, 3.3],
  euclid:[2.13,2.57,-3.8],
  'space-shuttle':[2.60,2.30,2.18],
  'apollo-csm':[-1.85,2.43,2.37],
  jwst:[1.95,1.47,3.61],
  hubble:[-2.28,2.75,2.87],
  shenzhou:[1.34,2.12,3.51],
  mro:[.84,1.87,2.27],
  tianzhou:[1.67,2.1,4.6],'tiangong-2':[-1.85,2.65,4.6],
  iss:[.72,1.32,3.32],
  tiangong:[.65,2.9,2.2],
  'tianwen-2':[1.86,1.99,2.26],
  bepicolombo: [-2.2, -3.6, 2.5],
  lro: [-1.36, 2.66, 2.08],
  ladee: [1.15,.76,2.22],
  'queqiao-2': [1.42,1.78,2.31],
  odyssey: [1.94,1.21,2.91],
  'lageos-1': [1.47,1.66,1.18],
  'osiris-rex': [1.10, 2.70, -2.45],
  dawn: [2.30, 2.50, -1.80],
  juno: [0.55, 2.48, 1.55],
  kepler: [1.12, 1.23, 2.54],
  lucy: [.28,3.18,-1.79],
  insight: [-.24,2.07,2.63],
  cassini: [2.01, .95, 2.70],
  'new-horizons': [2.765, 1.21, 1.66],
  huygens: [1.62, 1.25, 2.22],
  'mars-express': [1.04, -.965, -3.7],
  'venus-express': [1.5, 1.65, 1.58],
  rosetta: [1.83, 1.87, -1.65],
  'voyager-1':[1.26,1.41,2.44],galileo:[-2.11,1.07,1.24],
  gaia: [0.7, 1.65, 3.68],
  planck: [0.7, 1.4, 2.43],
  herschel: [1.6, 1.06, 2.05],
}

// Drawing from the exported mesh keeps the thumbnail, internal assemblies
// and part picker in register. A depth buffer resolves PV cells above their
// supporting honeycomb instead of relying on triangle centroid ordering.
export async function writeScienceFlightPortrait(built, id, filename) {
  const view = viewpoints[id]
  if (!view) return false
  // Keep Huygens' upper rim clear of the descent-module cutaway.
  const image = await rasterPortrait(built, built.meshes, view, 1120, 896, false, id==='huygens' ? 62 : 0)
  // Each MARSIS arm alone extends 20 m. Enlarge the bus separately.
  // Huygens, by contrast, completely conceals its landing module before entry.
  const detail = {
    'mercury': {"label":"MA-6   /   RETROPACK","groups":["heatshield","propulsion"],"view":[0.27,-3.33,0.82]},
    juno: {label:'MWR   /   1.25-22 GHz',groups:['body','vault','hga','propulsion','mwr','junocam','optics','trackers','particles'],view:[.85,.47,2.9]},
    'gaia': {"label":"FOCAL PLANE   /   106 CCD","groups":["focal-plane"],"view":[0,0,3.5],"internal":true},
    'gemini': {"label":"GT VIII   /   ESP","groups":["service","eva","propulsion","oams-8"],"view":[0.64,-3.31,1.17]},
    'starliner': {"label":"CFT   /   AFT ARRAY","groups":["service","solar","propulsion","escape"],"view":[0.52,-3.45,0.85]},
    'dragon-2': {label:'CREW-13   /   IDSS',groups:['docking'],view:[1.1,3,.5]},
    'orion': {label:'ARTEMIS II   /   REENTRY',groups:['crew','docking','heatshield'],view:[-2.6,1.05,1.35]},
    'apollo-lm': {label: 'LM-5   /   ASCENT', groups: ['stage-2', 'docking', 'communications', 'rcs'], view: [1.48, 1.3, 2.84]},
    euclid: {label:'VIS  /  36 CCDs',groups:['vis','fgs'],view:[-3.8,-.46,-1.4],internal:true},
    'apollo-csm': {label:'CSM-107   /   CELLS',groups:['equipment'],view:[-2.20,1.43,-2.82],internal:true},
    hubble: {label:'SM4   /   2009.05',groups:['cos','stis','acs','nicmos','wfc3','avionics','fps','trackers'],view:[1.62,-3.52,1.61],internal:true},
    'osiris-rex': {label:'TAGSAM',groups:['tagsam-head'],view:[1.30,-1.50,-2.00]},
    dawn: {label:'IPS   /   FT1–3',groups:['body','vir','fc','grand','ion-thrusters'],view:[1.60,0.18,3.40]},
    lucy: {label:'IPP   /   2023.11.01',groups:['pointing-platform','llorri','ltes','lralph','ttcam'],view:[.21,1.1,-2.16]},
    rosetta: {label:'PHILAE',groups:['payload','philae'],view:[.45,-1.13,-2.38]},
    'voyager-1': {label:'SCAN PLATFORM',groups:['instruments'],view:[1.09,1.07,2.06]},
    galileo: {label:'HGA   /   1993',groups:['antenna'],view:[.91,1.14,2.65]},
    shenzhou: {label:'REENTRY',groups:['crew','seats','recovery','heatshield'],view:[1.14,.63,-2.1]},
    bepicolombo: {label: 'MIO',groups: ['payload','mio-antenna'], view: [1.14,.8,2.7]},
    'mars-express': {
      label: 'ORBITER',
      groups: ['bus','hga','hrsc','hrsc-src','radar-box','propulsion','adcs','relay','omega','pfs','spicam','vmc','aspera'],
      view: [1.38, 1.84, -2.62],
    },
    cassini: {label: 'ISS   /   NAC + WAC', groups: ['instruments', 'filters'], view: [-.72,.38,1.05], omit:['camera-readout']},
    'new-horizons': {label:'LORRI   /   208 mm',groups:['mirrors'],view:[1.65,.79,1.06],omit:['CCD-flex']},
    huygens: {
      label: 'DESCENT MODULE',
      groups: ['descent-module', 'disr', 'fore-inlets', 'relay', 'instrument-deck'],
      view: [1.09, -.89, 1.98],
    },
  }[id]
  const output = sharp(image).resize(800, 640)
  if (detail) {
    const meshes = built.meshes.filter((mesh) => detail.groups.includes(mesh.userData.partId) && !detail.omit?.includes(mesh.name))
    const closeup = await rasterPortrait(built, meshes, detail.view, 246, 138, detail.internal)
    const label = Buffer.from(
      `<svg width="248" height="163" xmlns="http://www.w3.org/2000/svg"><rect x=".5" y=".5" width="247" height="162" rx="2" fill="#101d2d" stroke="#5b6f79"/><path d="M11 143h13" stroke="#d8b57a"/><text x="31" y="148" fill="#d8c6ae" font-family="Consolas,monospace" font-size="13" letter-spacing=".9">${detail.label}</text></svg>`,
    )
    const top=id==='bepicolombo'||id==='osiris-rex'||id==='cassini'?452:18
    const left=id==='cassini'||id==='apollo-lm'||id==='new-horizons'||id==='orion'||id==='starliner'||id==='juno'?527:25
    output.composite([
      { input: label, left, top },
      { input: closeup, left:left+1, top: top+1 },
    ])
  }
  await output.webp({ quality: 91 }).toFile(filename)
  return true
}

async function rasterPortrait(built, selectedMeshes, view, width, height, includeInternal = false, shiftY = 0) {
  const eye = new THREE.Vector3(...view).normalize()
  const horizontal = new THREE.Vector3(0, 1, 0).cross(eye).normalize()
  const vertical = eye.clone().cross(horizontal).normalize()
  const key = new THREE.Vector3(-0.44, 0.88, 0.64).normalize()
  const fill = new THREE.Vector3(0.72, 0.26, -0.88).normalize()
  const rim = new THREE.Vector3(-0.65, 0.58, -0.68).normalize()
  const halfVector = key.clone().add(eye).normalize()
  const world = new THREE.Vector3(),
    normal = new THREE.Vector3()
  const xminmax = [Infinity, -Infinity],
    yminmax = [Infinity, -Infinity]
  built.root.updateMatrixWorld(true)

  const meshes = selectedMeshes
    .filter((m) => includeInternal || m.userData.layer !== 'internal')
    .map((mesh) => {
      const geometry = mesh.geometry,
        position = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal'),
        normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
      const points = new Float32Array(position.count * 3),
        worldNormals = new Float32Array(position.count * 3)
      for (let i = 0; i < position.count; i++) {
        world.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
        const x = world.dot(horizontal),
          y = world.dot(vertical)
        points.set([x, y, world.dot(eye)], i * 3)
        xminmax[0] = Math.min(xminmax[0], x)
        xminmax[1] = Math.max(xminmax[1], x)
        yminmax[0] = Math.min(yminmax[0], y)
        yminmax[1] = Math.max(yminmax[1], y)
        normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix)
        worldNormals.set(normal.toArray(), i * 3)
      }
      return { mesh, points, normals: worldNormals }
    })
  const scale = Math.min(
    (width * 0.89) / (xminmax[1] - xminmax[0]),
    (height * 0.81) / (yminmax[1] - yminmax[0]),
  )
  const cx = (xminmax[1] + xminmax[0]) / 2,
    cy = (yminmax[1] + yminmax[0]) / 2
  const rgb = Buffer.alloc(width * height * 3),
    depth = new Float32Array(width * height).fill(-Infinity)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const falloff = Math.max(0, 1 - 1.55 * ((x / width - 0.51) ** 2 + (y / height - 0.44) ** 2))
      const l = Math.round(7 * falloff),
        p = (y * width + x) * 3
      rgb[p] = 7 + l
      rgb[p + 1] = 17 + l
      rgb[p + 2] = 31 + l * 2
    }

  const shade = new THREE.Color()
  for (const { mesh, points, normals } of meshes) {
    for (let i = 0; i < points.length; i += 3) {
      points[i] = width / 2 + (points[i] - cx) * scale
      points[i + 1] = height / 2 + shiftY - (points[i + 1] - cy) * scale
    }
    const index = mesh.geometry.index?.array,
      faces = index?.length ?? points.length / 3
    for (let f = 0; f < faces; f += 3) {
      const a = (index ? index[f] : f) * 3,
        b = (index ? index[f + 1] : f + 1) * 3,
        c = (index ? index[f + 2] : f + 2) * 3
      const ax = points[a],
        ay = points[a + 1],
        az = points[a + 2]
      const bx = points[b],
        by = points[b + 1],
        bz = points[b + 2]
      const dx = points[c],
        dy = points[c + 1],
        dz = points[c + 2]
      const area = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy)
      if (Math.abs(area) < 1e-5) continue
      normal
        .set(
          normals[a] + normals[b] + normals[c],
          normals[a + 1] + normals[b + 1] + normals[c + 1],
          normals[a + 2] + normals[b + 2] + normals[c + 2],
        )
        .normalize()
      if (normal.dot(eye) < 0) normal.negate()
      const diffuse =
        0.42 + 0.75 * Math.max(0, normal.dot(key)) + 0.19 * Math.max(0, normal.dot(fill))
      const spec = 0.13 * Math.max(0, normal.dot(halfVector)) ** 18 * mesh.material.metalness
      const edge = 0.16 * Math.max(0, normal.dot(rim)) * (1 - Math.max(0, normal.dot(eye))) ** 2
      shade.copy(mesh.material.color).multiplyScalar(diffuse)
      shade.r += spec + 0.26 * edge
      shade.g += spec + 0.54 * edge
      shade.b += spec + edge
      const color = shade.getHex(),
        red = (color >> 16) & 255,
        green = (color >> 8) & 255,
        blue = color & 255
      const left = Math.max(0, Math.floor(Math.min(ax, bx, dx))),
        right = Math.min(width - 1, Math.ceil(Math.max(ax, bx, dx)))
      const top = Math.max(0, Math.floor(Math.min(ay, by, dy))),
        bottom = Math.min(height - 1, Math.ceil(Math.max(ay, by, dy)))
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          const u = ((by - dy) * (x + 0.5 - dx) + (dx - bx) * (y + 0.5 - dy)) / area
          const v = ((dy - ay) * (x + 0.5 - dx) + (ax - dx) * (y + 0.5 - dy)) / area
          if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue
          const z = dz + u * (az - dz) + v * (bz - dz),
            n = y * width + x
          if (z < depth[n]) continue
          depth[n] = z
          rgb[n * 3] = red
          rgb[n * 3 + 1] = green
          rgb[n * 3 + 2] = blue
        }
    }
  }
  return sharp(rgb, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer()
}

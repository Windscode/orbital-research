import * as THREE from 'three';
import type {ModelBuilderContext, Point3} from './modelTypes';

// Known overall dimensions share a display scale. Internal clearances and
// optical prescriptions are deliberately outside the scope of this schematic.
export const hubbleDisplayScale = 0.4;

export function buildHubblePayload(c:ModelBuilderContext) {
  const {group, mesh, box, cylinder, detailRod, loft, SILVER, DARK} = c;
  const optics = group('instruments', new THREE.Vector3(0, 0.9, 0));
  const primaryRadius = 2.4 * hubbleDisplayScale / 2;
  const secondaryRadius = 0.305 * hubbleDisplayScale / 2;
  const bore = 0.095;
  const mirrorProfile = [
    new THREE.Vector2(bore, -0.045), new THREE.Vector2(bore, 0),
    new THREE.Vector2(primaryRadius * 0.65, 0.007), new THREE.Vector2(primaryRadius, 0.022),
    new THREE.Vector2(primaryRadius, -0.045), new THREE.Vector2(bore, -0.045),
  ];
  mesh(optics, new THREE.LatheGeometry(mirrorProfile, 64), '#95bdd0', [0, -1.14, 0]).name = 'ota-primary-with-central-bore';
  mesh(optics, new THREE.CylinderGeometry(0.083, bore, 0.38, 32, 1, true), DARK, [0, -0.95, 0]).name = 'ota-open-central-baffle';
  cylinder(optics, secondaryRadius, 0.035, [0, 1.7, 0], '#c6d8e3').name = 'ota-secondary-mirror';
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2;
    detailRod(optics, [Math.cos(angle)*0.64,1.73,Math.sin(angle)*0.64], [0,1.73,0], 0.012, SILVER);
  }

  // The radial module and the axial module move along different display axes
  // when exploded. These are viewing directions, not an EVA motion sequence.
  const camera = group('wfc3', new THREE.Vector3(1.25, 0, 0));
  const footprint = (y:number):Point3[] => [
    [0.15,y,-0.15], [0.77,y,-0.25], [0.77,y,0.25], [0.15,y,0.15],
  ];
  loft(camera, [footprint(-1.55), footprint(-1.35)], '#a1ab9a').name = 'wfc3-radial-enclosure';
  const pickoff = mesh(camera, new THREE.PlaneGeometry(0.13,0.17), '#89bace', [0,-1.45,0]);
  pickoff.name = 'wfc3-pickoff-mirror';
  pickoff.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), new THREE.Vector3(1,1,0).normalize());
  detailRod(camera, [0.025,-1.49,-0.04], [0.19,-1.49,-0.04], 0.017, SILVER);
  mesh(camera, new THREE.CylinderGeometry(0.867,0.867,0.235,20,1,true,Math.PI/2-0.34,0.68), '#b6c9c5', [0,-1.45,0]).name = 'wfc3-radiator';

  const spectrograph = group('cos', new THREE.Vector3(0, -1.3, 0));
  box(spectrograph, [0.34,0.87,0.37], [-0.24,-2.085,0.20], '#ba9966').name = 'cos-axial-enclosure';
  box(spectrograph, [0.37,0.04,0.40], [-0.24,-2.53,0.20], SILVER).name = 'cos-rear-panel';
  for (const x of [-0.37,-0.11]) {
    detailRod(spectrograph, [x,-2.525,0.13], [x,-2.59,0.13], 0.012, DARK);
  }
  detailRod(spectrograph, [-0.37,-2.59,0.13], [-0.11,-2.59,0.13], 0.012, SILVER);

  // Three guide sensors share this radial plane with WFC3. Each arc denotes
  // a bay allocation. It does not reproduce the sensor's optical bench.
  const guiders = group('avionics', new THREE.Vector3(-0.75, 0.12, -0.6));
  for (let i = 0; i < 3; i++) {
    const angle = (i+1)*Math.PI/2;
    const corners = (y:number):Point3[] => {
      const point = (r:number,a:number):Point3 => [r*Math.cos(a),y,r*Math.sin(a)];
      return [point(0.38,angle-0.4), point(0.74,angle-0.4), point(0.74,angle+0.4), point(0.38,angle+0.4)];
    };
    loft(guiders, [corners(-1.55), corners(-1.35)], '#838b8c').name = 'fine-guidance-sensor-bay';
  }
}

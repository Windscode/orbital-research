// Wahlund et al., Space Sci. Rev. 221, 1 (2025), §2.6, Tables 5, 7 and 8.
// URF positions in millimetres in JUICE_SPACECRAFT, in X,Y,Z order. Origin
// at the centre of the launcher separation plane. SCM is the sensor centre,
// RWI a unit reference hole. These are mechanical, not electrical baselines.
export const juiceRpwiPaper =
  'https://eprints.whiterose.ac.uk/id/eprint/221235/1/s11214-024-01110-0.pdf#page=29'
export const juiceSensorsMm = {
  LP1: [2484, 2895, 4377],
  LP2: [1455, -3238, 5303],
  LP3: [1455, -3238, -1849],
  LP4: [-2768, 2686, 4432],
  SCM: [6541, -857, -6205],
  RWI: [6750, -836, -6719],
} as const

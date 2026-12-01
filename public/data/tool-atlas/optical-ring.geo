// Teaching geometry of an optical-instrument mounting ring. Dimensions in mm.
// Reproduce with Gmsh 4.14.1: gmsh -3 optical-ring.geo -format msh4
SetFactory("OpenCASCADE");
base = newv; Cylinder(base) = {0,0,0, 0,0,6, 55};
neck = newv; Cylinder(neck) = {0,0,6, 0,0,16, 39};
rim = newv; Cylinder(rim) = {0,0,22, 0,0,6, 43};
assembly() = BooleanUnion{ Volume{base}; Delete; }{ Volume{neck,rim}; Delete; };
aperture = newv; Cylinder(aperture) = {0,0,-1, 0,0,30, 29};
holes() = {aperture};
For i In {0:7}
  theta = i * Pi / 4;
  bolt = newv; Cylinder(bolt) = {47*Cos(theta),47*Sin(theta),-1, 0,0,8, 3};
  holes() += {bolt};
EndFor
For i In {0:3}
  theta = (i+0.5) * Pi / 2;
  bolt = newv; Cylinder(bolt) = {36*Cos(theta),36*Sin(theta),22, 0,0,7, 2.1};
  holes() += {bolt};
EndFor
ring() = BooleanDifference{ Volume{assembly()}; Delete; }{ Volume{holes()}; Delete; };
Mesh.MeshSizeMin = 3.0;
Mesh.MeshSizeMax = 6.5;
Mesh.MeshSizeFromCurvature = 10;
Mesh.Algorithm = 6;
Mesh.Algorithm3D = 1;

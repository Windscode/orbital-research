import type {Basis} from './geometry'

/** Orthographic ray/sphere intersection. The same camera basis is used by the
 * orbit overlay, the server-rendered plate, and the interactive lunar atlas. */
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 a = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = a*2.0-1.0;
  gl_Position = vec4(uv, 0., 1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform mat3 basis;
in vec2 uv;
out vec4 frag;
const float PI = 3.141592653589793;
void main() {
  float r2 = dot(uv,uv);
  if(r2>1.0) discard;
  float z = sqrt(max(0.,1.-r2));
  vec3 v = basis*vec3(uv,z);
  vec2 st = vec2(0.5 + atan(v.y, v.x)/(2.*PI), 0.5 - asin(clamp(v.z,-1.,1.))/PI);
  // Correct the derivative across the longitude discontinuity for mipmapping.
  vec2 dx = dFdx(st), dy = dFdy(st);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  frag=vec4(textureGrad(surface,st,dx,dy).rgb*(.88+.12*z),1.);
}`

export function createGlobe(canvas:HTMLCanvasElement, image:HTMLImageElement) {
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'})
  if(!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < image.naturalWidth) return null
  const program=gl.createProgram()
  if(!program)return null
  function shader(context:WebGL2RenderingContext,type:number,source:string){
    const s=context.createShader(type)
    if(!s)return null
    context.shaderSource(s,source)
    context.compileShader(s)
    if(!context.getShaderParameter(s,context.COMPILE_STATUS)){
      context.deleteShader(s)
      return null
    }
    return s
  }
  const vs=shader(gl,gl.VERTEX_SHADER,vertex),fs=shader(gl,gl.FRAGMENT_SHADER,fragment)
  if(vs && fs) {
    gl.attachShader(program,vs)
    gl.attachShader(program,fs)
    gl.linkProgram(program)
  }
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    gl.deleteProgram(program)
    return null
  }
  gl.useProgram(program)
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  const location=gl.getUniformLocation(program,'basis')
  function dispose(){
    gl?.deleteTexture(tex)
    gl?.deleteProgram(program)
  }
  if(gl.getError()!==gl.NO_ERROR){dispose();return null}
  return {
    render(basis:Basis) {
      const dim=Math.max(1,Math.min(1600,Math.round(canvas.clientWidth*Math.min(2.5,window.devicePixelRatio||1.5))))
      if(canvas.width!==dim || canvas.height!==dim)canvas.width=canvas.height=dim
      gl.viewport(0,0,dim,dim)
      gl.uniformMatrix3fv(location,false,[...basis.right,...basis.up,...basis.out])
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    dispose,
  }
}

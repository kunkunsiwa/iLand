import { InstancedMesh, PlaneGeometry, ShaderMaterial } from 'three'
import type { Object3D } from 'three'

// Overlapping soft billows for a chimney, two narrow rising filaments for a cup.
// Work in the emitter's local space so the source follows its model and scale.
export function createVapour(parent:Object3D,kind:'smoke'|'steam',x:number,y:number,z:number,phase=0){
  const smoke=kind==='smoke',count=smoke?26:3
  const clock={value:phase}
  const material=new ShaderMaterial({
    uniforms:{clock},defines:{BILLOWS:smoke?1:0,COUNT:count},
    depthWrite:false,transparent:true,
    vertexShader:/* glsl */`
      uniform float clock;
      varying vec2 coord;
      varying float opacity;
      varying float seed;
      void main(){
        float id=float(gl_InstanceID);
        coord=uv*2.-1.;
        float size=length(modelViewMatrix[0].xyz);
        vec4 p;
        #if BILLOWS
          float t=fract(id/float(COUNT)+clock*.151);
          float birth=clock-t/.151;
          seed=birth*1.19+t*2.;
          float gust=sin(birth*1.17)+.52*sin(birth*2.23);
          vec3 offset=vec3(.22+.11*smoothstep(0.,.12,t)+t*(.45+.72*t+.31*gust)
            +.14*sin(3.7*birth)*sin(t*3.14),2.38*t+.083*sin(2.*seed)*t,.10*sin(seed)+t*.18*cos(birth));
          p=modelViewMatrix*vec4(offset,1.);
          float width=(.265+1.02*pow(t,.86))*(1.+.19*sin(3.5*birth));
          p.xy+=position.xy*size*width*vec2(1.16,1.);
          opacity=(.34+.071*sin(birth*3.))*smoothstep(0.,.032,t)*(1.-smoothstep(.30,1.,t));
        #else
          float t=uv.y;
          seed=clock*2.42+2.0944*id-7.7*t;
          float twist=sin(seed)+.32*cos(seed*1.67+id);
          vec3 offset=vec3(.021*(id-1.)+.064*t*t+.043*t*twist,.38*t,.015*cos(seed+.9));
          p=modelViewMatrix*vec4(offset,1.);
          p.x+=position.x*size*(.025+.071*t);
          opacity=.51*smoothstep(0.,.085,t)*(1.-smoothstep(.19,1.,t))*(.73+.27*sin(seed+id));
        #endif
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec2 coord;
      varying float opacity;
      varying float seed;
      void main(){
        #if BILLOWS
          vec2 q=coord+.103*sin(coord.yx*4.+seed)+.043*cos(coord.xy*7.-seed);
          float alpha=(1.-smoothstep(.05,.94,length(q)))*(1.-smoothstep(.79,1.,length(coord)));
          float light=smoothstep(-.54,.53,q.y-.67*q.x+.21*sin(seed));
          vec3 tint=mix(vec3(.31,.29,.38),vec3(1.23,1.13,1.01),light);
        #else
          float alpha=exp(-coord.x*coord.x*4.6);
          vec3 tint=vec3(1.,.96,.90);
        #endif
        gl_FragColor=vec4(tint,opacity*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const plume=new InstancedMesh(new PlaneGeometry(1,1,1,smoke?1:22),material,count)
  plume.name=smoke?'chimney smoke':'tea steam'
  plume.frustumCulled=false
  plume.raycast=()=>{}
  plume.position.set(x,y,z)
  parent.add(plume)
  return (time:number)=>{clock.value=time+phase}
}

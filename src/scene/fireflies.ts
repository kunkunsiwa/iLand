import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, MathUtils, Vector3, Vector4, type Object3D } from 'three'
import { seeded } from './sky'

export function createFireflies(){
  const random=seeded(371)
  const points:number[]=[],phases:number[]=[]
  const groups=[[-4.5,2.55],[-1.77,4.37],[3.3,3.55],[-2.49,-1.09],[.38,1.83],[5.7,1.75],[-5.91,-.35]]
  for(let i=0;i<84;i++){
    const [x,z]=groups[i%groups.length]
    points.push(x+random()*2.48-1.24,.38+random()**2*1.74,z+random()*1.92-.96)
    phases.push(random()*6.283,.63+random()*.81,.76+random()*.69)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setAttribute('seed',new Float32BufferAttribute(phases,3))
  const clock={value:0},dusk={value:0}
  const anchors=[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]
  const local=new Vector3(),target=new Vector3()
  let people:Object3D[]=[],house:Object3D
  const root=new Points(geometry,new ShaderMaterial({
    uniforms:{clock,dusk,first:{value:anchors[0]},second:{value:anchors[1]}},transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
    vertexShader:`
      attribute vec3 seed;
      uniform float clock,dusk;
      uniform vec4 first,second;
      varying float pulse,tint;
      void main(){
        float t=clock*seed.y,a=seed.x;
        vec3 p=position+vec3(.37*sin(t*.67+a)+.118*cos(t*1.62),.22*cos(t*.86+a)+.08*sin(t*1.64+a),.36*sin(t*.53+2.*a));
        float flash=.5+.5*sin(t*2.27+a+sin(t*.77));
        pulse=smoothstep(.25,.94,dusk)*(.045+.955*flash*flash);
        // Only this small group moves in from the meadow. The other lights
        // keep their old paths, including on low-power devices.
        if(gl_VertexID<14){
          vec4 anchor=gl_VertexID%2==0?first:second;
          float angle=a+t*.84+.25*sin(t*.92+a);
          float radius=.46+.22*fract(a*2.88)+.12*sin(t*.61+a);
          vec3 offset=vec3(radius*sin(angle),.66+.39*sin(a+t*.97)+.15*cos(t*1.3),radius*cos(angle));
          p=mix(p,anchor.xyz+offset,anchor.w);
          pulse=mix(pulse,smoothstep(.35,.95,dusk)*(.23+.77*flash),anchor.w);
        }
        tint=fract(5.32*a);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(312.*seed.z*(.73+.34*pulse)/max(1.,-eye.z),6.,56.);
      }`,
    fragmentShader:`
      varying float pulse,tint;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float glow=.48*exp(-5.6*r*r)+.19*exp(-2.45*r*r);
        float core=1.-smoothstep(.065,.20,r);
        vec3 light=mix(vec3(.68,1.,.19),vec3(1.,.71,.16),tint);
        gl_FragColor=vec4(mix(light,vec3(1.,1.,.72),core),pulse*(core+glow)*(1.-smoothstep(.78,1.,r)));
        #include <colorspace_fragment>
      }`,
  }))
  root.name='evening fireflies'
  root.renderOrder=5
  root.frustumCulled=false
  function follow(roots:Object3D[],cottage:Object3D){
    people=roots
    house=cottage
  }
  return {root,follow,update(t:number,night:number,mobile:boolean,dt:number,reduced:boolean){
    for(let i=0;i<people.length;i++){
      const p=anchors[i]
      people[i].getWorldPosition(target)
      house.worldToLocal(local.copy(target))
      const sheltered=local.z<2.65&&Math.abs(local.x)<1.87
      const weight=sheltered?0:MathUtils.smoothstep(night,.35,.92)
      const k=reduced||p.w<.01?1:1-Math.exp(-4.3*dt)
      p.set(MathUtils.lerp(p.x,target.x,k),MathUtils.lerp(p.y,target.y,k),MathUtils.lerp(p.z,target.z,k),
        reduced?weight:MathUtils.damp(p.w,weight,sheltered?3.6:1.4,dt))
    }
    root.visible=night>.25
    clock.value=t
    dusk.value=night
    geometry.setDrawRange(0,mobile?49:84)
  }}
}

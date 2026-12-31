import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'

// Pick a visible piece of sky once, then keep both endpoints fixed in world
// directions so a camera turn during the flight doesn't drag the streak along.
export function createMeteor(){
  const start=new Vector3(),end=new Vector3(),side=new Vector3()
  const age={value:0},strength={value:0}
  const mesh=new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({
    uniforms:{start:{value:start},end:{value:end},side:{value:side},age,strength},
    transparent:true,depthWrite:false,side:DoubleSide,toneMapped:false,
    vertexShader:/* glsl */`
      uniform vec3 start,end,side;
      uniform float age;
      varying vec2 vLocal;
      varying float vSky;
      void main(){
        float t=uv.x*1.12-.06;
        float y=uv.y*2.-1.;
        vec3 dir=mix(start,end,t)+side*y;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);
        gl_Position=vec4(clip.xy,clip.w*.99996,clip.w);
        vLocal=vec2(age-t,y);
        vSky=dir.y/max(.01,length(dir.xz))+clamp(cameraPosition.y*.019,-.05,.58);
      }`,
    fragmentShader:/* glsl */`
      uniform float age,strength;
      varying vec2 vLocal;
      varying float vSky;
      void main(){
        float back=vLocal.x,d=abs(vLocal.y);
        float width=max(.035,fwidth(d)*.66);
        float path=smoothstep(-.007,.01,back)*(1.-smoothstep(.0,.5,back))*smoothstep(-.015,.09,age-back);
        float head=length(vec2(back*19.,d));
        float core=exp(-head*head*62.);
        float tail=exp(-d*d/(width*width))*.82+.28*exp(-d*4.7);
        float glow=core+exp(-head*4.6)*.72+tail*path;
        vec3 tint=mix(vec3(.29,.62,1.),vec3(1.,.94,.76),1.-smoothstep(.0,.38,back));
        float fade=smoothstep(.0,.14,age)*(1.-smoothstep(.65,1.,age));
        gl_FragColor=vec4(tint,min(1.,glow)*fade*strength*smoothstep(.04,.13,vSky));
        #include <colorspace_fragment>
      }`,
  }))
  mesh.name='shooting-star'
  mesh.renderOrder=-94
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.material.forceSinglePass=true
  let wait=2.2,duration=1,active=false,first=true
  function launch(view:PerspectiveCamera,mobile:boolean){
    view.updateMatrixWorld()
    // Guide the opening streak through the gap between the canopy and the
    // navigation. Later arrivals can fall on either side of the viewer.
    const right=!first&&Math.random()<.24
    const x=first?(mobile?.76:.14):right?-.85+Math.random()*.61:.08+Math.random()*.79
    const y=first?.83:.69+Math.random()*.24
    first=false
    const distance=(mobile?.79:.52)*(.87+Math.random()*.27)
    const drop=(mobile?.19:.34)+Math.random()*.13
    start.set(x,y,.5).unproject(view).sub(view.position).normalize()
    end.set(x+(right?distance:-distance),y-drop,.5).unproject(view).sub(view.position).normalize()
    side.crossVectors(start,end).normalize().multiplyScalar(start.distanceTo(end)*.053)
    duration=1.05+Math.random()*.47
    age.value=0
    active=true
  }
  return {
    mesh,
    update(dt:number,amount:number,view:PerspectiveCamera,mobile:boolean,reduced:boolean){
      if(reduced||amount<.05){
        active=mesh.visible=false
        first=true
        wait=2.2
        return
      }
      strength.value=amount
      const step=Math.min(dt,.18)
      if(!active){
        wait-=step
        if(wait>0)return
        launch(view,mobile)
      }
      age.value+=step/duration
      if(age.value>=1){
        active=false
        wait=8+Math.random()*14
      }
      mesh.visible=active
    },
  }
}

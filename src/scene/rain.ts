import {
  DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Vector4, Mesh, PlaneGeometry,
  ShaderMaterial, type Object3D,
} from 'three'
import { seeded } from './sky'

// World-space rain wraps at the edges of a volume around the viewer. The
// extra small volume keeps the nearest drops visible when walking on the island.
export function createRain(house:Object3D) {
  const random=seeded(1729)
  const count=24800, eaves=48
  const seeds=new Float32Array(count*4)
  for(let i=0;i<count;i++) {
    const edge=i<eaves
    const side=i%2?1:-1
    const porch=i%4<2
    const x=edge?side*(porch?1.68:2.4):random()
    const z=edge?porch?1.73+random()*.61:random()*3.28-1.64:random()
    seeds.set([x,z,random(),random()],i*4)
  }
  const quad=new PlaneGeometry()
  const geometry=new InstancedBufferGeometry()
  geometry.setIndex(quad.index)
  geometry.setAttribute('position',quad.getAttribute('position'))
  geometry.setAttribute('seed',new InstancedBufferAttribute(seeds,4))
  const uniforms={
    shelter:{value:new Vector4(0,0,0,0)},clock:{value:0}, strength:{value:0}, night:{value:0}, pixel:{value:0},
    houseWorld:{value:house.matrixWorld},houseInverse:{value:new Matrix4()},
  }
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,side:DoubleSide,
    vertexShader:/* glsl */`
      uniform float clock,strength,pixel,night;
      uniform mat4 houseWorld,houseInverse;
      uniform vec4 shelter;
      attribute vec4 seed;
      varying vec2 vUv;
      varying float opacity;
      void main(){
        float size=seed.w;
        float speed=5.6+size*2.6;
        float alpha=.34+.44*size;
        float len=.13+.16*size;
        vec3 trail=vec3(-.115+.028*sin(clock*.81),1.,-.047);
        vec3 world;
        if(gl_InstanceID<${eaves}){
          // Water collecting on the two tiled roofs falls in separate beads.
          float age=fract(clock*(.49+size*.42)+seed.z);
          float t=min(1.,age/.65);
          float y=mix(2.35,2.23,step(1.7,seed.y))-2.26*t*t;
          world=(houseWorld*vec4(seed.x,y,seed.y,1.)).xyz;
          trail=vec3(0.,1.,0.);
          len=.022+.11*t;
          alpha*=1.-smoothstep(.58,.65,age);
        }else{
          bool nearDrop=(gl_InstanceID%26)==0;
          float span=nearDrop?12.:46.;
          vec3 p=seed.xzy*span+vec3(.115,-1.,.047)*(clock*speed);
          vec3 offset=mod(p-cameraPosition+span*.5,span)-span*.5;
          world=cameraPosition+offset;
          float dist=length(offset);
          alpha*=smoothstep(.8,3.6,dist)*(1.-smoothstep(span*.31,span*.50,dist));
          alpha*=smoothstep(-.24,.16,world.y+smoothstep(.86,1.1,length(world.xz/vec2(11.,9.8)))*12.);
          vec3 local=(houseInverse*vec4(world,1.)).xyz;
          if(abs(local.z)<1.69 && abs(local.x)<2.39 && local.y<4.49-.85*abs(local.x))alpha=0.;
          if(local.z>1.1 && local.z<2.38 && abs(local.x)<1.68 && local.y<2.99-.38*abs(local.x))alpha=0.;
          len*=smoothstep(.2,5.,dist)*.66+.34;
        }
        if(shelter.w>0.){
          vec2 delta=world.xz-shelter.xz;
          float r2=dot(delta,delta)/(shelter.w*shelter.w);
          if(r2<1. && world.y<shelter.y-.29*r2+.5*len)alpha=0.;
        }
        vec4 eye=viewMatrix*vec4(world,1.);
        vec3 axis=mat3(viewMatrix)*trail;
        vec2 direction=axis.xy*(-eye.z)+axis.z*eye.xy;
        vec2 across=normalize(vec2(direction.y,-direction.x)+vec2(.00001));
        eye.xyz+=axis*position.y*len;
        eye.xy+=across*position.x*max(.009,pixel*(-eye.z)*(1.4+size*.86));
        gl_Position=projectionMatrix*eye;
        vUv=position.xy+.5;
        opacity=alpha*strength*mix(1.,.73,night);
      }
    `,
    fragmentShader:/* glsl */`
      varying vec2 vUv;
      varying float opacity;
      void main(){
        float line=1.-smoothstep(.0,.5,abs(vUv.x-.5));
        float tail=smoothstep(0.,.16,vUv.y)*(1.-smoothstep(.13,1.,vUv.y));
        gl_FragColor=vec4(.72,.89,1.,opacity*line*tail);
        #include <colorspace_fragment>
      }
    `,
  })
  material.forceSinglePass=true
  const root=new Mesh(geometry,material)
  root.name='fine rain and roof drips'
  root.frustumCulled=false
  root.renderOrder=12
  root.visible=false
  root.raycast=()=>{}
  let target=0
  return {
    root,
    strength:uniforms.strength,shelter:uniforms.shelter,
    set(enabled:boolean){target=enabled?1:0},
    update(dt:number,reduced:boolean,lightweight:boolean,night:number,pixel:number,tier=0){
      const strength=uniforms.strength
      strength.value+=(target-strength.value)*(1-Math.exp(-dt*1.85))
      if(Math.abs(target-strength.value)<.002)strength.value=target
      root.visible=strength.value>0
      if(!root.visible)return
      geometry.instanceCount=lightweight?16400-3200*tier:count
      house.updateWorldMatrix(true,false)
      uniforms.houseInverse.value.copy(house.matrixWorld).invert()
      uniforms.clock.value+=Math.min(dt,.075)*(reduced?.38:1)
      uniforms.night.value=night
      uniforms.pixel.value=pixel
    },
  }
}

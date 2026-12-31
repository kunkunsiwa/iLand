import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  Mesh, MeshStandardMaterial, Object3D, ShaderMaterial, Vector3,
} from 'three'
import { channel, spillEnd, spillStart } from './channel'
import { createPond } from './pond'
import { seeded } from './sky'
import { createSpray } from './spray'
import type { Ground } from './ground'

export function createWater(pondAt:Vector3,lipAt:Vector3,island?:Object3D,ground?:Ground) {
  const root=new Group()
  root.name='pond-stream-and-waterfall'
  const clock={value:0},shade={value:1}
  const pond=createPond(pondAt,lipAt,clock,shade,island,ground)
  root.add(pond.root)
  const axis=lipAt.clone().sub(pondAt).setY(0).normalize()
  if(island)axis.set(0,0,1)
  const side=new Vector3(axis.z,0,-axis.x)
  const width=island?channel(spillEnd).halfWidth:.52
  const stream=36,fall=44,cols=32
  const positions:number[]=[],coords:number[]=[],indices:number[]=[]
  // The stream and free-falling sheet share the entire row at the crest.
  for(let i=0;i<=stream+fall;i++){
    const t=i/stream,d=Math.max(0,(i-stream)/fall),z=spillStart+(spillEnd-spillStart)*t
    const bank=channel(z)
    const center=i>stream?lipAt.clone().addScaledVector(axis,1.47*d).setY(lipAt.y-.18*d-8.54*d*d)
      :island?new Vector3(bank.x,bank.y,z):pondAt.clone().lerp(lipAt,t).add(new Vector3(0,.022*(1-t),0))
    for(let j=0;j<=cols;j++){
      const u=j/cols
      const r=i<=stream&&island?bank.halfWidth:width*(1-.15*Math.sin(d*3.14)+.26*d*d)
      const p=center.clone().addScaledVector(side,(u*2-1)*r)
      positions.push(p.x,p.y,p.z)
      coords.push(u,i<=stream?t-1:d)
      const k=i*(cols+1)+j
      if(i&&j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new Float32BufferAttribute(coords,2))
  geo.setIndex(indices)
  const water=new Mesh(geo,new ShaderMaterial({
    uniforms:{clock,shade,moonlight:{value:0}},side:DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      uniform float clock;
      void main(){
        vUv=uv;
        vec3 p=position;
        float d=max(0.,uv.y),a=uv.x*19.+uv.y*12.-clock*2.6;
        p.y+=.009*sin(a)+.005*sin(3.3*a);
        p.z+=d*.13*sin(a*.68)+.042*sin(uv.x*17.)*smoothstep(-.05,.24,uv.y);
        p.x+=d*.11*sin(uv.y*11.-clock*2.3+uv.x*7.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float clock,shade,moonlight;
      float hash(vec2 p){return fract(sin(dot(mod(p,128.),vec2(17.27,83.71)))*4375.32);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float d=vUv.y,fall=smoothstep(-.06,.16,d);
        float travel=min(d,0.)*4.+max(d,0.)*1.75-clock*.87;
        float x=vUv.x+.033*(noise(vec2(vUv.x*9.,travel*3.))-.5);
        float strand=noise(vec2(x*24.,travel*2.8));
        float fine=noise(vec2(x*69.,travel*5.));
        float bubbles=noise(vec2(x*36.,travel*23.));
        float border=min(x,1.-x);
        float edge=1.-smoothstep(.02,.15,border);
        float foam=(1.-smoothstep(.01,.17,abs(d)))*.55+edge*.49+fall*.19;
        float crest=smoothstep(.58,.87,bubbles*.43+strand*.28+foam*.59+fine*.18);
        vec3 base=mix(vec3(.036,.38,.48),vec3(.29,.73,.79),.29+strand*.44+fall*.2);
        base=mix(base,vec3(.74,.95,1.),fall*(.11+.47*smoothstep(.38,.91,strand*.66+fine*.34)));
        base=mix(base,vec3(.94,1.,1.),crest*.88+.10*smoothstep(.72,.90,fine));
        float alpha=mix(.84,.36+.45*strand+.16*fine,fall)+crest*.29;
        alpha*=smoothstep(-1.,-.89,d)*smoothstep(-.008,.065,border);
        alpha*=1.-smoothstep(.62+strand*.16,1.,d);
        vec3 sprayLight=vec3(.15,.29,.53)*(.28+.72*crest)*(.34+.66*strand);
        vec3 silver=base*vec3(.55,.74,1.06)+sprayLight;
        gl_FragColor=vec4(mix(base,silver,moonlight)*shade,alpha);
        #include <colorspace_fragment>
      }`,
  }))
  water.renderOrder=2
  root.add(water)
  const spray=createSpray(lipAt,axis,side,width,clock,shade)
  root.add(spray)
  if(island){
    const random=seeded(127)
    const rocks=new InstancedMesh(new IcosahedronGeometry(1,1),new MeshStandardMaterial({roughness:.92}),42)
    const dummy=new Object3D(),colors=['#74845a','#948577','#b1ab90','#898878','#73834f','#ad9c82'].map(c=>new Color(c))
    rocks.count=0
    for(let i=0;i<42;i++){
      const z=4.43+Math.floor(i/2)*(spillEnd-4.68)/20+random()*.075,c=channel(z)
      if(i<38&&random()<.26)continue
      const r=.068+random()**1.6*.22
      dummy.position.set(c.x+(i%2?1:-1)*(c.halfWidth+.015+random()*.17),c.y+.014,z)
      dummy.scale.set(r*1.26,r*(.48+.30*random()),r*.91)
      dummy.rotation.set(random()*.5,random()*3,.21)
      dummy.updateMatrix()
      rocks.setMatrixAt(rocks.count,dummy.matrix)
      rocks.setColorAt(rocks.count++,colors[Math.floor(random()*colors.length)])
    }
    rocks.receiveShadow=true
    root.add(rocks)
  }
  return {root,reflection:pond.reflection,surface:pond.surface,lookout:pond.lookout,feed:pond.feed,update(elapsed:number,daylight:number,reduced:boolean,dt=0){
    clock.value=reduced?elapsed*.35:elapsed
    shade.value=daylight
    water.material.uniforms.moonlight.value=pond.surface.water.material.uniforms.moonlight.value
    pond.update?.(clock.value,dt,reduced)
  }}
}

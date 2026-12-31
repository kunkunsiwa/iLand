import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils, Points, ShaderMaterial,
  type MeshStandardMaterial, type Object3D, type PointLight } from 'three'
import type { TimeOfDay } from './sky'

type Zone='room'|'porch'|'loft'

// Keep the existing point lights. Each glass surface and the lamp behind
// it share a dimmer, with a short delay from room to porch to attic.
export function cottageLights(house:Object3D){
  const levels:Record<Zone,number>={room:0,porch:0,loft:0}
  const lamps:{light:PointLight,zone:Zone}[]=[]
  const glass=new Map<MeshStandardMaterial,Zone>()
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    -1.57,1.51,2.25, 1.57,1.51,2.25, -1.535,.39,2.40, 1.535,.39,2.40, 0,3.43,1.56,
  ],3))
  const brightness={value:0},attic={value:0}
  const pools=new Points(geometry,new ShaderMaterial({
    uniforms:{brightness,attic},transparent:true,blending:AdditiveBlending,depthWrite:false,
    toneMapped:false,
    vertexShader:`
      uniform float brightness,attic;
      varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        light=gl_VertexID==4?attic*.37:brightness;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((gl_VertexID==4?1720.:930.)/max(.2,-p.z),3.,175.);
      }`,
    fragmentShader:`
      varying float light;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(1.,.49,.145,light*.37*exp(-5.*r*r)*(1.-smoothstep(.7,1.,r)));
      }`,
  }))
  pools.name='warm pools around the porch lamps'
  pools.renderOrder=4
  pools.raycast=()=>{}
  pools.visible=false
  if(house.getObjectByName('circular attic window'))house.add(pools)
  let progress=0
  return {
    add(light:PointLight,zone:Zone){lamps.push({light,zone})},
    pane(material:MeshStandardMaterial,zone:Zone){glass.set(material,zone)},
    update(dt:number,time:TimeOfDay,wet:number,reduced:boolean){
      const target=time==='day'?0:1
      progress=reduced?target:MathUtils.clamp(progress+(target?1:-1)*dt/4.4,0,1)
      const dusk=time==='sunset'?.84:1
      const level=(start:number,end:number)=>Math.max(.48*wet,MathUtils.smoothstep(progress,start,end)*dusk)
      levels.room=level(0,.48)
      levels.porch=level(.19,.74)
      levels.loft=level(.48,1)
      for(const {light,zone} of lamps){
        const {warmBase,warmPower}=light.userData
        const base=zone==='porch'?.085:warmBase*.94
        light.intensity=base+(warmBase+warmPower-base)*levels[zone]
      }
      for(const [material,zone] of glass){
        const window=material.name==='window-glow'
        const base=window?.085:.15
        const peak=zone==='porch'?2.63:window?1.83:1.56
        material.emissiveIntensity=base+(peak-base)*levels[zone]
      }
      brightness.value=levels.porch
      attic.value=levels.loft
      pools.visible=levels.porch>.01||levels.loft>.01
    },
  }
}

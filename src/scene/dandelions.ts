import {
  BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh,
  MathUtils, MeshStandardMaterial, Object3D, Vector3,
} from 'three'
import { animalPart } from './animalParts'
import type { Ground } from './ground'
import { seeded } from './sky'
import { meadowWind } from './meadowWind'

// One seed with a tapered stalk and a radial crown of fine, curved filaments.
// The same geometry forms the seed heads and the airborne seeds.
function seedGeometry(){
  const points:number[]=[],colors:number[]=[],indices:number[]=[]
  function point(x:number,y:number,z:number,warmth:number){
    points.push(x,y,z)
    colors.push(1,.97-.47*warmth,.86-.69*warmth)
  }
  for(let j=0;j<2;j++){
    const k=points.length/3
    const x=j?0:1,z=j?1:0
    point(0,-.08,0,1)
    point(.049*x,.074,.049*z,1)
    point(-.049*x,.074,-.049*z,1)
    point(.013*x,.23,.013*z,.44)
    point(-.013*x,.23,-.013*z,.44)
    point(.009*x,.745,.009*z,.08)
    point(-.009*x,.745,-.009*z,.08)
    indices.push(k,k+1,k+2,k+1,k+3,k+4,k+1,k+4,k+2,k+3,k+5,k+6,k+3,k+6,k+4)
  }
  for(let j=0;j<11;j++){
    const k=points.length/3,a=j*2*Math.PI/11,x=Math.cos(a),z=Math.sin(a)
    const r=.29+.05*Math.cos(j*2.4)
    point(0,.705,0,.05)
    for(const s of [-1,1])point(.146*x+s*.022*z,.884,.146*z-s*.022*x,0)
    point(r*x,.948+.057*Math.sin(3*j),r*z,0)
    indices.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function createDandelions(ground:Ground){
  const root=new Group(),random=seeded(5194),plants=animalPart()
  root.name='蒲公英'
  const heads:Vector3[]=[],bases:Vector3[]=[]
  // One seed head per rosette. Leave the strip between the swing and rabbit clear.
  const clumps=[[-3.39,2.42],[-5.08,3.47],[-1.43,4.89],
    [2.49,4.05],[5.57,4.39],[5.56,2.78],[-7.33,2.1]]
  for(const [cx,cz] of clumps){
    const y=ground(cx,cz)
    if(y===undefined||y<-.08||y>.17)continue
    bases.push(new Vector3(cx,y,cz))
    for(let j=0;j<9;j++){
      const a=j*2.4,len=.057+random()*.054
      plants.oval(j%2?'#5ea646':'#7bbb54',[cx+Math.sin(a)*len*.74,y+.026,cz+Math.cos(a)*len*.74],
        [.019,.008,len],[-.28-random()*.29,a,0],8)
    }
    for(let j=0;j<2;j++){
      const a=j*2.17+.45+random()*.65
      const height=(j===0?.205:.126)+random()*.052
      const x=cx+Math.sin(a)*.081,z=cz+Math.cos(a)*.081
      const h=y+height
      plants.line('#83ae50',.005,[[cx,y-.012,cz],[(cx+x)*.5,y+height*.48,(cz+z)*.5],[x,h,z]])
      if(j===1){
        for(let k=0;k<17;k++){
          const angle=k*2.4
          plants.oval(k%2?'#ffbd2b':'#ffe36a',[x+.019*Math.sin(angle),h,z+.019*Math.cos(angle)],
            [.006,.005,.025],[-.36-.31*random(),angle,0],7)
        }
        plants.oval('#ffa91b',[x,h+.006,z],[.022,.012,.022])
      }else{
        plants.oval('#cfad64',[x,h,z],[.013,.013,.013])
        heads.push(new Vector3(x,h,z))
      }
    }
  }
  if(!heads.length)return {root,update(){}}
  const geometry=seedGeometry()
  const silk=new MeshStandardMaterial({vertexColors:true,roughness:1,side:DoubleSide,emissive:'#fcebd1',emissiveIntensity:.19})
  const tuftCount=64
  const tufts=new InstancedMesh(geometry,silk,heads.length*tuftCount)
  const up=new Vector3(0,1,0),direction=new Vector3(),dummy=new Object3D()
  for(const [index,head] of heads.entries()){
    const radius=.038+random()*.014
    for(let k=0;k<tuftCount;k++){
      const y=1-1.89*(k+.5)/tuftCount,r=Math.sqrt(1-y*y),a=2.4*k+index
      direction.set(Math.cos(a)*r,y,Math.sin(a)*r)
      dummy.position.copy(head).addScaledVector(direction,.010)
      dummy.quaternion.setFromUnitVectors(up,direction)
      dummy.scale.setScalar(radius*(.91+.15*random()))
      dummy.updateMatrix()
      tufts.setMatrixAt(index*tuftCount+k,dummy.matrix)
    }
  }
  tufts.name='dandelion seed heads'
  const seeds=new InstancedMesh(geometry,silk,Math.ceil(heads.length*1.5))
  seeds.instanceMatrix.setUsage(DynamicDrawUsage)
  seeds.frustumCulled=false
  seeds.name='drifting dandelion seeds'
  const stems=plants.finish('dandelion stems and blooms')
  root.add(stems,tufts,seeds)
  // Bake the bend weight relative to each plant's ground level, once at placement.
  const p=stems.geometry.attributes.position,flex=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const base=bases.find(v=>Math.abs(v.x-p.getX(i))<.24&&Math.abs(v.z-p.getZ(i))<.24)
    if(base)flex[i]=MathUtils.smoothstep(p.getY(i)-base.y,.055,.19)
  }
  stems.geometry.setAttribute('stemFlex',new Float32BufferAttribute(flex,1))
  const breeze={value:0}
  for(const material of [silk,stems.material]){
    material.onBeforeCompile=shader=>{
      shader.uniforms.dandelionTime=breeze
      shader.vertexShader=meadowWind+`
        uniform float dandelionTime;
        #ifndef USE_INSTANCING
          attribute float stemFlex;
        #endif
      `+shader.vertexShader.replace('#include <project_vertex>',`
        vec3 meadowPos=transformed;
        #ifdef USE_INSTANCING
          meadowPos=(instanceMatrix*vec4(meadowPos,1.)).xyz;
          float bend=1.;
          vec2 site=instanceMatrix[3].xz;
        #else
          float bend=stemFlex;
          vec2 site=meadowPos.xz;
        #endif
        meadowPos.xz+=.032*meadowWind(site,dandelionTime)*bend;
        vec4 mvPosition=modelViewMatrix*vec4(meadowPos,1.);
        gl_Position=projectionMatrix*mvPosition;
      `)
    }
  }
  function update(time:number,lightweight:boolean){
    breeze.value=time
    seeds.count=lightweight?heads.length:seeds.instanceMatrix.count
    for(let i=0;i<seeds.count;i++){
      const phase=i*2.39996
      const t=(time/(10+2*Math.sin(phase))+i*.61803)%1
      const gust=t*8+phase
      const sway=Math.sin(gust),lift=Math.sin(t*13+phase)
      dummy.position.copy(heads[i%heads.length])
      dummy.position.x+=t*(2.94+.81*Math.cos(phase))+.21*t*sway
      dummy.position.z+=t*(.64+1.28*Math.sin(phase))+.26*t*lift
      dummy.position.y+=.032+Math.sin(t*2.6)*(.76+.36*Math.cos(phase)+.14*lift)+.045*t*sway
      dummy.rotation.set(.26*sway,phase+t*3,-.42+.30*lift)
      const scale=(.050+.008*Math.sin(phase))*MathUtils.smoothstep(t,0,.08)*(1-MathUtils.smoothstep(t,.73,1))
      dummy.scale.set(scale*1.32,scale,scale*1.32)
      dummy.updateMatrix()
      seeds.setMatrixAt(i,dummy.matrix)
    }
    seeds.instanceMatrix.needsUpdate=true
  }
  update(0,false)
  return {root,update}
}

import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, Mesh, MeshStandardMaterial, Object3D, Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { widenIslandX, widenIslandZ } from './islandFootprint'
import { seeded } from './sky'

type Ground = (x:number,z:number)=>number|undefined

// Coordinates refer to the original terrain so the groves also follow its wider footprint.
const groves = [
  { x:-2.90,z:-3.60,height:3.14,spread:.81,turn:.20 },
  { x:-2.43,z:-2.72,height:2.39,spread:.78,turn:-1.86 },
  { x:-1.68,z:-4.31,height:3.72,spread:.74,turn:1.62 },
  { x:-.54,z:-4.61,height:2.96,spread:.79,turn:-.53 },
  { x:1.10,z:-5.28,height:3.12,spread:.74,turn:2.38 },
  { x:3.18,z:-5.42,height:3.94,spread:.75,turn:-1.27 },
  { x:4.63,z:-4.61,height:3.33,spread:.68,turn:.82 },
  { x:5.00,z:-3.35,height:2.59,spread:.70,turn:2.73 },
]
const fringe = [
  { x:-3.08,z:-2.64,height:1.93,spread:.55,turn:.48 },
  { x:4.79,z:-2.25,height:1.63,spread:.52,turn:-.83 },
]
const caneTints=['#729352','#849d56','#a2a462','#5b8151','#97a765'].map(value=>new Color(value))
const leafTints=['#416c35','#527d3f','#638f44','#719c50','#8ca955','#779652'].map(value=>new Color(value))
const ringTints=['#5c7741','#758447','#687d40','#85914d'].map(value=>new Color(value))
const groveTints=['#fcfff2','#ebf4fd','#fdffed','#f5f9ff','#f2ffe8','#f2faee','#fffceb','#f6fff1'].map(value=>new Color(value))
const up=new Vector3(0,1,0)
const forward=new Vector3(0,0,1)

type Placement = { matrix:Matrix4, color:Color }
type Batches = { canes:Placement[], joints:Placement[], twigs:Placement[], leaves:Placement[] }

export async function loadBambooModel() {
  try {
    const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'models/bamboo-grove.glb')
    return gltf.scene
  } catch {
    // The smaller modeled canes can also fill the groves when the textured mesh is unavailable.
    return undefined
  }
}

function leafMesh() {
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,0,-.17,0,.23,0,.046,.25,.15,0,.22,
    -.145,-.017,.61,0,.019,.64,.14,-.013,.60,.021,-.105,1,
  ],3))
  geometry.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,5,5,7,6])
  geometry.computeVertexNormals()
  return geometry
}

function plantMeshes(root:Group,source:Object3D,placements:Placement[]) {
  source.updateWorldMatrix(true,true)
  const rest=new Matrix4()
  source.traverse(object=>{
    if(!(object instanceof Mesh)) return
    rest.copy(object.matrixWorld)
    const mesh=new InstancedMesh(object.geometry,object.material,placements.length)
    for(const [index,{matrix,color}] of placements.entries()) {
      mesh.setMatrixAt(index,matrix.clone().multiply(rest))
      mesh.setColorAt(index,color)
    }
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  })
  // Keep the shared GLB material and texture tied to the scene's disposal.
  source.visible=false
  root.add(source)
}

export function createBambooGrove(ground:Ground,source?:Object3D) {
  const root=new Group()
  root.name='bamboo-grove'
  const random=seeded(6841)
  const dummy=new Object3D()
  const modelPlacements:Placement[]=[]
  const batches:Batches={canes:[],joints:[],twigs:[],leaves:[]}
  const tint=(palette:Color[])=>palette[Math.floor(random()*palette.length)]

  function segment(start:Vector3,end:Vector3,radius:number,color:Color,batch:Placement[]) {
    const direction=end.clone().sub(start)
    const length=direction.length()
    dummy.position.copy(start).lerp(end,.5)
    dummy.quaternion.setFromUnitVectors(up,direction.divideScalar(length))
    dummy.scale.set(radius,length,radius)
    dummy.updateMatrix()
    batch.push({matrix:dummy.matrix.clone(),color})
  }
  function growingCane(base:Vector3,height:number,angle:number,thickness:number) {
    const sway=height*(.085+random()*.075)
    const caneColor=tint(caneTints)
    const jointColor=tint(ringTints)
    const curve=(t:number)=>new Vector3(
      base.x+Math.sin(angle)*sway*t*t,
      base.y+height*t,
      base.z+Math.cos(angle)*sway*t*t,
    )
    const intervals=Math.max(5,Math.round(height/.40))
    for(let i=0;i<intervals;i++) {
      const t=i/intervals,next=(i+1)/intervals
      const radius=thickness*(1-t*.73)
      const tip=curve(next)
      segment(curve(t),tip,radius,caneColor,batches.canes)
      const axis=tip.clone().sub(curve(t)).normalize()
      segment(tip.clone().addScaledVector(axis,-.019),tip.clone().addScaledVector(axis,.014),radius*.99,jointColor,batches.joints)
    }
    segment(curve(1),curve(1.048),thickness*.24,caneColor,batches.twigs)
    const branchCount=height>2.8?8:6
    for(let i=0;i<branchCount;i++) {
      const t=.39+i/(branchCount-1)*.57
      const branchAngle=angle+i*2.399+random()*.46
      const direction=new Vector3(Math.sin(branchAngle),0,Math.cos(branchAngle))
      const side=new Vector3(direction.z,0,-direction.x)
      const anchor=curve(t)
      const reach=(.21+random()*.25+height*.073)*(1-t*.47)
      const mid=anchor.clone().addScaledVector(direction,reach*.59).add(new Vector3(0,reach*.40,0))
      const tip=mid.clone().addScaledVector(direction,reach*.43).add(new Vector3(0,reach*.12,0))
      segment(anchor,mid,.012,caneColor,batches.twigs)
      segment(mid,tip,.0085,caneColor,batches.twigs)
      for(let leaf=0;leaf<7;leaf++) {
        const progress=.31+leaf*.112
        const shoot=anchor.clone().lerp(mid,Math.min(1,progress/.64))
        if(progress>.64) shoot.lerp(tip,Math.min(1,(progress-.64)/.36))
        const fan=direction.clone().addScaledVector(side,(leaf%2===0?1:-1)*(.58+random()*.7))
        fan.y=.16-random()*.40
        dummy.position.copy(shoot)
        dummy.quaternion.setFromUnitVectors(forward,fan.normalize())
        dummy.rotateZ((random()-.5)*.70)
        const size=.19+random()*.19
        dummy.scale.set(size*(.60+random()*.22),size,size)
        dummy.updateMatrix()
        batches.leaves.push({matrix:dummy.matrix.clone(),color:tint(leafTints)})
      }
    }
  }
  const groups=[...groves,...fringe]
  for(const [index,grove] of groups.entries()) {
    const x=widenIslandX(grove.x),z=widenIslandZ(grove.z)
    const y=ground(x,z)
    if(y===undefined||y<-.25||y>.42) continue
    const main=index<groves.length
    if(source&&main) {
      dummy.position.set(x,y-.058,z)
      dummy.rotation.set(.020*Math.sin(index*1.6),grove.turn,.025*Math.cos(index*1.3))
      const size=grove.height/1.895
      dummy.scale.set(size*grove.spread,size,size*(grove.spread+.12))
      dummy.updateMatrix()
      modelPlacements.push({matrix:dummy.matrix.clone(),color:groveTints[index]})
    }
    const number=source&&main?3:5
    for(let i=0;i<number;i++) {
      const direction=grove.turn+i*2.399
      const distance=(.26+.15*i)*grove.spread
      const px=x+Math.sin(direction)*distance,pz=z+Math.cos(direction)*distance
      const level=ground(px,pz)
      if(level===undefined||Math.abs(level-y)>.28) continue
      const height=grove.height*(.60+random()*.36)
      const thickness=(.032+random()*.019)*(height>3?1.14:1)
      growingCane(new Vector3(px,level-.042,pz),height,direction,thickness)
    }
  }
  if(source) plantMeshes(root,source,modelPlacements)
  function draw(geometry:BufferGeometry,parts:Placement[],isLeaf=false,castsShadow=false) {
    const material=new MeshStandardMaterial({color:'#ffffff',roughness:isLeaf?.76:.67})
    if(isLeaf) material.side=DoubleSide
    const mesh=new InstancedMesh(geometry,material,parts.length)
    for(const [index,{matrix,color}] of parts.entries()) {
      mesh.setMatrixAt(index,matrix)
      mesh.setColorAt(index,color)
    }
    mesh.castShadow=castsShadow
    mesh.receiveShadow=true
    root.add(mesh)
  }
  draw(new CylinderGeometry(.92,1,1,7),batches.canes,false,true)
  draw(new CylinderGeometry(1.18,1.11,1,8),batches.joints)
  draw(new CylinderGeometry(.45,1,1,5),batches.twigs)
  draw(leafMesh(),batches.leaves,true)
  return root
}

import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, LOD,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
} from 'three'
import { seeded } from './sky'

export interface Spray { base:Vector3; direction:Vector3; size:number }

function surface() {
  const xyz:number[]=[],rgb:number[]=[],triangles:number[]=[]
  function vertex(x:number,y:number,z:number,color:Color) {
    xyz.push(x,y,z)
    rgb.push(color.r,color.g,color.b)
    return xyz.length/3-1
  }
  function finish(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new Float32BufferAttribute(rgb,3))
    g.setIndex(triangles)
    g.computeVertexNormals()
    return g
  }
  return {vertex,triangles,finish}
}

// Five individually cupped petals. Preserve the cream throat even on the distant LOD.
function blossom(close:boolean) {
  const {vertex,triangles,finish}=surface()
  const ivory=new Color('#fff8bc'),vein=new Color('#de235f'),pink=new Color('#ff508d')
  const lip=new Color('#ff9cbc'),gold=new Color('#ffb51d'),pollen=new Color('#fff49c')
  const rows=close?[0,.17,.29,.48,.68,.82,.94,1]:[0,.265,.56,.84,1]
  const columns=close?6:2
  for(let petal=0;petal<5;petal++){
    const angle=petal*Math.PI*.4
    const c=Math.cos(angle),s=Math.sin(angle)
    for(let j=0;j<rows.length;j++){
      const t=rows[j]
      const width=.028+.292*Math.pow(Math.sin(t*2.98),.64)*(.65+t*.62)
      for(let k=0;k<=columns;k++){
        const side=2*k/columns-1
        const x=side*width+.065*t*t*Math.sin(petal*2+.5)
        const y=t*(.955+.045*Math.sin(petal*5))-.069*side*side*t*t
        const z=.29*Math.sin(t*2.45)+.085*side*side*t+.052*side*t*Math.cos(petal)+.036*Math.sin(9*t+petal)*t
        const dye=ivory.clone().lerp(pink,Math.min(1,Math.max(0,(t-.2)*4.5)))
        dye.lerp(lip,Math.max(0,(t-.58)*2.1))
        if(close&&k%2===1) dye.lerp(vein,.54*Math.sin(t*3.12))
        const id=vertex(x*c-y*s,x*s+y*c,z,dye)
        if(j&&k)triangles.push(id-columns-2,id-columns-1,id,id-columns-2,id,id-1)
      }
    }
  }
  const center=vertex(0,0,.32,pollen)
  const ring=Array.from({length:10},(_,i)=>vertex(Math.cos(i*.628)*.17,Math.sin(i*.628)*.17,.098,gold))
  for(let i=0;i<10;i++)triangles.push(center,ring[i],ring[(i+1)%10])
  if(close){
    for(let i=0;i<13;i++){
      const a=i*2.4,c=Math.cos(a),s=Math.sin(a),h=.38+.085*Math.sin(i*4.2)
      const r=.10+.065*Math.sin(i*1.27)
      const p=vertex(c*.052-s*.016,s*.052+c*.016,.15,gold)
      vertex(c*.052+s*.016,s*.052-c*.016,.15,gold)
      vertex(c*r,s*r,h,pollen)
      vertex(c*r-.033,s*r,h,gold)
      vertex(c*r,s*r+.034,h+.02,pollen)
      vertex(c*r+.033,s*r,h,gold)
      vertex(c*r,s*r-.034,h-.02,pollen)
      triangles.push(p,p+1,p+2,p+3,p+4,p+5,p+5,p+6,p+3)
    }
  }
  return finish()
}

function palmateLeaves() {
  const {vertex,triangles,finish}=surface()
  const dark=new Color('#37572e'),light=new Color('#91ac46'),ridge=new Color('#acc04c')
  for(let i=-2;i<=2;i++){
    const angle=i*.55, c=Math.cos(angle),s=Math.sin(angle),length=1-Math.abs(i)*.13
    const v=(x:number,y:number,z:number,color:Color)=>vertex((x*c-y*s)*length,(x*s+y*c)*length,z,color)
    const a=v(0,0,0,dark)
    v(-.128,.51,.04,light);v(0,.57,.13,ridge);v(.128,.51,.04,light);v(0,1,-.13,light)
    triangles.push(a,a+2,a+1,a,a+3,a+2,a+1,a+2,a+4,a+2,a+3,a+4)
  }
  return finish()
}

const bloomTints=['#ffefef','#ffb5d9','#ffe1e5','#ffcede','#fffcf5','#ffd4eb'].map(hex=>new Color(hex))
const normal=new Vector3(0,0,1)

export function flowersOnBranches(crown:Group,sprays:Spray[],sources:Vector3[]) {
  const random=seeded(389)
  const count=sprays.length*7
  const petals=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.79,emissive:'#ff6994',emissiveIntensity:.105})
  const near=new InstancedMesh(blossom(true),petals,count)
  const far=new InstancedMesh(blossom(false),petals,count)
  near.name='silk floss blossoms with stamens'
  far.name='silk floss blossoms'
  const leaves=new InstancedMesh(palmateLeaves(),new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness:.87}),sprays.length*2)
  const buds=new InstancedMesh(new SphereGeometry(1,7,5),new MeshStandardMaterial({color:'#ed4d86',roughness:.69}),sprays.length*2)
  const stems=new InstancedMesh(new CylinderGeometry(.005,.009,1,4,1,true),
    new MeshStandardMaterial({color:'#78533a',roughness:.93}),sprays.length*9)
  const stem=new Object3D(),delta=new Vector3()
  let stemIndex=0
  function connect(base:Vector3,tip:Vector3){
    delta.subVectors(tip,base)
    stem.position.lerpVectors(base,tip,.5)
    stem.scale.y=delta.length()
    stem.quaternion.setFromUnitVectors(up,delta.normalize())
    stem.updateMatrix()
    stems.setMatrixAt(stemIndex++,stem.matrix)
  }
  const dummy=new Object3D(),dir=new Vector3(),up=new Vector3(0,1,0)
  let index=0
  for(const [n,{base,direction,size}] of sprays.entries()){
    const phase=random()*Math.PI*2
    for(let i=0;i<7;i++){
      const a=phase+i*2.39996,r=i===0?0:Math.sqrt(i/6)*size
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r
      dummy.position.copy(base).addScaledVector(direction,(random()-.46)*size*.97)
      dummy.position.x+=dx
      dummy.position.y+=size*(.39-r*.53+(random()-.5)*.67)
      dummy.position.z+=dz
      dir.set(Math.cos(a)*.87,.18+random()*.99,Math.sin(a)*.87).addScaledVector(direction,.58)
      if(i===0)dir.set(.45,.62,.8)
      dummy.quaternion.setFromUnitVectors(normal,dir.normalize())
      dummy.rotateZ(random()*6.283)
      dummy.scale.setScalar((.169+random()*.118)*(i===0?1.18:1)*(.79+size*.45))
      dummy.updateMatrix()
      const tint=bloomTints[Math.floor(random()*bloomTints.length)]
      connect(base,dummy.position)
      near.setMatrixAt(index,dummy.matrix)
      near.setColorAt(index++,tint)
      if(i===0)sources.push(dummy.position.clone())
    }
    for(let i=0;i<2;i++){
      const a=phase+i*3.142
      dummy.position.copy(base).addScaledVector(direction,-.045)
      dummy.rotation.set(-.32-random()*.37,a,1.87+random()*.94)
      dummy.scale.setScalar(.31+random()*.24)
      dummy.updateMatrix()
      leaves.setMatrixAt(n*2+i,dummy.matrix)
      dir.set(Math.cos(a),.53+random(),Math.sin(a)).add(direction).normalize()
      dummy.position.copy(base).addScaledVector(dir,size*.94)
      dummy.quaternion.setFromUnitVectors(up,dir)
      dummy.scale.set(.058,.113,.058).multiplyScalar(.65+random()*.65)
      dummy.updateMatrix()
      connect(base,dummy.position)
      buds.setMatrixAt(n*2+i,dummy.matrix)
    }
  }
  far.instanceMatrix=near.instanceMatrix
  far.instanceColor=near.instanceColor
  for(const mesh of [near,far,leaves,buds]){
    mesh.computeBoundingSphere()
    mesh.receiveShadow=true
  }
  leaves.castShadow=true
  // LOD distance is measured at the middle of the crown, not at the root.
  const lod=new LOD()
  lod.position.y=5.5
  near.position.y=far.position.y=-5.5
  lod.addLevel(near,0)
  lod.addLevel(far,21,.12)
  crown.add(lod,leaves,buds,stems)
}

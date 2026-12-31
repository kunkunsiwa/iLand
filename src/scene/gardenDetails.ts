import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, PointLight, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { createBambooGrove } from './bamboo'
import { disposeTree } from './resources'
import { createFlowerBeds } from './gardenFlowers'
import { widenIslandX, widenIslandZ } from './islandFootprint'
import { seeded } from './sky'
import { insideDiningArea, insideTeaArea, swingPath } from './layout'

import type { Ground } from './ground'
import { createMeadow } from './meadow'
import { createDandelions } from './dandelions'

export function createGardenDetails(ground:Ground,bamboo?:Object3D) {
  const root=new Group()
  const random=seeded(5137)
  const dummy=new Object3D()
  const rough=(color:string)=>new MeshStandardMaterial({color,roughness:.94})
  const palette=(colors:string[])=>colors.map(color=>new Color(color))
  const path=[
    [2.75,-1.86],[3.26,-1.46],[3.61,-.93],[3.84,-.34],[4.02,.28],[4.15,.90],
    [4.24,1.54],[4.27,2.19],[4.33,2.84],[4.39,3.49],[4.33,4.13],[4.13,4.72],
    [3.80,5.28],[3.38,5.78],[3.02,6.26],
  ]
  const walkway=path.map(([x,z])=>new Vector2(x,z))
  const stones=new InstancedMesh(new IcosahedronGeometry(1,1),rough('#ffffff'),path.length+swingPath.length)
  const stoneTints=palette(['#c7ac9a','#c9b3a7','#ad9287','#bba6a1'])
  // Keep the same fitted ellipses for the residents' walking surface.
  const pavers:{x:number,y:number,z:number,c:number,s:number,w:number,d:number,h:number}[]=[]
  function rememberPaver(){
    const {position:p,scale:r,rotation}=dummy
    pavers.push({x:p.x,y:p.y,z:p.z,c:Math.cos(rotation.y),s:Math.sin(rotation.y),w:r.x,d:r.z,h:r.y})
  }
  function walkingSurface(x:number,z:number){
    let y=ground(x,z)
    if(y===undefined)return
    for(const stone of pavers){
      const dx=x-stone.x,dz=z-stone.z
      if(Math.abs(dx)>.55||Math.abs(dz)>.55)continue
      const u=(stone.c*dx-stone.s*dz)/(stone.w+.044)
      const v=(stone.s*dx+stone.c*dz)/(stone.d+.044)
      const r=1-u*u-v*v
      if(r>0)y=Math.max(y,stone.y+stone.h*Math.sqrt(r))
    }
    return y
  }
  let stoneIndex=0
  for(const {x,y:z} of walkway) {
    const y=ground(x,z)
    if(y===undefined) continue
    dummy.position.set(x,y+.018,z)
    dummy.scale.set(.36+random()*.14,.066,.20+random()*.11)
    dummy.rotation.set(0,(random()-.5)*1.42,0)
    dummy.updateMatrix()
    rememberPaver()
    stones.setMatrixAt(stoneIndex,dummy.matrix)
    stones.setColorAt(stoneIndex++,stoneTints[stoneIndex%stoneTints.length])
  }
  const paving=seeded(431)
  for(const [x,z] of swingPath) {
    const y=ground(x,z)
    if(y===undefined) continue
    dummy.position.set(x,y+.012,z)
    dummy.scale.set(.218+paving()*.043,.052,.30+paving()*.072)
    dummy.rotation.set(0,(paving()-.5)*.68+(x<-2.1?.58:0),0)
    dummy.updateMatrix()
    rememberPaver()
    stones.setMatrixAt(stoneIndex,dummy.matrix)
    stones.setColorAt(stoneIndex,stoneTints[stoneIndex%stoneTints.length])
    stoneIndex++
  }
  stones.count=stoneIndex
  stones.receiveShadow=true
  root.add(stones)

  const beds=[[-1.07,5.22],[-2.30,4.63],[-4.15,3.29],[-5.01,2.15],[-4.90,-.90],
    [.07,5.59],[2.92,5.55],[4.36,4.45],[5.04,3.19],[5.31,1.90],[5.5,.35],[4.3,-2.3],[-.07,-2.22]]
  const leaves=new InstancedMesh(new IcosahedronGeometry(1,0),rough('#ffffff'),beds.length*27)
  const blossoms=new InstancedMesh(new IcosahedronGeometry(1,1),rough('#ffffff'),beds.length*75)
  const leafTints=palette(['#4a642d','#698743','#83934a','#426b52'])
  const flowerTints=palette(['#f7c1dc','#ee9fc7','#ab9add','#bdc5ed','#ffe6cf','#f4a9b3'])
  let leafIndex=0, bloomIndex=0
  for(const [bed,[originalX,originalZ]] of beds.entries()) {
    const x=widenIslandX(originalX), z=widenIslandZ(originalZ)
    for(let i=0;i<9;i++) {
      const angle=random()*Math.PI*2, radius=Math.sqrt(random())*.64
      const px=x+Math.cos(angle)*radius,pz=z+Math.sin(angle)*radius*.72
      if(insideDiningArea(px,pz)||insideTeaArea(px,pz)||
        walkway.some(p=>(p.x-px)**2+(p.y-pz)**2<.86)||
        swingPath.some(([sx,sz])=>(sx-px)**2+(sz-pz)**2<.86))continue
      const y=ground(px,pz)
      if(y===undefined||y<-.25) continue
      const height=.074+random()*.119
      const leafSize=.083+random()*.061
      dummy.position.set(px,y+.044+height*.26,pz)
      dummy.scale.set(leafSize*1.25,leafSize*.83,leafSize)
      dummy.rotation.set(.3,angle,(random()-.5)*.7)
      dummy.updateMatrix()
      leaves.setMatrixAt(leafIndex,dummy.matrix)
      leaves.setColorAt(leafIndex++,leafTints[i%leafTints.length])
      const flowerSize=.044+random()*.034
      for(let petal=0;petal<5;petal++) {
        if(bloomIndex===blossoms.instanceMatrix.count) break
        const phi=petal*Math.PI*.4
        dummy.position.set(px+Math.cos(phi)*flowerSize*.73,y+height,pz+Math.sin(phi)*flowerSize*.73)
        dummy.scale.set(flowerSize,flowerSize*.54,flowerSize)
        dummy.rotation.set(.25,phi,.11)
        dummy.updateMatrix()
        blossoms.setMatrixAt(bloomIndex,dummy.matrix)
        blossoms.setColorAt(bloomIndex++,flowerTints[(bed+i%3)%flowerTints.length])
      }
    }
  }
  leaves.count=leafIndex
  blossoms.count=bloomIndex
  leaves.receiveShadow=blossoms.receiveShadow=true
  root.add(leaves,blossoms)

  const frame=rough('#795344'), glass=new MeshStandardMaterial({color:'#ffc488',emissive:'#ff8b35',emissiveIntensity:.2})
  glass.name='lantern-glow'
  const glassGeo=new SphereGeometry(.118,9,7)
  const postGeo=new BoxGeometry(.076,.46,.078)
  const baseGeo=new BoxGeometry(.27,.06,.27)
  const topGeo=new CylinderGeometry(.055,.177,.14,4)
  const stakes=[
    [-2.15,4.42],[.20,5.18],[4.46,3.64],[5.95,.48],
  ]
  for(const [originalX,originalZ] of stakes) {
    const x=widenIslandX(originalX), z=widenIslandZ(originalZ)
    const y=ground(x,z)
    if(y===undefined) continue
    const lantern=new Group()
    lantern.position.set(x,y+.23,z)
    const bulb=new Mesh(glassGeo,glass)
    bulb.scale.y=1.43
    lantern.add(bulb)
    for(const a of [-.095,.095]) for(const b of [-.095,.095]) {
      const post=new Mesh(postGeo,frame)
      post.scale.set(.44,.91,.44)
      post.position.set(a,0,b)
      lantern.add(post)
    }
    const bottom=new Mesh(baseGeo,frame)
    bottom.position.y=-.20
    lantern.add(bottom)
    const top=new Mesh(topGeo,frame)
    top.rotation.y=Math.PI/4
    top.position.y=.23
    lantern.add(top)
    // Two pools of light are enough to make the foreground glow without many dynamic lights.
    if(x<0||z>4) {
      const light=new PointLight('#ff9d46',0,2.55,2)
      light.position.y=.26
      light.userData.warmPower=6
      lantern.add(light)
    }
    root.add(lantern)
  }

  const posts=[[4.43,4.04],[5.06,3.71],[5.52,3.12],[5.87,2.42],[6.01,1.61]]
  const fence:Vector3[]=[]
  let previous:Vector3|undefined
  const railGeometry=new BoxGeometry(1,.09,.08)
  const grain=rough('#a9825c')
  for(const [originalX,originalZ] of posts) {
    const x=widenIslandX(originalX), z=widenIslandZ(originalZ)
    const y=ground(x,z)
    if(y===undefined) continue
    const at=new Vector3(x,y+.24,z)
    fence.push(at)
    const post=new Mesh(postGeo,grain)
    post.position.copy(at)
    root.add(post)
    if(previous) {
      for(const offset of [-.12,.10]) {
        const rail=new Mesh(railGeometry,grain)
        rail.position.copy(previous).lerp(at,.5)
        rail.position.y+=offset
        const direction=at.clone().sub(previous)
        rail.scale.x=direction.length()
        rail.quaternion.setFromUnitVectors(new Vector3(1,0,0),direction.normalize())
        root.add(rail)
      }
    }
    previous=at
  }
  const poleX=widenIslandX(5.45), poleZ=-.75
  const poleBase=ground(poleX,poleZ)??0
  const cable=new CatmullRomCurve3([
    new Vector3(4.41,2.9,-4.63),new Vector3(5.64,1.95,-3.07),
    new Vector3(7.03,1.44,-1.53),new Vector3(poleX,poleBase+1.85,poleZ),
  ])
  root.add(new Mesh(new TubeGeometry(cable,28,.014,5,false),frame))
  const smallLight=new SphereGeometry(.067,9,7)
  for(let i=1;i<=8;i++) {
    const at=cable.getPointAt(i/9)
    const bulb=new Mesh(smallLight,glass)
    bulb.position.copy(at)
    bulb.position.y-=.074
    bulb.scale.y=1.25
    root.add(bulb)
  }
  const stringPost=new Mesh(new BoxGeometry(.088,1.89,.088),frame)
  stringPost.position.set(poleX,poleBase+.93,poleZ)
  root.add(stringPost)
  const meadow=createMeadow(ground,walkway)
  const dandelions=createDandelions(ground)
  const flowers=createFlowerBeds(ground,walkway,fence)
  let grove=createBambooGrove(ground,bamboo)
  root.add(flowers.root,grove,meadow.root,dandelions.root)
  function replaceBamboo(source:Object3D){
    const next=createBambooGrove(ground,source)
    disposeTree(grove)
    root.add(next)
    grove=next
  }
  return {root,replaceBamboo,walkingSurface,blossoms:flowers.blossoms,update(time:number,lightweight:boolean,tier=0,overview=false){
    meadow.update(time,lightweight,tier,overview)
    flowers.detail(overview||tier===2)
    dandelions.update(time,lightweight)
  }}
}

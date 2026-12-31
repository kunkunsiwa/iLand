import {
  Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshStandardMaterial, Object3D, PointLight, Quaternion, Raycaster, SphereGeometry, Vector3,
} from 'three'
import { createRabbit } from './rabbit'
import type { ModelKind, Placeholder } from './models'
import { createIsland } from './terrain'
import { createCeiba } from './ceiba'
import { createDinner } from './dinner'
import { batchFurniture, curve, turned } from './diningFurniture'
import { createVapour } from './vapour'
import { swingLimbName } from './ceibaWood'
import { widenIslandX, widenIslandZ } from './islandFootprint'
import { seeded } from './sky'

import { createSwingLights } from './swingLights'
import { createCottage } from './cottage'
import { beam, box, matte, part } from './meshParts'

function seats(): Placeholder {
  const root=new Group()
  const lattice=matte('#b69a78'), top=matte('#ead2aa'), fabric=matte('#ead1d3'), cup=matte('#faf0db')
  const tea=matte('#9b4920'),rim=matte('#dba15a')
  tea.roughness=.44
  cup.roughness=.34
  part(root,new CylinderGeometry(.64,.59,.12,24),top,0,.73,0)
  part(root,new CylinderGeometry(.075,.12,.69,8),lattice,0,.35,0)
  part(root,new CylinderGeometry(.28,.28,.06,16),lattice,0,.05,0)
  for(const side of [-1,1]) {
    const chair=new Group()
    chair.position.x=side*.85
    chair.rotation.y=-side*Math.PI/2
    root.add(chair)
    box(chair,top,0,.37,0,.42,.105,.39)
    box(chair,fabric,0,.437,.018,.34,.05,.32)
    box(chair,top,0,.66,-.166,.4,.09,.06)
    for(const x of [-.15,.15]) {
      box(chair,lattice,x,.34,-.137,.047,.81,.048)
      box(chair,lattice,x,.14,.126,.045,.42,.047)
    }
    const x=side*.33,z=.235
    turned(root,cup,[[0,0],[.053,0],[.096,.012],[.097,.016],[.063,.009],[0,.008]],x,.791,z,24)
    turned(root,cup,[[0,0],[.036,0],[.037,.011],[.05,.026],[.061,.062],
      [.063,.09],[.057,.09],[.053,.054],[.042,.022],[0,.012]],x,.8,z,28)
    turned(root,rim,[[.063,.086],[.0635,.091],[.057,.091]],x,.8,z,28)
    turned(root,tea,[[.056,.08],[0,.08]],x,.8,z,28)
    curve(root,cup,.007,[[x+.055*side,.873,z],[x+.087*side,.872,z],
      [x+.084*side,.844,z],[x+.048*side,.829,z]])
  }
  batchFurniture(root)
  const steam=[-1,1].map(side=>createVapour(root,'steam',side*.33,.878,.235,side*1.43))
  return {object:root,update(_dt,time){for(const rise of steam)rise(time)}}
}

function swing(): Placeholder {
  const root=new Group()
  const rope=matte('#d7b897'), seat=matte('#e9bd9b'), cushion=matte('#eac3ce')
  for(const x of [-.61,.61]) {
    const side=Math.sign(x)
    const fork=new Vector3(side*.852,1.04,-.027)
    beam(root,new Vector3(x,1.94,-.12),fork,.018,.018,rope)
    beam(root,fork,new Vector3(x,.53,0),.018,.018,rope)
  }
  box(root,seat,0,.48,0,1.26,.1,.49)
  box(root,cushion,0,.555,0,1.17,.075,.44)
  return {object:root}
}

export function attachSeatRopes(seat:Object3D, tree:Object3D, hasSeatModel:boolean) {
  const limb=tree.getObjectByName(swingLimbName)
  tree.updateWorldMatrix(true,true)
  seat.updateWorldMatrix(true,false)
  const rope=new MeshStandardMaterial({color:'#d6b28a',roughness:1})
  const knotGeometry=new SphereGeometry(.037,8,6)
  const ray=new Raycaster()
  const down=new Vector3(0,-1,0)
  const ropes=new Group()
  ropes.name='ropes from seat to branch'
  const ties:Vector3[]=[]
  const litPaths:Vector3[][]=[]
  for(const side of [-1,1]) {
    const x=side*.61
    // Each extension starts inside the matching end of the original GLB rope.
    const ropeEnd=new Vector3(x,1.92,-.12)
    // The seat model has two strands per side. Follow the front strand up to its join.
    const path=hasSeatModel?[
      new Vector3(side*.852,1.04,-.027),
      new Vector3(side*.776,1.27,-.043),
      new Vector3(side*.691,1.58,-.094),
      ropeEnd,
    ]:[new Vector3(side*.568,.78,-.024),ropeEnd]
    litPaths.push(path)
    if(!limb) continue
    const above=seat.localToWorld(ropeEnd.clone()).add(new Vector3(0,8,0))
    const searchOffsets=[0,.10,-.10,.20,-.20]
    for(const offset of searchOffsets) {
      ray.set(above.clone().add(new Vector3(0,0,offset)),down)
      const hit=ray.intersectObject(limb,false)[0]
      if(!hit) continue
      const tie=seat.worldToLocal(hit.point.clone())
      if(tie.y<=ropeEnd.y) break
      ties.push(tie)
      if(tie.distanceTo(ropeEnd)>.13) path.push(tie.clone().lerp(ropeEnd,.045))
      beam(ropes,ropeEnd,tie,.018,.024,rope)
      const knot=part(ropes,knotGeometry,rope,tie.x,tie.y,tie.z)
      knot.scale.set(1.3,.9,1.3)
      break
    }
  }
  if(ties.length) seat.add(ropes)
  else { rope.dispose(); knotGeometry.dispose() }
  const lights=createSwingLights(litPaths)
  seat.add(lights.root)
  if(ties.length!==2) return (_time:number,_reduced:boolean,night:number)=>lights.update(night)

  // Rotate around the line through both ties so neither rope slips off the branch.
  const pivot=ties[0], axis=ties[1].clone().sub(pivot).normalize()
  const baseRotation=seat.quaternion.clone()
  const fixedPoint=pivot.clone().applyQuaternion(baseRotation).add(seat.position)
  const tilt=new Quaternion(), offset=new Vector3()
  let angle=0,velocity=0,previous=0
  return (time:number,reduced:boolean,night:number,push=false,assistance?:{weight:number,phase:number})=>{
    lights.update(night)
    const dt=Math.min(.05,Math.max(0,time-previous))
    previous=time
    // Add momentum to the current swing without resetting the seat's position.
    if(reduced)angle=velocity=0
    else{
      if(push){
        const limit=Math.sqrt(Math.max(0,.16-3.85*angle*angle))
        velocity=Math.sign(velocity||1)*Math.min(limit,Math.abs(velocity)+.32)
      }
      velocity-=(3.85*Math.sin(angle)+.51*velocity)*dt
      angle+=velocity*dt
    }
    // A gentle, repeatable arc lets the pusher meet the returning rim.
    const free=reduced?0:Math.sin(time*.92)*.041+angle
    const guided=assistance?free+assistance.weight*(.045*Math.cos(assistance.phase)-free):free
    tilt.setFromAxisAngle(axis,guided)
    seat.quaternion.copy(baseRotation).multiply(tilt)
    seat.position.copy(fixedPoint).sub(offset.copy(pivot).applyQuaternion(seat.quaternion))
  }
}

function lantern(): Placeholder {
  const root=new Group()
  const metal=matte('#6b657a'), bulb=matte('#ffe0a2','#ffc06d',.65)
  const p=(x:number,y:number,z:number)=>new Vector3(x,y,z)
  part(root,new CylinderGeometry(.16,.22,.1,8),metal,0,.05,0)
  beam(root,p(0,.06,0),p(0,1.52,0),.048,.03,metal)
  beam(root,p(0,1.51,0),p(.26,1.51,0),.029,.029,metal)
  part(root,new CylinderGeometry(.105,.078,.22,6),bulb,.26,1.37,0)
  part(root,new ConeGeometry(.16,.13,6),metal,.26,1.54,0)
  bulb.name='lantern-glow'
  return {object:root}
}

function garden(): Placeholder {
  const root=new Group()
  const random=seeded(761)
  const dummy=new Object3D()
  const grassGeometry=new ConeGeometry(1,1,5)
  const flowerGeometry=new IcosahedronGeometry(1,1)
  const leafMat=matte('#b7cd92'), flowersMat=matte('#ffffff')
  const gardens=[
    [-5.71,2.1],[-5.4,-1.83],[-2.72,-2.85],[-1.65,4.12],[.95,3.86],
    [3.25,1.24],[4.92,-1.81],[4.33,-3.18],[1.8,3.55],[-3.76,3.6],
    [-5.55,-2.9],[.01,-4.58],[5.06,1.11],[2.04,4.31],
  ]
  const grass=new InstancedMesh(grassGeometry,leafMat,gardens.length*12)
  const flowers=new InstancedMesh(flowerGeometry,flowersMat,gardens.length*6)
  const colors=['#f5e2c1','#f1b7d4','#eee2f7','#fbd8d4'].map(c=>matte(c).color)
  let grassIndex=0,flowerIndex=0
  for(const [originalX,originalZ] of gardens) {
    const x=widenIslandX(originalX), z=widenIslandZ(originalZ)
    for(let i=0;i<12;i++) {
      const height=.11+random()*.23
      const px=x+(random()-.5)*.81, pz=z+(random()-.5)*.65
      dummy.position.set(px,height/2,pz)
      dummy.scale.set(.018,height,.019)
      dummy.rotation.set((random()-.5)*.42,0,(random()-.5)*.52)
      dummy.updateMatrix()
      grass.setMatrixAt(grassIndex++,dummy.matrix)
      if(i%2===0) {
        const size=.05+random()*.045
        dummy.position.set(px,height*.86,pz)
        dummy.rotation.set(0,random()*6,0)
        dummy.scale.set(size,size*.49,size)
        dummy.updateMatrix()
        flowers.setMatrixAt(flowerIndex,dummy.matrix)
        flowers.setColorAt(flowerIndex++,colors[Math.floor(random()*colors.length)])
      }
    }
  }
  grass.receiveShadow=flowers.receiveShadow=true
  root.add(grass,flowers)
  const stone=matte('#dbbdab')
  const rock=new IcosahedronGeometry(1,1)
  const path=[[-1.5,3.9],[-1,3.44],[-.75,2.94],[-.43,2.43],[-.43,1.9],[-.42,1.34],[-.2,.84],[.05,.29],[.32,-.23],[.74,-.68],[1.27,-.96]]
  for(const [x,z] of path) {
    const slab=part(root,rock,stone,widenIslandX(x),.005,widenIslandZ(z))
    slab.scale.set(.34+random()*.12,.06,.21+random()*.09)
    slab.rotation.y=random()*.9
  }
  return {object:root}
}

export const factories: Record<ModelKind, () => Placeholder> = {
  island:()=>({object:createIsland()}), house:createCottage, sakura:createCeiba, table:seats,
  dinner:createDinner, rabbit:createRabbit, swing, lantern, garden, decoration:()=>({object:new Group()}),
}

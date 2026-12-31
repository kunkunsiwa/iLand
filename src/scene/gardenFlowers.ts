import {
  BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { widenIslandX, widenIslandZ } from './islandFootprint'
import { seeded } from './sky'
import { insideDiningArea, insideTeaArea, nearCottage, nearTreeOrSwing, swingPath } from './layout'

type GroundHeight = (x:number,z:number)=>number|undefined
type Flower = 'rose'|'repeatRose'|'peony'|'clematis'|'daisy'
type Bud = { kind:Flower, tone:string, height:number, width:number }
type Planting = { x:number, z:number, width:number, depth:number, count:number, flowers:readonly Bud[] }
type Part = { center:Vector3, scale:Vector3, angles:Vector3, tint:Color }

const rose:Bud={kind:'rose',tone:'#cf4868',height:.40,width:.15}
const pinkRose:Bud={kind:'rose',tone:'#f38cb2',height:.37,width:.145}
const apricotRose:Bud={kind:'repeatRose',tone:'#f7ab72',height:.31,width:.15}
const creamRose:Bud={kind:'repeatRose',tone:'#ffe7a7',height:.34,width:.137}
const lemonadeRose:Bud={kind:'repeatRose',tone:'#f4d65e',height:.31,width:.143}
const blushRose:Bud={kind:'repeatRose',tone:'#f29ab5',height:.35,width:.16}
const peony:Bud={kind:'peony',tone:'#f291bd',height:.34,width:.211}
const ivoryPeony:Bud={kind:'peony',tone:'#ffe1da',height:.32,width:.202}
const purpleClematis:Bud={kind:'clematis',tone:'#a486dc',height:.26,width:.16}
const blueClematis:Bud={kind:'clematis',tone:'#827edf',height:.25,width:.15}
const whiteClematis:Bud={kind:'clematis',tone:'#fff0da',height:.24,width:.15}
const daisies:Bud={kind:'daisy',tone:'#fff3cd',height:.12,width:.071}
const mauveDaisy:Bud={kind:'daisy',tone:'#dfb0e9',height:.13,width:.075}

const beds:Planting[]=[
  {x:-.85,z:5.55,width:.54,depth:.40,count:10,flowers:[pinkRose,creamRose,peony,daisies]},
  {x:-2.26,z:5.28,width:.73,depth:.54,count:12,flowers:[peony,ivoryPeony,apricotRose]},
  {x:-3.95,z:3.94,width:.70,depth:.55,count:11,flowers:[rose,pinkRose,whiteClematis]},
  {x:-5.13,z:2.39,width:.78,depth:.58,count:11,flowers:[blueClematis,purpleClematis,ivoryPeony]},
  {x:-5.95,z:.79,width:.69,depth:.72,count:11,flowers:[creamRose,apricotRose,lemonadeRose,daisies]},
  {x:-5.90,z:-1.15,width:.82,depth:.73,count:10,flowers:[peony,ivoryPeony,blushRose]},
  {x:-5.12,z:-3.17,width:.69,depth:.78,count:10,flowers:[rose,pinkRose,purpleClematis]},
  {x:-3.94,z:-4.23,width:.70,depth:.78,count:13,flowers:[apricotRose,lemonadeRose,whiteClematis]},
  {x:-2.25,z:-5.21,width:.79,depth:.62,count:13,flowers:[purpleClematis,blueClematis,peony]},
  {x:-.42,z:-5.46,width:.75,depth:.54,count:11,flowers:[peony,ivoryPeony,blushRose]},
  {x:1.74,z:-5.22,width:.75,depth:.55,count:11,flowers:[pinkRose,apricotRose,creamRose]},
  {x:3.97,z:-4.45,width:.64,depth:.67,count:10,flowers:[blueClematis,whiteClematis,blushRose]},
  {x:5.13,z:-3.25,width:.62,depth:.61,count:10,flowers:[peony,ivoryPeony,rose]},
  {x:5.54,z:-1.74,width:.63,depth:.67,count:12,flowers:[creamRose,lemonadeRose,pinkRose]},
  {x:5.90,z:-.29,width:.61,depth:.65,count:11,flowers:[purpleClematis,blueClematis,blushRose]},
  {x:5.86,z:1.35,width:.60,depth:.70,count:11,flowers:[apricotRose,creamRose,lemonadeRose]},
  {x:5.11,z:3.58,width:.59,depth:.62,count:12,flowers:[peony,ivoryPeony,whiteClematis]},
  {x:4.72,z:4.40,width:.67,depth:.53,count:11,flowers:[pinkRose,rose,apricotRose]},
  {x:3.10,z:5.37,width:.65,depth:.58,count:12,flowers:[purpleClematis,blueClematis,peony]},
  {x:2.57,z:5.88,width:.50,depth:.42,count:9,flowers:[creamRose,lemonadeRose,ivoryPeony]},
  {x:-2.62,z:2.75,width:.42,depth:.65,count:9,flowers:[pinkRose,whiteClematis,daisies]},
  {x:-3.04,z:.75,width:.44,depth:.76,count:10,flowers:[blushRose,purpleClematis,mauveDaisy]},
  {x:-.40,z:-2.58,width:.55,depth:.45,count:9,flowers:[ivoryPeony,pinkRose,whiteClematis]},
  {x:-4.54,z:3.63,width:.57,depth:.58,count:12,flowers:[ivoryPeony,lemonadeRose,blueClematis]},
  {x:-3.26,z:4.94,width:.59,depth:.49,count:11,flowers:[apricotRose,blushRose,daisies]},
  {x:-3.38,z:-4.78,width:.64,depth:.53,count:11,flowers:[creamRose,pinkRose,purpleClematis]},
  {x:-2.33,z:-3.64,width:.64,depth:.54,count:11,flowers:[lemonadeRose,peony,whiteClematis]},
  {x:5.91,z:2.42,width:.47,depth:.59,count:10,flowers:[blushRose,ivoryPeony,blueClematis]},
]
const pathFlowers=[
  [whiteClematis,creamRose,pinkRose],
  [peony,ivoryPeony,daisies],
  [apricotRose,lemonadeRose,blushRose],
  [purpleClematis,blueClematis,whiteClematis],
  [rose,pinkRose,ivoryPeony],
]

function petalGeometry(pointed:boolean) {
  const centers:number[]=[], indices:number[]=[]
  const widths=pointed?[.14,.49,.49,.28,.012]:[.14,.56,.74,.67,.47]
  for(let row=0;row<widths.length;row++) {
    const length=row/(widths.length-1)
    for(let col=-1;col<=1;col++) {
      const x=col*widths[row]
      const edge=Math.abs(col)
      const ripple=pointed?0:Math.sin(length*7+col*2)*.045*edge
      const cup=length*length*.36+edge*(.11+length*.05)+ripple
      centers.push(x,cup,length*.98-edge*length*.09)
    }
    if(row===0) continue
    for(let col=0;col<2;col++) {
      const at=row*3+col
      indices.push(at-3,at,at+1,at-3,at+1,at-2)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(centers,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Reuse the same vertices and tips at a distance. Only skip the
  // intermediate cross sections, keeping every flower in place.
  const detailed=indices.length
  for(const row of [0,6])for(let i=row;i<row+2;i++){
    indices.push(i,i+6,i+7,i,i+7,i+1)
  }
  geometry.setIndex(indices)
  geometry.setDrawRange(0,detailed)
  return {geometry,detail(simple:boolean){
    geometry.setDrawRange(simple?detailed:0,simple?indices.length-detailed:detailed)
  }}
}

function leafGeometry() {
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    0,0,0, -.32,.045,.32, .32,.045,.32, 0,.13,.46,
    -.24,.01,.69, .24,.01,.69, 0,.05,1,
  ],3))
  geometry.setIndex([0,1,3,0,3,2,1,4,3,3,5,2,4,6,3,3,6,5])
  geometry.computeVertexNormals()
  return geometry
}

function addBatch(root:Group,geometry:BufferGeometry,parts:Part[],sided=false) {
  if(parts.length===0) return
  const material=new MeshStandardMaterial({color:'#ffffff',roughness:.79})
  if(sided) material.side=DoubleSide
  const mesh=new InstancedMesh(geometry,material,parts.length)
  const dummy=new Object3D()
  for(const [i,part] of parts.entries()) {
    dummy.position.copy(part.center)
    dummy.scale.copy(part.scale)
    dummy.rotation.set(part.angles.x,part.angles.y,part.angles.z,'YXZ')
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
    mesh.setColorAt(i,part.tint)
  }
  mesh.receiveShadow=true
  root.add(mesh)
}

function distanceToPath(x:number,z:number,path:readonly Vector2[]) {
  let distance=Infinity
  for(let i=1;i<path.length;i++) {
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.y-a.y
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.y)*dz)/(dx*dx+dz*dz)))
    distance=Math.min(distance,Math.hypot(x-a.x-t*dx,z-a.y-t*dz))
  }
  return distance
}

const toSwing=swingPath.map(([x,z])=>new Vector2(x,z))
function canPlant(x:number,z:number,path:readonly Vector2[]) {
  if(insideDiningArea(x,z)||insideTeaArea(x,z))return false
  // The pair step off the main path to stand side-by-side at the water.
  if(Math.hypot((x-3.28)/.59,(z-1.33)/.84)<1)return false
  if(distanceToPath(x,z,path)<.94||distanceToPath(x,z,toSwing)<.92) return false
  if(Math.hypot((x-.18)/2.86,(z-2.19)/2.57)<1.02) return false
  if(z>4.40&&Math.abs(x-1.40)<1.10) return false
  return !nearCottage(x,z)&&!nearTreeOrSwing(x,z)
}

export function createFlowerBeds(ground:GroundHeight,path:readonly Vector2[],fence:readonly Vector3[]) {
  const root=new Group()
  const blossoms:Vector3[]=[]
  root.name='flower-borders-and-ivy'
  const random=seeded(3984)
  const roundPetals:Part[]=[], pointedPetals:Part[]=[], leaves:Part[]=[], centers:Part[]=[], stems:Part[]=[]
  const green=['#527e39','#5f873d','#76a14b','#608c53','#3e6d3e'].map(hex=>new Color(hex))
  const textureStems=new MeshStandardMaterial({color:'#5f7342',roughness:.95})
  const select=<T,>(items:readonly T[])=>items[Math.floor(random()*items.length)]
  const aim=(x:number,y:number,z:number)=>new Vector3(x,y,z)
  const add=(parts:Part[],center:Vector3,angles:Vector3,scale:Vector3,tint:Color)=>{
    parts.push({center,angles,scale,tint})
  }
  function leaf(at:Vector3,size:number,angle:number,slope:number) {
    add(leaves,at,aim(slope,angle,(random()-.5)*.50),aim(size,size,size),select(green))
  }
  function bloom(at:Vector3,spec:Bud,diameter:number) {
    const color=new Color(spec.tone)
    const start=random()*Math.PI*2
    const point=spec.kind==='clematis'||spec.kind==='daisy'
    const layers=spec.kind==='peony'?[[8,1,.02],[8,.72,.20],[6,.47,.31]]
      :spec.kind==='rose'?[[6,1,.03],[6,.68,.28],[5,.41,.47]]
        :spec.kind==='repeatRose'?[[7,1,.02],[5,.59,.23]]
          :[[spec.kind==='clematis'?6:7,1,0]]
    for(const [layer,[count,length,lift]] of layers.entries()) {
      for(let i=0;i<count;i++) {
        const angle=start+layer*1.04+i/count*Math.PI*2
        const size=diameter*length*(.87+random()*.22)
        const inner=point?diameter*.06:diameter*.115
        const pitch=point?-.04:-(.15+layer*.21)+random()*.18
        const position=at.clone().add(aim(Math.sin(angle)*inner,diameter*lift,Math.cos(angle)*inner))
        const tint=color.clone().multiplyScalar((layer===0?.91:1.06)+random()*.15)
        add(point?pointedPetals:roundPetals,position,aim(pitch,angle,(random()-.5)*.19),
          aim(size*(point?.63:.78),size*(point?.34:.83),size),tint)
      }
    }
    if(point){
      const pollen=new Color(spec.kind==='clematis'?'#f2d087':'#e9b050')
      add(centers,at.clone().add(aim(0,diameter*.20,0)),aim(0,0,0),aim(diameter*.23,diameter*.145,diameter*.23),pollen)
    } else if(spec.kind==='rose'||spec.kind==='peony') {
      add(centers,at.clone().add(aim(0,diameter*.39,0)),aim(0,0,0),aim(diameter*.24,diameter*.26,diameter*.24),color)
    }
  }
  function plant(x:number,y:number,z:number,spec:Bud,size:number) {
    // Keep the path edges low and let taller flowers rise at the back of a bed.
    const edge=Math.min(distanceToPath(x,z,path),distanceToPath(x,z,toSwing))
    const back=MathUtils.smoothstep(edge,1.24,2.25)
    size*=spec.kind==='daisy'?.84:.54+.17*back
    const height=spec.height*size
    const tilt=(random()-.5)*.24
    const top=aim(x+tilt*height,y+height,z)
    const radius=spec.width*size
    // Insects land on the flower centre, above the base of the petals.
    const crown=(spec.kind==='rose'||spec.kind==='peony') ? .65 : spec.kind==='repeatRose' ? .48 : .34
    blossoms.push(aim(top.x,top.y+radius*crown,top.z))
    add(stems,aim(x+tilt*height*.5,y+height*.5,z),aim(0,0,-Math.atan(tilt)),
      aim(.011*size,height*Math.hypot(1,tilt),.011*size),select(green))
    const count=spec.kind==='daisy'?3:5
    for(let i=0;i<count;i++) {
      const at=aim(x,y,z).lerp(top,.12+i*.12)
      leaf(at,(spec.kind==='peony'?.29:.22)*size,(i*2.399)+x+z,-.23-random()*.17)
    }
    if(spec.kind==='rose'||spec.kind==='repeatRose'||spec.kind==='peony') {
      const baseWidth=(spec.kind==='peony'?.36:.28)*size
      for(let i=0;i<3;i++) {
        const angle=i*2.399+x-z
        add(leaves,aim(x,y+height*.18,z),aim(-.19,angle,.16),
          aim(baseWidth,baseWidth,baseWidth),green[i+1])
      }
    }
    bloom(top,spec,radius)
  }
  const plantedPositions:Vector2[]=[]
  function patch(x:number,z:number,width:number,depth:number,count:number,mix:readonly Bud[]) {
    let planted=0
    for(let attempt=0;attempt<count*5&&planted<count;attempt++) {
      const angle=random()*Math.PI*2, distance=Math.sqrt(random())
      const px=x+Math.cos(angle)*distance*width,pz=z+Math.sin(angle)*distance*depth
      if(!canPlant(px,pz,path)||plantedPositions.some(at=>Math.hypot(px-at.x,pz-at.y)<.175)) continue
      const height=ground(px,pz)
      if(height===undefined||height<-.095||height>.68) continue
      const spec=mix[planted%mix.length]
      const size=.77+random()*.45
      plant(px,height+.009,pz,spec,size)
      plantedPositions.push(new Vector2(px,pz))
      planted++
    }
  }

  for(const bed of beds) patch(widenIslandX(bed.x),widenIslandZ(bed.z),bed.width,bed.depth,bed.count,bed.flowers)
  for(let i=1;i<path.length-1;i+=2) {
    const at=path[i]
    const right=path[i+1].clone().sub(path[i-1]).normalize()
    right.set(right.y,-right.x)
    const mix=pathFlowers[Math.floor(i/2)%pathFlowers.length]
    patch(at.x+right.x*1.20,at.y+right.y*1.20,.33,.51,5,mix)
    patch(at.x-right.x*1.15,at.y-right.y*1.15,.32,.47,4,[mix[0],daisies,mauveDaisy])
  }

  function addVine(positions:Vector3[],leafCount:number,mix:readonly Bud[],produceFlowers=true) {
    const curve=new CatmullRomCurve3(positions)
    root.add(new Mesh(new TubeGeometry(curve,Math.max(12,positions.length*4),.017,5,false),textureStems))
    for(let i=0;i<leafCount;i++) {
      const center=curve.getPointAt((i+.52)/leafCount)
      const angle=i*2.399
      const distance=.025+random()*.08
      leaf(center.clone().add(aim(Math.cos(angle)*distance,0,Math.sin(angle)*distance)),.14+random()*.10,angle,-.27+random()*.64)
      if(produceFlowers&&i%4===1) {
        const flowerOffset=aim(Math.cos(angle)*.09,.043,Math.sin(angle)*.09)
        const spec=select(mix)
        bloom(center.add(flowerOffset),spec,spec.width*(.76+random()*.23))
      }
    }
  }
  if(fence.length>=2) {
    const rail=fence.flatMap((point,i)=>{
      const low=point.clone().add(aim(-.074,-.12,.046))
      const high=point.clone().add(aim(.015,.18,.04))
      return i%2===0?[low,high]:[high,low]
    })
    addVine(rail,36,[purpleClematis,whiteClematis,blueClematis])
  }
  const vineSites=[[-4.69,4.72,-.63,.84],[-5.68,2.42,-1,.30],[3.20,5.62,.36,1],[5.45,3.46,1,.73],[5.91,-1.16,1,-.12],[-1.78,-5.37,-.18,-1]]
  for(const [ax,az,dx,dz] of vineSites) {
    const start=aim(widenIslandX(ax),0,widenIslandZ(az))
    const toward=aim(dx,0,dz).normalize()
    const top=ground(start.x,start.z)
    if(top===undefined||top<-.23) continue
    start.y=top+.035
    let ledge=start.clone()
    for(let step=.18;step<=1.46;step+=.18) {
      const probe=start.clone().addScaledVector(toward,step)
      const height=ground(probe.x,probe.z)
      if(height===undefined||height<top-.31) break
      probe.y=height+.055
      ledge=probe
    }
    const points=[start.clone().lerp(ledge,.37).add(aim(0,.065,0)),ledge]
    for(let tier=1;tier<=4;tier++) {
      const point=ledge.clone().addScaledVector(toward,tier*.085)
      point.x+=Math.sin(tier*1.36)*.064
      point.y-=tier*(.26+random()*.041)
      point.z+=Math.sin(tier*1.42)*.059
      points.push(point)
    }
    if(ledge.distanceTo(start)>.075) addVine(points,15,[purpleClematis,whiteClematis],ax>0)
    else addVine(points.slice(1),13,[purpleClematis,whiteClematis],ax>0)
  }

  addBatch(root,new CylinderGeometry(.73,1,1,5),stems)
  addBatch(root,leafGeometry(),leaves,true)
  const round=petalGeometry(false),point=petalGeometry(true)
  addBatch(root,round.geometry,roundPetals,true)
  addBatch(root,point.geometry,pointedPetals,true)
  addBatch(root,new SphereGeometry(1,6,4),centers)
  return {root,blossoms,detail(simple:boolean){round.detail(simple);point.detail(simple)}}
}

import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MathUtils,
  MeshStandardMaterial, Object3D, Vector3,
} from 'three'
import { animalPart } from './animalParts'
import { seeded } from './sky'

function butterflyWing(){
  const geo=new BufferGeometry(),vertices:number[]=[],colors:number[]=[],indices:number[]=[]
  // Paint the paired forewing and hindwing, with a scalloped dark edge and pale eyespots.
  const outline=[[.004,.066],[.074,.147],[.174,.199],[.221,.189],[.221,.144],[.206,.102],
    [.195,.061],[.165,.022],[.133,.004],[.169,-.026],[.174,-.073],[.145,-.114],
    [.119,-.122],[.11,-.153],[.092,-.123],[.058,-.119],[.014,-.062]]
  const count=outline.length
  for(const [j,[r,c]] of [[0,.33],[.32,.97],[.68,1.33],[.83,.98],[.86,.24],[1,.12]].entries()){
    for(const [i,[x,z]] of outline.entries()){
      vertices.push(.062+(x-.062)*r,.027*r*r,.014+(z-.014)*r)
      const tint=c*(i%2?.79:1)
      colors.push(tint,tint,tint)
      if(!j)continue
      const k=j*count+i,n=j*count+(i+1)%count
      indices.push(k-count,k,n,k-count,n,n-count)
    }
  }
  for(const i of [2,3,4,5,6,10,11,12,15]){
    const [x,z]=outline[i],k=vertices.length/3
    for(let j=0;j<7;j++){
      const a=j*2*Math.PI/7
      vertices.push(.062+(x-.062)*.912+.006*Math.cos(a),.024,.014+(z-.014)*.912+.006*Math.sin(a))
      colors.push(2.4,2.3,2.1)
      if(j>=2)indices.push(k,k+j-1,k+j)
    }
  }
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function insect(bee:boolean){
  const body=animalPart(),dark='#402c37'
  if(bee){
    body.oval('#ffb730',[0,0,-.021],[.057,.059,.092])
    for(const z of [-.066,-.011])body.oval(dark,[0,0,z],z<-.03?[.054,.054,.016]:[.059,.061,.017])
    body.oval(dark,[0,.008,.061],[.05,.046,.044])
    for(const s of [-1,1])body.oval('#fff7d8',[s*.024,.024,.096],[.007,.009,.007])
  }else{
    body.oval(dark,[0,0,0],[.017,.019,.095])
    body.oval(dark,[0,0,.073],[.023,.023,.024])
  }
  for(const s of [-1,1])body.line(dark,.003,[[0,.011,.079],[s*.024,.046,.107],[s*.043,.056,.13]])
  const torso=body.finish('insect')
  if(!bee)return {torso,wing:butterflyWing()}
  const wing=animalPart()
  wing.oval('#f4feff',[.055,.028,-.017],[.072,.009,.039],[0,.58,0])
  return {torso,wing:wing.finish('bee wing',torso.material).geometry}
}

export function createPollinators(flowers:Vector3[]){
  const root=new Group(),random=seeded(8091)
  root.name='butterflies and honeybees'
  const anchorSites=[[-5.5,3.62],[-1.4,5.45],[4.8,4.54],[6.05,.14],[-3,1.1],[.15,-2.3],[-5.86,2.3],[3.03,3.15],[2.65,5.45],[6.3,2.2]]
  function flock(bee:boolean){
    const {torso,wing}=insect(bee)
    const bodies=new InstancedMesh(torso.geometry,torso.material,anchorSites.length)
    const wings=new InstancedMesh(wing,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,
      transparent:bee,depthWrite:!bee,opacity:bee?.71:1,roughness:.66}),anchorSites.length*2)
    bodies.frustumCulled=wings.frustumCulled=false
    root.add(bodies,wings)
    const palette=['#82d8ff','#ffb14b','#ba9aff','#fff2a9','#ff9aaa'].map(c=>new Color(c))
    const trips=anchorSites.map(([x,z],i)=>{
      const center=new Vector3(x,.24,z)
      const nearest=flowers.slice().sort((a,b)=>a.distanceToSquared(center)-b.distanceToSquared(center))
      const a=nearest[bee?2:0]??center
      const b=nearest.find(p=>p.distanceTo(a)>(bee?.66:1.14))??a.clone().add(new Vector3(.81,0,0))
      if(!bee)for(let j=0;j<2;j++)wings.setColorAt(i*2+j,palette[i%palette.length])
      // About 4 cm nose to tail for a bee, 10–14 cm across open butterfly wings.
      const offset=random()*6.28,speed=(bee?.98:.61)+random()*.38
      const scale=(bee?.22:.34)*(.64+random()*.32)
      return {a,b,offset,speed,scale}
    })
    const body=new Object3D(),flap=new Object3D()
    return (time:number,night:number,mobile:boolean)=>{
      const strength=1-MathUtils.smoothstep(night,bee?.11:.23,bee?.52:.79)
      bodies.visible=wings.visible=strength>.01
      if(!bodies.visible)return
      bodies.count=mobile?6:trips.length
      wings.count=bodies.count*2
      for(let i=0;i<bodies.count;i++){
        const {a,b,offset,speed,scale}=trips[i]
        const t=time*speed+offset,s=Math.sin(t)
        const u=MathUtils.smoothstep(.5-.5*Math.cos(t),.02,.98)
        const flight=MathUtils.smoothstep(Math.abs(s),.22,.92)
        body.position.lerpVectors(a,b,u)
        const drift=bee?.10:.19
        body.position.x+=flight*drift*(s+.52*Math.cos(t*4))
        body.position.z+=flight*drift*1.28*s
        body.position.y+=(bee?.019:.016)+flight*((bee?.16:.37)+drift*.5*Math.sin(t*3.3)+.024*Math.sin(t*7))
        const yaw=Math.atan2((b.x-a.x)*.5*s+drift*Math.cos(t),(b.z-a.z)*.5*s+drift*1.28*Math.cos(t))
        body.rotation.set(-.26*Math.sin(2*t),yaw,.28*Math.sin(3*t)*flight,'YXZ')
        body.scale.setScalar(scale*strength)
        body.updateMatrix()
        bodies.setMatrixAt(i,body.matrix)
        const angle=bee?.31+(.07+.39*flight)*Math.sin(time*51+offset)
          :.58+(.11+.53*flight)*Math.sin(time*13.6+offset)+.39*(1-flight)
        for(let j=0;j<2;j++){
          flap.rotation.z=j?Math.PI-angle:angle
          flap.updateMatrix()
          flap.matrix.premultiply(body.matrix)
          wings.setMatrixAt(2*i+j,flap.matrix)
        }
      }
      bodies.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true
    }
  }
  const butterflies=flock(false),bees=flock(true)
  return {root,update(time:number,night:number,mobile:boolean){
    butterflies(time,night,mobile)
    bees(time,night,mobile)
  }}
}

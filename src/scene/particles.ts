import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  MeshStandardMaterial, Object3D, Points, Raycaster, ShaderMaterial, Vector3,
} from 'three'
import { seeded } from './sky'
import { petalJourney } from './floatingPetals'
import type { PetalSurface } from './floatingPetals'

// A curled individual petal, shared by the airborne and grounded instances.
function petalShape(){
  const shape=new BufferGeometry()
  shape.setAttribute('position',new Float32BufferAttribute([
    0,0,-.52, -.22,.065,-.06, -.23,.14,.31, -.12,.13,.48, .07,.12,.52,
    .216,.07,.35, .205,.045,-.06, 0,-.018,.04,
  ],3))
  shape.setIndex([7,0,1,7,1,2,7,2,3,7,3,4,7,4,5,7,5,6,7,6,0])
  shape.computeVertexNormals()
  return shape
}

export function createPetals(tree:Object3D,ground:Object3D,pond:PetalSurface) {
  const root=new Group()
  root.name='silk floss petal drift'
  const random=seeded(457)
  const origin=tree.getWorldPosition(new Vector3())
  const sources:Vector3[]=[]
  tree.traverse(node=>{
    const local=node.userData.blossomSources as Vector3[]|undefined
    if(local)for(const p of local)sources.push(node.localToWorld(p.clone()))
  })
  const shape=petalShape()
  const material=new MeshStandardMaterial({side:DoubleSide,roughness:.82,emissive:'#ed4884',emissiveIntensity:.12})
  const airborne=new InstancedMesh(shape,material,76)
  const fallen=new InstancedMesh(shape,material,180)
  const colors=['#ffa2bb','#eb467b','#ff7ca2','#ffb2bb','#fc5088'].map(hex=>new Color(hex))
  const dye=()=>colors[Math.floor(random()*colors.length)]
  const dummy=new Object3D()
  const presets=Array.from({length:airborne.count},(_,i)=>{
    const start=sources.length?sources[Math.floor(random()*sources.length)]:
      origin.clone().add(new Vector3((random()-.4)*6,5+random()*1.7,(random()-.5)*4))
    airborne.setColorAt(i,dye())
    return {start,phase:random(),fall:.085+random()*.052,angle:random()*6.283,size:.11+random()*.105}
  })
  airborne.frustumCulled=false
  const journey=petalJourney(pond,presets.map(p=>p.start))
  fallen.receiveShadow=true
  // Sample small clusters on the actual grass, avoiding the exposed cliff face.
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  ground.updateWorldMatrix(true,true)
  let count=0
  for(let i=0;i<45;i++){
    const a=random()*6.283,r=.74+random()*2.12
    const x=origin.x+Math.cos(a)*r+.23,z=origin.z+Math.sin(a)*r+.48
    ray.set(dummy.position.set(x,2,z),down)
    const surface=ray.intersectObject(ground,true)[0]
    if(!surface||surface.point.y<origin.y-.245||surface.point.y>origin.y+.22)continue
    for(let j=0;j<4;j++){
      dummy.position.copy(surface.point)
      dummy.position.x+=(random()-.5)*.42
      dummy.position.z+=(random()-.5)*.33
      dummy.position.y+=.014+random()*.009
      dummy.rotation.set((random()-.5)*.14,random()*6.283,(random()-.5)*.16)
      dummy.scale.setScalar(.107+random()*.104)
      dummy.updateMatrix()
      fallen.setColorAt(count,dye())
      fallen.setMatrixAt(count++,dummy.matrix)
    }
  }
  fallen.count=count
  fallen.computeBoundingSphere()
  root.add(airborne,fallen)
  return {
    root,
    setMobile(mobile:boolean,tier=0){
      airborne.count=mobile?journey.count+29-tier*7:presets.length
      fallen.count=mobile?Math.ceil(count*(.83-.14*tier)):count
    },
    update(time:number,reduced:boolean) {
      const t=reduced?time*.28:time
      for(let i=0;i<airborne.count;i++){
        if(i<journey.count){
          journey.update(i,t,dummy)
          dummy.updateMatrix()
          airborne.setMatrixAt(i,dummy.matrix)
          continue
        }
        const q=presets[i],u=(q.phase+t*q.fall)%1,angle=q.angle+t*1.35
        const flutter=Math.sin(u*Math.PI)
        dummy.position.set(q.start.x+u*1.3+flutter*Math.sin(angle+u*5)*.53,
          q.start.y+(origin.y-q.start.y)*u+.125*Math.cos(angle*1.4)*flutter,
          q.start.z+u*.71+flutter*Math.cos(angle*.91)*.62)
        dummy.rotation.set(angle*.87,angle*1.19,.9*Math.sin(angle*1.7))
        dummy.scale.setScalar(q.size*Math.min(1,u*10,(1-u)*13))
        dummy.updateMatrix()
        airborne.setMatrixAt(i,dummy.matrix)
      }
      airborne.instanceMatrix.needsUpdate=true
    },
  }
}

export function createMotes() {
  const count=40,random=seeded(809)
  const positions=new Float32BufferAttribute(new Float32Array(count*3),3)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setDrawRange(0,count)
  const seeds=Array.from({length:count},()=>[random()*15-7.5,random()*5.2-.4,random()*11-5.5,random()*6])
  const uniforms={night:{value:0}}
  const motes=new Points(geometry,new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(120./-eye.z,1.5,7.);
      }`,
    fragmentShader:`
      uniform float night;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(1.,.89,.63,(1.-smoothstep(.09,1.,d))*(.27+.6*night));
      }`,
  }))
  motes.frustumCulled=false
  return {
    root:motes,
    setMobile(mobile:boolean,tier=0){geometry.setDrawRange(0,mobile?23-tier*5:count)},
    update(time:number,night:number) {
      uniforms.night.value=night
      for(let i=0;i<geometry.drawRange.count;i++) {
        const [x,y,z,p]=seeds[i]
        positions.setXYZ(i,x+Math.sin(time*.36+p)*.54,y+Math.cos(time*.59+p)*.32,z+Math.sin(time*.27+p)*.45)
      }
      positions.needsUpdate=true
    },
  }
}

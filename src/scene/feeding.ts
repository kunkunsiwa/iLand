import { Color, Group, InstancedMesh, MathUtils, MeshStandardMaterial, Object3D, SphereGeometry, Vector2, Vector3 } from 'three'

// All positions are pond-local. Keep the fish inside the deeper central basin.
export function createFeeding(root:Group,waterline:number){
  const food=new InstancedMesh(new SphereGeometry(1,7,5),new MeshStandardMaterial({
    roughness:.85,emissive:'#b85717',emissiveIntensity:.24,
  }),15)
  food.name='floating fish food'
  food.frustumCulled=false
  food.visible=false
  const dummy=new Object3D(),center=new Vector2(),target=new Vector2()
  const ring=new Vector3(0,0,1)
  for(let i=0;i<food.count;i++)food.setColorAt(i,new Color(i%2?'#ffb43d':'#fff2ad'))
  root.add(food)
  let age=Infinity
  let toss:Vector3|undefined
  function feed(point:Vector3,from?:Vector3){
    toss=from?root.worldToLocal(from.clone()):undefined
    const p=root.worldToLocal(point.clone())
    center.set(p.x,p.z).clampLength(0,1.52)
    age=0
    ring.set(center.x,center.y,0)
    food.visible=true
  }
  function update(dt:number,reduced:boolean){
    age+=dt
    if(age>5.6){food.visible=false;ring.z=1;return}
    const airborne=!!toss&&!reduced&&age<.54
    ring.z=airborne?1:((age-(toss&&!reduced?.54:0))%1.4)/1.4
    for(let i=0;i<food.count;i++){
      const a=i*2.4+age*.18,r=(.08+.19*(i%5)/4)
      const drop=reduced?0:1-MathUtils.smoothstep(age,.008*i,.35+.008*i)
      const eaten=MathUtils.smoothstep(age,2.1+i*.21,2.55+i*.21)
      dummy.position.set(center.x+r*Math.cos(a),waterline+.009+.004*Math.sin(a+age*4)+drop*.44,center.y+r*Math.sin(a))
      if(toss&&!reduced){
        const u=MathUtils.clamp((age-.008*i)/.54,0,1)
        dummy.position.lerp(toss,1-u)
        dummy.position.y+=1.24*u*(1-u)
      }
      dummy.scale.setScalar((1-eaten)*(.011+.0035*(i%3)))
      dummy.updateMatrix()
      food.setMatrixAt(i,dummy.matrix)
    }
    food.instanceMatrix.needsUpdate=true
  }
  function guide(fish:Object3D,i:number,x:number,z:number,heading:number,time:number,dt:number){
    if(age>=8||toss&&age<.38)return false
    const a=i*Math.PI*2/3+.29*Math.sin(age*1.65+i)
    // Aim the snout at the food, leaving room for the other two koi.
    const reach=.18+.27*fish.scale.z+.064*Math.cos(age*3+i)
    target.set(center.x+Math.cos(a)*reach,center.y+Math.sin(a)*reach).clampLength(0,1.72)
    const release=MathUtils.smoothstep(age,5.1,7.8)
    target.x=MathUtils.lerp(target.x,x,release)
    target.y=MathUtils.lerp(target.y,z,release)
    const p=fish.position
    const dx=target.x-p.x,dz=target.y-p.z
    const dist=Math.hypot(dx,dz)
    const step=Math.min(1,dt*(2.4+release*6),dt*1.24/Math.max(.001,dist))
    p.x+=dx*step;p.z+=dz*step
    const face=dist>.21||release>.1?Math.atan2(dx,dz):Math.atan2(center.x-p.x,center.y-p.z)
    const yaw=release>.76?heading:face
    const diff=yaw-fish.rotation.y
    fish.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*7))
    const cruise=-.078+.022*Math.sin(time*1.23+i)
    const surface=waterline-.12*fish.scale.y+.004*Math.sin(time*2.7+i)
    p.y=MathUtils.damp(p.y,MathUtils.lerp(surface,cruise,release),5,dt)
    return true
  }
  return {feed,update,guide,ring}
}

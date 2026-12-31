import { MathUtils, Vector3 } from 'three'
import type { Object3D } from 'three'
import { seeded } from './sky'

export interface PetalSurface {
  water:Object3D
  impact:Vector3
  sculpted:boolean
}

// All landing points are relative to the actual pond surface, including the
// reduced placeholder pond. Only one new ripple can be active at any instant.
export function petalJourney(pond:PetalSurface,starts:Vector3[]){
  const random=seeded(8051),count=18,interval=1.47,cycle=count*interval,drop=7.9
  const breeze=new Vector3(),local=new Vector3()
  pond.water.updateWorldMatrix(true,false)
  const close=starts.filter(p=>p.z>-.65&&p.x<1.2&&p.x>-6.8)
  const source=close.length?close:starts
  const tracks=Array.from({length:count},(_,i)=>{
    const a=i*2.4
    const x=Math.cos(a)*(.37+random()*.96)-.34
    const z=Math.sin(a)*(.49+random()*.72)-.39
    const scale=pond.sculpted?1:.41
    const start=source[Math.floor(random()*source.length)]
    const hit=new Vector3(x*scale,.007,z*scale)
    const reach=new Vector3((.31+random()*.66)*scale,0,(.35+random()*.74)*scale)
    return {start,hit,reach,a,size:.128+.064*random(),world:hit.clone().applyMatrix4(pond.water.matrixWorld)}
  })
  return {count,update(i:number,time:number,dummy:Object3D){
    const q=tracks[i]
    const age=(time+(count-i)*interval)%cycle
    const t=Math.min(1,age/drop),flutter=Math.sin(t*Math.PI)
    const floatTime=Math.max(0,age-drop)
    const settled=MathUtils.smoothstep(t,.78,1)
    if(age<drop){
      breeze.set(.51*Math.sin(time*1.35+q.a),.17*Math.cos(time*1.77+q.a),.43*Math.sin(time*1.74+q.a))
      dummy.position.lerpVectors(q.start,q.world,t).addScaledVector(breeze,flutter)
    }else{
      const f=floatTime/(cycle-drop)
      local.copy(q.hit).addScaledVector(q.reach,f)
      local.x+=Math.sin(f*6.28)*.11
      local.y+=.003*Math.sin(f*18+q.a)
      dummy.position.copy(local).applyMatrix4(pond.water.matrixWorld)
      if(floatTime<interval)pond.impact.set(q.hit.x,q.hit.z,Math.min(1,floatTime/1.27))
    }
    dummy.rotation.set((1-settled)*Math.sin(time*2.4+q.a),q.a+time*.23+flutter*2,(1-settled)*Math.cos(time*1.84)+.07*Math.sin(time+q.a))
    dummy.scale.setScalar(q.size*Math.min(1,age*1.5,(cycle-age)*.45))
  }}
}

import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Actor } from '../portrait/rig'
import { reach } from '../portrait/duet'
import { world } from './lifeRoutes'

const {smoothstep:ease,clamp,lerp}=MathUtils
const windowAt=(t:number,inAt:number,outAt:number,d:number)=>
  ease(t,inAt,inAt+d)*(1-ease(t,outAt-d,outAt))

// Turn in the resident's own frame. In particular the path reverses which
// shoulder is closest to the other person when they round the pond.
const local=new Vector3()
export function glance(a:Actor,b:Actor,weight:number,joy=.52){
  if(weight<.001)return
  a.root.worldToLocal(local.copy(b.root.position))
  const turn=clamp(Math.atan2(local.x,local.z),-1.12,1.12)
  a.chest.rotation.y+=turn*.19*weight
  a.neck.rotation.y+=turn*.16*weight
  a.skull.rotation.y=lerp(a.skull.rotation.y,turn*.65,weight)
  a.skull.rotation.x=lerp(a.skull.rotation.x,a.girl?-.13:.135,weight)
  a.skull.rotation.z-=turn*.076*weight
  a.expression(.26+(joy-.26)*weight,0)
}

const shoulder=new Quaternion(),elbow=new Quaternion()
export function restHand(a:Actor,index:number,target:Vector3,k:number,around:boolean|'front'=false){
  if(k<=0)return
  const arm=a.limbs[index]
  shoulder.copy(arm.shoulder.quaternion)
  elbow.copy(arm.elbow.quaternion)
  reach(arm,a,target,1,around)
  arm.shoulder.quaternion.slerp(shoulder,1-k)
  arm.elbow.quaternion.slerp(elbow,1-k)
}

// He stops one step behind her. Leave space for the two large heads by
// keeping his near cheek above her shoulder and letting her tilt away.
export function flowerHug(actors:Actor[],seconds:number,weight:number){
  const [boy,girl]=actors
  const greet=windowAt(seconds,0,10.6,1.27)*weight
  const close=windowAt(seconds,1.38,9.86,1.62)*weight
  const hold=windowAt(seconds,2.17,9.29,1.46)*weight
  const relax=windowAt(seconds,3.38,8.44,1.3)*weight
  if(greet===0)return
  const step=Math.sin(Math.PI*close)
  boy.pelvis.position.x+=.218*close
  boy.pelvis.position.z+=.154*close
  boy.pelvis.position.y+=.011*step
  boy.pelvis.rotation.y+=.37*greet
  boy.spine.rotation.z-=.073*close
  boy.chest.rotation.z+=.476*close
  boy.chest.rotation.x-=.155*close
  boy.neck.rotation.z+=.252*close
  boy.skull.rotation.y+=.31*greet-.36*relax
  boy.skull.rotation.x+=.21*greet-.11*close
  boy.skull.rotation.z-=.42*close
  for(const l of boy.limbs){
    l.hip.rotation.z+=l.s*.115*step
    l.knee.rotation.x+=.22*step
    l.ankle.rotation.x-=.12*step
  }
  girl.spine.rotation.x+=.105*close
  girl.spine.rotation.z-=.285*close
  girl.neck.rotation.z-=.083*close
  girl.chest.rotation.y-=.36*greet
  girl.skull.rotation.y-=.51*greet-.32*relax
  girl.skull.rotation.z+=.23*relax
  girl.skull.rotation.x-=.16*greet-.07*relax
  for(const [i,l] of boy.limbs.entries()){
    const palm=i?world(girl.chest,.103,.014,-.008):world(girl.chest,-.069,-.035,.108)
    const sweep=Math.sin(hold*Math.PI)
    palm.x+=l.s*.102*sweep
    palm.z-=.067*sweep
    restHand(boy,i,palm,hold,true)
    l.wrist.rotation.z=-l.s*.23*hold
    // She folds both hands over the forearm in front of her. Reaching
    // behind the other shoulder here would put her elbow inside her hair.
    const touch=world(boy.limbs[0].wrist,0,-.012,.012)
    touch.x+=i?.042:.002
    touch.y+=i?-.025:.018
    touch.z+=i?.041:.023
    restHand(girl,i,touch,relax,i?'front':true)
  }
  boy.expression(.29+.27*greet+.16*relax,windowAt(seconds,4.67,6.87,.54)*hold)
  girl.expression(.32+.24*greet+.22*relax,relax)
}

export function watchFish(actors:Actor[],age:number,k:number){
  const [boy,girl]=actors
  // She spots a fish between two throws. His eyes follow a beat later.
  const point=windowAt(age,4.73,7.06,.69)*k
  const look=windowAt(age,5.11,7.33,.67)*k
  if(point>0){
    restHand(girl,1,world(girl.root,.115,.44,.316),point)
    girl.skull.rotation.x+=.15*point
    girl.spine.rotation.x+=.11*point
    girl.expression(.35+.21*point,0)
  }
  boy.skull.rotation.x+=.19*look
  boy.skull.rotation.y+=.27*look
}

export function walkingTogether(actors:Actor[],seconds:number,nearEnd:number){
  const wave=seconds%9.2
  const [boy,girl]=actors
  glance(boy,girl,windowAt(wave,1.23,3.77,.8)*nearEnd)
  glance(girl,boy,windowAt(wave,1.79,4.16,.83)*nearEnd,.61)
}

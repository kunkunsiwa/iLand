import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Actor } from '../portrait/rig'

// The distance travelled drives the gait. During contact, the foot moves
// backwards by exactly the distance the root has moved forwards.
export function walkingMotion(actor:Actor){
  const {girl,pelvis,chest,skull,limbs}=actor
  const cycle=girl?.55:.61
  const lastHip=new Vector3()
  const legs=limbs.map(l=>{
    const upper=l.knee.position,lower=l.ankle.position
    const a=Math.hypot(upper.y,upper.z),b=Math.hypot(lower.y,lower.z)
    const thigh=Math.atan2(upper.z,-upper.y),shin=Math.atan2(lower.z,-lower.y)
    const joints=[l.hip,l.knee,l.ankle,l.shoulder,l.elbow]
    return {l,a,b,thigh,shin,down:-upper.y-lower.y,forward:upper.z+lower.z,
      joints,last:joints.map(()=>new Quaternion()),skirt:0}
  })
  let walking=false,remaining=0
  function walk(distance:number,speed:number){
    walking=true
    const weight=MathUtils.smoothstep(speed,0,.56)
    const step=distance/cycle+(girl?.106:0)
    const phase=step*2*Math.PI
    const lead=Math.cos(phase)*weight
    const drop=(.006+.029*Math.cos(phase)**2)*weight
    pelvis.position.y-=drop
    pelvis.position.x+=.007*Math.sin(phase)*weight
    pelvis.rotation.y=.045*lead
    chest.rotation.y=-.127*lead
    skull.rotation.x+=weight*(.066+.014*Math.cos(2*phase-.37))
    for(const leg of legs){
      const {l,a,b,thigh,shin}=leg
      const u=(step+(l.s<0?.5:0))%1
      const swing=Math.max(0,u*2-1)
      const lift=Math.sin(Math.PI*swing)**2*weight
      const stride=u<.5?.25-u:-.25+.5*MathUtils.smoothstep(swing,0,1)
      // Solve in the sagittal plane, respecting the original local bone axes.
      const y=leg.down-drop-(girl?.048:.054)*lift
      const z=leg.forward+cycle*stride*weight+Math.sin(pelvis.rotation.y)*l.hip.position.x
      const bend=Math.acos(MathUtils.clamp((y*y+z*z-a*a-b*b)/(2*a*b),-1,1))
      const aim=Math.atan2(z,y)+Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend))
      l.hip.rotation.x=thigh-aim
      l.knee.rotation.x=bend+shin-thigh
      l.ankle.rotation.x=-l.hip.rotation.x-l.knee.rotation.x+.23*lift*Math.cos(swing*Math.PI)
      const arm=l.s*Math.cos(phase-.24)*weight
      l.shoulder.rotation.x=.32*arm
      l.elbow.rotation.x=-.15*weight+.093*arm
      leg.skirt=MathUtils.smoothstep(aim-thigh,0,.68)
      if(girl)actor.shape?.(l.s<0?'StepR':'StepL',leg.skirt)
    }
  }
  // Retain the final stride briefly as a walker slows to a stop, including
  // when just one resident is waiting for the other to arrive.
  function finish(dt:number,still:boolean){
    if(still)remaining=0
    else if(walking){
      remaining=.24
      lastHip.copy(pelvis.position)
      for(const {joints,last} of legs)joints.forEach((joint,i)=>last[i].copy(joint.quaternion))
    }else if(remaining>0){
      remaining=Math.max(0,remaining-dt)
      const w=MathUtils.smoothstep(remaining,0,.24)
      pelvis.position.lerp(lastHip,w)
      for(const {l,joints,last,skirt} of legs){
        joints.forEach((joint,i)=>joint.quaternion.slerp(last[i],w))
        if(girl)actor.shape?.(l.s<0?'StepR':'StepL',skirt*w)
      }
      pelvis.updateWorldMatrix(true,true)
    }
    walking=false
  }
  return {walk,finish}
}

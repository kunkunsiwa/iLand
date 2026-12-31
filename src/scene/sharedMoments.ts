import { MathUtils, Quaternion, Vector3 } from 'three'
import { palmOffset, reach } from '../portrait/duet'
import type { Actor } from '../portrait/rig'
import { world, type Home } from './lifeRoutes'

const ease=MathUtils.smoothstep
const pulse=(t:number,from:number,to:number,fade:number)=>
  ease(t,from,from+fade)*(1-ease(t,to-fade,to))

// The two actors turn independently at corners. Choose the near arm in each
// actor's own frame, then solve both palms against one point in world space.
export function sharedSteps(actors:Actor[]){
  const axis=new Vector3(),forward=new Vector3(),goal=new Vector3(),other=new Vector3()
  const q=new Quaternion(),elbow=new Quaternion()
  const [boy,girl]=actors
  function clasp(weight:number,time:number,walking:boolean){
    if(weight<=0)return
    axis.subVectors(girl.root.position,boy.root.position).setY(0)
    const gap=axis.length()
    axis.normalize()
    const near=actors.map((actor,i)=>{
      forward.set(1,0,0).applyQuaternion(actor.root.quaternion)
      const side=forward.dot(axis)*(i?-1:1)
      weight*=ease(Math.abs(side),.51,.89)
      return actor.limbs[side>0?1:0]
    })
    weight*=1-ease(gap,.54,.63)
    if(weight<.001)return
    near[0].shoulder.getWorldPosition(goal)
    near[1].shoulder.getWorldPosition(other)
    goal.lerp(other,.55)
    forward.set(0,0,1).applyQuaternion(boy.root.quaternion)
    goal.addScaledVector(forward,.072+(walking?.024:.008)*Math.sin(time*4.1))
    goal.y-=.136+.009*Math.cos(time*3.4)
    // On a slope, raise the shared target just enough to leave both elbows
    // slightly bent. Clamping the arms independently separates the palms.
    for(let i=0;i<2;i++){
      const arm=near[i]
      arm.wrist.rotation.z=-arm.s*.24*weight
      const length=arm.elbow.position.length()+palmOffset(actors[i],arm,other)
        .applyQuaternion(arm.wrist.quaternion).add(arm.wrist.position).length()-.003
      arm.shoulder.getWorldPosition(other)
      other.addScaledVector(axis,i?-.0045:.0045)
      const horizontal=(other.x-goal.x)**2+(other.z-goal.z)**2
      goal.y=Math.max(goal.y,other.y-Math.sqrt(Math.max(0,length*length-horizontal)))
    }
    for(let i=0;i<2;i++){
      const arm=near[i]
      q.copy(arm.shoulder.quaternion)
      elbow.copy(arm.elbow.quaternion)
      other.copy(goal).addScaledVector(axis,i?.0045:-.0045)
      reach(arm,actors[i],other,1)
      arm.shoulder.quaternion.slerp(q,1-weight)
      arm.elbow.quaternion.slerp(elbow,1-weight)
    }
  }
  return clasp
}

export function landscape(actors:Actor[],t:number,k:number,stars:boolean){
  for(const [i,a] of actors.entries()){
    const side=i?-1:1
    const glance=pulse(t-(i?.52:0),2.8,6.9,1.08)*k
    const gaze=k-glance
    a.chest.rotation.y+=side*.14*glance
    a.neck.rotation.y+=side*.19*glance
    a.skull.rotation.y+=side*.57*glance+gaze*(.18+.21*Math.sin(t*.58))
    a.skull.rotation.x-=(stars?.49:.12)*gaze+(i?.132:-.134)*glance
    a.skull.rotation.z-=side*(.08*glance+(stars?.066:.022)*k)
    const smile=pulse(t-(i?.48:0),3.4,6.5,.75)
    a.expression(.29+.4*smile*k,pulse((t+.73*i)%4.6,1.74,1.99,.11))
  }
  // The girl spots something first; her partner follows the direction of her hand.
  const point=pulse(t,.4,3.5,.76)*k
  const a=actors[1],arm=a.limbs[1]
  if(point>0){
    const direction=world(a.root,.24,stars?.473:.658,.154)
    const upper=arm.shoulder.quaternion.clone(),lower=arm.elbow.quaternion.clone()
    reach(arm,a,direction,1)
    arm.shoulder.quaternion.slerp(upper,1-point)
    arm.elbow.quaternion.slerp(lower,1-point)
    arm.wrist.rotation.x+=.17*point
  }
}

// A short exchanged look, then she bows slightly to meet his hand.
// The target lives on the moving head, not at a fixed height in the scene.
export function affection(actors:Actor[],t:number,k:number){
  const [boy,girl]=actors
  const hello=pulse(t,0,8.45,1.17)*k
  const lift=pulse(t,1.3,6.62,1.19)*k
  const bow=pulse(t,1.34,6.91,1.23)*k
  const brush=bow*Math.sin((t-2.63)*4.25)
  boy.chest.rotation.y+=.29*hello-.36*lift
  boy.skull.rotation.y+=.51*hello+.11*lift
  boy.skull.rotation.x+=.16*hello+.084*bow
  boy.neck.rotation.z+=.25*lift
  boy.spine.rotation.z-=.047*lift
  boy.spine.rotation.x-=.105*lift
  boy.expression(.27+.32*hello,pulse(t,5.5,5.76,.12))
  girl.chest.rotation.y-=.19*hello
  girl.skull.rotation.y-=.64*hello-.48*bow
  girl.skull.rotation.x+=-.18*hello+.46*bow+.027*brush
  girl.neck.rotation.z+=.215*bow
  girl.spine.rotation.z+=.12*bow
  girl.spine.rotation.x+=.16*bow
  girl.pelvis.position.y-=.073*bow
  for(const l of girl.limbs){
    l.hip.rotation.x=-.71*bow
    l.knee.rotation.x=1.42*bow
    l.ankle.rotation.x=-.71*bow
    l.elbow.rotation.x=-.42*bow
    l.shoulder.rotation.z=l.s*.12*bow
  }
  girl.expression(.31+.25*hello+.32*bow,ease(bow,.56,.91))
  const palm=world(girl.skull,.015+.024*brush,(girl.surface?.244:.299)+.006*brush,(girl.surface?.067:.145)-.005*brush)
  palm.z+=.12*Math.sin(Math.PI*lift)
  reach(boy.limbs[1],boy,palm,lift,'front')
  boy.limbs[1].wrist.rotation.z=-.26*lift
  return bow
}

export function gentlePush(boy:Actor,home:Home,k:number,phase:number,still:boolean){
  const contact=still?1:ease(Math.cos(phase-.25),-.33,.92)
  const press=k*contact
  // Rock back under the returning basket, then shift forward on release.
  const recoil=Math.max(0,Math.cos(phase))
  boy.spine.rotation.x+=(.027-.20*recoil+.041*Math.sin(phase)*contact)*k
  boy.chest.rotation.y-=.17*press
  boy.skull.rotation.y-=.25*k
  boy.neck.rotation.x-=.055*recoil*k
  boy.skull.rotation.x+=(.125*recoil-.058)*k
  boy.limbs[1].shoulder.rotation.x=.24*press
  boy.limbs[1].elbow.rotation.x=-.23*k
  const rim=home.seatLoaded()?world(home.swing,.77,.42,-.324):world(home.swing,.589,.48,-.242)
  reach(boy.limbs[0],boy,rim,k*(.16+.84*contact))
  boy.limbs[0].wrist.rotation.x=.19*press
  boy.expression(.34+.24*press,pulse(phase%(Math.PI*2),2.6,3.02,.19))
}

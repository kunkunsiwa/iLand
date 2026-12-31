import { Group, MathUtils, Quaternion, Vector3, type Bone } from 'three'
import { rigChibi, type Actor } from './rig'

export const gestures=['look','hold','hug'] as const
export type Gesture=typeof gestures[number]
export type PairMode=Gesture|'auto'
type Arm=Actor['limbs'][number]
const ease=MathUtils.smoothstep
const direction=new Vector3(),q=new Quaternion(),origin=new Vector3()
const target=new Vector3(),upper=new Vector3(),lower=new Vector3(),pole=new Vector3()
const tip=new Vector3(),towards=new Vector3(),unit=new Vector3()
export function naturalBlink(t:number,girl:boolean){
  // Quick closure, slower reopening. Offset both the rhythm and the phase.
  const time=(t+(girl?1.52:.34))%(girl?11.85:12.64)
  const start=time<3.5?2.01:time<7.8?6.41:9.58
  const x=time-start
  return ease(x,0,.072)*(1-ease(x,.088,.217))
}
function aim(joint:Bone,axis:Vector3,world:Vector3,amount:number) {
  joint.parent!.getWorldQuaternion(q)
  direction.copy(world).normalize().applyQuaternion(q.invert())
  q.setFromUnitVectors(unit.copy(axis).normalize(),direction)
  joint.quaternion.identity().slerp(q,amount)
  joint.updateWorldMatrix(true,false)
}

export function palmOffset(actor:Actor,arm:Arm,out:Vector3){
  return actor.surface?out.set(arm.s*(actor.girl?.012:-.003),actor.girl?-.034:-.042,.009)
    :out.set(arm.s*(actor.girl?.007:.001),actor.girl?-.021:-.024,.004)
}

// Solve the two links to the centre of the palm, including uneven ground
// and the difference in shoulder height. The pole keeps elbows below hands.
export function reach(arm:Arm,actor:Actor,goal:Vector3,amount:number,wrap:boolean|'front'|'lap'=false){
  const {shoulder,elbow,wrist}=arm
  shoulder.getWorldPosition(origin)
  palmOffset(actor,arm,tip).applyQuaternion(wrist.quaternion).add(wrist.position)
  const a=elbow.position.length(),b=tip.length()
  towards.subVectors(goal,origin)
  const d=MathUtils.clamp(towards.length(),Math.abs(a-b)+.0001,a+b-.0001)
  towards.normalize()
  if(wrap==='front')pole.set(0,-.48,1).applyQuaternion(actor.root.getWorldQuaternion(q))
  else if(wrap==='lap')pole.set(arm.s*.92,-.49,-.42).applyQuaternion(actor.chest.getWorldQuaternion(q))
  else if(wrap)pole.set(arm.s,actor.girl?-.62:-.58,0).applyQuaternion(actor.pelvis.getWorldQuaternion(q))
  else pole.set(0,-1,-.66).applyQuaternion(actor.root.getWorldQuaternion(q))
  pole.addScaledVector(towards,-pole.dot(towards)).normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  upper.copy(towards).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  lower.copy(towards).multiplyScalar(d).sub(upper)
  aim(shoulder,elbow.position,upper,amount)
  aim(elbow,tip,lower,amount)
}


export function embrace(actors:Actor[],k:number,clock:number,still=false){
  const turn=ease(k,0,.72),close=ease(k,.18,1)
  const step=Math.sin(Math.PI*close)
  const stretch=ease(k,.08,.87),wrap=ease(k,.53,1)
  for(const actor of actors){
    actor.reset()
    const {girl,pelvis,spine,chest,neck,skull,limbs}=actor
    const sign=girl?-1:1
    const lean=actor.surface?.53:1
    const breath=still?0:Math.sin(clock*1.89+(girl?.82:0))*close
    pelvis.position.x+=sign*.176*close
    pelvis.position.z-=sign*.057*close
    pelvis.position.y+=.009*step+.0018*breath
    pelvis.rotation.y=sign*(girl?1.37:1.23)*turn
    spine.rotation.set(.078*close+.009*breath,0,-.215*close*lean)
    chest.rotation.z=-.104*close*lean
    neck.rotation.z=-.226*close*lean
    skull.rotation.set((girl?-.093:.179)*close+.014*breath,(girl?-.052:-.39)*turn,-.19*close*lean+.012*breath,'YXZ')
    for(const arm of limbs){
      arm.hip.rotation.x=-arm.s*.19*step
      arm.knee.rotation.x=.18*step
    }
    actor.expression(.5*close,Math.max(ease(close,girl?.44:.58,.91),still?0:naturalBlink(clock,girl)))
  }
  // Both chests must be posed before either partner can find the other's
  // back. Let the shorter arms settle at the waist, below the upper pair.
  for(const [i,actor] of actors.entries()){
    const {girl,limbs}=actor,sign=girl?-1:1
    const partner=actors[1-i]
    for(const arm of limbs){
      const s=arm.s
      arm.wrist.rotation.z=-s*.23*wrap
      const goal=actor.root.localToWorld(target.set(sign*(.28+(girl&&actor.surface?.051:.093)*wrap),
        actor.surface?(girl?.564:.615):girl?.456:.493,sign*(.063-s*(.097+.14*(1-wrap)))))
      if(actor.surface&&partner.surface&&wrap>0){
        // Their heads pass on opposite sides, so the far hand touches the
        // ribcage sooner. Reaching equally far would straighten one elbow.
        const back=partner.chest.localToWorld(girl
          ?tip.set(-s*.076,-.113,s>0?-.004:-.06)
          :tip.set(-s*.083,.012,s>0?-.086:.008))
        goal.lerp(back,wrap)
      }
      reach(arm,actor,goal,stretch,true)
    }
    actor.correct?.()
  }
}

function beat(t:number,start:number,end:number,fade:number) {
  return ease(t,start,start+fade)*(1-ease(t,end-fade,end))
}
export const cycleSeconds=6.4
export function pose(actors:Actor[],group:Group,action:Gesture,t:number,clock:number,still=false) {
  const amount=beat(t,.15,6.05,1.12)
  if(action==='hug'){
    embrace(actors,amount,clock,still)
    group.updateMatrixWorld(true)
    return
  }
  const hold=action==='hold'?amount:0
  const look=action==='look'?amount:0
  const floor=(actors[0].root.position.y+actors[1].root.position.y)*.5
  // Leave both elbows some bend, even on the slope beside the pond.
  const rise=actors[1].root.position.y-actors[0].root.position.y
  const center=actors[0].root.position.clone().lerp(actors[1].root.position,.5)
  const claspX=center.x+.008+MathUtils.clamp(.30*rise,-.012,.012)
  for(const actor of actors) {
    const {girl,spine,chest,neck,skull,limbs}=actor
    const sign=girl?-1:1,phase=clock+(girl?.84:0)
    const breathe=still?0:Math.sin(phase*2.04)
    const response=girl?.29:0
    const glance=still?0:beat((clock+7.6-response)%8.2,2.04,5.52,1.1)*hold
    const turn=beat(t,.1+response,5.99,1)-.69*glance
    const nod=beat(t,2.02+response,3.04+response,.51)
    actor.reset()
    spine.rotation.x=breathe*.012
    spine.rotation.z=sign*(.012+.023*look+.021*hold)
    chest.rotation.y=sign*(.035+.21*look+.115*hold)
    chest.rotation.z=-sign*(.026*look+.05*hold)
    neck.rotation.y=sign*(.042+.237*turn)
    skull.rotation.set(
      -.058-.015*breathe+(girl?-.137:.118)*turn+.088*nod*look,
      sign*(.028+.48*look+.264*hold-.24*glance+.026*breathe),
      -sign*(.026+.078*turn),
      'YXZ',
    )
    const blink=still?0:naturalBlink(clock,girl)
    const joy=(look*.48+hold*(.49+.075*breathe)-.11*glance)+.44*beat(t,3.05+response,4.29+response,.43)*look
    actor.expression(Math.min(1,joy),blink)
    for(const arm of limbs) {
      arm.shoulder.rotation.x=-.024+breathe*.018
      if(arm.s===sign&&hold>0) {
        arm.wrist.rotation.z=-sign*.21*hold
        const goal=group.localToWorld(target.set(claspX-sign*.0045,(actor.surface?.55:.443)+floor+.005*Math.sin(clock*2.04),center.z+.105+sign*.002))
        reach(arm,actor,goal,hold)
      }
    }
  }
  for(const actor of actors)actor.correct?.()
  group.updateMatrixWorld(true)
}

export function createDuet(actors:Actor[]=[rigChibi(false),rigChibi(true)]) {
  const root=new Group()
  root.name='Together'
  for(const a of actors){
    a.root.position.x=a.girl?.248:-.248
    root.add(a.root)
  }
  let release=0
  let mode:PairMode='auto',current:Gesture='look',time=0,clock=0,queued:Gesture|undefined
  function play(next:PairMode,still=false){
    mode=next
    if(next==='auto'){
      if(queued)queued=gestures[(gestures.indexOf(current)+1)%gestures.length]
      return
    }
    if(still||time<.18||time>=6){
      current=next;time=0;release=0;queued=undefined
    }else{
      queued=next
      // Finish the release before raising a different arm.
      if(!release)release=1
    }
  }
  function update(delta:number,still:boolean){
    if(still){
      pose(actors,root,mode==='auto'?'look':mode,2,0,true)
      return
    }
    const dt=Math.min(delta,.095)
    clock+=dt
    if(queued){
      release=Math.max(0,release-dt*2.8)
      if(!release)time=cycleSeconds
    }else time+=dt
    if(time>=cycleSeconds){
      current=queued??gestures[(gestures.indexOf(current)+1)%gestures.length]
      time=0
      if(!queued)mode='auto'
      queued=undefined
    }
    pose(actors,root,current,time,clock)
    if(release){
      const w=ease(release,0,1)
      for(const a of actors){
        for(const b of a.bones)b.quaternion.slerp(q.identity(),1-w)
        a.pelvis.position.lerp(a.home,1-w)
        a.expression(.36*w,0)
      }
      root.updateMatrixWorld(true)
    }
  }
  return {root,actors,play,update,get mode(){return mode},get gesture(){return current}}
}
export type Duet=ReturnType<typeof createDuet>

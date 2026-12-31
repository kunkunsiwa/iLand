import { Group, MathUtils, Quaternion, Vector3, type Bone } from 'three'
import { rigChibi, type Actor } from './rig'

export const gestures=['look','hold','hug'] as const
export type Gesture=typeof gestures[number]
export type PairMode=Gesture|'auto'
type Arm=Actor['limbs'][number]
const ease=MathUtils.smoothstep
const direction=new Vector3(),q=new Quaternion(),origin=new Vector3()
const target=new Vector3(),upper=new Vector3(),lower=new Vector3(),pole=new Vector3()
const tip=new Vector3(),towards=new Vector3()
function aim(joint:Bone,axis:Vector3,world:Vector3,amount:number) {
  joint.parent!.getWorldQuaternion(q)
  direction.copy(world).normalize().applyQuaternion(q.invert())
  q.setFromUnitVectors(axis.clone().normalize(),direction)
  joint.quaternion.identity().slerp(q,amount)
  joint.updateWorldMatrix(true,false)
}

export function palmOffset(actor:Actor,arm:Arm,out:Vector3){
  return actor.surface?out.set(arm.s*(actor.girl?.012:-.003),actor.girl?-.034:-.042,.009)
    :out.set(arm.s*(actor.girl?.007:.001),actor.girl?-.021:-.024,.004)
}

// Solve the two links to the centre of the palm, including uneven ground
// and the difference in shoulder height. The pole keeps elbows below hands.
export function reach(arm:Arm,actor:Actor,goal:Vector3,amount:number,wrap:boolean|'front'=false){
  const {shoulder,elbow,wrist}=arm
  shoulder.getWorldPosition(origin)
  palmOffset(actor,arm,tip).add(wrist.position)
  const a=elbow.position.length(),b=tip.length()
  towards.subVectors(goal,origin)
  const d=MathUtils.clamp(towards.length(),Math.abs(a-b)+.0001,a+b-.0001)
  towards.normalize()
  if(wrap==='front')pole.set(0,-.48,1).applyQuaternion(actor.root.getWorldQuaternion(q))
  else if(wrap)pole.set(arm.s,-.28,0).applyQuaternion(actor.pelvis.getWorldQuaternion(q))
  else pole.set(0,-1,-.66).applyQuaternion(actor.root.getWorldQuaternion(q))
  pole.addScaledVector(towards,-pole.dot(towards)).normalize()
  const along=(a*a+d*d-b*b)/(2*d)
  upper.copy(towards).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  lower.copy(towards).multiplyScalar(d).sub(upper)
  aim(shoulder,elbow.position,upper,amount)
  aim(elbow,tip,lower,amount)
}


export function embrace(actors:Actor[],k:number,clock:number){
  for(const actor of actors){
    actor.reset()
    const {girl,pelvis,spine,chest,neck,skull,limbs}=actor
    const sign=girl?-1:1
    const lean=actor.surface?.53:1
    const turn=ease(k,0,.72),close=ease(k,.18,1)
    const step=Math.sin(Math.PI*close)
    pelvis.position.x+=sign*.176*close
    pelvis.position.z-=sign*.057*close
    pelvis.position.y+=.011*step
    pelvis.rotation.y=sign*(girl?1.37:1.23)*turn
    spine.rotation.set(.064*close,0,-.215*close*lean)
    chest.rotation.z=-.104*close*lean
    neck.rotation.z=-.226*close*lean
    skull.rotation.set((girl?-.093:.15)*close,(girl?-.052:-.39)*turn,-.19*close*lean+.014*Math.sin(clock*2),'YXZ')
    for(const arm of limbs){
      arm.hip.rotation.x=-arm.s*.19*step
      arm.knee.rotation.x=.18*step
      const s=arm.s
      const stretch=ease(k,.08,.87)
      const wrap=ease(k,.53,1)
      // Open the elbows first, then ease the hands around the other back.
      const goal=actor.root.localToWorld(target.set(sign*(.28+(girl&&actor.surface?.051:.093)*wrap),actor.surface?(girl?.564:.615):girl?.456:.493,
        sign*(.063-s*(.097+.14*(1-wrap)))))
      reach(arm,actor,goal,stretch,true)
      arm.wrist.rotation.z=-s*.26*wrap
    }
    actor.expression(.5*close,ease(close,.55,.9))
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
    embrace(actors,amount,clock)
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
    const turn=beat(t,.1+response,5.99,1)
    const nod=beat(t,2.02+response,3.04+response,.51)
    actor.reset()
    spine.rotation.x=breathe*.012
    spine.rotation.z=sign*(.012+.023*look+.021*hold)
    chest.rotation.y=sign*(.035+.21*look+.115*hold)
    chest.rotation.z=-sign*(.026*look+.05*hold)
    neck.rotation.y=sign*(.042+.237*turn)
    skull.rotation.set(
      -.058-.015*breathe+(girl?-.137:.118)*turn+.088*nod*look,
      sign*(.028+.48*look+.264*hold+.026*breathe),
      -sign*(.026+.078*turn),
      'YXZ',
    )
    const blink=still?0:beat((phase+.47)%3.78,0,.225,.098)
    const joy=(look*.48+hold*.46)+.44*beat(t,3.05+response,4.29+response,.43)*look
    actor.expression(Math.min(1,joy),blink)
    for(const arm of limbs) {
      arm.shoulder.rotation.x=-.024+breathe*.018
      if(arm.s===sign&&hold>0) {
        const goal=group.localToWorld(target.set(claspX-sign*.0065,(actor.surface?.568:.443)+floor+.005*Math.sin(clock*2.04),center.z+.114+sign*.004))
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

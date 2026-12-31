import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import type { Residents } from './dailyLife'

const {smoothstep}=MathUtils
const duration=8

// First approach the lip of the waterfall, then look up along the stream.
// Live endpoints are sampled only during this shot, never in free orbit.
export function arrivalShot(eye:Vector3,look:Vector3,residents:()=>Residents|undefined,sculpted:boolean){
  const end=new Vector3(),subject=new Vector3(),goal=new Vector3()
  const path=new CatmullRomCurve3([
    eye.clone(),new Vector3(17.4,10.7,26.5),new Vector3(9.2,6.1,20.6),
    new Vector3(3.1,3.05,15.1),new Vector3(),new Vector3(),end,
  ],false,'catmullrom',.44)
  const sight=new CatmullRomCurve3([
    look.clone(),new Vector3(.25,.45,1.2),new Vector3(.45,.05,3.45),
    new Vector3(.17,.32,4.78),new Vector3(),new Vector3(),subject,
  ],false,'catmullrom',.44)
  let time=0,focus=-1,initialized=false
  function compose(dt:number,portrait:boolean){
    const pair=residents()
    let room=false,feeding=false
    if(pair){
      const [a,b]=pair.actors
      const apart=pair.individuals
      if(apart){
        // Prefer an outdoor activity to a distant view of someone sleeping.
        if(focus<0||time<3.2){
          const score=apart.map(p=>({flowers:5,feed:4,push:3,stroll:2,waiting:1,walking:0,rest:-1})[p.activity])
          focus=score[1]>score[0]?1:0
        }
        goal.copy(pair.actors[focus].root.position)
        feeding=apart[focus].activity==='feed'
      }else{
        goal.copy(a.root.position).lerp(b.root.position,.5)
        feeding=pair.activity==='feed'&&!pair.walking
      }
      if(feeding){
        goal.x-=portrait?.74:.86
        goal.z+=.33
      }
      room=pair.view.room&&!apart
      if(room)goal.copy(pair.view.target)
      else goal.y+=portrait?.77:.67
    }else goal.set(sculpted?-.63:0,.76,sculpted?1.62:.5)
    const k=initialized&&dt>0&&time>3.35?(1-Math.exp(-dt*4))*(1-smoothstep(time,7.1,8)):1
    subject.lerp(goal,k)
    initialized=true
    const x=subject.x
    // Look across the pond from the bank, and towards the swing from the path.
    const side=room?-.59:MathUtils.clamp(-x*.55,-2.35,2.35)
    const distance=room?5.85:portrait?4.35:5.45
    end.set(x+side,subject.y+(room?1.12:portrait?1.67:1.94),subject.z+distance)
    const bend=path.points[4].set(.65+x*.31,2.91,11.28)
    path.points[5].lerpVectors(bend,end,.61)
    sight.points[4].set(-1.48+.49*x,1.19,2.06+.25*subject.z)
    sight.points[5].lerpVectors(sight.points[4],subject,.67)
  }
  return {
    get time(){return time},
    step(dt:number,portrait:boolean,instant:boolean){
      time=instant?duration:Math.min(duration,time+dt)
      compose(instant||dt>=duration?0:dt,portrait)
      const t=time/duration
      // A short ease at each end keeps the middle of the fly-in moving.
      const u=t<.15?t*t/.3:t>.85?.85-(1-t)**2/.3:t-.075
      path.getPoint(u/.85,eye)
      sight.getPoint(u/.85,look)
      return time>=duration
    },
  }
}

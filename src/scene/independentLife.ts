import { MathUtils, Vector3, type Quaternion } from 'three'
import type { Actor } from '../portrait/rig'
import { flowerHug, glance } from './reunions'
import { reach } from '../portrait/duet'
import { direction, yaw, type bodyMotion } from './lifePoses'
import { type Home, type Place, type Stop, type makePaths, world } from './lifeRoutes'
import type { Outing, Pastime } from './lifeRhythm'
import type { LifeView } from './dailyLife'

export interface Walker {
  a:Actor
  side:number
  point:Vector3
  path:Vector3[]
  facing:Quaternion
  route:ReturnType<typeof makePaths>
  motion:ReturnType<typeof bodyMotion>
  travel:(dt:number,to:Vector3)=>void
  stride:()=>void
}
const smooth=MathUtils.smoothstep
const isSeat=(p?:Pastime)=>p==='rest'||p==='push'

function admire(w:Walker,flower:Vector3,t:number,k:number,glance:number){
  const {a,side}=w
  const beat=.5+.5*Math.sin(t*1.27-.8)
  const lean=k*(.19+.81*beat)*(1-glance)
  a.spine.rotation.x+=.41*lean
  a.skull.rotation.x+=.36*k-.26*glance
  a.skull.rotation.z+=side*.12*lean
  a.skull.rotation.y-=side*.62*glance
  a.chest.rotation.y-=side*.23*glance
  a.pelvis.position.y-=.024*lean
  for(const l of a.limbs){
    l.hip.rotation.x=-.38*lean
    l.knee.rotation.x=.76*lean
    l.ankle.rotation.x=-.38*lean
    l.elbow.rotation.x=-.33*k
  }
  w.motion.bow(.6*lean)
  const hand=a.limbs[a.girl?1:0]
  reach(hand,a,flower,.94*lean)
  a.expression(.28+.25*beat+.23*glance,Math.max(0,1-Math.abs((t+side*.38)%4.2-1.46)*8))
}

// Each person has a route cursor, a gait and a clock. Returning to shared
// motion reuses the same root, pose rig and last foot position.
function resident(w:Walker,home:Home,from:Stop){
  const {a,point,route,path,facing,motion,side}=w
  const strideTarget=new Vector3()
  const here=route.paths.flowers.at(-1)!
  const bud=here.clone().add(new Vector3(.13*side,.29,.39))
  let best=.31
  for(const p of home.blossoms??[]){
    const d=p.distanceTo(bud)
    if(d<best&&p.z>here.z+.18){best=d;bud.copy(p)}
  }
  bud.y+=.036
  let goal=from,doing:Pastime|undefined,intent:Pastime|undefined
  let amount=0,age=0,delay=0,lastEvent=-1
  const foot=point.clone()
  let pace=.85
  function send(to:Stop,task?:Pastime,pause=0){
    if(goal===to&&intent===task)return
    route.redirect(path,goal,to)
    goal=to
    intent=task
    delay=pause
    pace=(task==='stroll'?.59:.85)+Math.random()*.105
    if(!doing){age=0;lastEvent=-1}
  }
  function start(task:Pastime,initial:boolean,pause:number){
    if(initial){
      // A walker begins at the pond and follows the stepping stones out.
      goal=task==='stroll'?'hold':task
      point.copy(route.paths[goal].at(-1)!)
      facing.copy(goal==='flowers'?yaw(.12*side):direction(goal,side,home))
      if(task!=='stroll'){
        doing=intent=task
        amount=1
        return
      }
    }
    send(task,task,pause)
  }
  function settled(){return !delay&&!path.length&&doing===intent&&(!doing||amount===1)}
  function advance(dt:number,wet:boolean){
    if(delay>0){delay=Math.max(0,delay-dt);return}
    if(doing&&(doing!==intent||path.length)){
      amount=Math.max(0,amount-dt/(isSeat(doing)?1.35:.75))
      if(amount===0){doing=undefined;age=0;lastEvent=-1}
      return
    }
    if(path.length){
      const target=path[0]
      const d=Math.hypot(target.x-point.x,target.z-point.z)
      const step=dt*(wet?1.09:pace)
      if(d<=step+.00001){
        w.travel(dt,target)
        path.shift()
      }else w.travel(dt,strideTarget.lerpVectors(point,target,step/d))
      return
    }
    doing=intent
    if(doing)amount=Math.min(1,amount+dt/(isSeat(doing)?1.62:.85))
    if(settled())age+=dt
  }
  function render(t:number,dt:number,other:Walker,meet:Place|undefined,admiring:number){
    const k=smooth(amount,0,1)
    const walking=!doing&&path.length>0&&!delay
    const dx=other.point.x-point.x,dz=other.point.z-point.z
    const gap=Math.hypot(dx,dz)
    const glance=smooth(age,1,2.1)*(1-smooth(gap,.84,2))
    if(!walking){
      if(doing)facing.rotateTowards(doing==='flowers'?yaw(side*.12):direction(doing,side,home),dt*4.8)
      else if(meet&&gap<1.3)facing.rotateTowards(direction(meet,side,home),dt*4.8)
      else if(gap>.01)facing.rotateTowards(yaw(Math.atan2(dx,dz)),dt*2.6)
    }
    a.root.position.copy(foot)
    a.root.quaternion.copy(facing)
    motion.idle(t)
    if(walking)w.stride()
    else if(doing==='feed'){
      motion.feed(age,k,true,true)
      const n=Math.floor((age-.92)/3.65)
      if(settled()&&n>=0&&n!==lastEvent){
        home.feed?.(new Vector3(1.56,0,1.79+.29*(n%3)),motion.hand())
        lastEvent=n
      }
    }else if(doing==='push'||doing==='rest'){
      motion.settle(doing,k,t,true)
      if(doing==='push'){
        const n=Math.floor(age/4.4)
        if(settled()&&n!==lastEvent){home.push();lastEvent=n}
      }
    }else if(doing==='flowers')admire(w,bud,age,k*admiring,glance*k*admiring)
    else if(doing==='stroll'){
      a.skull.rotation.y+=.51*Math.sin(.68*t)*k
      a.skull.rotation.x-=.18*k
      a.chest.rotation.y+=.11*Math.sin(t*.68)*k
    }else{
      a.skull.rotation.y-=side*.46*glance
      a.skull.rotation.z+=side*.055*glance
    }
  }
  return {start,send,advance,render,settled,foot,get age(){return age},get goal(){return goal},
    get activity(){return doing??(path.length?'walking':'waiting')},
    get weight(){return smooth(amount,0,1)},get grounded(){return !isSeat(doing)||amount<.27}}
}

export function separateLives(walkers:Walker[],home:Home,plan:Outing,from:Place,initial:boolean){
  const people=walkers.map(w=>resident(w,home,from))
  const first=Math.random()<.5?0:1
  people.forEach((person,i)=>person.start(plan.tasks[i],initial,initial||i===first?0:.45+Math.random()*.9))
  let meeting:Place|undefined
  const actors=walkers.map(w=>w.a)
  let visiting=false,flowerTime=0
  const closeness=()=>smooth(flowerTime,0,1.32)*(1-smooth(flowerTime,9.48,10.7))*
    Math.min(people[0].weight,people[1].weight)
  const sleeper=plan.tasks.indexOf('rest')
  let bearing:number|undefined
  let share=.5
  // Use a short sidestep when paths cross. Keep the route cursors on their
  // original segments so a new destination never inherits the sidestep.
  function makeRoom(dt:number){
    const [boy,girl]=people
    const a=boy.foot.copy(walkers[0].point),b=girl.foot.copy(walkers[1].point)
    const dx=b.x-a.x,dz=b.z-a.z
    const gap=Math.hypot(dx,dz)
    const target=Math.atan2(dx,dz)
    const turn=target-(bearing??target)
    const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
    if(bearing===undefined||!dt)bearing=target
    else bearing+=MathUtils.clamp(angle,-4.5*dt,4.5*dt)
    const left=boy.activity==='walking',right=girl.activity==='walking'
    share=MathUtils.damp(share,left===right?.5:left?1:0,7,dt)
    if(gap>=.43&&Math.abs(Math.sin((bearing-target)*.5))<.0001)return
    const radius=Math.max(.43,gap)
    const x=Math.sin(bearing)*radius-dx,z=Math.cos(bearing)*radius-dz
    a.x-=x*share;a.z-=z*share
    b.x+=x*(1-share);b.z+=z*(1-share)
    a.y=walkers[0].route.height(a)
    b.y=walkers[1].route.height(b)
  }
  const together=()=>people.every(p=>p.settled())
  const ready=(i:number)=>people[i].settled()&&people[i].age>=plan.linger[i]
  function gather(to:Place){
    if(meeting===to)return
    meeting=to
    people.forEach((p,i)=>{
      // If she is already seated he can join behind the basket directly.
      const seated=to==='push'&&i===1&&p.activity==='push'&&p.settled()
      const feeding=to==='feed'&&i===0&&p.activity==='feed'&&p.settled()
      p.send(to,seated?'push':feeding?'feed':undefined)
    })
  }
  function advance(dt:number,wet:boolean){
    for(const p of people)p.advance(dt,wet)
    if(meeting){
      if(!together())return
      // Finish the current throw before passing the scene to the pair.
      if(meeting==='feed'&&people[0].activity==='feed'&&people[0].age%3.65<2.07)return
      return meeting
    }
    if(visiting){
      if(together())flowerTime+=dt
      if(flowerTime>=10.8)gather(plan.meet)
    }else if(sleeper!==-1){
      // They finish a nap and a walk at different times. The first to
      // return waits by the water, facing the path the other will take.
      const resting=people[sleeper],outside=people[1-sleeper]
      if(resting.goal!=='hold'&&ready(sleeper))resting.send('hold')
      const turnBack=resting.goal==='hold'||(resting.activity==='rest'&&resting.age>=3)
      if(turnBack&&outside.goal!=='hold'&&ready(1-sleeper))outside.send('hold')
      if(people.every(p=>p.goal==='hold'))gather('hold')
    }else if(ready(0)&&ready(1)){
      if(plan.tasks[1]==='flowers'){
        visiting=true
        people[0].send('flowers','flowers')
      }else gather(plan.meet)
    }
  }
  function frame(view:LifeView){
    // Stay with the one who will go looking for the other. Never point a
    // close-up camera at the empty ground halfway across the island.
    const index=plan.focus
    const p=people[index]
    const focus=walkers[index].a.root.position,partner=walkers[1-index].a.root.position
    const gap=focus.distanceTo(partner)
    const include=1-smooth(gap,1.1,2.9)
    view.target.copy(focus).lerp(partner,.5*include)
    view.target.y+=.49
    const inside=home.house.worldToLocal(view.target.clone())
    view.room=inside.z<2.35&&Math.abs(inside.x)<1.6
    if(view.room){
      view.yaw=-.13
      view.lift=.33
      view.span=1
      return
    }
    view.yaw=.23
    view.span=1.07+Math.min(.75,gap*.41)*include
    view.lift=.96
    if(p.activity==='feed'){
      view.target.x-=.54*p.weight
      view.span+=.49*p.weight
      view.yaw-=.62*p.weight
      view.lift+=.43*p.weight
    }else if(p.activity==='flowers'){
      const close=closeness()
      view.yaw+=.46*p.weight-.91*close
      view.lift-=.38*p.weight+.21*close
      view.target.x+=.095*close
      view.target.y+=.051*close
    }else if(meeting==='push'&&people[1].activity==='push'){
      const near=1-smooth(gap,1.5,3.2)
      view.target.lerp(world(home.swing,.39,.52,.03),near)
      view.yaw+=.99*near
      view.span=MathUtils.lerp(view.span,1.4,near)
      view.lift=MathUtils.lerp(view.lift,.78,near)
    }
  }
  return {people,advance,gather,frame,get meeting(){return meeting},
    get flowerTime(){return flowerTime},
    render(t:number,dt:number){
      makeRoom(dt)
      const close=closeness()
      people.forEach((p,i)=>p.render(t,dt,walkers[1-i],meeting,1-close))
      const gap=people[0].foot.distanceTo(people[1].foot)
      const near=1-smooth(gap,.73,2.2)
      if(meeting==='push'&&people[1].activity==='push'){
        // She hears footsteps before his hand reaches the basket.
        glance(actors[1],actors[0],(1-smooth(gap,1.5,3.5))*.84,.62)
      }else if(meeting==='feed'&&people[0].activity==='feed'){
        const pause=smooth(people[0].age%3.65,1.05,1.82)
        glance(actors[0],actors[1],near*pause*.78)
        glance(actors[1],actors[0],near*.56)
      }else if(visiting&&people[1].activity==='flowers'){
        glance(actors[1],actors[0],near*(1-close)*.64)
        flowerHug(actors,flowerTime,Math.min(people[0].weight,people[1].weight))
      }else if(people.every(p=>p.goal==='hold')){
        for(const i of [0,1])if(people[i].activity==='waiting')
          glance(actors[i],actors[1-i],.73*(1-smooth(gap,1,3.5)))
      }
    }}
}

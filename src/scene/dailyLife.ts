import { MathUtils, Vector3 } from 'three'
import type { TimeOfDay } from './sky'
import type { Ground } from './ground'
import { embrace, naturalBlink, pose, type Duet } from '../portrait/duet'
import { direction, bodyMotion, lifeProps, yaw } from './lifePoses'
import { affection, gentlePush, landscape, sharedSteps } from './sharedMoments'
import { glance, walkingTogether, watchFish } from './reunions'
import { incline, underStars } from './stargazing'
import { sharedUmbrella } from './sharedUmbrella'
import { picnicMat } from './picnicMat'
import { lifeRhythm, type Outing } from './lifeRhythm'
import { separateLives } from './independentLife'
import { makePaths, world, type Home, type Place, type Routine } from './lifeRoutes'

const ease=MathUtils.smoothstep
const wait:Record<Place,number>={feed:14,swing:17,meal:21,sofa:21,rest:24,hug:7,hold:8,
  stroll:10,pat:8.6,push:16,stars:19}
function seated(p:Place){return p==='swing'||p==='sofa'||p==='rest'||p==='meal'||p==='stars'||p==='push'}
function indoors(p:Place){return p==='sofa'||p==='rest'}
export type LifeView={target:Vector3,yaw:number,lift:number,span:number,room:boolean}
export type Residents=ReturnType<typeof dailyLife>

export function dailyLife(pair:Duet,home:Home,ground:Ground|undefined){
  const {actors,root}=pair
  const props=lifeProps(root,home)
  const clasp=sharedSteps(actors)
  const lookUp=underStars(actors)
  const umbrella=sharedUmbrella(root,actors,home.house)
  let rainMeeting=false
  const assistance={weight:0,phase:0}
  const view:LifeView={target:new Vector3(),yaw:0,lift:.46,span:1,room:false}
  let mode:Routine='auto',at:Place='feed',next:Place='feed'
  let weather:TimeOfDay='day',rain=false
  const rhythm=lifeRhythm()
  let apart:ReturnType<typeof separateLives>|undefined
  let pending:Outing|undefined
  let keepSeat=false,keepFeeding=false
  let recline=0
  let seatExit=0
  function conditions(time:TimeOfDay,wet:boolean){
    if(weather===time&&rain===wet)return
    const shelter=wet&&!rain&&(apart||pending||!indoors(next))
    const free=!wet&&mode==='auto'
    weather=time;rain=wet
    if(!wet)rainMeeting=false
    if(shelter){
      mode='auto'
      // Meet by the shore if both are outside. A sleeping partner
      // should never have to come out into the rain to collect the other.
      rainMeeting=!!apart&&umbrella.outside(0)&&umbrella.outside(1)
      start(rainMeeting?'hold':'sofa')
    }else if(free&&time==='sunset')start('meal')
    else if(free&&(time==='night'||time==='twilight'))start('stars')
    else if(mode==='auto'&&!apart&&stage==='stay')age=Math.max(age,wait[at]-2.3)
  }
  let stage:'stay'|'leaving'|'walking'|'arriving'='stay'
  let clock=0,age=0,amount=1,lastToss=-1,lastPush=-1
  let feeder=0,walkTime=0
  const walkers=actors.map((a,i)=>{
    const side=i?1:-1
    const route=makePaths(home,ground,side)
    const motion=bodyMotion(a,home,props.spoons[i])
    const point=route.paths[at].at(-1)!.clone()
    const facing=direction(at,side,home)
    const path:Vector3[]=[]
    let distance=0,speed=0,striding=false
    function travel(dt:number,to:Vector3){
      const delta=to.clone().sub(point).setY(0)
      const moved=delta.length()
      if(moved>.0001)facing.rotateTowards(yaw(Math.atan2(delta.x,delta.z)),dt*6.4)
      point.copy(to)
      point.y=route.height(point)
      distance+=moved
      speed=MathUtils.damp(speed,Math.min(1,moved/Math.max(.0001,dt)),15,dt)
    }
    function stride(){
      striding=true
      motion.walk(distance,speed)
    }
    function finish(dt:number,still:boolean){
      if(!striding||still)speed=0
      striding=false
      motion.finish(dt,still)
    }
    const rise=incline(ground,route.paths.stars.at(-1)!)
    return {a,side,route,point,facing,path,travel,stride,finish,motion,rise}
  })
  const mat=picnicMat(walkers[0].route.paths.stars.at(-1)!,walkers[1].route.paths.stars.at(-1)!,ground)
  root.add(mat)
  // Interpolate the midpoint and the direction between partners independently.
  // This keeps the walkers side by side when the two path lengths differ.
  let progress=0
  const startMid=new Vector3(),startAxis=new Vector3()
  function stroll(dt:number){
    const [a,b]=walkers
    if(!a.path.length||!b.path.length)return
    if(!progress){
      startMid.copy(a.point).lerp(b.point,.5)
      startAxis.subVectors(b.point,a.point).setY(0)
    }
    const endMid=a.path[0].clone().lerp(b.path[0],.5)
    const endAxis=b.path[0].clone().sub(a.path[0]).setY(0)
    const angle=Math.atan2(startAxis.x,startAxis.z)
    const turn=Math.atan2(endAxis.x,endAxis.z)-angle
    const diff=Math.atan2(Math.sin(turn),Math.cos(turn))
    const length=Math.max(.01,startMid.distanceTo(endMid)+.23*Math.abs(diff)+.28*Math.abs(endAxis.length()-startAxis.length()))
    const pace=rain?.79:next==='stroll'?.69:.91
    progress=Math.min(1,progress+dt*pace/length)
    const mid=startMid.clone().lerp(endMid,progress)
    const heading=angle+diff*progress
    const half=.5*MathUtils.lerp(startAxis.length(),endAxis.length(),progress)
    const across=new Vector3(Math.sin(heading)*half,0,Math.cos(heading)*half)
    a.travel(dt,mid.clone().sub(across))
    b.travel(dt,mid.add(across))
    if(progress===1){
      progress=0
      for(const w of walkers)w.path.shift()
    }
  }
  function arrive(){
    if(next==='meal')rhythm.ate()
    stage='arriving'
    at=next
    if(at==='feed')feeder=keepFeeding?0:1-feeder
    amount=age=0
    lastToss=lastPush=-1
  }
  function start(to:Place){
    pending=undefined
    if(apart){
      next=to
      apart.gather(to)
      return
    }
    if(to===next&&stage!=='leaving')return
    if(stage==='walking'){
      progress=0
      for(const w of walkers)w.route.redirect(w.path,next,to)
    }
    else{
      keepFeeding=false
      if(keepSeat){
        seatExit=1
        keepSeat=false
      }
      stage='leaving'
    }
    next=to
  }
  function play(value:Routine,still=false){
    rainMeeting=false
    mode=value
    if(value==='auto'){
      if(rain&&(apart||!indoors(next)))start('sofa')
      if(!apart&&stage==='stay')age=wait[at]*.74
      return
    }
    if(still){
      apart=pending=undefined
      keepSeat=keepFeeding=false
      seatExit=0
      progress=0
      if(value==='feed'&&at!=='feed')feeder=1-feeder
      at=next=value
      for(const w of walkers){
        w.path.length=0
        w.point.copy(w.route.paths[at].at(-1)!)
        w.facing.copy(direction(at,w.side,home))
      }
      stage='stay';amount=1;age=0;lastToss=lastPush=-1
      update(0,true)
    }else{
      if(!apart&&stage==='stay'&&at===value){
        age=0
        lastToss=lastPush=-1
      }else start(value)
    }
  }
  function advance(dt:number){
    if(apart){
      const reached=apart.advance(dt,rain)
      if(reached){
        keepFeeding=reached==='feed'&&apart.people[0].activity==='feed'
        keepSeat=reached==='push'&&apart.people[1].activity==='push'
        apart=undefined
        next=reached
        arrive()
      }
      return
    }
    if(stage==='stay'){
      age+=dt
      if(rainMeeting&&at==='hold'&&age>2.7){
        rainMeeting=false
        start('sofa')
      }else if(age>wait[at]){
        mode='auto'
        const choice=rhythm.after(at,weather,rain)
        if(typeof choice==='string')start(choice)
        else{
          pending=choice
          stage='leaving'
        }
      }
    }
    if(stage==='leaving'){
      if(recline>0)return
      amount=Math.max(0,amount-dt/(seated(at)?1.29:.85))
      seatExit=Math.max(0,seatExit-dt/1.29)
      if(!amount&&!seatExit){
        keepSeat=false
        if(pending){
          apart=separateLives(walkers,home,pending,at,false)
          pending=undefined
          return
        }
        for(const w of walkers)w.path.push(...w.route.route(at,next))
        stage='walking'
        walkTime=0
      }
    }
    if(stage==='walking'){
      walkTime+=dt
      stroll(dt)
      if(walkers.every(w=>!w.path.length))arrive()
    }
    if(stage==='arriving'){
      amount=Math.min(1,amount+dt/(seated(at)?1.65:1.3))
      if(amount===1){stage='stay';keepSeat=keepFeeding=false}
    }
  }
  function frame(){
    const moving=stage==='walking'
    const mid=view.target.copy(walkers[0].point).lerp(walkers[1].point,.5)
    const inside=home.house.worldToLocal(mid.clone())
    view.room=inside.z<2.35&&Math.abs(inside.x)<1.6
    view.yaw=view.room?-.13:.22
    view.span=1
    view.lift=view.room?.33:.56
    mid.y+=.48
    if(moving){
      const d=walkers[0].point.distanceTo(walkers[1].point)
      view.span=Math.max(1.04,(d+.61)/1.42)
      if(!view.room)view.lift=1.12
      return
    }
    const k=ease(amount,0,1)
    const set=(center:Vector3,angle:number,lift:number,span:number)=>{
      mid.lerp(center,k)
      view.yaw=MathUtils.lerp(view.yaw,angle,k)
      view.lift=MathUtils.lerp(view.lift,lift,k)
      view.span=MathUtils.lerp(1,span,k)
    }
    if(at==='feed')set(mid.clone().add(new Vector3(-.79,-.14,.28)),-.18,1.38,1.68)
    if(at==='meal')set(world(home.table,0,1.115,0),1.10,1.026,1.72)
    if(at==='swing')set(world(home.swing,0,.793,.36),.39,.51,1.24)
    if(at==='push')set(world(home.swing,.39,.52,.03),1.22,.78,1.4)
    if(at==='stars'){
      const lie=ease(recline,0,1)
      set(mid.clone().add(new Vector3(0,-.11-.18*lie,.08-.192*lie)),.75-.53*lie,.23+2.32*lie,.93+.12*lie)
    }
    if(at==='stroll')set(mid.clone().add(new Vector3(0,.05,0)),-.43,.42,1.08)
    if(at==='pat')view.yaw=-.24*k
    if(at==='sofa')set(world(home.house,.814,.906,.014),-.36,.33,.905)
    if(at==='rest')set(world(home.house,-1.19,1.036,-.325),.19,1.41,.874)
    if(at==='hug')view.yaw=-.66*k
  }

  function updateLife(delta:number,still:boolean){
    const dt=still?0:Math.min(.1,delta)
    clock+=dt
    if(still&&(apart?.meeting||(!apart&&stage!=='stay'))){
      const choice=mode
      play(rainMeeting?'sofa':apart?.meeting??next,true)
      mode=choice
      return
    }
    const night=weather==='twilight'||weather==='night'
    const skyward=!apart&&at==='stars'&&stage==='stay'&&night&&!rain
    // A new command first brings them back to sitting, then to their feet.
    if(still)recline=skyward?1:0
    else{
      const lying=skyward&&age>3.86
      recline=MathUtils.clamp(recline+(lying?dt/3.1:-dt/1.55),0,1)
      advance(dt)
    }
    if(apart){
      mat.visible=false
      assistance.weight=0
      apart.render(clock,dt)
      const sleeper=apart.people.findIndex(p=>p.activity==='rest')
      if(sleeper<0)props.cover(0)
      else props.cover(apart.people[sleeper].weight,walkers[sleeper].side)
      root.updateMatrixWorld(true)
      apart.frame(view)
      return
    }
    const k=ease(amount,0,1)
    const active=stage!=='walking'
    const t=still?1:clock
    mat.visible=active&&at==='stars'&&k>.025
    if(mat.visible){
      const width=ease(k,.025,.26)
      mat.scale.set(width,1,width)
    }
    assistance.weight=active&&at==='push'?k:0
    assistance.phase=still?0:age*1.96
    for(const w of walkers){
      const {a,point,facing,motion,side}=w
      if(active)facing.rotateTowards(direction(at,side,home),still?Math.PI:dt*6)
      a.root.position.copy(point)
      a.root.quaternion.copy(facing)
      motion.idle(t)
      if(!active)w.stride()
      else if(at==='push'&&!a.girl)gentlePush(a,home,k,assistance.phase,still)
      else if(at==='stars')motion.sitOnGrass(k,t,ease(recline,a.girl?.08:0,a.girl?1:.92),w.rise)
      else if(seated(at))motion.settle(at,keepSeat?1:Math.max(k,ease(seatExit,0,1)),t,false,
        still&&at==='sofa'?6.55:age,rain)
      else if(at==='feed')motion.feed(still?.97:age,keepFeeding&&!a.girl?1:k,a===actors[feeder])
    }
    if(!active){
      const last=walkers[0].path.length===1?1-ease(progress,.52,1):1
      if(!rain){
        if(next==='stroll')walkingTogether(actors,walkTime,last)
        clasp(ease(walkTime,0,.55)*last,t,true)
      }
    }else if(at==='stroll'||at==='stars'){
      const beat=still?2:age%9.5
      const lying=ease(recline,0,1)
      landscape(actors,beat,k*(1-lying),at==='stars')
      if(at==='stars')lookUp(still?10:age,lying)
      if(at==='stroll'&&!rain)clasp(k,t,false)
    }else if(at==='feed'){
      watchFish(actors,age,k)
      if(keepFeeding)glance(actors[0],actors[1],.77*(1-k))
    }else if(at==='push'&&keepSeat){
      glance(actors[1],actors[0],.84*(1-k),.62)
    }else if(at==='pat')walkers[1].motion.bow(affection(actors,still?3.64:age,k))
    if(active&&at==='hug'){
      for(const a of actors){
        const p=a.root.position,step=(a.girl?-1:1)*ease(k,.18,1)
        const h=ground?.(p.x+a.home.x+.176*step,p.z+a.home.z-.057*step)
        if(h!==undefined)p.y=MathUtils.lerp(p.y,h+.005,k)
      }
      embrace(actors,k,t,still)
    }
    if(active&&at==='hold'){
      if(rain)landscape(actors,still?4.95:3.54+age*.91,k,false)
      else pose(actors,root,'hold',1.65*k,t,still)
    }
    props.cover(active&&at==='rest'?k:0)
    root.updateMatrixWorld(true)
    if(stage==='stay'&&at==='feed'){
      const n=still?0:Math.floor((age-.92)/3.65)
      if(n>=0&&n!==lastToss){
        const from=walkers[feeder].motion.hand()
        home.feed?.(new Vector3(1.56,0,1.79+.29*(n%3)),from)
        lastToss=n
      }
    }
    if(!still&&stage==='stay'&&at==='swing'){
      const n=Math.floor(age/3.24)
      if(lastPush!==n){lastPush=n;home.push()}
    }
    frame()
  }
  function update(delta:number,still:boolean){
    updateLife(delta,still)
    for(const {a,finish} of walkers){
      finish(Math.min(delta,.1),still)
      // Keep longer intentional eye closures while adding natural blinks
      // to actions that supply their own facial expression.
      const index=a.surface?.morphTargetDictionary?.Blink
      if(!still&&index!==undefined){
        const closed=a.surface!.morphTargetInfluences![index]
        a.shape?.('Blink',Math.max(closed,naturalBlink(clock,a.girl)))
      }
    }
    const standing=stage==='walking'||amount<.2||at==='hold'||at==='stroll'
    const allowed=(i:number)=>apart?apart.people[i].grounded:standing
    const k=umbrella.update(Math.min(delta,.1),still,rain,allowed(0),allowed(1))
    for(const a of actors)a.correct?.()
    if(k>0&&!view.room){
      view.target.y+=.18*k
      view.lift=MathUtils.lerp(view.lift,.32,k)
      view.span=Math.max(view.span,1+.29*k)
    }
  }
  apart=separateLives(walkers,home,rhythm.outing(),at,true)
  update(0,false)
  return {root,actors,play,update,view,conditions,assistance,shelter:umbrella.shelter,
    get destination(){return rainMeeting?'sofa':apart?.meeting??next},get mode(){return mode},get activity(){return at},
    get individuals(){return apart?.people},
    get flowerTime(){return apart?.flowerTime??0},
    get lying(){return recline},
    get activityAge(){return age},
    get walking(){return apart?apart.people.some(p=>p.activity==='walking'):stage==='walking'},
    get stage(){return apart?'independent':stage},get amount(){return amount}}
}

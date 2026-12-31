import { CubicBezierCurve3, Group, MathUtils, Vector3, type Object3D } from 'three'

type Lookout={landing:Vector3,fish:Object3D}
const {lerp,smoothstep}=MathUtils
const homeYaw=-.47,shoreYaw=1.41
const duration=2.35,prepare=.58,settle=.43
const trip=prepare+duration+settle

function turn(from:number,to:number,amount:number){
  return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*amount
}

export function kingfisherFlight(root:Group,home:Vector3){
  let lookout:Lookout|undefined
  const shore=new Vector3(),direction=new Vector3(),target=new Vector3()
  const out=new CubicBezierCurve3(),back=new CubicBezierCurve3()
  // All flight paths are in bough coordinates. The rock and koi are in world space.
  function setLookout(site:Lookout){
    if(!root.parent)return
    lookout=site
    root.parent.worldToLocal(shore.copy(site.landing))
    out.v0.copy(home)
    out.v1.copy(home).add(new Vector3(.32,.14,1.54))
    out.v2.copy(shore).add(new Vector3(-1.06,.35,-1.16))
    out.v3.copy(shore)
    back.v0.copy(shore)
    back.v1.copy(shore).add(new Vector3(1.27,.78,-.49))
    back.v2.copy(home).add(new Vector3(1.14,.23,1.62))
    back.v3.copy(home)
  }
  let state:'branch'|'outbound'|'pond'|'return'='branch'
  let elapsed=0,last=0,wait=11
  let requested=false
  const pose={air:0,watch:0,crouch:0,bank:0,pitch:0,beat:0,perched:1,look:{yaw:0,pitch:0}}
  function update(time:number,night:number,reduced:boolean){
    const dt=MathUtils.clamp(time-last,0,.1)
    last=time
    const resting=night>.44||reduced
    elapsed+=dt
    if(state==='branch'){
      if(resting)elapsed=0
      if(lookout&&!reduced&&(requested||(!resting&&elapsed>=wait))){
        state='outbound'
        elapsed=0
      }
    }else if(state==='pond'){
      if(elapsed>=7.2||resting||requested){
        state='return'
        elapsed=0
      }
    }else if(elapsed>=trip){
      state=state==='outbound'?'pond':'branch'
      elapsed=0
      wait=19
    }

    requested=false
    pose.air=pose.bank=pose.pitch=pose.crouch=pose.beat=0
    if(state==='branch'||state==='pond'){
      const atPond=state==='pond'
      root.position.copy(atPond?shore:home)
      root.rotation.y=atPond?shoreYaw:homeYaw
      pose.watch=atPond?1:0
      pose.perched=atPond?0:1
    }else{
      const returning=state==='return'
      const curve=returning?back:out
      const u=MathUtils.clamp((elapsed-prepare)/duration,0,1)
      const start=returning?shoreYaw:homeYaw,end=returning?homeYaw:shoreYaw
      const launch=smoothstep(elapsed,0,prepare)
      const settleIn=smoothstep(elapsed,prepare+duration,trip)
      pose.watch=returning?1-launch:settleIn
      pose.perched=returning?settleIn:1-launch
      pose.crouch=.91*Math.sin(launch*Math.PI)+.74*Math.sin(settleIn*Math.PI)
      // Ease off the perch and brake into the landing, with a shorter glide mid-dive.
      const progress=lerp(u,smoothstep(u,0,1),.55)
      curve.getPoint(progress,root.position)
      curve.getTangent(progress,direction)
      const heading=Math.atan2(direction.x,direction.z)
      root.rotation.y=turn(turn(start,heading,launch),end,settleIn)
      pose.air=smoothstep(u,0,.115)*(1-smoothstep(u,.86,1))
      pose.pitch=-Math.asin(direction.y)*.78
      pose.bank=pose.air*.29*Math.sin(u*Math.PI*2)*(returning?1:-1)
      const glide=returning?0:smoothstep(u,.17,.39)*(1-smoothstep(u,.55,.73))
      pose.beat=Math.sin(2*Math.PI*u*(returning?12:10))*(1-.89*glide)
    }

    if(pose.watch>0&&lookout&&root.parent){
      lookout.fish.getWorldPosition(target)
      root.parent.worldToLocal(target).sub(shore)
      pose.look.yaw=Math.atan2(target.x,target.z)-shoreYaw
      pose.look.pitch=Math.atan2(.38*root.scale.y-target.y,Math.hypot(target.x,target.z))
    }
    return pose
  }
  return {setLookout,update,fly(){requested=true}}
}

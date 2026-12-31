import { CubicBezierCurve3, MathUtils, Vector3, type Object3D } from 'three'

type Perch='swing'|'roof'
type State='branch'|'outbound'|'return'|Perch
const {smoothstep,clamp}=MathUtils
const turn=(a:number,b:number,k:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k

export function bulbulFlight(root:Object3D){
  let state:State='branch',destination:Perch='swing'
  let house:Object3D,seat:Object3D,loaded:()=>boolean
  let age=0,wait=8.4,requested=false
  const curve=new CubicBezierCurve3()
  const direction=new Vector3(),bank=new Vector3()
  const pose={air:0,pitch:0,crouch:0,beat:0,yaw:0,bank:0}
  function setPerches(cottage:Object3D,swing:Object3D,ready:()=>boolean){
    house=cottage;seat=swing;loaded=ready
  }
  // The branch and the suspended basket move independently. Evaluate both
  // ends in bough coordinates so the bird's feet stay on the moving rim.
  function update(dt:number,sleep:boolean,reduced:boolean,jumping:boolean,yaw:number){
    const tree=root.parent
    if(!tree||!house)return
    age+=dt
    if(state==='branch'){
      if(sleep||reduced){age=0;requested=false}
      if(jumping||(!requested&&age<wait))return
      if(destination==='swing'&&!loaded())destination='roof'
      state='outbound'
      age=0
    }else if(state===destination){
      if(!reduced&&(sleep||requested||age>7.2)){
        state='return'
        age=0
      }
    }
    requested=false
    const roof=destination==='roof'
    const {v0,v1,v2,v3}=curve
    v0.copy(root.position)
    if(roof)house.localToWorld(v3.set(0,3.065,2.13))
    else seat.localToWorld(v3.set(-.50,1.105,-.55))
    tree.worldToLocal(v3)
    v1.copy(v0)
    v2.copy(v3)
    // Approach from the open front, clear of the suspension ropes and tiles.
    v1.x+=roof?1.17:-.58
    v1.y+=roof?.85:.31
    v1.z+=1.53
    v2.x+=roof?-1.13:.41
    v2.y+=roof?.72:.61
    v2.z+=roof?1.62:1.06
    const back=state==='return',duration=roof?3.09:2.38
    const u=state===destination?1:clamp((age-.24)/duration,0,1)
    const f=.75*u+.25*smoothstep(u,0,1)
    const t=back?1-f:f
    curve.getPoint(t,root.position)
    curve.getTangent(t,direction)
    curve.getTangent(clamp(t+(back?-.09:.09),0,1),bank)
    if(back)direction.negate()
    const finalYaw=roof?-.92:1.24
    const air=smoothstep(u,0,.115)*(1-smoothstep(u,.88,1))
    const heading=Math.atan2(direction.x,direction.z)
    const launch=turn(back?finalYaw:yaw,heading,smoothstep(age,.03,.55))
    pose.yaw=turn(launch,back?yaw:finalYaw,smoothstep(u,.76,1))
    pose.air=air
    pose.crouch=Math.sin(Math.PI*smoothstep(age,0,.24))+.72*Math.sin(Math.PI*smoothstep(age,duration+.24,duration+.54))
    pose.beat=Math.sin(age*33)
    pose.pitch=air*(.76-.46*direction.y-.51*smoothstep(u,.69,.99))
    pose.bank=air*clamp((direction.x*bank.z-direction.z*bank.x)*(back?-1:1),-.38,.38)
    if(age>=duration+.54&&state!==destination){
      state=back?'branch':destination
      age=0
      if(back){
        destination=roof?'swing':'roof'
        wait=10.5
      }
    }
    return pose
  }
  return {setPerches,update,get state(){return state},fly(){requested=true}}
}

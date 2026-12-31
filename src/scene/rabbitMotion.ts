import { MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { Actor } from '../portrait/rig'
import type { Ground } from './ground'
import type { ModelSlot } from './models'
import { nearTreeOrSwing } from './layout'

export type RabbitState='moving'|'jumping'|'rest'|'grazing'|'sleeping'
export interface RabbitStride {
  attention?:number
  phase:number
  turn:number
  step:number
  power:number
  floor?:(x:number,z:number)=>number
}
const smooth=MathUtils.smoothstep
const strideDuration=(state:RabbitState)=>state==='moving'?.52:state==='jumping'?.76:0
const turnDelta=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))

// Keep the soft contact shadow on the uneven grass when the rabbit is airborne.
function contactShadow(ground:Ground,scale:Vector3){
  const geometry=new PlaneGeometry(1.16*scale.x,1.22*scale.z,10,10).rotateX(-Math.PI/2)
  const p=geometry.attributes.position,weight={value:1}
  const mesh=new Mesh(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{weight},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float weight;
      void main(){
        float alpha=exp(-dot(vUv,vUv)*18.)*.43*weight;
        gl_FragColor=vec4(.052,.028,.023,alpha);
        #include <colorspace_fragment>
      }`,
  }))
  mesh.name='rabbit contact shadow'
  mesh.frustumCulled=false
  return {mesh,update(x:number,y:number,z:number){
    const height=ground(x,z)??y
    weight.value=1-.89*smooth((y-height)/scale.y,.01,.27)
    if(mesh.position.x===x&&mesh.position.z===z&&mesh.position.y===y)return
    mesh.position.set(x,y,z)
    for(let i=0;i<p.count;i++){
      const surface=ground(x+p.getX(i),z+p.getZ(i))??height
      p.setY(i,surface-y+.008*scale.y)
    }
    p.needsUpdate=true
  }}
}

export function createRabbitMotion(rabbit:ModelSlot,ground?:Ground) {
  const root=rabbit.root,home=root.position.clone()
  const scale=root.scale
  const shadow=ground?contactShadow(ground,scale):undefined
  const hopScale=Math.sqrt(scale.y)
  const stops=[[0,0],[-.37,-1.45],[-1.65,-1.82],[-.47,-1.16]]
    .map(([x,z])=>home.clone().add(new Vector3(x,0,z)))
  const from=home.clone(),to=home.clone(),foot=new Vector3()
  const pose:RabbitStride={phase:0,turn:0,step:0,power:0}
  // Convert each foot's local contact point into a terrain sample. Release
  // the correction in flight, then plant the feet independently on landing.
  if(ground)pose.floor=(x,z)=>{
    const {position,rotation}=root
    const c=Math.cos(rotation.y),s=Math.sin(rotation.y)
    const dx=x*scale.x,dz=z*scale.z
    const level=ground(position.x+c*dx+s*dz,position.z+c*dz-s*dx)
    const air=pose.phase>.19&&pose.phase<.79?Math.sin((pose.phase-.19)/.60*Math.PI):0
    return level===undefined?0:MathUtils.clamp((level-position.y)/scale.y,-.039,.039)*(1-smooth(air,0,.24))
  }
  root.userData.rabbitStride=pose
  let age=0,state:RabbitState='rest',stop=0,linger=3.8
  let forced:RabbitState|undefined
  let initialYaw=.68,turn=0,turnTime=0
  let visitor:Vector3|undefined,greeting=Infinity
  const greetFrom=new Vector3(),greetTo=new Vector3()
  root.rotation.y=initialYaw
  rabbit.play(state)

  let steps=0,restTime=0,cooldown=0
  let friend:Actor|undefined,watching:Actor|undefined
  const lastFoot=new Vector3(),beside=new Vector3()
  // Wait for a pause in the flower meadow. The rabbit looks up at the
  // person without following them along the pond or towards the house.
  function visit(dt:number,people:readonly Actor[]){
    let nearest:Actor|undefined,best=2.96
    for(const a of people){
      const p=a.root.position
      if(p.x>home.x+.29||p.x<home.x-1.89||p.z>home.z+.62||p.z<home.z-2.86)continue
      const d=root.position.distanceTo(p)
      if(d<best){nearest=a;best=d}
    }
    if(!nearest){watching=undefined;return}
    const p=nearest.root.position
    if(nearest!==watching||p.distanceToSquared(lastFoot)>.001){
      watching=nearest
      lastFoot.copy(p)
      restTime=0
    }
    restTime+=dt
    if(restTime<.7)return
    for(const [dx,dz] of [[.31,.28],[-.33,.24],[0,.43]]){
      beside.set(p.x+dx,p.y,p.z+dz)
      if(root.position.distanceToSquared(beside)<.018)continue
      let clear=true
      for(let i=1;i<=10&&clear;i++){
        foot.lerpVectors(root.position,beside,i/10)
        const {x,z}=foot
        const h=ground?ground(x,z):p.y
        if(h===undefined||Math.abs(h-p.y)>.22||nearTreeOrSwing(x,z)||
          people.some(a=>foot.distanceToSquared(a.root.position)<.285**2))clear=false
      }
      if(clear){
        friend=nearest
        cooldown=28
        change('moving',beside)
        return
      }
    }
  }

  function change(next:RabbitState,destination?:Vector3){
    state=next
    age=0
    rabbit.play(next)
    let yaw=root.rotation.y
    if(strideDuration(next)){
      from.copy(root.position)
      if(!destination)stop=(stop+1)%stops.length
      to.copy(destination??stops[stop])
      steps=destination?Math.max(1,Math.ceil(from.distanceTo(to)/.47)):state==='moving'?3:2
      yaw=Math.atan2(to.x-from.x,to.z-from.z)
    }else{
      linger=next==='grazing'?5.8:3.8
      // Look up toward the pond after landing instead of spinning back to the camera.
      if(next==='rest')yaw=stop===0?.68:1.23
      if(next==='grazing'&&stop===1)yaw=-1.37
    }
    initialYaw=root.rotation.y
    turn=turnDelta(yaw-initialYaw)
    turnTime=Math.abs(turn)<.04?0:.26+.28*Math.abs(turn)
  }

  function elevation(x:number,z:number){return (ground?.(x,z)??home.y)+.004*scale.y}
  function hop(progress:number,steps:number){
    const index=Math.min(steps-1,Math.floor(progress))
    const phase=progress-index
    // Weight stays on the ground through anticipation and the final compression.
    const flight=MathUtils.clamp((phase-.19)/.60,0,1)
    const along=flight*.78+smooth(flight,0,1)*.22
    const takeoff=foot.lerpVectors(from,to,index/steps)
    const y0=elevation(takeoff.x,takeoff.z)
    const landing=foot.lerpVectors(from,to,(index+1)/steps)
    const y1=elevation(landing.x,landing.z)
    root.position.lerpVectors(from,to,(index+along)/steps)
    const arc=4*flight*(1-flight)*(state==='moving'?.126:.31)*hopScale
    root.position.y=Math.max(elevation(root.position.x,root.position.z),MathUtils.lerp(y0,y1,along)+arc)
    pose.phase=phase
    pose.power=state==='moving'?.75:1
  }
  return {
    shadow:shadow?.mesh,
    get state(){return state},
    greet(camera:Vector3){
      visitor=camera.clone()
    },
    setState(next:RabbitState|undefined){forced=next},
    update(dt:number,reduced:boolean,night=0,people:readonly Actor[]=[],wet=0){
      cooldown=Math.max(0,cooldown-dt)
      const duration=strideDuration(state)
      const finished=duration>0&&age>=turnTime+duration*steps
      if(visitor&&(finished||pose.phase<.16||pose.phase>.83)){
        friend=undefined
        change('rest')
        const dx=visitor.x-root.position.x,dz=visitor.z-root.position.z
        const yaw=Math.atan2(dx,dz)
        turn=turnDelta(yaw-initialYaw)
        turnTime=.23+.18*Math.abs(turn)
        greetFrom.copy(root.position)
        greetTo.copy(greetFrom)
        // Stop short of the visitor, the pond and the edge of the rabbit's meadow.
        const reach=reduced||night>.77?0:Math.min(.68,Math.hypot(dx,dz)-1.3)
        for(let d=.08;d<=reach;d+=.08){
          const x=greetFrom.x+Math.sin(yaw)*d,z=greetFrom.z+Math.cos(yaw)*d
          const y=ground?ground(x,z):home.y
          if(y===undefined||Math.abs(y-greetFrom.y)>.14||x>home.x+.62||x<home.x-2.11||
            z>home.z+.74||z<home.z-2.15||nearTreeOrSwing(x,z))break
          greetTo.set(x,y,z)
        }
        greeting=0
        visitor=undefined
      }
      const responding=greeting<3.2
      if(!responding&&(!duration||finished)){
        if(forced||reduced)friend=undefined
        if(friend){
          const p=friend.root.position
          if(wet>.15||night>.76||root.position.distanceTo(p)>.67||(!duration&&age>linger)){
            friend=undefined
            change('moving',stops[stop])
          }else if(finished){
            change('rest')
            turn=turnDelta(Math.atan2(p.x-root.position.x,p.z-root.position.z)-initialYaw)
            turnTime=.23+.16*Math.abs(turn)
          }
        }else if(forced){
          if(forced!==state||finished)change(forced)
        }else if(night>.77){
          if(state!=='sleeping')change('sleeping')
        }else if(state==='sleeping')change('rest')
        else if(finished)change(stop%2?'grazing':'rest')
        else if(age>=linger)change(reduced?(state==='rest'?'grazing':'rest'):stop%2?'jumping':'moving')
      }
      if(!friend&&!forced&&!responding&&!strideDuration(state)&&!reduced&&night<.66&&wet<.08&&!cooldown)
        visit(dt,people)
      age+=dt
      greeting+=dt
      pose.attention=smooth(greeting,0,.35)*(1-smooth(greeting,2.43,3.2))
      if(friend&&state==='rest')pose.attention=smooth(age,0,.53)*(1-smooth(age,linger-.7,linger))
      const stride=strideDuration(state)
      const t=turnTime?Math.min(1,age/turnTime):1
      root.rotation.y=initialYaw+turn*smooth(t,0,1)
      pose.turn=Math.sin(t*Math.PI)*Math.sign(turn)*Math.min(1,Math.abs(turn))
      pose.step=Math.sin(t*Math.PI*4)*Math.abs(pose.turn)
      pose.power=pose.phase=0
      if(stride&&age>turnTime){
        hop(Math.min(steps,(age-turnTime)/stride),steps)
      }else{
        root.position.y=elevation(root.position.x,root.position.z)
        if(responding&&greetTo.distanceToSquared(greetFrom)>.001){
          const phase=MathUtils.clamp((greeting-turnTime-.46)/.68,0,1)
          const air=reduced?0:MathUtils.clamp((phase-.19)/.60,0,1)
          if(!reduced){
            root.position.lerpVectors(greetFrom,greetTo,air)
            root.position.y=elevation(root.position.x,root.position.z)+.21*hopScale*4*air*(1-air)
          }
          pose.phase=phase
          pose.power=reduced?0:.76
        }
      }
      shadow?.update(root.position.x,root.position.y,root.position.z)
    },
  }
}

import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Object3D } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { TimeOfDay } from './sky'
import { createWalk } from './walk'
import type { LifeView, Residents } from './dailyLife'
import { arrivalShot } from './arrival'
import type { Ground } from './ground'

export function setupCamera(canvas:HTMLCanvasElement,onOrbitChange:(enabled:boolean)=>void) {
  const camera=new PerspectiveCamera(37,1,.1,145)
  const home=new Vector3(22.9,16.5,30.7)
  const focus=new Vector3(0,.18,0)
  const nightHome=new Vector3(22.9,14.4,30.7)
  const nightFocus=new Vector3(0,1.85,0)
  const dayHome=new Vector3(22.9,13.8,30.7)
  const dayFocus=new Vector3(0,.60,0)
  camera.position.copy(dayHome)
  const controls=new OrbitControls(camera,canvas)
  const walk=createWalk(camera,canvas)
  controls.target.copy(dayFocus)
  controls.enableDamping=true
  controls.dampingFactor=.085
  controls.minDistance=10
  controls.maxDistance=49
  controls.minPolarAngle=.33
  controls.maxPolarAngle=1.56
  controls.autoRotateSpeed=.65
  controls.update()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let mobile=false
  let width=0,height=0
  let near=false,atHome=true,lookingAtCottage=false,dining=false,swing=false,couple=false
  let mode:TimeOfDay='day'
  let horizontalOffset=.135,centerAmount=0
  let arrival:ReturnType<typeof arrivalShot>|undefined
  function frame() {
    const centered=dining||swing||couple||walk.active
    const offset=centered?0:near?1-centerAmount:1
    const side=offset*(mobile?(lookingAtCottage?0:.031):horizontalOffset)
    const lift=mobile?offset*.107:0
    camera.fov=walk.active?(mobile?78:65):mobile?MathUtils.clamp(Math.atan(Math.tan(.293)*height/width)*360/Math.PI,46,80):37
    if(width&&height) camera.setViewOffset(width,height,-width*side,-height*lift,width,height)
  }
  let flight: {from:Vector3;to:Vector3;look:Vector3;target:Vector3;elapsed:number;duration:number} | undefined

  function stop() {
    flight=undefined
    arrival=undefined
    if(controls.autoRotate) onOrbitChange(false)
    controls.autoRotate=false
  }
  function onInteract() {
    if(following)manual=true
    atHome=false
    stop()
  }
  controls.addEventListener('start',onInteract)

  function leaveSpecialView(){
    following=undefined
    swing=couple=false
    walk.stop(controls.target)
    controls.enabled=true
  }

  function fly(to:Vector3,target:Vector3,duration:number) {
    stop()
    if(reduced.matches) {
      camera.position.copy(to)
      controls.target.copy(target)
      controls.update()
      return
    }
    flight={from:camera.position.clone(),to,look:controls.target.clone(),target,elapsed:0,duration}
  }

  function flyHome(duration:number){
    if(mode==='night')fly(nightHome,nightFocus,duration)
    else if(mode==='day')fly(dayHome,dayFocus,duration)
    else fly(home,focus,duration)
  }

  let following:LifeView|undefined,manual=false
  const destination=new Vector3(),lastLook=new Vector3()
  function followGoal(v:LifeView){
    const distance=coupleDistance()*v.span
    const z=Math.max(.84,Math.sqrt(Math.max(.45,distance*distance-v.lift*v.lift*.68)))
    return destination.set(Math.sin(v.yaw)*z,v.lift,Math.cos(v.yaw)*z).add(v.target)
  }
  function follow(dt:number){
    const view=following!
    if(flight){
      flight.to.copy(followGoal(view))
      flight.target.copy(view.target)
    }else if(manual){
      camera.position.add(view.target).sub(lastLook)
      controls.target.add(view.target).sub(lastLook)
    }else{
      const weight=reduced.matches?1:1-Math.exp(-dt*6.7)
      camera.position.lerp(followGoal(view),weight)
      controls.target.lerp(view.target,weight)
    }
    lastLook.copy(view.target)
  }
  function coupleDistance(){
    const dockSpace=height<=540?146:mobile?284:241
    const span=Math.max(1.74,1.42*height/width,1.13*height/Math.max(154,height-dockSpace))
    return span/(2*Math.tan(MathUtils.degToRad(camera.fov*.5)))
  }

  return {
    camera,
    get reducedMotion(){return reduced.matches},
    get arrivalTime(){return arrival?.time},
    get followsPeople(){return !!following},
    resize(nextWidth:number,nextHeight:number) {
      const previous=following&&width&&height?coupleDistance():0
      width=nextWidth
      height=nextHeight
      mobile=width<740&&width<=height
      frame()
      if(previous&&width&&height){
        // Preserve the user's orbit and zoom when a phone changes orientation.
        const at=flight?.target??controls.target
        const eye=flight?.to??camera.position
        eye.sub(at).multiplyScalar(coupleDistance()/previous).add(at)
      }
      camera.updateProjectionMatrix()
    },
    setTime(next:TimeOfDay) {
      const changedHome=next!==mode
      mode=next
      if(atHome&&changedHome)flyHome(1.25)
    },
    walk(ground:Ground){
      stop()
      following=undefined
      controls.enabled=false
      near=atHome=lookingAtCottage=dining=swing=couple=false
      walk.start(ground)
      frame()
    },
    setStick:walk.setStick,
    sit(seat:Object3D){
      stop()
      controls.enabled=false
      walk.sit(seat)
      frame()
    },
    focusSwing(center:Vector3){
      if(swing&&!walk.active&&camera.position.distanceTo(center)<6)return
      leaveSpecialView()
      swing=true
      near=atHome=lookingAtCottage=dining=false
      controls.minDistance=1.65
      const target=center.clone().add(new Vector3(0,1.04,0))
      const offset=mobile?new Vector3(1.25,.57,4.55):new Vector3(1.52,.51,4.86)
      fly(target.clone().add(offset),target,1.85)
      frame()
    },
    setCoupleFollow(view?:LifeView){
      if(!view){
        // Cancel even an unfinished flight without moving the eye, target or
        // projection. Keep the current framing until another view is chosen.
        stop()
        following=undefined
        atHome=false
        controls.minDistance=.86
        if(walk.active){
          walk.stop(controls.target)
          controls.enabled=true
          swing=false
          couple=true
          frame()
        }
        return
      }
      leaveSpecialView()
      near=atHome=lookingAtCottage=dining=false
      couple=true
      controls.minDistance=.86
      frame()
      following=view
      lastLook.copy(view.target)
      manual=false
      fly(followGoal(view).clone(),view.target.clone(),1.64)
    },
    focusDinner(table:Object3D){
      leaveSpecialView()
      dining=true
      lookingAtCottage=near=atHome=false
      controls.minDistance=2.2
      const distance=mobile?6.65:Math.max(5.25,6.35*height/width)
      const position=new Vector3(-.78,1.19+distance*.245,distance)
      fly(table.localToWorld(position),table.localToWorld(new Vector3(0,mobile?1.28:1.36,0)),1.94)
      frame()
    },
    focusCottage(cottage:Object3D){
      leaveSpecialView()
      dining=false
      lookingAtCottage=true
      near=false
      atHome=false
      controls.minDistance=5
      const position=mobile?new Vector3(1.55,2.84,12.55):new Vector3(1.75,2.95,10.62)
      const target=new Vector3(0,2.20,.21)
      fly(cottage.localToWorld(position),cottage.localToWorld(target),1.8)
      frame()
    },
    enter(residents:()=>Residents|undefined,sculpted:boolean){
      const custom=!atHome&&camera.position.distanceTo(dayHome)>3.8
      leaveSpecialView()
      stop()
      dining=lookingAtCottage=atHome=false
      controls.minDistance=.86
      near=true
      centerAmount=0
      if(custom)return
      arrival=arrivalShot(camera.position,controls.target,residents,sculpted)
      if(reduced.matches){
        arrival.step(0,mobile,true)
        arrival=undefined
        centerAmount=1
        frame()
        controls.update()
      }
    },
    reset(){
      leaveSpecialView()
      dining=false
      lookingAtCottage=false
      controls.minDistance=10
      near=false
      centerAmount=0
      frame()
      atHome=true
      flyHome(1.35)
    },
    setOrbit(enabled:boolean){
      stop()
      if(enabled) atHome=false
      controls.autoRotate=enabled
      onOrbitChange(enabled)
    },
    get orbiting(){return controls.autoRotate},
    update(dt:number,elapsed=dt) {
      if(walk.active){walk.update(dt);return}
      if(arrival){
        const landed=arrival.step(elapsed,mobile,reduced.matches)
        centerAmount=MathUtils.smoothstep(arrival.time,0,3.8)
        frame()
        camera.lookAt(controls.target)
        if(!landed)return
        arrival=undefined
      }
      if(following)follow(dt)
      const targetOffset=mode==='twilight'&&near?.055:.135
      if(Math.abs(targetOffset-horizontalOffset)>.0002) {
        horizontalOffset+=(targetOffset-horizontalOffset)*(reduced.matches?1:1-Math.exp(-dt*3.2))
        frame()
      }
      if(flight) {
        flight.elapsed+=dt
        const progress=Math.min(flight.elapsed/flight.duration,1)
        const t=progress*progress*(3-2*progress)
        camera.position.lerpVectors(flight.from,flight.to,t)
        camera.position.y+=Math.sin(Math.PI*t)*1.25
        controls.target.lerpVectors(flight.look,flight.target,t)
        if(progress>=1)flight=undefined
        else{
          camera.lookAt(controls.target)
          return
        }
      }
      controls.update(dt)
    },
    dispose(){walk.dispose();controls.removeEventListener('start',onInteract);controls.dispose()},
  }
}

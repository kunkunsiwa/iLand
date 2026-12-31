import { MathUtils, Vector2, Vector3, type Object3D, type PerspectiveCamera } from 'three'
import { channel } from './channel'
import type { Ground } from './ground'
import { nearCottage, nearTreeOrSwing, sculptedIsland } from './layout'

const directions=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']

// Walk on the same surface used by the meadow. Keep a margin around the water,
// drop-offs and furniture rather than letting the eye enter a solid mesh.
function floorAt(ground:Ground,x:number,z:number){
  if(Math.hypot((x-.18)/2.94,(z-2.19)/2.64)<1)return
  if(z>3.92&&Math.abs(x-channel(z).x)<channel(z).halfWidth+.22)return
  if(nearCottage(x,z)||nearTreeOrSwing(x,z))return
  const p=sculptedIsland.positions
  if(Math.hypot(x-p.table[0],z-p.table[2])<1.38||Math.hypot(x-p.dinner[0],z-p.dinner[2])<1.8)return
  if(Math.hypot(x-p.lantern[0],z-p.lantern[2])<.3||Math.hypot(x-p['lantern-path'][0],z-p['lantern-path'][2])<.28)return
  const height=ground(x,z)
  if(height===undefined||height<-.08||height>.36)return
  for(const [dx,dz] of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){
    if((ground(x+dx,z+dz)??-1)<-.18)return
  }
  return height
}

export function createWalk(camera:PerspectiveCamera,canvas:HTMLCanvasElement){
  const keys=new Set<string>(),stick=new Vector2(),velocity=new Vector2(),move=new Vector2()
  const forward=new Vector3()
  let ground:Ground|undefined,yaw=0,pitch=0,eye=1.48
  let seat:Object3D|undefined
  let pointer:number|undefined,x=0,y=0
  function clear(){keys.clear();stick.set(0,0);velocity.set(0,0);pointer=undefined}
  function keydown(e:KeyboardEvent){
    if(!ground||!directions.includes(e.code)||e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLInputElement)return
    keys.add(e.code)
    e.preventDefault()
  }
  function keyup(e:KeyboardEvent){keys.delete(e.code)}
  function down(e:PointerEvent){
    if((!ground&&!seat)||pointer!==undefined||e.button!==0)return
    pointer=e.pointerId
    x=e.clientX;y=e.clientY
    canvas.setPointerCapture(pointer)
  }
  function drag(e:PointerEvent){
    if(e.pointerId!==pointer)return
    const speed=2.25/Math.max(360,Math.min(canvas.clientWidth,canvas.clientHeight))
    yaw-=(e.clientX-x)*speed
    pitch=MathUtils.clamp(pitch-(e.clientY-y)*speed,-1.32,1.29)
    x=e.clientX;y=e.clientY
  }
  function end(e:PointerEvent){if(e.pointerId===pointer)pointer=undefined}
  window.addEventListener('keydown',keydown)
  window.addEventListener('keyup',keyup)
  window.addEventListener('blur',clear)
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',drag)
  canvas.addEventListener('lostpointercapture',end)
  function update(dt:number){
    if(seat){
      seat.localToWorld(camera.position.set(0,1.25,.085))
      camera.rotation.set(pitch+seat.rotation.x*.17,yaw,0,'YXZ')
      return
    }
    if(!ground)return
    const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
    move.set(held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),
      held('KeyW','ArrowUp')-held('KeyS','ArrowDown')).add(stick).clampLength(0,1)
    velocity.lerp(move,1-Math.exp(-dt*14))
    const speed=dt*2.16,c=Math.cos(yaw),s=Math.sin(yaw),p=camera.position
    const dx=(c*velocity.x-s*velocity.y)*speed,dz=(-s*velocity.x-c*velocity.y)*speed
    if(velocity.lengthSq()>.00001){
      if(floorAt(ground,p.x+dx,p.z)!==undefined)p.x+=dx
      if(floorAt(ground,p.x,p.z+dz)!==undefined)p.z+=dz
      eye=(ground(p.x,p.z)??0)+1.43
    }
    p.y=MathUtils.damp(p.y,eye,10,dt)
    camera.rotation.set(pitch,yaw,0,'YXZ')
  }
  return {
    get active(){return !!ground||!!seat},
    sit(swing:Object3D){
      seat=swing
      ground=undefined
      clear()
      yaw=-2.72;pitch=-.14
      update(0)
    },
    start(sample:Ground){
      seat=undefined
      ground=sample
      clear()
      camera.position.set(4.32,1.5,4.36)
      eye=(sample(camera.position.x,camera.position.z)??0)+1.43
      camera.position.y=eye
      yaw=.93;pitch=-.12
      update(0)
    },
    stop(target:Vector3){
      if(!ground&&!seat)return
      camera.getWorldDirection(forward)
      target.copy(camera.position).addScaledVector(forward,3)
      ground=undefined
      seat=undefined
      clear()
    },
    setStick(x:number,y:number){if(ground)stick.set(x,y).clampLength(0,1)},
    update,
    dispose(){
      clear()
      window.removeEventListener('keydown',keydown)
      window.removeEventListener('keyup',keyup)
      window.removeEventListener('blur',clear)
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointermove',drag)
      canvas.removeEventListener('lostpointercapture',end)
    },
  }
}

import { Frustum, Sphere, Light, MathUtils, Matrix4, PerspectiveCamera, Vector3, WebGLRenderTarget } from 'three'
import type { Object3D, Scene, WebGLRenderer } from 'three'

// Cache a small, pond-centred mirror. Only the sky and above-water landmarks
// participate, so the underside of the island never hides the reflection.
export function pondReflection(center:Vector3){
  const mirror=new PerspectiveCamera(40,1,.06,160)
  const target=new WebGLRenderTarget(256,256)
  const projection=new Matrix4()
  const surface=center.clone()
  const visible=new Frustum(),clip=new Matrix4(),pond=new Sphere(surface,3.35)
  const last=new Vector3(Infinity,Infinity,Infinity)
  let lastShade=-1,wait=0
  mirror.layers.set(2)
  function include(scene:Scene,landmarks:Object3D[]){
    const sky=scene.getObjectByName('sky-and-cloud-sea')
    // This mirror is cached between camera moves. A passing meteor must not freeze in it.
    sky?.traverse(o=>{if(o.name!=='shooting-star')o.layers.enable(2)})
    scene.traverse(o=>{
      if(o instanceof Light)o.layers.enable(2)
    })
    for(const object of landmarks)object.traverse(o=>o.layers.enable(2))
  }
  function draw(renderer:WebGLRenderer,scene:Scene,camera:PerspectiveCamera,shade:number,dt:number,lightweight:boolean,tier=0){
    wait-=dt
    const eye=camera.position
    if(eye.y<=surface.y||wait>0)return
    const size=lightweight?(tier===2?96:128):256
    if(target.width===size&&last.distanceToSquared(eye)<.04&&Math.abs(lastShade-shade)<.018)return
    if(lightweight){
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      if(!visible.setFromProjectionMatrix(clip).intersectsSphere(pond))return
    }
    if(target.width!==size)target.setSize(size,size)
    wait=lightweight?.58+.19*tier:.18
    last.copy(eye)
    lastShade=shade
    mirror.position.copy(eye)
    mirror.position.y=2*surface.y-eye.y
    mirror.lookAt(surface)
    mirror.fov=MathUtils.radToDeg(2*Math.asin(Math.min(.97,3.35/mirror.position.distanceTo(surface))))
    mirror.updateProjectionMatrix()
    mirror.updateMatrixWorld()
    projection.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate
    try{
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(target)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.shadowMap.autoUpdate=shadow
    }
  }
  return {uniforms:{mirrorImage:{value:target.texture},mirrorMatrix:{value:projection}},include,draw,dispose:()=>target.dispose()}
}

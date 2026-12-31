import type { islandGuide } from './islandGuide'
import { Raycaster, Vector2, Vector3, type Object3D, type PerspectiveCamera } from 'three'

export type Interaction='swing'|'rabbit'|'bulbul'|'kingfisher'|'pond'|'gramophone'|'couple'
type Target={kind:Interaction,root:Object3D,center?:number}
export function listenForTaps(canvas:HTMLCanvasElement,camera:PerspectiveCamera,targets:Target[],
  blockers:Object3D[],activate:(kind:Interaction,point:Vector3)=>void,consumeTap?:()=>boolean,
  pickLight?:ReturnType<typeof islandGuide>['pick']){
  const ray=new Raycaster(),start=new Vector2(),coords=new Vector2()
  let pointer:number|undefined
  function down(e:PointerEvent){
    pointer=e.button===0&&e.isPrimary?e.pointerId:undefined
    start.set(e.clientX,e.clientY)
  }
  function cancel(){pointer=undefined}
  function move(e:PointerEvent){
    if(pointer===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>(e.pointerType==='touch'?9:5))cancel()
  }
  function up(e:PointerEvent){
    move(e)
    if(e.pointerId!==pointer)return
    cancel()
    if(consumeTap?.())return
    const {left,top}=canvas.getBoundingClientRect()
    const {clientWidth:width,clientHeight:height}=canvas
    coords.set((e.clientX-left)/width*2-1,1-(e.clientY-top)/height*2)
    camera.updateMatrixWorld()
    ray.setFromCamera(coords,camera)
    const limit=ray.intersectObjects(blockers,true)[0]?.distance??Infinity
    const light=pickLight?.(coords,camera,width,height,limit)
    if(light){activate(light.kind,light.point);return}
    let distance=limit,hit:Interaction|undefined,point:Vector3|undefined
    for(const {kind,root} of targets){
      const contact=ray.intersectObject(root,true).find(({object})=>{
        for(let o:Object3D|null=object;o;o=o.parent)if(!o.visible)return false
        return true
      })
      if(contact&&contact.distance<distance){
        distance=contact.distance
        hit=kind
        point=contact.point
      }
    }
    // Small silhouettes can be only a few pixels wide in the overview.
    if(!hit||hit==='pond'){
      let nearest=e.pointerType==='touch'?18:10
      for(const {kind,root,center} of targets){
        if(center===undefined)continue
        const p=root.localToWorld(new Vector3(0,center,0))
        if(camera.position.distanceTo(p)>distance+.21)continue
        const ndc=p.clone().project(camera)
        const gap=Math.hypot((ndc.x-coords.x)*width,(ndc.y-coords.y)*height)*.5
        if(ndc.z>=-1&&ndc.z<=1&&gap<nearest){hit=kind;point=p;nearest=gap}
      }
    }
    if(hit&&point)activate(hit,point)
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointercancel',cancel)
  return ()=>{
    canvas.removeEventListener('pointerdown',down)
    canvas.removeEventListener('pointermove',move)
    canvas.removeEventListener('pointerup',up)
    canvas.removeEventListener('pointercancel',cancel)
  }
}

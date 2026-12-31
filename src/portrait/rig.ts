import {
  Bone, Float32BufferAttribute, Group, MathUtils, Mesh, Skeleton, SkinnedMesh,
  Uint16BufferAttribute, Vector3,
} from 'three'
import { createChibi } from './full'

export function rigChibi(girl:boolean) {
  const {root,head,height,smile}=createChibi(girl)
  root.updateMatrixWorld(true)
  const bones:Bone[]=[],rest=new Map<Bone,Vector3>()
  function bone(name:string,at:Vector3,parent?:Bone) {
    const b=new Bone()
    b.name=name
    b.position.copy(at)
    if(parent) {
      b.position.sub(rest.get(parent)!)
      parent.add(b)
    }
    bones.push(b)
    rest.set(b,at)
    return b
  }
  const anchor=(name:string)=>root.getObjectByName(name)!.getWorldPosition(new Vector3())
  const pelvis=bone('Hips',new Vector3(0,girl?.347:.38,0))
  const spine=bone('Spine',new Vector3(0,girl?.40:.43,0),pelvis)
  const chest=bone('Chest',new Vector3(0,girl?.482:.538,0),spine)
  const neck=bone('Neck',new Vector3(0,girl?.572:.662,0),chest)
  const skull=bone('Head',head.position.clone().add(new Vector3(0,.042,0)),neck)
  const limbs=([-1,1] as const).map(s=>{
    const side=s===1?'.L':'.R'
    const shoulder=bone('Shoulder'+side,anchor('Shoulder'+side),chest)
    const elbow=bone('Elbow'+side,anchor('Elbow'+side),shoulder)
    const wrist=bone('Wrist'+side,anchor('Wrist'+side),elbow)
    const hip=bone('Hip'+side,anchor('Hip'+side),pelvis)
    const knee=bone('Knee'+side,new Vector3(s*(girl?.031:.053),girl?.192:.23,.003),hip)
    const ankle=bone('Ankle'+side,anchor('Ankle'+side),knee)
    return {s,side,shoulder,elbow,wrist,hip,knee,ankle}
  })
  // Bind in metre space. Preserve the separate head (including its morph
  // channels and accessories) as a rigid child of the upper neck joint.
  // Keep the ends of the long hair behind the shoulders as the head turns.
  const drape:Mesh[]=[]
  if(girl)head.traverse(m=>{
    if(m instanceof Mesh&&/^(Silk fall|Front length |Outer length )/.test(m.name))drape.push(m)
  })
  for(const strand of drape)strand.removeFromParent()
  head.removeFromParent()
  head.position.sub(rest.get(skull)!)
  skull.add(head)
  const pieces:Mesh[]=[...drape]
  root.traverse(node=>{if(node instanceof Mesh)pieces.push(node)})
  root.clear()
  const outfit=new Group()
  outfit.name='Outfit'
  root.add(pelvis,outfit)
  root.updateMatrixWorld(true)
  const skeleton=new Skeleton(bones)
  const smooth=MathUtils.smoothstep
  for(const piece of pieces){
    const {geometry:g,name}=piece
    const link=piece.parent?.name??'Drape'
    g.applyMatrix4(piece.matrixWorld)
    const p=g.attributes.position
    const weights=new Float32Array(p.count*4),indices=new Uint16Array(p.count*4)
    const arm=limbs.find(l=>link.endsWith(l.side))
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=Math.abs(p.getX(i))
      let a=pelvis,b=spine,t=smooth(y,spine.position.y+pelvis.position.y-.02,girl?.44:.47)
      if(link==='Drape'){
        a=chest;b=skull;t=smooth(y,.491,.742)
      }else if(arm) {
        const {shoulder,elbow,wrist,hip,knee,ankle}=arm
        const ey=rest.get(elbow)!.y,wy=rest.get(wrist)!.y
        if(link.startsWith('Hip')){
          const ky=rest.get(knee)!.y
          if(y>ky+.072){a=hip;b=pelvis;t=smooth(y,rest.get(hip)!.y-.06,rest.get(hip)!.y+.024)}
          else{a=knee;b=hip;t=smooth(y,ky-.054,ky+.054)}
        }else if(link.startsWith('Ankle')){
          a=b=ankle;t=0
        }else if(y<wy+.029){
          a=wrist;b=elbow;t=smooth(y,wy-.013,wy+.023)
        }else if(y<ey+.047){
          a=elbow;b=shoulder;t=smooth(y,ey-.032,ey+.04)
        }else{
          a=shoulder;b=chest
          t=(1-smooth(x,girl?.061:.074,girl?.091:.107))*smooth(y,girl?.51:.577,girl?.555:.63)
        }
      }else if(name==='颈肩'){
        a=chest;b=neck;t=smooth(y,girl?.546:.633,girl?.6:.69)
      }else if(name==='花朵项链'){
        a=b=chest;t=0
      }else if(y>(girl?.44:.47)){
        a=spine;b=chest;t=smooth(y,girl?.44:.47,girl?.503:.548)
      }
      indices[4*i]=bones.indexOf(a)
      indices[4*i+1]=bones.indexOf(b)
      weights[4*i]=1-t
      weights[4*i+1]=t
    }
    g.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4))
    g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
    const m=new SkinnedMesh(g,piece.material)
    m.name=name
    m.bind(skeleton)
    m.frustumCulled=false
    outfit.add(m)
  }
  const eyes:Mesh[]=[]
  head.traverse(node=>{
    if(node instanceof Mesh&&node.morphTargetInfluences&&/^(Eye |Upper lash |Lower lid |Eyelash |Eyelid )/.test(node.name))eyes.push(node)
  })
  function expression(joy:number,blink:number){
    smile(joy)
    for(const eye of eyes)eye.morphTargetInfluences![0]=Math.max(blink,MathUtils.smoothstep(joy,.605,.919))
  }
  const home=pelvis.position.clone()
  function reset(){
    pelvis.position.copy(home)
    for(const b of bones)b.quaternion.identity()
    expression(0,0)
  }
  return {root,head,height,girl,bones,home,pelvis,spine,chest,neck,skull,limbs,expression,reset}
}
export type Actor=ReturnType<typeof rigChibi>&{
  surface?:SkinnedMesh
  correct?:()=>void
  shape?:(name:string,value:number)=>void
}

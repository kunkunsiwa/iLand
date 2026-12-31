import { Group, MathUtils, SkinnedMesh, Sphere, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { disposeTree } from '../scene/resources'
import type { Actor } from './rig'

// The island and the standalone character viewer share this adapter. Leave
// the bind matrices from the GLB intact; the hips move relative to the feet.
export async function residentRig(girl:boolean,fallback:(girl:boolean)=>Actor,compact=false):Promise<Actor>{
  const prefix=import.meta.env.BASE_URL+'models/'+(girl?'girl':'boy')
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  async function load(suffix:string){
    const {scene}=await loader.loadAsync(prefix+suffix)
    try{return attachResident(scene,girl)}
    catch(error){disposeTree(scene);throw error}
  }
  if(compact&&MeshoptDecoder.supported){
    try{return await load('-mobile.glb')}
    catch(error){console.warn('手机版人物不可用，正在加载原版',prefix,error)}
  }
  try{return await load('-rig.glb')}
  catch(error){
    console.warn('使用备用人物模型',prefix,error)
    return fallback(girl)
  }
}

export function attachResident(root:Group,girl:boolean):Actor{
  const mesh=root.getObjectByProperty('isSkinnedMesh',true)
  if(!(mesh instanceof SkinnedMesh))throw Error('Missing skin')
  const bones=mesh.skeleton.bones
  const bone=(key:string)=>{
    const match=bones.find(b=>(b.userData.name??b.name).replace('.','')===key.replace('.',''))
    if(!match)throw Error('Missing joint '+key)
    return match
  }
  const pelvis=bone('Hips'),spine=bone('Spine'),chest=bone('Chest'),neck=bone('Neck'),skull=bone('Head')
  const limbs=([-1,1] as const).map(s=>{
    const side=s===1?'.L':'.R'
    return {s,side,shoulder:bone('Shoulder'+side),elbow:bone('Elbow'+side),wrist:bone('Wrist'+side),
      hip:bone('Hip'+side),knee:bone('Knee'+side),ankle:bone('Ankle'+side)}
  })
  root.name=girl?'Lilac-Q':'Sky-Q'
  mesh.name=root.name+' skin'
  mesh.boundingSphere=new Sphere(new Vector3(0,.42,0),1.28)
  const head=new Group()
  head.name='Head anchor'
  skull.add(head)
  const home=pelvis.position.clone()
  const shape=(key:string,value:number)=>{
    const index=mesh.morphTargetDictionary?.[key]
    if(index!==undefined)mesh.morphTargetInfluences![index]=value
  }
  function expression(joy:number,blink:number){
    shape('Smile',MathUtils.clamp(joy,0,1))
    shape('Blink',blink)
  }
  const down=new Vector3()
  const correct=girl?undefined:()=>{
    for(const arm of limbs){
      down.copy(arm.elbow.position).normalize().applyQuaternion(arm.shoulder.quaternion)
      const outward=MathUtils.smoothstep(arm.s*down.x,.23,.82)
      shape(arm.s<0?'SleeveR':'SleeveL',outward*MathUtils.smoothstep(down.y,-.91,-.17))
    }
  }
  const reset=()=>{
    pelvis.position.copy(home)
    for(const b of bones)b.quaternion.identity()
    mesh.morphTargetInfluences?.fill(0)
  }
  return {root,head,height:girl?100:110,girl,bones,home,pelvis,spine,chest,neck,skull,limbs,
    expression,reset,surface:mesh,shape,correct}
}

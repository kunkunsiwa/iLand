import { Box3, Group, Mesh } from 'three'
import { makeFace } from './face'
import { makeHair } from './hair'
import { bow } from './bow'

export const heightMetres=1
export const headMetres=heightMetres/2.5

export function makePortrait() {
  const head=new Group()
  head.name='iLand Lilac'
  // Fit the hairstyle to the narrower temples without shortening the crown.
  const hair=makeHair(),ribbon=bow()
  hair.scale.set(.964,1,.963)
  ribbon.scale.set(1.046,.94,1.027)
  ribbon.rotation.y=-.544
  ribbon.rotation.z=-.154
  ribbon.position.set(-.158,.384,.122)
  head.add(makeFace(),hair,ribbon)
  const morphs:Mesh[]=[]
  head.traverse(m=>{
    if(!(m instanceof Mesh))return
    const fine=/Lash|lash|Eyelid|Brow|Eye |smile/.test(m.name)
    m.castShadow=!fine
    m.receiveShadow=!fine
    if(m.morphTargetInfluences)morphs.push(m)
  })
  const crown=new Box3().setFromObject(head,true).max.y
  const scale=headMetres/crown
  function smile(value:number) {
    for(const m of morphs)m.morphTargetInfluences![0]=value
  }
  return {head,smile,scale}
}

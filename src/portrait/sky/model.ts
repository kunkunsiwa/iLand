import { Box3, Group, Mesh } from 'three'
import { makeFace } from '../lilac/face'
import { spectacles } from './glasses'
import { shortHair } from './hair'

export const heightMetres=1.1
export const headMetres=heightMetres/2.7

export function makeBoy() {
  const head=new Group(),frames=spectacles()
  head.name='iLand Sky'
  head.add(makeFace('sky'),shortHair(),frames)
  const expressions:Mesh[]=[]
  head.traverse(m=>{
    if(!(m instanceof Mesh))return
    const detail=m.parent===frames||/lash|Eyelid|Brow|Eye |smile/.test(m.name)
    m.castShadow=m.receiveShadow=!detail
    if(m.morphTargetInfluences)expressions.push(m)
  })
  const scale=headMetres/new Box3().setFromObject(head,true).max.y
  function smile(value:number) {
    for(const m of expressions)m.morphTargetInfluences![0]=value
  }
  return {head,frames,smile,scale}
}

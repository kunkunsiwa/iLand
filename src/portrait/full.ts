import { Group } from 'three'
import { chibiArm } from './body/arms'
import { chibiLeg } from './body/legs'
import { dress, necklace, neckline, skirt } from './body/lilacOutfit'
import { shirt, waist } from './body/skyOutfit'
import { fitBody } from './body/pattern'
import { makeBoy, heightMetres as hisHeight, headMetres as hisHead } from './sky/model'
import { makePortrait, heightMetres as herHeight, headMetres as herHead } from './lilac/model'
import { sides } from './sculpt'
import { shadePortrait } from './studio'

export const heights={male:Math.round(hisHeight*100),female:Math.round(herHeight*100)}

// Only the chibi viewer uses these fitted patterns. The original island
// residents and the two independent head models retain their own factories.
export function createChibi(girl:boolean) {
  const figure=girl?makePortrait():makeBoy()
  const {head,scale,smile}=figure
  const root=new Group(),clothing=new Group()
  const height=girl?heights.female:heights.male
  root.name=girl?'Lilac-Q':'Sky-Q'
  // Bake only occlusion inside the head. It remains swappable as a complete GLB.
  shadePortrait(head,new Group())
  head.scale.setScalar(scale)
  head.position.set(0,height/100-(girl?herHead:hisHead),.008)
  clothing.name='Outfit'
  if(girl)clothing.add(dress(),skirt(),necklace())
  else clothing.add(shirt(),...waist())
  clothing.add(neckline(girl))
  const arms=sides.map(s=>chibiArm(girl,s))
  const legs=sides.map(s=>chibiLeg(girl,s))
  root.add(clothing,...arms,...legs)
  fitBody(root)
  root.add(head)
  return {root,head,arms,height,smile}
}

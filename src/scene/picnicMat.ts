import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three'
import type { Ground } from './ground'

// Fit the cloth to the actual patch of grass once, including the slope between the two seats.
export function picnicMat(left:Vector3,right:Vector3,ground?:Ground){
  const center=left.clone().lerp(right,.5)
  center.z-=.084
  const cloth=new PlaneGeometry(1.24,1.31,32,32).rotateX(-Math.PI/2)
  const p=cloth.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    const y=ground?.(x+center.x,z+center.z)??center.y
    const ripple=.002*Math.sin(33*x+z*21)*Math.cos(18*z-9*x)
    p.setY(i,y-center.y+.011+ripple)
  }
  cloth.computeVertexNormals()
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=320
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#ffebd9'
  ctx.fillRect(0,0,512,320)
  for(const [span,other] of [[512,320],[320,512]]){
    for(let i=0;i<span;i+=64){
      ctx.fillStyle='#c6648036'
      ctx.fillRect(i+12,0,27,other)
      ctx.fillStyle='#98597a4a'
      ctx.fillRect(i+44,0,2,other)
    }
    ctx.transform(0,1,1,0,0,0)
  }
  ctx.lineWidth=8
  ctx.strokeStyle='#cf8690'
  ctx.strokeRect(4,4,504,312)
  ctx.lineWidth=2
  ctx.strokeStyle='#fff5db'
  ctx.setLineDash([6,4])
  ctx.strokeRect(5,5,502,310)
  for(const x of [147,365]){
    const contact=ctx.createRadialGradient(x,144,5,x,144,95)
    contact.addColorStop(0,'#542f50ab')
    contact.addColorStop(1,'#542f5000')
    ctx.fillStyle=contact
    ctx.fillRect(x-96,48,192,192)
  }
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  const mat=new Mesh(cloth,new MeshStandardMaterial({map,roughness:.96}))
  mat.name='Tree picnic blanket'
  mat.receiveShadow=true
  mat.position.copy(center)
  mat.visible=false
  return mat
}

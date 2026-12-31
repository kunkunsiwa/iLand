import { Float32BufferAttribute, Mesh, MeshStandardMaterial, RepeatWrapping, type Texture } from 'three'
import { texture } from './sculpt'

// Shared tile for both portrait stands and the centimetre-scale clothing.
// A low-contrast twill in the base color remains visible in exported GLBs.
let weave: Texture|undefined
function threads() {
  if(weave)return weave
  weave=texture(256,256,ctx=>{
    const data=ctx.createImageData(256,256)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++) {
      const i=(x+256*y)*4
      const over=((x>>2)+(y>>2))%4<2
      const u=over?x:y,v=over?y:x
      const grain=3*Math.sin(12.76*x+91.37*y)+2*Math.sin(3.4*x*y)
      const val=244+7*Math.sin((u+.2)*Math.PI/2)+2*Math.cos(v*Math.PI/4)+grain
      data.data[i]=data.data[i+1]=data.data[i+2]=val
      data.data[i+3]=255
    }
    ctx.putImageData(data,0,0)
  })
  weave.wrapS=weave.wrapT=RepeatWrapping
  return weave
}

export function clothSurface(mesh:Mesh,tileWidth:number) {
  const p=mesh.geometry.attributes.position,uv=new Float32Array(p.count*2)
  for(let i=0;i<p.count;i++) {
    uv[2*i]=(p.getX(i)+.36*p.getZ(i))/tileWidth
    uv[2*i+1]=(p.getY(i)+.086*p.getZ(i))/tileWidth
  }
  mesh.geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const mat=mesh.material as MeshStandardMaterial
  mat.map=threads()
  mat.roughness=.9
  mat.metalness=0
}

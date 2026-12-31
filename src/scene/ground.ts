import { Mesh, Object3D, Vector3 } from 'three'

export type Ground=(x:number,z:number)=>number|undefined

// Index upward-facing triangles once, in world units. The garden and meadow
// share this lookup during placement instead of raycasting the full GLB per blade.
export function groundSampler(island:Object3D):Ground {
  const cells=new Map<number,Vector3[][]>()
  const key=(x:number,z:number)=>x+z*4096
  island.updateWorldMatrix(true,true)
  island.traverse(mesh=>{
    if(!(mesh instanceof Mesh))return
    const {index,attributes}=mesh.geometry
    const vertices=Array.from({length:attributes.position.count},(_,i)=>
      new Vector3().fromBufferAttribute(attributes.position,i).applyMatrix4(mesh.matrixWorld))
    const at=(i:number)=>vertices[index?index.getX(i):i]
    for(let i=0;i<(index?.count??vertices.length);i+=3){
      const a=at(i),b=at(i+1),c=at(i+2)
      if(Math.max(a.y,b.y,c.y)<-.6)continue
      if((b.z-a.z)*(c.x-a.x)-(c.z-a.z)*(b.x-a.x)<=1e-9)continue
      const tri=[a,b,c]
      for(let x=Math.floor(Math.min(a.x,b.x,c.x)*4);x<=Math.floor(Math.max(a.x,b.x,c.x)*4);x++)
        for(let z=Math.floor(Math.min(a.z,b.z,c.z)*4);z<=Math.floor(Math.max(a.z,b.z,c.z)*4);z++){
          const k=key(x,z)
          if(!cells.has(k))cells.set(k,[])
          cells.get(k)!.push(tri)
        }
    }
  })
  return (x,z)=>{
    const tris=cells.get(key(Math.floor(4*x),Math.floor(4*z)))
    if(!tris)return
    let best=-Infinity
    for(const [a,b,c] of tris){
      const dx=x-a.x,dz=z-a.z,bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
      const det=bx*cz-bz*cx,u=(dx*cz-dz*cx)/det,v=(dz*bx-dx*bz)/det
      if(u>=0&&v>=0&&u+v<=1)best=Math.max(best,a.y+(b.y-a.y)*u+(c.y-a.y)*v)
    }
    return Number.isFinite(best)?best:undefined
  }
}

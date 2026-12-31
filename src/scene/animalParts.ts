import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  SphereGeometry, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type XYZ=[number,number,number]

// Deform a closed surface before batching it into the nearest moving part.
export function sculpt(part:ReturnType<typeof animalPart>,color:string,shape:(x:number,y:number,z:number)=>XYZ,detail=24){
  const geo=new SphereGeometry(1,detail,Math.round(detail*.67))
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,...shape(p.getX(i),p.getY(i),p.getZ(i)))
  geo.computeVertexNormals()
  part.paint(geo,color)
}

// Bake painted details into each articulated part, with one draw per joint.
export function animalPart(){
  const parts:BufferGeometry[]=[]
  function paint(geo:BufferGeometry,hex:string){
    const c=new Color(hex),rgb:number[]=[]
    for(let i=0;i<geo.attributes.position.count;i++)rgb.push(c.r,c.g,c.b)
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
    geo.deleteAttribute('uv')
    parts.push(geo)
  }
  function oval(color:string,center:XYZ,radii:XYZ,angles:XYZ=[0,0,0],detail=12){
    const geo=new SphereGeometry(1,detail,Math.max(6,Math.round(detail*.67)))
    geo.scale(...radii).rotateX(angles[0]).rotateY(angles[1]).rotateZ(angles[2]).translate(...center)
    paint(geo,color)
  }
  function line(color:string,radius:number,points:XYZ[]){
    paint(new TubeGeometry(new CatmullRomCurve3(points.map(p=>new Vector3(...p))),8,radius,5,false),color)
  }
  function finish(name:string,material=new MeshStandardMaterial({vertexColors:true,roughness:.89})){
    const mesh=new Mesh(mergeGeometries(parts),material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    for(const part of parts)part.dispose()
    return mesh
  }
  return {oval,line,paint,finish}
}

import {
  CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, TubeGeometry, Vector3,
  type Object3D,
} from 'three'
import type { XYZ } from '../../scene/animalParts'
import { fabric, type Part } from '../../scene/residentStyle'
import { clothSurface } from '../textile'
import { shadePortrait } from '../studio'

export const sky='#6895dc', lilac='#b58be5', denim='#383847', cream='#ece6df'
export const skin='#ffd1ba'
export const sideName=(s:number)=>s<0?'.R':'.L'

// All patterns share the same centimetre space until the last fitting.
// Pivots use the physical joint as their origin, including in exported GLBs.
export function pivot(name:string,at:XYZ,...children:Object3D[]) {
  const group=new Group()
  group.name=name
  group.position.set(...at)
  for(const child of children) {
    child.position.sub(group.position)
    group.add(child)
  }
  return group
}

export function sewn(p:Part,name:string,weave=0,roughness=.88) {
  const mat=fabric(roughness)
  mat.side=DoubleSide
  const m=p.finish(name,mat)
  if(weave)clothSurface(m,weave)
  const n=m.geometry.attributes.normal
  for(let i=0;i<n.count;i++) {
    if(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.9)continue
    const k=i?i-1:i+1
    n.setXYZ(i,n.getX(k),n.getY(k),n.getZ(k))
  }
  m.castShadow=m.receiveShadow=false
  return m
}

export function metal(p:Part,name:string) {
  const m=sewn(p,name,0,.39)
  const mat=m.material as MeshStandardMaterial
  mat.metalness=.21
  return m
}

export function seam(p:Part,color:string,r:number,path:XYZ[],loop=false) {
  const spline=new CatmullRomCurve3(path.map(point=>new Vector3(...point)),loop)
  p.paint(new TubeGeometry(spline,Math.max(10,path.length*2),r,6,loop),color)
}

export function fitBody(root:Group) {
  // Bake contact shadows separately so the portrait stays identical when detached.
  root.scale.setScalar(.061)
  root.position.y=-1.59
  shadePortrait(root,new Group())
  root.scale.setScalar(1)
  root.position.y=0
  const complexion=new Color(skin),mix=new Color()
  root.traverse(obj=>{
    obj.position.multiplyScalar(.01)
    if(!(obj instanceof Mesh))return
    const g=obj.geometry
    // Do not bake a dark crease into an articulating wrist or elbow.
    if(/^(Upper arm|Forearm|Palm|Leg)/.test(obj.name)){
      const {color,position}=g.attributes
      for(let i=0;i<color.count;i++) {
        const y=position.getY(i)
        const nearJoint=Math.abs(y-44.1)<2 || Math.abs(y-35.57)<2
        const weight=nearJoint?.79:obj.name.startsWith('Palm')?.24:.1
        mix.fromBufferAttribute(color,i).lerp(complexion,weight)
        color.setXYZ(i,mix.r,mix.g,mix.b)
      }
    }
    g.scale(.01,.01,.01)
    g.computeBoundingSphere()
    g.computeBoundingBox()
  })
  root.updateMatrixWorld(true)
}

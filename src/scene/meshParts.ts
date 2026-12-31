import { BoxGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { BufferGeometry, Material, Object3D } from 'three'

export function matte(color: string, emissive = '#000000', emissiveIntensity = 0) {
  return new MeshStandardMaterial({ color, roughness:.81, emissive, emissiveIntensity })
}

export function part(parent:Object3D, geometry:BufferGeometry, material:Material, x:number,y:number,z:number) {
  const mesh = new Mesh(geometry,material)
  mesh.position.set(x,y,z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function beam(parent:Object3D, a:Vector3,b:Vector3,r1:number,r2:number,material:Material) {
  const direction=b.clone().sub(a)
  const middle=a.clone().addScaledVector(direction,.5)
  const mesh=part(parent,new CylinderGeometry(r2,r1,direction.length(),8),material,middle.x,middle.y,middle.z)
  mesh.quaternion.setFromUnitVectors(new Vector3(0,1,0),direction.normalize())
  return mesh
}

export function box(parent:Object3D, m:Material,x:number,y:number,z:number,w:number,h:number,d:number) {
  return part(parent,new BoxGeometry(w,h,d),m,x,y,z)
}

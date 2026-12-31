import { InstancedMesh, Material, Mesh, Object3D, Texture } from 'three'

export function disposeTree(root: Object3D) {
  const geometries = new Set<Mesh['geometry']>()
  const materials = new Set<Material>()
  const textures = new Set<Texture>()
  const skeletons = new Set<import("three").Skeleton>()
  root.traverse((object) => {
    const mesh = object as Mesh
    if (mesh.geometry) geometries.add(mesh.geometry)
    if (mesh.material) {
      for (const material of [mesh.material].flat()) materials.add(material)
    }
    if (object instanceof InstancedMesh) object.dispose()
    if ('skeleton' in object) {
      const skinned = object as import('three').SkinnedMesh
      skeletons.add(skinned.skeleton)
    }
  })
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof Texture) textures.add(value)
    }
    material.dispose()
  }
  for (const skeleton of skeletons) skeleton.dispose()
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
  root.removeFromParent()
}

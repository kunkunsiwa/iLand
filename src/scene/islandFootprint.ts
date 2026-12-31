import { Matrix3, Matrix4, Mesh, Vector3 } from 'three'
import { bedLevel } from './channel'
import type { Object3D } from 'three'

export const sakuraScale = 1.14

// The basin and lotus stay in their original coordinates. Expansion grows
// gradually outside that footprint so the shore blends into the wider terrain.
const protectedX = [-2.85, 3.20] as const
const protectedZ = [-.56, 4.70] as const
const transition = 1.25
const sideGrowth=.95
const backGrowth=.63
const frontGrowth=1.78

function distanceOutside(value: number, [min, max]: readonly [number, number]) {
  return value < min ? value - min : Math.max(0, value - max)
}

function expand(value: number, offset: number, rate: number) {
  const t = Math.min(1, Math.abs(offset) / transition)
  return value + offset * rate * t * t * (3 - 2 * t)
}

function stretch(offset: number, rate: number) {
  const t = Math.min(1, Math.abs(offset) / transition)
  return 1 + rate * t * t * (9 - 8 * t)
}

export function widenIslandX(x: number) {
  return expand(x, distanceOutside(x, protectedX), sideGrowth)
}

export function widenIslandZ(z: number) {
  const offset = distanceOutside(z, protectedZ)
  return expand(z, offset, offset < 0 ? backGrowth : frontGrowth)
}

export function widenSculptedTerrain(root: Object3D) {
  root.updateWorldMatrix(true, true)
  const worldToLocal = new Matrix4()
  const normalToWorld = new Matrix3()
  const normalToLocal = new Matrix3()
  const point = new Vector3()
  const normal = new Vector3()

  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const { geometry, matrixWorld } = object
    const positions = geometry.getAttribute('position')
    const normals = geometry.getAttribute('normal')
    worldToLocal.copy(matrixWorld).invert()
    normalToWorld.getNormalMatrix(matrixWorld)
    normalToLocal.copy(normalToWorld).invert()

    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(matrixWorld)
      const xOffset = distanceOutside(point.x, protectedX)
      const zOffset = distanceOutside(point.z, protectedZ)
      if (xOffset === 0 && zOffset === 0 && (point.z<-.5||Math.abs(point.x)>3.2)) continue
      const zRate = zOffset < 0 ? backGrowth : frontGrowth
      if (normals) {
        normal.fromBufferAttribute(normals, index).applyMatrix3(normalToWorld)
        normal.x /= stretch(xOffset, sideGrowth)
        normal.z /= stretch(zOffset, zRate)
        normal.applyNormalMatrix(normalToLocal)
        normals.setXYZ(index, normal.x, normal.y, normal.z)
      }
      point.x = expand(point.x, xOffset, sideGrowth)
      point.z = expand(point.z, zOffset, zRate)
      point.y = bedLevel(point.x,point.y,point.z)
      point.applyMatrix4(worldToLocal)
      positions.setXYZ(index, point.x, point.y, point.z)
    }

    positions.needsUpdate = true
    if (normals) normals.needsUpdate = true
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
  })
}

import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, SphereGeometry,
} from 'three'
import { widenIslandX, widenIslandZ } from './islandFootprint'

export const islandOutline = [
  [-7.4,-1],[-6.6,-3.6],[-4.1,-5.5],[-1,-6.15],[2.7,-5.8],[5.55,-4.3],
  [7,-1.7],[6.8,1.25],[5.4,3.8],[3.2,5.15],[.25,5.65],[-2.7,5.05],
  [-5.6,3.6],[-7,1.55],
] as const

export function createIsland() {
  const group = new Group()
  const shapes = [
    { size: 1, y: 0, offset: 0, colors: ['#91bd79','#9fc982','#94bf7b'] },
    { size: 1.015, y: -.48, offset: 0, colors: ['#739e65','#83ad70','#8bb876'] },
    { size: .91, y: -1.12, offset: .18, colors: ['#b39891','#baa28f','#a68d9a'] },
    { size: .64, y: -2.65, offset: .35, colors: ['#927687','#a2838a','#8e7286'] },
    { size: .42, y: -3.8, offset: .05, colors: ['#7b6680','#846c83','#94778a'] },
    { size: .12, y: -5.15, offset: -.25, colors: ['#766380','#886d81'] },
  ]
  const rings = shapes.map(({ size, y, offset }, level) =>
    islandOutline.map(([x,z], i) => {
      const variation = level < 2 ? 1 : 1 + .16 * Math.sin(i * 3.12 + level * 4)
      return [widenIslandX(x * size * variation + offset), y + Math.sin(i * 2.43) * (level === 0 ? .04 : .12), widenIslandZ(z * size * variation)]
    }),
  )
  const positions: number[] = []
  const colors: number[] = []
  function face(a: number[], b: number[], c: number[], palette: string[], index: number) {
    positions.push(...a, ...b, ...c)
    const tint = new Color(palette[index % palette.length])
    for (let i = 0; i < 3; i++) colors.push(tint.r,tint.g,tint.b)
  }
  const count = islandOutline.length
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count
    face([0,.04,0], rings[0][next], rings[0][i], shapes[0].colors, i)
    for (let layer = 1; layer < rings.length; layer++) {
      face(rings[layer-1][i],rings[layer-1][next],rings[layer][i],shapes[layer].colors,i)
      face(rings[layer-1][next],rings[layer][next],rings[layer][i],shapes[layer].colors,i+1)
    }
    face([-.25,-5.5,0], rings[5][i], rings[5][next], shapes[5].colors, i)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const ground = new Mesh(geometry, new MeshStandardMaterial({ vertexColors:true, roughness:.94 }))
  ground.castShadow = ground.receiveShadow = true
  group.add(ground)
  // Foliage belongs to the placeholder island and leaves with it on GLB replacement.
  const leafGeometry=new SphereGeometry(1,8,6)
  const leafMaterial=new MeshStandardMaterial({color:'#ffffff',roughness:1})
  const leaves=new InstancedMesh(leafGeometry,leafMaterial,180)
  const dummy=new Object3D()
  const greens=['#6e9f70','#83b77c','#9bc386'].map(color=>new Color(color))
  let leafIndex=0
  for(const index of [0,1,3,4,6,10,12,13]) {
    const [x,z]=islandOutline[index]
    for(let j=0;j<18;j++) {
      const down=j/17
      const length=.75+(index%3)*.32
      const y=-.12-down*length
      const inset=1-Math.max(0,-y-.45)*.09
      dummy.position.set(widenIslandX(x*inset)+Math.sin(j*2.3+index)*.1,y,widenIslandZ(z*inset)+Math.cos(j*2.1)*.12)
      dummy.scale.set(.1+(1-down)*.06,.12,.075)
      dummy.rotation.set(.2,Math.sin(j+index)*2,-.5+Math.sin(j*2)*.6)
      dummy.updateMatrix()
      leaves.setMatrixAt(leafIndex,dummy.matrix)
      leaves.setColorAt(leafIndex++,greens[(j+index)%greens.length])
    }
  }
  leaves.count=leafIndex
  leaves.castShadow=leaves.receiveShadow=true
  group.add(leaves)
  const shrubMaterial=new MeshStandardMaterial({color:'#86b785',roughness:1})
  for(const [x,z,size] of [[-5.7,-1.8,.6],[-5.4,2.4,.45],[-2.4,-4.8,.65],[5.5,-1.4,.5],[1.9,-4.9,.45]]) {
    for(let i=0;i<3;i++) {
      const shrub=new Mesh(leafGeometry,shrubMaterial)
      shrub.position.set(widenIslandX(x)+(i-1)*size*.6,size*.25,widenIslandZ(z)+Math.sin(i*2)*size*.25)
      shrub.scale.set(size*.65,size*(.36+i%2*.15),size*.65)
      shrub.castShadow=shrub.receiveShadow=true
      group.add(shrub)
    }
  }
  return group
}

// Run from the project root with node tools/check-ceiba.mjs.
import assert from 'node:assert/strict'
import { Group, Raycaster, Vector3 } from 'three'
import { createServer } from 'vite'

const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
try {
  const { createCeiba }=await vite.ssrLoadModule('/src/scene/ceiba.ts')
  const { attachSeatRopes }=await vite.ssrLoadModule('/src/scene/props.ts')
  const { layout,sculptedIsland }=await vite.ssrLoadModule('/src/scene/layout.ts')
  const { disposeTree }=await vite.ssrLoadModule('/src/scene/resources.ts')
  const treeSpec=layout.find(spec=>spec.id==='sakura')
  const swingSpec=layout.find(spec=>spec.id==='swing')
  for(const sculpted of [true,false]){
    const tree=createCeiba()
    const seat=new Group()
    seat.position.fromArray(sculpted?sculptedIsland.positions.swing:swingSpec.position)
    seat.rotation.set(...swingSpec.rotation)
    tree.object.position.fromArray(sculpted?sculptedIsland.positions.sakura:treeSpec.position)
    tree.object.scale.setScalar(treeSpec.scale)
    const swing=attachSeatRopes(seat,tree.object,true)
    const ropes=seat.getObjectByName('ropes from seat to branch')
    const knots=ropes.children.filter(item=>item.geometry.type==='SphereGeometry')
    assert.equal(knots.length,2)
    const initial=knots.map(k=>k.getWorldPosition(new Vector3()))
    const limb=tree.object.getObjectByName('sakura-swing-limb')
    const down=new Vector3(0,-1,0)
    for(const top of initial){
      const ray=new Raycaster(top.clone().addScaledVector(down,-1),down)
      const hit=ray.intersectObject(limb)[0]
      assert(hit&&hit.point.distanceTo(top)<.015)
    }
    for(let t=0;t<=12;t+=.1){
      tree.update(.1,t,'')
      swing(t,false,1)
      knots.forEach((k,i)=>assert(k.getWorldPosition(new Vector3()).distanceTo(initial[i])<1e-5))
    }
    const near=tree.object.getObjectByName('silk floss blossoms with stamens')
    const far=tree.object.getObjectByName('silk floss blossoms')
    assert.equal(near.count,far.count)
    assert(far.geometry.index.count<near.geometry.index.count)
    assert(near.instanceMatrix.array.every(Number.isFinite))
    console.log({sculpted,flowers:near.count,knots:knots.length,stable:true})
    disposeTree(seat)
    disposeTree(tree.object)
  }
} finally {
  await vite.close()
}

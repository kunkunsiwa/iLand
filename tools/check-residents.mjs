// Run from the project root. Optional arguments are the two files saved
// from the character viewer, in boy / girl order.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, Matrix4, Vector3 } from 'three'

// Node has no browser texture decoder. Validate the image buffer views and
// load only geometry, skeleton, morph targets and clips for this check.
async function inspect(path,girl,exported){
  const bytes=readFileSync(path)
  assert.equal(bytes.readUInt32LE(0),0x46546c67)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const end=20+bytes.readUInt32LE(12)
  const d=JSON.parse(bytes.subarray(20,end)),bin=bytes.subarray(end+8)
  assert.equal(d.meshes.length,1)
  assert.equal(d.skins.length,1)
  assert.equal(d.skins[0].joints.length,17)
  assert(d.images.length>=1)
  for(const {bufferView} of d.images){
    const v=d.bufferViews[bufferView]
    assert(v.byteLength>500&&v.byteLength+(v.byteOffset??0)<=bin.length)
  }
  for(const m of d.meshes)for(const p of m.primitives)delete p.material
  delete d.images;delete d.textures;delete d.materials
  const str=Buffer.from(JSON.stringify(d))
  const json=Buffer.concat([str,Buffer.alloc((-str.length)&3,32)])
  const header=bytes.subarray(0,20)
  header.writeUInt32LE(json.length,12)
  header.writeUInt32LE(28+json.length+bin.length,8)
  const packed=Buffer.concat([header,json,bytes.subarray(end,end+8),bin])
  const {scene,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(Uint8Array.from(packed).buffer,'')
  const skin=scene.getObjectByProperty('isSkinnedMesh',true)
  assert(skin?.skeleton)
  const {position,skinIndex,skinWeight}=skin.geometry.attributes
  assert(position.count>20000)
  assert.equal(skinIndex.count,position.count)
  assert.equal(skinWeight.count,position.count)
  for(let i=0;i<position.count;i++){
    let total=0
    for(let c=0;c<4;c++){
      const j=skinIndex.getComponent(i,c),w=skinWeight.getComponent(i,c)
      assert(Number.isInteger(j)&&j>=0&&j<17)
      assert(w>=0&&w<=1)
      total+=w
    }
    assert(Math.abs(total-1)<.0001)
  }
  for(const key of girl?['Smile','Blink','Seat','Grass','StepL','StepR','Drape']:['Smile','Blink','SleeveL','SleeveR']){
    assert(key in skin.morphTargetDictionary,key)
  }
  scene.updateMatrixWorld(true)
  const identity=new Matrix4(),bind=new Matrix4()
  skin.skeleton.bones.forEach((bone,i)=>{
    bind.multiplyMatrices(bone.matrixWorld,skin.skeleton.boneInverses[i])
    assert(bind.elements.every((n,j)=>Math.abs(n-identity.elements[j])<.0001),'bind pose '+bone.name)
  })
  let bottom=Infinity,top=-Infinity
  for(let i=0;i<position.count;i++){
    bottom=Math.min(bottom,position.getY(i));top=Math.max(top,position.getY(i))
  }
  const height=top-bottom
  assert(Math.abs(height-(girl?1:1.1))<.003)
  if(girl&&!exported){
    const ankles=skin.skeleton.bones.filter(b=>b.name.startsWith('Ankle'))
    assert.equal(ankles.length,2)
    const [a,b]=ankles.map(bone=>bone.getWorldPosition(new Vector3()))
    const spacing=a.distanceTo(b)
    assert(spacing>.09&&spacing<.11,'girl ankle spacing')
    let gap=Infinity
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      if(y<.07)gap=Math.min(gap,Math.abs(x)*2)
      // The spare ribbon previously protruded beyond the side of the hair.
      assert(!(y>.735&&y<.94&&x>.13&&z<-.122),'extra bow fragment')
    }
    assert(gap>.012&&gap<.06,'shoe clearance')
    console.log('Standing ankle spacing',spacing.toFixed(3),'m, shoe clearance at least',gap.toFixed(3),'m')
  }
  if(exported){
    assert.deepEqual(animations.map(a=>a.name),['look','hold','hug'])
    const mixer=new AnimationMixer(scene)
    for(const clip of animations){
      assert(clip.validate())
      const action=mixer.clipAction(clip).play()
      mixer.setTime(2.42)
      scene.updateMatrixWorld(true)
      assert(skin.skeleton.bones.some(b=>Math.abs(b.quaternion.w)<.995))
      assert(skin.morphTargetInfluences.some(x=>x>.01))
      const p=new Vector3()
      for(let i=0;i<position.count;i+=13){
        skin.getVertexPosition(i,p)
        assert(Number.isFinite(p.length())&&p.length()<1.5)
      }
      action.stop()
    }
  }
  console.log(path,position.count,'vertices, 17 joints,',animations.length,'clips OK')
  return scene
}
await inspect('public/models/boy-rig.glb',false,false)
await inspect('public/models/girl-rig.glb',true,false)
const boy=await inspect('public/models/boy-mobile.glb',false,false)
const girl=await inspect('public/models/girl-mobile.glb',true,false)
const { checkMotion }=await import('./check-motion.mjs')
await checkMotion([boy,girl])
for(const [i,path] of process.argv.slice(2).entries())await inspect(path,i===1,true)

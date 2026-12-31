import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { createServer } from 'vite'

// Load the runtime modules directly, without opening a port, browser or GPU.
export async function checkMotion(scenes){
  const server=await createServer({configFile:false,logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const {attachResident}=await server.ssrLoadModule('/src/portrait/residentRig.ts')
    const {palmOffset,pose}=await server.ssrLoadModule('/src/portrait/duet.ts')
    const {sharedSteps}=await server.ssrLoadModule('/src/scene/sharedMoments.ts')
    const {walkingMotion}=await server.ssrLoadModule('/src/scene/gait.ts')
    const {mobileQuality}=await server.ssrLoadModule('/src/scene/mobileQuality.ts')
    const actors=scenes.map((scene,i)=>attachResident(scene,i===1))
    const group=new Group()
    const gait=actors.map(walkingMotion)
    const clasp=sharedSteps(actors)
    const palms=()=>actors.map((a,i)=>{
      const arm=a.limbs[1-i]
      return arm.wrist.localToWorld(palmOffset(a,arm,new Vector3()))
    })
    const feet=()=>actors.map(a=>a.limbs.map(l=>l.ankle.getWorldPosition(new Vector3()).setY(0)))
    for(const [i,a] of actors.entries()){
      group.add(a.root)
      a.root.position.set(i?.248:-.248,0,0)
    }
    let previous,drift=0,gap=0
    for(let n=0;n<=180;n++){
      const t=n/30,d=t*.79
      for(const [i,a] of actors.entries()){
        a.reset()
        a.root.position.y=i*.065*Math.sin(t*2)
        a.root.position.z=d
        gait[i].walk(d,.79)
      }
      clasp(1,t,true)
      for(const m of gait)m.finish(1/30,false)
      const [left,right]=palms()
      gap=Math.max(gap,left.distanceTo(right))
      const points=feet()
      if(previous)points.forEach((row,i)=>{
        drift+=Math.min(...row.map((pt,j)=>pt.distanceTo(previous[i][j])))
      })
      previous=points
    }
    assert(gap<.016,'walking palm gap '+gap)
    assert(drift/360<.005,'average contact drift '+drift/360)
    actors.forEach((a,i)=>{a.reset();gait[i].finish(.25,false)})
    for(const a of actors)assert(a.pelvis.position.equals(a.home))
    for(const gesture of ['look','hold','hug']){
      for(let n=0;n<=128;n++){
        pose(actors,group,gesture,n*.05,n*.05)
        for(const a of actors){
          assert(a.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
          assert(a.surface.morphTargetInfluences.every(v=>v>=0&&v<=1))
        }
      }
    }
    const quality=mobileQuality()
    const run=(frames,fps)=>{for(let i=0;i<frames;i++)quality.sample(1/fps)}
    run(10,15)
    assert.equal(quality.tier,0)
    run(120,20)
    assert.equal(quality.tier,2)
    quality.sample(2)
    run(300,60)
    assert.equal(quality.tier,2)
    run(650,60)
    assert.equal(quality.tier,0)
    console.log('Motion, contact on slopes and quality recovery OK')
  }finally{await server.close()}
}

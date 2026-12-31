import { AnimationClip, Mesh, NumberKeyframeTrack, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { cycleSeconds, gestures, pose, type Duet } from './duet'

export async function exportDuet(pair:Duet) {
  const exporter=new GLTFExporter()
  for(const actor of pair.actors) {
    const expressions:Mesh[]=actor.surface?[actor.surface]:[]
    actor.head.traverse(node=>{if(node instanceof Mesh&&node.morphTargetInfluences)expressions.push(node)})
    const clips=gestures.map(action=>{
      const frames=160
      const times=Array.from({length:frames+1},(_,i)=>cycleSeconds*i/frames)
      const shifts:number[]=[]
      const rotations=actor.bones.map(()=>[] as number[]),face=expressions.map(()=>[] as number[])
      for(const t of times) {
        pose(pair.actors,pair.root,action,t,t%cycleSeconds)
        shifts.push(...actor.pelvis.position.toArray())
        actor.bones.forEach((b,j)=>rotations[j].push(...b.quaternion.toArray()))
        expressions.forEach((m,j)=>face[j].push(...m.morphTargetInfluences!))
      }
      return new AnimationClip(action,cycleSeconds,[
        new VectorKeyframeTrack(actor.pelvis.uuid+'.position',times,shifts),
        ...actor.bones.map((b,i)=>new QuaternionKeyframeTrack(b.uuid+'.quaternion',times,rotations[i])),
        ...expressions.map((m,i)=>new NumberKeyframeTrack(m.uuid+'.morphTargetInfluences',times,face[i])),
      ]).optimize()
    })
    actor.reset()
    const offset=actor.root.position.clone()
    actor.root.position.set(0,0,0)
    pair.root.updateMatrixWorld(true)
    const data=await exporter.parseAsync(actor.root,{binary:true,animations:clips})
    actor.root.position.copy(offset)
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data as ArrayBuffer],{type:'model/gltf-binary'}))
    a.download=actor.root.name+'-rig.glb'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
}

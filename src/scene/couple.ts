import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SkinnedMesh, Sphere, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dailyLife } from './dailyLife'
import type { Home } from './lifeRoutes'
import { createDuet } from '../portrait/duet'
import { rigChibi } from '../portrait/rig'
import { residentRig } from '../portrait/residentRig'
import { forIsland } from '../portrait/sculpt'
import type { Ground } from './ground'
import { disposeTree } from './resources'

function build(girl:boolean){
  const actor=forIsland(()=>rigChibi(girl))
  const hair=actor.head.getObjectByName(girl?'Black silk':'Espresso waves')
  // Batch only the rigid locks. Long strands remain part of the skin.
  if(hair){
    const locks=hair.children.filter((o):o is Mesh=>o instanceof Mesh)
    if(locks.length>1&&locks.every(m=>m.material===locks[0].material)){
      const joined=mergeGeometries(locks.map(m=>m.geometry))
      const batch=new Mesh(joined,locks[0].material)
      for(const m of locks){m.removeFromParent();m.geometry.dispose()}
      hair.add(batch)
    }
  }
  actor.head.traverse(m=>{if(m instanceof Mesh)m.castShadow=m.receiveShadow=false})
  // A single conservative envelope also covers the raised hands. Rest-pose
  // bounds could hide a waving arm or make it impossible to tap.
  actor.root.traverse(m=>{
    if(m instanceof SkinnedMesh){
      m.boundingSphere=new Sphere(new Vector3(0,.52,0),.72)
      m.frustumCulled=true
    }
  })
  return actor
}

function footShadows(group:Group){
  const pad=document.createElement('canvas')
  pad.width=pad.height=64
  const c=pad.getContext('2d')!
  const g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#372437a8');g.addColorStop(1,'#37243700')
  c.fillStyle=g
  c.fillRect(0,0,64,64)
  const plane=new PlaneGeometry(.47,.30).rotateX(-Math.PI*.5)
  const shadow=new Mesh(plane,new MeshBasicMaterial({
    transparent:true,map:new CanvasTexture(pad),depthWrite:false,
  }))
  group.add(shadow)
  return shadow
}

export async function islandCouple(ground:Ground|undefined,stopped:()=>boolean,home:Home,compact=false) {
  const [boy,girl]=await Promise.all([residentRig(false,build,compact),residentRig(true,build,compact)])
  if(stopped()){disposeTree(boy.root);disposeTree(girl.root);return}
  const pair=createDuet([boy,girl])
  const life=dailyLife(pair,home,ground)
  const shadows=life.actors.map(()=>footShadows(life.root))
  const animate=life.update
  life.update=(dt,still)=>{
    animate(dt,still)
    life.actors.forEach((actor,i)=>{
      const shadow=shadows[i]
      shadow.visible=life.individuals?.[i].grounded??(life.walking||life.amount<.27||
        (life.activity==='push'?!actor.girl:!['swing','meal','sofa','rest'].includes(life.activity)))
      shadow.position.copy(actor.root.position)
      shadow.position.x+=actor.pelvis.position.x
      shadow.position.z+=actor.pelvis.position.z
      shadow.position.y+=.012
    })
  }
  return life
}

import { Group, Mesh } from 'three'
import { makeFace } from './face'
import { makeHair } from './hair'
import { makeBow } from './ribbon'
import { clamp, oval, patch, pigment, section, sides, tau } from './sculpt'

export function makePortrait() {
  const head=new Group()
  head.name='iLand — Lilac'
  head.add(makeFace(),makeHair(),makeBow())
  const morphs:Mesh[]=[]
  head.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    const fine=/Lash|Upper eyelid|Brow|Eye |Lid fold|Smile/.test(obj.name)
    obj.castShadow=!fine
    obj.receiveShadow=!fine
    if(obj.morphTargetInfluences)morphs.push(obj)
  })
  return {head,smile:(value:number)=>{
    for(const m of morphs)m.morphTargetInfluences![0]=value
  }}
}

// A separate stand for the camera study. It is never exported with the head.
export function presentationStand() {
  const g=new Group()
  g.name='Display only'
  const skin=pigment('#ffcfb5'),lilac=pigment('#b994e1')
  const profile=[[0,.852,.418],[.225,.811,.409],[.36,.756,.396],[.53,.311,.285],[.67,.209,.209],[1,.226,.225]]
  patch(g,'Neck',skin,80,52,(u,t,c)=>{
    const a=tau*u,y=-.979+1.28*t
    c.setScalar(.98-.2*clamp((t-.53)*3))
    return [Math.sin(a)*section(profile,t,1),y,.013+Math.cos(a)*section(profile,t,2)]
  },{wrap:true})
  patch(g,'Lilac display collar',lilac,120,32,(u,t,c)=>{
    const a=tau*u,r=.887-.061*t+.014*Math.cos(21*a)
    const h=.356+.208*clamp((Math.abs(Math.sin(a))-.484)*12)-.084*Math.abs(Math.sin(a))**4
    return [r*Math.sin(a),-1.017+h*t,.004+.477*Math.cos(a)]
  },{wrap:true})
  for(const s of sides)oval(g,'Sleeve cap','#be96ec',[s*.741,-.826,.006],[.314,.409,.409],s*.34)
  patch(g,'Display base',pigment('#dcbaeb'),80,8,(u,t)=>[.984*Math.sin(u*tau),-1.131+.123*t,.503*Math.cos(u*tau)],{wrap:true})
  g.traverse(o=>{if(o instanceof Mesh)o.receiveShadow=true})
  g.position.y=.137
  return g
}

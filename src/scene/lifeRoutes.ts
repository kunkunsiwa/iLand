import { MathUtils, Vector3, type Object3D } from 'three'
import { swingPath } from './layout'
import type { Ground } from './ground'

export const places=['feed','stroll','hold','push','pat','hug','swing','meal','sofa','rest','stars'] as const
export type Place=typeof places[number]
export type Stop=Place|'flowers'
export type Routine=Place|'auto'
export interface Home {
  house:Object3D
  table:Object3D
  swing:Object3D
  seatLoaded:()=>boolean
  blossoms?:readonly Vector3[]
  feed?:(point:Vector3,from?:Vector3)=>void
  push:()=>void
}

export function world(o:Object3D,x:number,y:number,z:number){
  return o.localToWorld(new Vector3(x,y,z))
}

// Paths share their actual junction objects. Returning from a room or chair
// follows the entry path backwards only as far as the next common junction.
export function makePaths(home:Home,ground:Ground|undefined,side:number){
  const {house,table,swing}=home
  function land(x:number,z:number){
    return new Vector3(x,(ground?.(x,z)??.034)+.004,z)
  }
  function step(o:Object3D,x:number,z:number){
    const p=world(o,x,0,z)
    return land(p.x,p.z)
  }
  function room(x:number,z:number,h=.356){return world(house,x,h,z)}
  const hub=ground?land(3.45+side*.255,-1.12):land(1.17+side*.25,-.7)
  const shore=ground?land(3.55+side*.248,.19):land(.07+side*.248,.93)
  const bank=ground?land(3.28+.12*side,1.33+.255*side):land(2.16+.14*side,1.48+.255*side)
  const porch=step(house,side*.256,2.99)
  const inside=[hub,porch,room(side*.256,2.55,.141),room(side*.256,2.20,.25),
    room(side*.256,1.93),room(side*.256,1.21),room(.08+side*.256,.87,.388)]
  const west=ground?swingPath.map(([x,z],i)=>land(x+side*(i>6&&i<11?.12:0),z+side*.265)):
    [land(.12,-.85+side*.25),land(-2.1,-.66+side*.25),land(-3.82,.56+side*.25)]
  const staging=step(swing,side*.248,1.02)
  const sofa=room(.76+side*.216,.45,.39)
  const bed=room(-1.19+side*.22,.685)
  const toTable=ground?[step(table,side*.27,-1.90),step(table,side*.78,-1.21)]:[]
  const grove=[hub,porch,...west.slice(0,-3)]
  const underTree=ground?[...grove,land(-4.53+side*.248,.764)]:[hub,shore]
  const swingPathEnd=[hub,porch,...west.slice(0,-2)]
  // Split at the side of the basket so nobody walks through the ropes.
  const separate=side<0
    ? [step(swing,1.37,.37),step(swing,1.23,-.40),step(swing,.957,-.55)]
    : [step(swing,.91,1.18),step(swing,.48,1.05),step(swing,.045,.99)]
  const promenade=ground?[[3.97,.84],[4.22,1.55],[4.29,2.38],[4.34,3.38],
    [4.28,4.07],[4.09,4.68],[3.72,5.23]]:[[.19,1.48],[.38,2.05]]
  const paths:Record<Stop,Vector3[]>={
    feed:[hub,shore,bank],hug:underTree,hold:[hub,shore],
    pat:ground?[...grove,land(-4.472+side*.223,.652-side*.119)]:underTree,
    stroll:[hub,shore,...promenade.map(([x,z])=>land(x+side*.248,z))],
    stars:ground?[...grove,land(-4.96+side*.246,1.45)]:[hub,land(-2.4+side*.246,1.32)],
    flowers:ground?[...grove,land(-4.52+side*.26,1.16),land(-4.81+side*.26,2.04),
      side<0?land(-5.184,2.687):land(-4.847,3.00)]:
      [hub,side<0?land(-2.48,1.43):land(-2.14,1.74)],
    swing:[...swingPathEnd,step(swing,.67+side*.229,1.34),staging],
    push:[...swingPathEnd,...separate],
    meal:[hub,...toTable,step(table,side*1.125,-.70)],
    sofa:[...inside,sofa],
    rest:[...inside,room(-.54+side*.23,.79,.38),bed],
  }
  function height(v:Vector3){
    const p=house.worldToLocal(v.clone())
    if(Math.abs(p.x)<1.47&&p.z<2.74&&p.z>-1.42){
      const h=.139*MathUtils.smoothstep(2.73-p.z,0,.17)+.106*MathUtils.smoothstep(2.42-p.z,0,.17)
        +.11*MathUtils.smoothstep(2.08-p.z,0,.17)
      const rug=Math.abs(p.x-.25)<.64&&Math.abs(p.z-.56)<.42
      return Math.max(ground?.(v.x,v.z)??.02,room(p.x,p.z,h+(rug?.034:0)).y)+.003
    }
    return (ground?.(v.x,v.z)??.034)+.004
  }
  const route=(from:Stop,to:Stop)=>{
    const a=paths[from],b=paths[to]
    // Step straight back from the flowers to the clearing. Going all the way
    // back to the fork first would cross the partner already waiting there.
    if(ground&&from==='flowers'&&(to==='pat'||to==='hug'))return [a.at(-2)!,a.at(-3)!,b.at(-1)!]
    if(ground&&to==='flowers'&&(from==='pat'||from==='hug'))return b.slice(-3)
    let n=0
    while(n<a.length&&n<b.length&&a[n]===b[n])n++
    if(n===a.length&&n===b.length)return []
    return [...a.slice(n-1,-1).reverse(),...b.slice(n)]
  }
  // Keep the unfinished segment on a change of mind. Drop out-and-back
  // branches, including detours added by several quick user selections.
  function redirect(path:Vector3[],from:Stop,to:Stop){
    for(const p of route(from,to)){
      if(path.length>1&&path[path.length-2]===p)path.pop()
      else path.push(p)
    }
  }
  return {paths,route,height,redirect}
}

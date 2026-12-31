import { MathUtils } from 'three'

export const spillStart=3.95
export const spillEnd=9.81
export const pondCenter=[.18,-.079,2.19] as const
export function channel(z:number) {
  const progress=MathUtils.clamp((z-spillStart)/(spillEnd-spillStart),0,1)
  return {
    x:1.43-.31*(1-progress)+.095*Math.sin(progress*Math.PI),
    y:-.026-.038*progress-.097*progress**5,
    halfWidth:.53+.34*progress+.075*Math.sin(progress*8),
  }
}

// Lower the submerged bed only. Above-water banks and the lotus anchors stay fixed.
export function bedLevel(x:number,y:number,z:number){
  if(y<-.72||y>.42)return y
  const [cx,,cz]=pondCenter
  const d=Math.hypot((x-cx)/2.54,(z-cz)/2.32)
  let level=y-.28*(1-MathUtils.smoothstep(d,.50,.96))*(1-MathUtils.smoothstep(y,-.04,.02))
  if(z>spillStart-.3&&z<spillEnd+.25){
    const c=channel(z)
    const edge=Math.abs(x-c.x)-c.halfWidth
    const w=(1-MathUtils.smoothstep(edge,-.11,.18))*MathUtils.smoothstep(z,spillStart-.3,spillStart+.16)
    level=MathUtils.lerp(level,Math.min(level,c.y-.098),w)
  }
  return level
}

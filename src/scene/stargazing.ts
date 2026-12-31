import { MathUtils, Vector3 } from 'three'
import type { Actor } from '../portrait/rig'
import { restHand } from './reunions'
import type { Ground } from './ground'
import { world } from './lifeRoutes'

const {smoothstep:ease}=MathUtils

// Keep the heads clear of the slope underneath the blanket. The two
// positions are fixed by the same path endpoints used to sit down.
export function incline(ground:Ground|undefined,seat:Vector3){
  if(!ground)return 0
  const behind=ground(seat.x,seat.z-.47)??seat.y
  return MathUtils.clamp((behind-seat.y)*2,-.095,.28)
}

export function underStars(actors:Actor[]){
  const middle=new Vector3()
  return (age:number,amount:number)=>{
    if(amount<=0)return
    const [boy,girl]=actors
    const point=ease(age,8.2,9.55)*(1-ease(age,11.5,12.91))
    middle.lerpVectors(boy.root.position,girl.root.position,.5)
    middle.z-=.009
    middle.y=Math.max(boy.root.position.y,girl.root.position.y)+.103
    for(const [i,a] of actors.entries()){
      const side=i?1:-1
      const glance=ease(age-i*.51,13,14.18)*(1-ease(age-i*.51,16.13,17.43))
      const star=ease(age-(i?0:.72),8.32,9.75)*(1-ease(age,11.72,13.1))
      a.skull.rotation.y+=(-side*.64*glance+.39*star)*amount
      a.skull.rotation.x+=(-.105+.044*Math.sin(age*.78))*amount
      a.neck.rotation.y-=side*.12*glance*amount
      const palm=middle.clone()
      palm.x+=side*.009
      restHand(a,1-i,palm,amount,true)
      const hand=world(a.root,side*.261,.078,-.002)
      if(i)hand.lerp(world(a.root,.194,.393,-.194),point)
      restHand(a,i,hand,amount,true)
      a.expression(.31+.28*glance+.12*star,1-ease(Math.abs((age+i*.88)%5.77-3.64),.035,.146))
    }
  }
}

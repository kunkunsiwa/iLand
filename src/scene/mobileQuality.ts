// Average frame time over whole windows, not single expensive asset uploads.
// Require sustained headroom before raising the resolution again.
export function mobileQuality(){
  let tier=0,elapsed=0,frames=0,headroom=0
  function reset(){
    elapsed=frames=headroom=0
  }
  function sample(dt:number){
    if(dt<=0||dt>.45){reset();return false}
    elapsed+=dt
    frames++
    if(elapsed<2.4)return false
    const average=elapsed/frames
    elapsed=frames=0
    if(average>1/26&&tier<2){
      tier++
      headroom=0
      return true
    }
    headroom=average<1/43?headroom+1:0
    if(tier&&headroom>=3){
      tier--
      headroom=0
      return true
    }
    return false
  }
  return {reset,sample,get tier(){return tier},get scale(){return [1.3,1.09,.92][tier]}}
}

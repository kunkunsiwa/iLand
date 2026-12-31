import { DoubleSide, Group, MathUtils, PlaneGeometry, Mesh, MeshStandardMaterial, Quaternion, SkinnedMesh, SphereGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Actor } from '../portrait/rig'
import { naturalBlink, palmOffset, reach } from '../portrait/duet'
import { walkingMotion } from './gait'
import { world, type Home, type Place } from './lifeRoutes'
import { beam, matte, part } from './meshParts'

const smooth=MathUtils.smoothstep
const right=new Vector3(1,0,0),up=new Vector3(0,1,0)
export const yaw=(angle:number)=>new Quaternion().setFromAxisAngle(up,angle)
const lean=(angle:number)=>new Quaternion().setFromAxisAngle(right,angle)
const halfTurn=Math.PI*.5
export function direction(at:Place,side:number,home:Home){
  switch(at){
    case 'feed':return yaw(-1.14-side*.23)
    case 'meal':return home.table.getWorldQuaternion(new Quaternion()).multiply(yaw(-side*1.52))
    case 'swing':return home.swing.getWorldQuaternion(new Quaternion())
    case 'push':return side<0?yaw(-.55):home.swing.getWorldQuaternion(new Quaternion())
    case 'sofa':return home.house.getWorldQuaternion(new Quaternion()).multiply(yaw(-.23))
    case 'rest':return home.house.getWorldQuaternion(new Quaternion())
    default:return yaw(0)
  }
}

function lapShape(actor:Actor){
  if(actor.girl&&actor.shape){
    const shape=actor.shape
    return (weight:number,pose:'seat'|'grass'|'bow'='seat')=>{
      shape('Seat',pose==='seat'?weight:0)
      shape('Grass',pose==='grass'?weight:0)
      shape('StepR',pose==='bow'?weight:0)
      shape('StepL',pose==='bow'?weight:0)
    }
  }
  const skirt=actor.root.getObjectByName('Pleated skirt')
  if(!(skirt instanceof SkinnedMesh))return
  const g=skirt.geometry,original=g.attributes.position,result=original.clone(),grass=original.clone(),bow=original.clone()
  // Bend the front over both thighs and gather the back on top of the cushion.
  for(let i=0;i<result.count;i++){
    const x=original.getX(i),y=original.getY(i),z=original.getZ(i)
    const k=smooth(.40-y,0,.183)
    const front=smooth(z,-.065,.085)
    const fold=.306+.095*front+.006*Math.cos(24*x)
    result.setXYZ(i,x*(1+.056*k),y+(fold-y)*smooth(.393-y,0,.097)-.064*smooth(k,.85,1),
      z*(1-.52*k)+k*(.022+.148*front))
    // Keep the hem over the knees when the lower legs extend along the ground.
    const hem=smooth(k,.76,1)
    grass.setXYZ(i,result.getX(i),result.getY(i)+front*k*(.049-.022*hem),result.getZ(i)+front*k*.022)
    bow.setXYZ(i,x,y+front*hem*.008,z+front*smooth(k,.14,.9)*.074)
  }
  g.morphAttributes.position=[result,grass,bow]
  skirt.updateMorphTargets()
  return (v:number,pose:'seat'|'grass'|'bow'='seat')=>{
    const weights=skirt.morphTargetInfluences!
    weights[0]=pose==='seat'?v:0
    weights[1]=pose==='grass'?v:0
    weights[2]=pose==='bow'?v:0
  }
}

function spoon(parent:Group){
  const root=new Group()
  parent.add(root)
  const silver=new MeshStandardMaterial({color:'#efd6b1',roughness:.32,metalness:.39})
  beam(root,new Vector3(0,0,-.04),new Vector3(0,0,.165),.007,.0045,silver)
  part(root,new SphereGeometry(1,12,7),silver,0,0,.183).scale.set(.023,.007,.036)
  const bite=part(root,new SphereGeometry(.019,10,8),matte('#ed9f44'),0,.013,.182)
  return {root,bite}
}

export function lifeProps(root:Group,home:Home){
  const quilt=new Group()
  const peach=matte('#de9d9b'),ivory=matte('#fce0c6')
  for(const s of [-1,1]){
    const pad=new Mesh(new RoundedBoxGeometry(.51,.119,.465,4,.057),peach)
    pad.position.set(s*1.138,.696,.035)
    home.table.add(pad)
  }
  // The cover follows the two sleepers and turns down over the sides of the bed.
  function blanket(depth:number,z:number,y:number,material:MeshStandardMaterial){
    material.side=DoubleSide
    const shape=new PlaneGeometry(1.173,depth,68,44).rotateX(-Math.PI*.5)
    const single=shape.clone()
    const p=shape.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),along=z+p.getZ(i),edge=Math.abs(x)
      const arch=.071*Math.exp(-Math.pow((edge-.216)/.155,2))
      const drop=.161*smooth(edge,.404,.585)+.168*smooth(along,.205,.395)
      const seam=.0045*Math.cos(57*x)*Math.cos(along*46)
      const fold=.038*(1-smooth(along,-.36,-.19))
      p.setY(i,p.getY(i)+.052+arch-drop+seam+fold)
      single.attributes.position.setY(i,p.getY(i)-arch+.099*Math.exp(-Math.pow(x/.37,2)))
    }
    shape.computeVertexNormals()
    single.computeVertexNormals()
    shape.morphAttributes.position=[single.attributes.position]
    shape.morphAttributes.normal=[single.attributes.normal]
    return part(quilt,shape,material,0,y,z)
  }
  const covers=[blanket(.795,0,0,peach),blanket(.093,-.354,.011,ivory)]
  quilt.position.set(-1.19,.977,0)
  home.house.add(quilt)
  quilt.visible=false
  const spoons=[spoon(root),spoon(root)]
  function cover(k:number,side=0){
    quilt.visible=k>.71
    if(!quilt.visible)return
    for(const mesh of covers)mesh.morphTargetInfluences![0]=side?1:0
    quilt.scale.x=side?.54:1
    quilt.position.x=-1.19+side*.218
    quilt.scale.z=Math.max(.01,smooth(k,.71,.99))
    quilt.position.z=.348-.398*quilt.scale.z
  }
  return {cover,spoons}
}

export function bodyMotion(a:Actor,home:Home,utensil:ReturnType<typeof spoon>){
  const side=a.girl?1:-1
  const lap=lapShape(a)
  const sofa=home.house.getObjectByName('window loveseat')!
  const {spine,chest,neck,skull,limbs}=a
  const inside=a.girl?0:1
  const {walk,finish}=walkingMotion(a)
  function idle(t:number){
    a.reset()
    lap?.(0)
    utensil.root.visible=false
    const phase=t+(a.girl?1.17:0)
    const blink=naturalBlink(t,a.girl)
    a.expression(.24+.09*Math.sin(phase),blink)
    spine.rotation.x=Math.sin(phase*2.19)*.013
    chest.rotation.z=.016*Math.cos(phase*1.44)
    skull.rotation.set(-.046+.017*Math.sin(phase*1.58),.058*Math.sin(phase*.97),.009*side)
  }
  function feed(t:number,k:number,feeder:boolean,alone=false){
    const h=t%3.65
    const toss=feeder?smooth(h,.27,.91)*(1-smooth(h,1.08,1.9))*k:0
    const look=t%7.3-(feeder?.44:0)
    const glance=alone?0:smooth(look,1.51,2.23)*(1-smooth(look,2.98,3.76))*k
    if(alone)skull.rotation.y+=.23*Math.sin(t*.91)*k
    spine.rotation.x+=(feeder?.113:.061)*k+.18*toss
    chest.rotation.y=side*(.145*toss-.16*glance)
    skull.rotation.x+=.32*k-.23*glance-.19*toss
    skull.rotation.y-=side*.67*glance
    if(!feeder){
      // Watch the ripples with both hands resting together.
      for(const arm of limbs){
        const palm=world(a.root,arm.s*.021,a.girl?.366:.405,.123)
        reach(arm,a,palm,k)
      }
      skull.rotation.x+=.045*Math.sin(t*2.1)*k
    }
    a.expression(.28+.34*glance,smooth(glance,.83,.99)*.38)
    if(!feeder)return
    for(const l of limbs){
      const active=l===limbs[inside]
      l.shoulder.rotation.x=-.18*k-(active?1.29*toss:.04)
      l.elbow.rotation.x=-.35*k-(active?.62*k*(1-toss):.05)
      l.wrist.rotation.x=active?.44*toss:0
    }
  }
  function sitOnGrass(k:number,t:number,lie:number,rise:number){
    const sit=smooth(k,.05,.97)
    const bend=Math.sin(sit*Math.PI)
    lap?.(sit*(1-lie),'grass')
    a.shape?.('Drape',lie)
    // Roll back around the seated hips, leaving the legs on the blanket.
    // Account for the slope under each head separately.
    a.pelvis.position.y=MathUtils.lerp(a.home.y,.066+.035*lie,sit)
    a.pelvis.position.z-=.06*bend
    a.pelvis.rotation.x-=1.46*lie
    spine.rotation.x+=.33*bend-.14*sit+(.19+rise)*lie
    chest.rotation.z+=side*.087*sit*(1-lie)
    neck.rotation.x+=.093*lie
    for(const l of limbs){
      const high=l.s===side
      l.hip.rotation.x=-MathUtils.lerp(a.girl?1.665:high?2.24:1.86,.095,lie)*sit
      l.hip.rotation.z=l.s*(a.girl?.074:.18)*sit
      l.knee.rotation.x=MathUtils.lerp(a.girl?.315:high?1.38:.61,.172,lie)*sit
      l.ankle.rotation.x=MathUtils.lerp(.22+.05*Math.sin(t*1.6),.24,lie)*sit
      if(high){
        const knee=world(a.root,l.s*.085,a.girl?.137:.195,.148)
        reach(l,a,knee,sit*(1-lie))
      }else{
        l.shoulder.rotation.x=.22*sit
        l.shoulder.rotation.z=l.s*.41*sit
      }
    }
  }
  function settle(at:Place,k:number,t:number,alone=false,age=0,rain=false){
    const q=direction(at,side,home)
    const swing=at==='swing'||at==='push',meal=at==='meal',rest=at==='rest'
    const sway=Math.sin(2.04*t+side*.47)
    const near=smooth(k,.23,.98)
    const sit=smooth(k,.08,.96)
    const seat=swing?world(home.swing,at==='push'?.045:side*.247,home.seatLoaded()?.60:.642,home.seatLoaded()?(at==='push'?.47:.525):.153)
      :meal?world(home.table,side*1.072,.837,.046)
      :rest?world(home.house,-1.19+.218*side,.953,-.298)
      :world(sofa,side*.182,a.girl?.745:.778,.161)
    if(rest)q.multiply(lean(-halfTurn*smooth(k,.25,1)))
    const base=a.root.position
    if(at==='sofa'&&a.surface)seat.add(new Vector3(-side*.041,0,0).applyQuaternion(q))
    const pelvis=base.clone().add(a.home)
    pelvis.lerp(seat,sit)
    const transfer=Math.sin(Math.PI*sit)
    pelvis.y+=transfer*(swing||meal?.115:rest?.16:.043)
    a.root.quaternion.slerp(q,near)
    base.copy(pelvis).sub(a.home.clone().applyQuaternion(a.root.quaternion))
    if(rest){
      a.shape?.('Drape',near)
      spine.rotation.x=.39*near
      chest.rotation.x=.19*near
      neck.rotation.x=-.09*near
      skull.rotation.set(-.14*near,-side*.27*near,0)
      for(const l of limbs){
        l.shoulder.rotation.z=l.s*.235*near
        l.elbow.rotation.x=-.48*near
      }
      a.expression(.13,smooth(k,.66,.97))
      return
    }
    lap?.(sit)
    spine.rotation.x+=.21*transfer
    skull.rotation.x-=.095*transfer
    for(const l of limbs){
      const foot=Math.sin(t*(swing?2.04:1.14)+side*.47+l.s*.47)
      l.hip.rotation.x=-(1.486+.018*l.s)*sit
      l.knee.rotation.x=(swing?1.12+.235*foot:1.37+.042*foot+l.s*.045)*sit+.18*transfer
      l.ankle.rotation.x=(.085+.054*foot)*sit-.11*transfer
      l.shoulder.rotation.x=-.31*sit
      l.elbow.rotation.x=-.66*sit
      l.shoulder.rotation.z=l.s*.05*sit
    }
    if(swing){
      spine.rotation.x+=(-.11+.094*sway)*near
      skull.rotation.y+=(alone?.23*Math.sin(.63*t):at==='push'?.48+.37*Math.sin(.82*t):-side*(.36+.29*Math.sin(.82*t)))*near
      skull.rotation.z+=side*.083*near
      if(a.surface)for(const arm of limbs){
        arm.wrist.rotation.x=.27*near
        reach(arm,a,world(a.root,arm.s*(a.girl?.066:.068),a.girl?.552:.553,.146),near,'lap')
      }
      a.expression(.49+.47*smooth(sway,.65,.94),0)
    }else if(meal){
      const h=(t+(a.girl?2.31:0))%5.82
      const done=smooth(age,15.55,18.1)
      const smile=smooth(age-(a.girl?.62:0),17.55,18.91)
      const bite=smooth(h,.86,2.14)*(1-smooth(h,2.72,4.07))*(1-done)
      const dip=Math.sin(bite*Math.PI)
      spine.rotation.x+=(.23-.18*bite)*near
      skull.rotation.x+=(.28-.31*bite+.045*Math.sin(t*6)*bite)*near
      spine.rotation.x-=.19*near*done
      skull.rotation.x-=(.285*done+.047*Math.sin(age*4)*smile)*near
      skull.rotation.y+=side*.065*near
      skull.rotation.z+=.085*side*smile*near
      if(done>0)a.expression(.27+.37*smile*near,0)
      const arm=limbs[0]
      const hand=world(a.root,-.085+.043*bite,(a.surface?(a.girl?.587:.606):a.girl?.468:.502)+.076*bite+.043*dip,.226-.083*bite)
      if(a.surface){
        const free=limbs[1]
        reach(free,a,world(a.root,.067,a.girl?.553:.548,.148),near,'lap')
        hand.lerp(world(a.root,-.068,a.girl?.553:.548,.148),done)
        reach(arm,a,hand,near,'lap')
      }else reach(arm,a,hand,near*(1-done))
      utensil.root.visible=k>.55&&done<1
      const palm=arm.wrist.localToWorld(palmOffset(a,arm,new Vector3()))
      utensil.root.position.copy(palm)
      const to=world(a.root,-.014,(a.surface?(a.girl?.575:.589):a.girl?.51:.545)+.166*bite,.446-.34*bite)
      utensil.root.lookAt(to)
      utensil.root.scale.setScalar(smooth(k,.55,.89)*(1-.34*bite)*(1-done))
      utensil.bite.visible=h>.74&&h<2.39
    }else{
      // Listen together first, exchange a look, then settle against his shoulder.
      const settleIn=rain?smooth(age,3.24,6.09):1
      const leanIn=near*(.9+.09*Math.sin(t*.65))*settleIn
      const glance=rain?smooth(age,.4,1.42)*(1-smooth(age,2.48,4.38)):0
      spine.rotation.x-=.14*near
      spine.rotation.z+=(a.girl?.171:-.018)*leanIn
      chest.rotation.z+=(a.girl?.073:-.008)*leanIn
      neck.rotation.z+=(a.girl?.125:.018)*leanIn
      skull.rotation.z+=(a.girl?.17:-.13)*leanIn
      skull.rotation.y-=side*.16*near
      if(a.girl){
        for(const arm of limbs){
          arm.wrist.rotation.x=.28*near
          const palm=world(a.root,arm.s*.036-.02,a.surface?.554:.405,a.surface?.161:.138)
          reach(arm,a,palm,near,a.surface?'lap':false)
        }
      }else{
        if(a.surface){
          limbs[0].wrist.rotation.x=.25*near
          reach(limbs[0],a,world(a.root,-.061,.544,.166),near,'lap')
        }
        limbs[1].shoulder.rotation.z=(a.surface?1.11:1.45)*near
        limbs[1].shoulder.rotation.x=.91*near
        if(a.surface)limbs[1].shoulder.rotation.y=.29*near
        limbs[1].elbow.rotation.z=-.25*near
        limbs[1].elbow.rotation.x=.32*near
        skull.rotation.x+=.144*near
        skull.rotation.y+=.15*near
      }
      if(rain){
        const listen=near*(1-glance)
        skull.rotation.y+=(-side*.49*glance+.21*listen)*near
        skull.rotation.x-=(.13*listen+.036*Math.sin(t*.86))*near
        const shut=a.girl?smooth(age,7.39,9.14)*(1-smooth(age,16.14,18.25)):
          smooth(Math.sin(.84*t),.88,1)
        a.expression(.34+.21*glance,shut*near)
      }else a.expression(.39,near*(a.girl?1:smooth(Math.sin(t*.57),.45,.9)))
    }
  }
  return {idle,walk,finish,feed,settle,sitOnGrass,bow:(k:number)=>lap?.(k,'bow'),
    hand:()=>limbs[inside].wrist.getWorldPosition(new Vector3())}
}

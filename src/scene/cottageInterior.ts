import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, PlaneGeometry,
  PointLight, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import type { MeshStandardMaterial, Object3D } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { beam, box, matte, part } from './meshParts'
import { seeded } from './sky'

const v = (x:number,y:number,z:number) => new Vector3(x,y,z)
const floor = .35

function soft(parent:Object3D, material:MeshStandardMaterial, x:number,y:number,z:number, width:number,height:number,depth:number, radius=.055) {
  return part(parent, new RoundedBoxGeometry(width,height,depth,2,radius),material,x,y,z)
}

export function warmLight(parent:Object3D, x:number,y:number,z:number, base:number, increase:number, reach:number) {
  const light=new PointLight('#ffb264',base,reach,2)
  light.position.set(x,y,z)
  light.userData.warmBase=base
  light.userData.cottageZone=y>2.5?'loft':z>2?'porch':'room'
  light.userData.warmPower=increase
  parent.add(light)
  return light
}

export function makeLantern(parent:Object3D, x:number,y:number,z:number, size:number, indoor=false) {
  const lamp=new Group()
  lamp.position.set(x,y,z)
  lamp.scale.setScalar(size)
  parent.add(lamp)
  const metal=matte('#4b3428')
  const glass=matte('#ffcd8d','#ff9c35',indoor?1.22:.45)
  glass.name=indoor?'interior-glow':'lantern-glow'
  glass.userData.warmBase=glass.emissiveIntensity
  glass.userData.cottageZone=indoor?'room':'porch'
  glass.transparent=true
  glass.opacity=.78
  glass.depthWrite=false
  const flame=matte('#fff2bd','#ffd77d',1.82)
  flame.userData.cottageZone=glass.userData.cottageZone
  const cage=part(lamp,new CylinderGeometry(.102,.077,.218,4,1,true),glass,0,.01,0)
  cage.rotation.y=Math.PI/4
  cage.castShadow=false
  part(lamp,new CylinderGeometry(.038,.128,.076,4),metal,0,.15,0).rotation.y=Math.PI/4
  part(lamp,new CylinderGeometry(.086,.072,.038,4),metal,0,-.112,0).rotation.y=Math.PI/4
  part(lamp,new TorusGeometry(.025,.007,7,12),metal,0,.219,0)
  part(lamp,new SphereGeometry(.032,8,6),flame,0,-.015,0).scale.y=1.53
  for(const a of [-1,1]) for(const b of [-1,1]) {
    beam(lamp,v(a*.053,-.105,b*.053),v(a*.073,.119,b*.073),.009,.008,metal)
  }
  return lamp
}

export function makeCurtains(parent:Object3D, width:number,height:number, top:number,z:number, fabric:MeshStandardMaterial,ties:MeshStandardMaterial,span=.253) {
  const panels:((time:number)=>void)[]=[]
  for(const side of [-1,1]) {
    const across=25, down=24
    const points:number[]=[], indices:number[]=[]
    for(let row=0;row<=down;row++) {
      const t=row/down
      const pull=Math.exp(-Math.pow((t-.62)/.225,2))
      const flare=.87-.61*pull+.12*t
      for(let col=0;col<=across;col++) {
        const u=col/across
        const ripple=Math.sin(u*Math.PI*8+.38*Math.sin(t*8))
        const x=side*(width*.50+.023*pull+width*span*flare*(u-1))
        const y=top-height*t+.023*t*t*Math.cos(u*Math.PI*8)
        const zOffset=.036*ripple*(.64+.36*(1-pull))+.08*Math.sin(t*Math.PI)*u
        points.push(x,y,z+zOffset)
        if(row===down||col===across) continue
        const i=row*(across+1)+col
        indices.push(i,i+1,i+across+1,i+1,i+across+2,i+across+1)
      }
    }
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(points,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const cloth=part(parent,geometry,fabric,0,0,0)
    cloth.name='tied curtain'
    const position=geometry.getAttribute('position') as Float32BufferAttribute
    position.setUsage(DynamicDrawUsage)
    // Preserve both the rail and the tie. Loose folds at the hem catch the breeze.
    panels.push(time=>{
      for(let row=1;row<=down;row++){
        const t=row/down
        const weight=t<.62?.23*Math.sin(Math.PI*t/.62)**2:((t-.62)/.38)**1.55
        const phase=time*1.73+side*.68-t*2.6+z
        const gust=.75*Math.sin(phase)+.25*Math.sin(2.21*phase+side)
        const flutter=Math.cos(phase*1.37)
        for(let col=0;col<=across;col++){
          const i=row*(across+1)+col,u=col/across,free=weight*height*(1-.52*u)
          const billow=.049+.053*gust+.018*flutter*(u-.5)
          position.setXYZ(i,points[3*i]+free*(.035*gust-.014*side),
            points[3*i+1]+free*(.005+1.32*billow*billow),
            points[3*i+2]+free*billow)
        }
      }
      position.needsUpdate=true
      geometry.computeVertexNormals()
    })
    const knotX=side*(width*.50-width*.038)
    const knotY=top-height*.62
    soft(parent,ties,knotX,knotY,z+.043,width*.080,.054,.068,.025).rotation.z=side*.17
    beam(parent,v(knotX,knotY,z+.09),v(knotX+side*.046,knotY-.099,z+.096),.009,.006,ties)
  }
  let previous=-1
  return (time:number)=>{
    if(Math.abs(time-previous)<1/30)return
    previous=time
    for(const update of panels)update(time)
  }
}

function bedLinens(parent:Object3D,x:number,blanket:MeshStandardMaterial,throwCloth:MeshStandardMaterial,stitch:MeshStandardMaterial) {
  const covers=new Group()
  covers.name='cream quilt and rose knit throw'
  parent.add(covers)
  const geometry=new PlaneGeometry(1.17,1.57,32,29).rotateX(-Math.PI/2)
  const positions=geometry.getAttribute('position')
  for(let i=0;i<positions.count;i++) {
    const a=positions.getX(i), b=positions.getZ(i)
    const drop=Math.pow(Math.max(0,(Math.abs(a)-.47)/.12),1.4)*.18
    const toe=Math.pow(Math.max(0,(b-.56)/.23),1.28)*.166
    const creases=Math.sin(a*43+b*4)*.012 + Math.sin(b*21+a*10)*.01
    positions.setXYZ(i,a,.012+creases-Math.max(drop,toe),b)
  }
  geometry.computeVertexNormals()
  part(covers,geometry,blanket,x,.83,-.34)
  for(let row=0;row<8;row++) {
    soft(covers,stitch,x,.845+Math.sin(row*1.7)*.008,-.93+row*.17,.88,.007,.013,.003)
  }
  const knit=new PlaneGeometry(1.19,.49,36,17).rotateX(-Math.PI/2)
  const knitPositions=knit.getAttribute('position')
  for(let i=0;i<knitPositions.count;i++) {
    const a=knitPositions.getX(i), b=knitPositions.getZ(i)
    const drop=Math.pow(Math.max(0,(Math.abs(a)-.43)/.17),1.32)*.22
    const ribs=.014*Math.cos(a*110+Math.sin(b*49)*.5)+.010*Math.sin(b*47+a*9)
    knitPositions.setXYZ(i,a,.012+ribs-drop,b+.017*Math.cos(a*17))
  }
  knit.computeVertexNormals()
  part(covers,knit,throwCloth,x,.869,.145)
  for(const side of [-1,1]) for(let i=0;i<11;i++) {
    const z=-.067+i*.041
    beam(covers,v(x+side*.587,.651,z),v(x+side*.588,.603+(i%3)*.009,z+.009),.006,.003,throwCloth)
  }
}

export function furnishCottage(root:Object3D) {
  const room=new Group()
  room.name='furnished room'
  root.add(room)
  const random=seeded(917)
  const honey=matte('#97603e'), teak=matte('#875538'), dark=matte('#604331')
  const cream=matte('#f4dabd'), pale=matte('#f9e2ce'), pink=matte('#cca093')
  const fabric=matte('#e7d0aa','#9d632d',.08), knit=matte('#c77d77'), piping=matte('#cda891')
  const brass=matte('#b58049'), parchment=matte('#dbc49d'), sage=matte('#78804f')
  const curtain=matte('#f6dfca','#b97e52',.11)
  for(const cloth of [cream,knit,curtain]) cloth.side=DoubleSide

  const bed=new Group()
  bed.name='bed with pillows and knitted throw'
  room.add(bed)
  const bedX=-1.19
  for(const x of [bedX-.49,bedX+.49]) for(const z of [-.92,.33]) {
    soft(bed,honey,x,.446,z,.085,.207,.089,.022)
  }
  soft(bed,teak,bedX,.535,-.34,1.132,.266,1.53)
  soft(bed,piping,bedX,.656,-.34,1.092,.19,1.47)
  soft(bed,pale,bedX,.743,-.34,1.12,.19,1.48,.078)
  soft(bed,honey,bedX,.90,-1.114,1.15,.57,.094,.105)
  soft(bed,fabric,bedX,.927,-1.052,1.02,.421,.093,.098)
  for(const x of [bedX-.56,bedX+.56]) {
    soft(bed,teak,x,.815,-1.107,.082,.77,.107,.03)
    part(bed,new SphereGeometry(.052,10,7),honey,x,1.215,-1.107)
  }
  for(const side of [-1,1]) {
    const pillow=soft(bed,pale,bedX+side*.25,.939,-.819,.462,.216,.371,.098)
    pillow.rotation.x=.31
    pillow.rotation.y=side*.115
    const cushion=soft(bed,side===1?pink:cream,bedX+side*.205,.931,-.63,.269,.158,.269,.058)
    cushion.rotation.set(.4,side*.18,side*.09)
  }
  bedLinens(bed,bedX,cream,knit,piping)

  function smallTable(x:number,z:number,width:number,depth:number,top:number) {
    const table=new Group()
    room.add(table)
    table.position.set(x,0,z)
    soft(table,honey,0,top,0,width,.058,depth,.015)
    for(const side of [-1,1]) for(const end of [-1,1]) {
      const px=side*(width*.5-.055), pz=end*(depth*.5-.063)
      beam(table,v(px,floor+.01,pz),v(px*.9,top-.045,pz*.91),.027,.038,teak)
    }
    soft(table,teak,0,top-.099,0,width*.85,.140,depth*.83,.014)
    box(table,honey,0,top-.098,depth*.425,width*.74,.089,.022)
    part(table,new SphereGeometry(.019,8,5),brass,0,top-.101,depth*.45)
    return table
  }
  const nightstand=smallTable(-.46,-.86,.38,.38,.755)
  nightstand.name='bedside lamp and drawers'
  part(nightstand,new CylinderGeometry(.044,.072,.035,14),brass,-.032,.796,0)
  part(nightstand,new CylinderGeometry(.011,.020,.20,10),brass,-.032,.91,0)
  const lampShade=matte('#ffd9a2','#ff9b31',.84)
  lampShade.name='interior-glow'
  lampShade.userData.cottageZone='room'
  lampShade.userData.warmBase=lampShade.emissiveIntensity
  const shade=part(nightstand,new CylinderGeometry(.086,.132,.158,16,1,true),lampShade,-.032,1.042,0)
  lampShade.side=DoubleSide
  shade.castShadow=false
  warmLight(room,-.49,1.114,-.83,2.06,2.3,2.50)

  const desk=smallTable(.30,-1.02,.96,.36,.755)
  soft(desk,pink,.10,.805,.039,.184,.024,.127,.008).rotation.y=.16
  soft(desk,parchment,.10,.824,.039,.168,.018,.116,.005).rotation.y=.16
  const pot=matte('#ab735a')
  function vase(parent:Object3D,x:number,y:number,z:number,height:number,flowers:boolean) {
    part(parent,new CylinderGeometry(height*.35,height*.24,height,10),pot,x,y+height*.5,z)
    if(!flowers) return
    for(let i=0;i<4;i++) {
      const tip=v(x+(i-1.5)*.045,y+height*(1.82+random()*.62),z+(random()-.5)*.085)
      beam(parent,v(x,y+height*.86,z),tip,.006,.003,sage)
      part(parent,new SphereGeometry(height*.21,7,5),i%2?pink:cream,tip.x,tip.y,tip.z)
    }
  }
  vase(desk,.335,.806,-.065,.102,true)

  const shelf=new Group()
  shelf.name='bookshelf and pottery'
  shelf.position.set(1.398,0,-1.101)
  room.add(shelf)
  box(shelf,dark,0,1.235,-.107,.76,1.72,.047)
  for(const x of [-.361,.361]) box(shelf,teak,x,1.239,0,.060,1.76,.275)
  for(let index=0;index<5;index++) {
    const y=.453+index*.38
    box(shelf,honey,0,y,0,.776,.051,.30)
    if(index===4) break
    for(let no=0;no<5;no++) {
      const x=-.286+no*.079, height=.126+random()*.115
      const book=soft(shelf,[sage,parchment,pink,teak][(no+index)%4],x,y+.03+height*.5,.040,.062,height,.163,.008)
      book.rotation.z=(no%2)*.059
      box(shelf,parchment,x,y+.041+height*.68,.126,.052,.013,.008)
    }
    vase(shelf,.209,y+.023,.008,.111+random()*.064,index===1)
  }
  vase(shelf,.30,2.006,.016,.121,true)

  const chair=new Group()
  chair.name='window loveseat'
  chair.position.set(.86,0,-.175)
  chair.rotation.y=-.23
  room.add(chair)
  for(const x of [-.516,.516]) for(const z of [-.235,.225]) beam(chair,v(x,.354,z),v(x,.564,z*.9),.019,.031,teak)
  soft(chair,honey,0,.553,0,1.151,.128,.589)
  for(const side of [-1,1]){
    soft(chair,fabric,.266*side,.641,.035,.528,.141,.506,.059)
    soft(chair,piping,.266*side,.596,.039,.532,.022,.511,.010)
  }
  soft(chair,fabric,0,.884,-.227,1.104,.569,.156,.077).rotation.x=-.14
  for(const side of [-1,1]) {
    soft(chair,honey,side*.574,.751,.005,.091,.129,.565,.038)
    soft(chair,fabric,side*.573,.829,.014,.112,.084,.558,.031)
    soft(chair,teak,side*.573,.667,.158,.057,.211,.059,.02)
  }
  for(const side of [-1,1])soft(chair,side<0?pink:cream,.43*side,.838,-.025,.195,.245,.157,.048).rotation.z=side*-.23
  const pouf=part(room,new SphereGeometry(.257,16,9),fabric,1.61,.485,.593)
  pouf.scale.set(1,.60,.84)
  for(let i=0;i<10;i++) {
    const angle=i*Math.PI*.2
    beam(room,v(1.61+Math.cos(angle)*.22,.452,.593+Math.sin(angle)*.186),v(1.61+Math.cos(angle)*.133,.612,.593+Math.sin(angle)*.115),.005,.003,piping)
  }

  const rug=new Group()
  rug.name='woven rug'
  room.add(rug)
  soft(rug,piping,.25,.362,.563,1.26,.027,.808,.02)
  soft(rug,cream,.25,.378,.563,1.13,.014,.698,.01)
  for(const side of [-1,1]) for(let i=0;i<23;i++) {
    box(rug,piping,-.346+i*.054,.367,.563+side*.432,.014,.009,.064)
  }
  const plaque=new Group()
  plaque.position.set(-.895,1.578,-1.307)
  room.add(plaque)
  soft(plaque,honey,0,0,0,.323,.352,.043,.024)
  box(plaque,parchment,0,0,.028,.268,.290,.015)
  for(const [x,y,s] of [[-.065,-.03,.09],[.034,.00,.073],[.07,-.06,.05]]) {
    part(plaque,new SphereGeometry(s,8,6),sage,x,y,.042).scale.set(1.17,.59,.054)
  }
  box(room,honey,-1.51,1.50,-1.231,.67,.051,.238)
  for(let i=0;i<4;i++) vase(room,-1.756+i*.154,1.523,-1.189,.083+random()*.046,i%3===0)

  const ladder=new Group()
  ladder.name='ladder to the loft'
  ladder.position.set(1.935,.357,-.516)
  room.add(ladder)
  for(const z of [-.157,.157]) beam(ladder,v(-.075,0,z+.23),v(.005,2.093,z-.061),.030,.031,honey)
  for(let i=1;i<=8;i++) {
    const t=i/9
    beam(ladder,v(-.075+.08*t,2.093*t,.073-.291*t),v(-.075+.08*t,2.093*t,.387-.291*t),.019,.020,honey)
  }

  const loft=new Group()
  loft.name='loft window seat and folded quilts'
  root.add(loft)
  soft(loft,honey,-.50,2.63,-.49,1.14,.14,.50,.027)
  soft(loft,fabric,-.50,2.733,-.49,1.06,.093,.45,.039)
  soft(loft,pink,-.74,2.796,-.587,.255,.093,.224,.049).rotation.z=-.13
  soft(loft,cream,-.42,2.811,-.517,.235,.103,.189,.041).rotation.z=.14
  for(let i=0;i<3;i++) soft(loft,[knit,cream,pink][i],.134,2.57+i*.053,-.52,.29,.057,.24,.023)
  vase(loft,1.02,2.53,.25,.135,true)

  const curtains=makeCurtains(room,1.24,1.15,1.897,-1.283,curtain,piping)
  const pendant=makeLantern(room,.185,1.920,.114,.99,true)
  pendant.name='warm hanging room lantern'
  beam(room,v(.185,2.397,.114),v(.185,2.125,.114),.015,.012,dark)
  warmLight(room,.16,1.865,.27,3.05,3.8,3.55)
  warmLight(loft,.39,2.98,.16,.98,1.62,2.4)
  return curtains
}

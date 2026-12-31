import { Group, MathUtils, MeshStandardMaterial, Vector3 } from 'three'
import { bulbulFlight } from './bulbulFlight'
import { animalPart, sculpt, type XYZ } from './animalParts'

const ink='#252334', cream='#fff6e2', scarlet='#ff2739'
const {smoothstep}=MathUtils

function bulbulHead(){
  const head=animalPart(),eyes=animalPart(),lids=animalPart()
  // Pull the crown directly out of the cap so its silhouette has no seam.
  sculpt(head,ink,(x,y,z)=>{
    const crown=Math.max(0,y)**6
    const taper=1-.68*crown*crown
    return [.17*x*taper,.155*y+.13*crown,.166*z*taper+crown*(.094*crown-.055)]
  },48)
  for(const s of [-1,1]){
    sculpt(head,'#2e2b3d',(x,y,z)=>[
      .028*s+.059*x*(.72-.48*y)-s*.015*y,.155+.078*y,-.061+.069*z*(.76-.5*y)+.017*y,
    ])
    // Wrap the white ear coverts and vermilion patch around the head.
    function patch(color:string,a:number,h:number,width:number,height:number,rise:number,depth:number){
      sculpt(head,color,(x,y,z)=>{
        const angle=s*a+x*width
        const v=h+y*height+rise*x*s
        const radius=Math.sqrt(1-(v/.155)**2)+depth*(z+.35)
        return [.17*radius*Math.sin(angle),v,.166*radius*Math.cos(angle)]
      })
    }
    patch(cream,1.39,-.054,.78,.052,.015,.067)
    patch('#e51332',1.49,.017,.326,.034,.013,.056)
    patch(scarlet,1.47,.021,.283,.028,.011,.078)
    // Eye surfaces share a horizontal pivot so blinking leaves the highlights attached.
    const a=.805*s
    const eye=(color:string,u:number,v:number,d:number,r:XYZ)=>{
      eyes.oval(color,[Math.sin(a)*(.17+d)+u*Math.cos(a),v,Math.cos(a)*(.166+d)-u*Math.sin(a)],
        r,[0,a,0],18)
    }
    eye('#9b6b50',0,0,-.004,[.036,.039,.012])
    eye('#180f1b',0,0,0,[.033,.036,.016])
    eye('#fffdf4',-.009,.012,.015,[.009,.01,.004])
    eye('#ffd9b7',.012,-.011,.014,[.004,.004,.002])
    const lid=(u:number,v:number):XYZ=>[.172*Math.sin(a+u),v,.168*Math.cos(a+u)]
    lids.line('#916f62',.0045,[lid(-.2,.001),lid(0,-.01),lid(.2,.001)])
  }
  // A tapered two-part bill with a slight downward hook.
  sculpt(head,'#191522',(x,y,z)=>[.048*x*(.76-.55*z),-.01+.03*y*(.74-.47*z)-.019*z*z,.204+.076*z])
  sculpt(head,'#463341',(x,y,z)=>[.042*x*(.75-.48*z),-.031+.015*y*(.77-.55*z)+.004*z,.20+.067*z])
  const face=head.finish('红耳鹎 · 冠羽与耳斑')
  const gaze=eyes.finish('bulbul eyes',new MeshStandardMaterial({vertexColors:true,roughness:.32}))
  const closed=lids.finish('bulbul eyelids')
  closed.position.y=.023
  face.add(gaze,closed)
  return {face,blink(amount:number){
    gaze.position.y=.024-.006*amount
    gaze.scale.y=Math.max(.001,1-amount)
    gaze.visible=amount<.94
    closed.visible=!gaze.visible
  }}
}

function bulbulPlumage(){
  const body=animalPart(),tail=animalPart(),feet=animalPart()
  const wings=[]
  body.oval('#785347',[0,.235,-.043],[.173,.173,.229],[-.48,0,0],26)
  body.oval(cream,[0,.216,.02],[.166,.166,.204],[-.53,0,0],26)
  body.oval('#fffbea',[0,.307,.091],[.134,.142,.133],[0,0,0],22)
  body.oval('#f4283d',[0,.123,-.19],[.098,.058,.116],[.11,0,0],20)
  for(const s of [-1,1]){
    body.oval('#41303a',[s*.112,.299,.132],[.026,.022,.092],[.42,-s*.43,0],16)
    const wing=animalPart()
    wing.oval('#674940',[s*.151,.238,-.072],[.056,.11,.198],[-.31,s*.2,0],20)
    for(let k=0;k<3;k++){
      wing.oval(['#473544','#5c403f','#805747'][k],[s*(.162+.009*k),.197+.038*k,-.128+.012*k],
        [.034,.045,.159],[-.29,s*.29,0],16)
    }
    wing.oval('#986b52',[s*.17,.266,-.022],[.048,.077,.118],[-.36,s*.18,0],18)
    wing.oval('#bd8c66',[s*.215,.266,-.044],[.008,.009,.048],[-.32,s*.24,0])
    const feathers=wing.finish('bulbul wing')
    feathers.position.set(s*.14,.26,.057)
    feathers.geometry.translate(-s*.14,-.26,-.057)
    wings.push({feathers,s})
    tail.oval('#433643',[s*.04,0,-.19],[.046,.022,.21],[0,-s*.13,0],18)
    tail.oval(cream,[s*.067,-.001,-.393],[.031,.016,.06],[0,-s*.13,0],18)
    feet.line('#4c3437',.011,[[s*.054,.116,-.017],[s*.05,.041,-.023],[s*.05,.002,0]])
    for(const toe of [-1,1]){
      feet.line('#563839',.0065,[[s*.05,.004,0],[s*.05+toe*.01,-.003,.025],[s*.05+toe*.018,-.022,.046]])
    }
    feet.line('#46313b',.007,[[s*.05,.003,0],[s*.05,-.005,-.028],[s*.05,-.023,-.044]])
  }
  tail.oval('#3a303c',[0,.012,-.217],[.05,.022,.232],[0,0,0],18)
  const fan=tail.finish('white-tipped tail')
  fan.position.set(0,.194,-.166)
  return {wings,chest:body.finish('bulbul breast'),fan,claws:feet.finish('perching feet')}
}

export function createBulbul(upper:Vector3,lower:Vector3){
  const root=new Group(),torso=new Group()
  root.name='红耳鹎 · Pycnonotus jocosus'
  root.scale.setScalar(.245)
  root.position.copy(upper)
  const {face,blink}=bulbulHead()
  const {chest,fan,claws,wings}=bulbulPlumage()
  torso.add(chest,face,fan,...wings.map(w=>w.feathers))
  root.add(torso,claws)
  const trip=bulbulFlight(root)
  let last=0,phase=0
  function update(time:number,night:number,reduced:boolean,wet=0){
    const dt=MathUtils.clamp(time-last,0,.1)
    last=time
    const sleep=smoothstep(night,.62,.98)
    // Finish an active jump before settling for the night, even at dusk.
    const jumping=(phase>=6&&phase<6.8)||(phase>=12&&phase<12.8)
    if(trip.state==='branch'&&(jumping||(!reduced&&sleep<.15)))phase=(phase+dt)%19
    const hop=phase<10?phase-6:phase-12
    const flight=MathUtils.clamp((hop-.14)/.42,0,1)
    const offset=phase<10?flight:1-flight
    const arc=4*flight*(1-flight)
    const squat=Math.sin(Math.PI*smoothstep(hop,0,.14))+.72*Math.sin(Math.PI*smoothstep(hop,.56,.8))
    root.position.lerpVectors(upper,lower,offset)
    root.position.y+=.29*arc
    const yaw=1.46+.45*offset-.64*arc*(phase<10?1:-1)
    const motion=trip.update(dt,night>.55||wet>.37,reduced,jumping||arc>0,yaw)
    const air=motion?.air??0,rest=sleep*(1-air)
    const crouch=squat+(motion?.crouch??0)
    for(const {feathers,s} of wings){
      const beat=motion?.beat??0
      feathers.rotation.y=-s*air*(1.54-.43*beat)
      feathers.rotation.z=s*air*.91*beat
      feathers.scale.z=1+.53*air
    }
    claws.position.y=.12*air
    claws.rotation.y=motion?motion.yaw-1.42:.04-offset*.57
    const t=reduced?time*.32:time
    const active=1-rest
    const groom=reduced||motion?0:active*(1-air)*(smoothstep(phase,2.8,3.43)-smoothstep(phase,4.54,5.12))
    const tilt=active*Math.max(0,Math.sin(t*1.67))**6
    const breath=Math.sin(t*3.7)
    torso.position.y=.004*breath-.028*crouch-.029*rest
    torso.rotation.set(.095*crouch+.16*arc*(2*flight-1)+(motion?.pitch??0),
      motion?.yaw??yaw,motion?.bank??0,'YXZ')
    face.position.set(-.021*groom,.406+.005*breath-.043*rest,.077-.009*groom)
    face.rotation.set(.055+.16*tilt*(1-groom)+.41*rest+groom*(.059+.053*Math.sin(t*14)),
      active*(1-groom)*(.28*Math.sin(t*1.21)+.1*Math.sin(t*2.87))-2.33*groom-.26*rest,
      -.21*tilt+.075*active*Math.sin(t*1.64)+.19*groom,'YXZ')
    fan.rotation.x=.014+active*(.047*Math.sin(t*3.3)+.16*tilt)+.32*arc+.07*rest
    fan.rotation.y=active*(.075*Math.sin(t*2.2)+.14*groom)
    face.rotation.x-=.71*air
    blink(Math.max(rest,groom,1-smoothstep(Math.abs((t%3.67)-2.19),.025,.11)))
  }
  update(0,0,false)
  return {root,update,fly:trip.fly,setPerches:trip.setPerches,get perch(){return trip.state}}
}

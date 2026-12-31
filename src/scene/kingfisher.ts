import { Group, MathUtils, MeshStandardMaterial, Vector3 } from 'three'
import { animalPart, sculpt, type XYZ } from './animalParts'
import { kingfisherFlight } from './kingfisherFlight'

const blue='#087f9e',aqua='#24c6d0',azure='#16b8f2',cream='#fff9e6'
const {smoothstep}=MathUtils

function kingfisherHead(){
  const plumage=animalPart(),eyes=animalPart(),lids=animalPart()
  const rx=.178,ry=.158,rz=.184
  plumage.oval(blue,[0,0,0],[rx,ry,rz],[0,0,0],36)
  plumage.oval(cream,[0,-.104,.082],[.115,.064,.103],[.42,0,0],24)
  // Map markings onto the rounded cap using longitude and latitude.
  function marking(color:string,angle:number,lat:number,w:number,h:number,slope=0,depth=.036,detail=18){
    sculpt(plumage,color,(x,y,z)=>{
      const a=angle+w*x,v=lat+h*y+x*slope,r=1+depth*(z+.35)
      return [rx*r*Math.cos(v)*Math.sin(a),ry*r*Math.sin(v),rz*r*Math.cos(v)*Math.cos(a)]
    },detail)
  }
  for(const s of [-1,1]){
    marking(cream,s*2.00,-.25,.46,.32,.14*s)
    marking('#ff972f',s*1.37,-.14,.57,.294,-.011*s,.059)
    marking('#ffb342',s*.48,.083,.26,.10,.048*s,.045)
    marking('#073f62',s*.87,.06,.49,.134,-.052*s,.039)
    marking('#06577b',s*1.03,-.425,.67,.158,-.16*s,.053)
    marking('#20bbca',s*1.17,-.45,.45,.068,-.119*s,.068)
    const a=.824*s
    function eye(color:string,u:number,v:number,d:number,size:XYZ){
      eyes.oval(color,[(rx+d)*Math.sin(a)+u*Math.cos(a),v,(rz+d)*Math.cos(a)-u*Math.sin(a)],
        size,[0,a,0],18)
    }
    eye('#804831',0,0,.004,[.037,.04,.01])
    eye('#141423',0,.002,.007,[.034,.037,.015])
    eye('#fffcf4',-.01,.015,.021,[.0095,.01,.004])
    eye('#a5ecff',.013,-.01,.02,[.004,.004,.0025])
    const lid=(u:number,v:number):XYZ=>[(rx+.016)*Math.sin(a+u),v,(rz+.016)*Math.cos(a+u)]
    lids.line('#101329',.006,[lid(-.176,.003),lid(0,-.009),lid(.176,.003)])
  }
  for(let row=0;row<5;row++){
    const count=18-row*3
    for(let j=0;j<count;j++){
      const a=(j+.5*(row%2))*2*Math.PI/count+.04*Math.sin(j*8+row)
      const v=.356+row*.226+.053*Math.cos(3*a+row)+.021*Math.sin(j*3.6)
      marking((j+row)%3?aqua:'#56dce4',a,v,
        .105+row*.017+.022*Math.sin(j*5),.028+.008*Math.cos(j*4),.048*Math.sin(a+.6*row),.014,10)
    }
  }
  // Two straight mandibles meet at the point of the bill.
  sculpt(plumage,'#192339',(x,y,z)=>[
    .052*x*(.82-.68*z),-.014+.031*y*(.8-.64*z)-.014*z,.253+.144*z,
  ])
  sculpt(plumage,'#363041',(x,y,z)=>[
    .044*x*(.83-.67*z),-.034+.018*y*(.8-.62*z)+.005*z,.253+.143*z,
  ])
  const face=plumage.finish('翠鸟 · 斑点头羽与长喙')
  const gaze=eyes.finish('kingfisher eyes',new MeshStandardMaterial({vertexColors:true,roughness:.27}))
  const closed=lids.finish('kingfisher eyelids')
  closed.position.y=.012
  face.add(gaze,closed)
  return {face,blink(amount:number){
    gaze.position.y=.013-.005*amount
    gaze.scale.y=Math.max(.001,1-amount)
    gaze.visible=amount<.94
    closed.visible=!gaze.visible
  }}
}

function wing(side:number){
  const part=animalPart()
  // Span points backwards when folded. The shoulder sweeps it out before the downstroke.
  part.oval('#086193',[0,-.036,-.135],[.049,.096,.178],[-.27,0,0],20)
  const shades=['#193b79','#125098','#086cb3','#138aca','#19a8d2']
  for(let i=0;i<5;i++){
    part.oval(shades[i],[side*.023,-.093+i*.03,-.208+.013*i],
      [.029,.031,.164-.009*i],[-.22-.064*i,0,0],14)
  }
  part.oval('#098ca2',[side*.023,-.021,-.081],[.05,.092,.13],[-.31,0,0],20)
  for(let j=0;j<3;j++)for(let k=0;k<3;k++){
    const y=(j-1)*.038+.006*Math.sin(k*3+j),z=(k-1)*.057-.019*(j%2)
    const x=.024+.05*Math.sqrt(1-(y/.092)**2-(z/.13)**2)
    part.oval(j===2?'#72f3e8':'#36ccdf',[side*x,y-.021+z*.31,-.081+z-y*.31],
      [.006,.0065,.017],[-.31,-side*z*3,side*y*5],10)
  }
  const feathers=part.finish('kingfisher flight feathers')
  feathers.position.set(side*.13,.259,.053)
  return feathers
}

export function createKingfisher(home:Vector3){
  const root=new Group(),body=new Group(),coat=animalPart(),feet=animalPart()
  root.name='普通翠鸟 · Alcedo atthis'
  root.scale.setScalar(.28)
  const {face,blink}=kingfisherHead()
  const wings=[wing(-1),wing(1)]
  coat.oval('#087db2',[0,.213,-.05],[.166,.165,.228],[-.49,0,0],26)
  coat.oval('#ff992f',[0,.193,.018],[.165,.162,.21],[-.44,0,0],30)
  coat.oval(cream,[0,.3,.123],[.12,.118,.115],[-.39,0,0],22)
  coat.oval(azure,[0,.26,-.106],[.108,.096,.19],[-.56,0,0],22)
  coat.oval('#55dfff',[0,.285,-.118],[.06,.075,.156],[-.56,0,0],18)
  for(const s of [-1,1]){
    coat.oval('#0967ac',[s*.039,.146,-.272],[.049,.023,.108],[-.15,-s*.19,0],16)
    feet.line('#e54e28',.013,[[s*.056,.093,-.014],[s*.053,.028,-.016],[s*.052,.006,.004]])
    for(const toe of [-1,1]){
      feet.line('#fb642b',.008,[[s*.052,.007,0],[s*.052+toe*.011,.003,.028],[s*.052+toe*.022,-.016,.05]])
    }
    feet.line('#c74728',.007,[[s*.052,.004,0],[s*.052,-.003,-.023],[s*.052,-.018,-.039]])
  }
  coat.oval('#138fd4',[0,.159,-.277],[.043,.02,.117],[-.13,0,0],16)
  const claws=feet.finish('kingfisher feet')
  body.add(coat.finish('翠鸟 · 橙胸蓝背'),face,...wings)
  root.add(body,claws)
  const motion=kingfisherFlight(root,home)
  function update(time:number,night:number,reduced:boolean){
    const {air,watch,crouch,bank,pitch,beat,look,perched}=motion.update(time,night,reduced)
    const t=reduced?time*.32:time
    const sleep=smoothstep(night,.62,.98)*perched
    const idle=(1-air)*(1-sleep)*(1-watch)
    const glance=idle*Math.max(0,Math.sin(t*1.43+.21))**7
    const dip=watch*(.16+.14*Math.max(0,Math.sin(t*2.8))**4)
    const lean=air*(.84+pitch)+dip+.12*crouch
    body.rotation.set(lean,0,bank,'ZXY')
    // Pitch around the breast, keeping the feet on the support while perched.
    body.position.set(0,.207*(1-Math.cos(lean))-.026*crouch-.02*sleep+.004*Math.sin(t*4.1),-.207*Math.sin(lean))
    claws.position.y=.119*air
    claws.rotation.x=-.77*air
    face.position.set(0,.381-.042*sleep-.024*air,.065+.047*air+.019*watch)
    face.rotation.set(.041+.14*glance+.46*sleep-.77*air+watch*look.pitch,
      idle*(.26*Math.sin(t*1.28+.65)-.14*glance)+.37*sleep+watch*look.yaw,
      -.17*glance+.048*idle*Math.sin(2.14*t)-bank*.68,'YXZ')
    blink(Math.max(sleep,1-smoothstep(Math.abs(t%4.33-1.72),.024,.113)))
    for(const [index,wing] of wings.entries()){
      const s=index?1:-1
      // In flight the bird's local Y axis points along its spine.
      wing.rotation.set(-.13*air,-s*(.11+air*(1.33-.93*beat)),s*air*.065)
      wing.scale.set(1,1+.26*air,1+air*.55)
    }
  }
  update(0,0,false)
  return {root,update,setLookout:motion.setLookout,fly:motion.fly}
}

import { Color, Group, MeshStandardMaterial, Vector3 } from 'three'
import { bell, blend, clamp, curve, patch, pigment, pi, section, sides, sq, tau, texture, type Point } from './sculpt'

function silk() {
  const m=pigment('#ffffff',.595)
  m.map=texture(768,512,c=>{
    c.fillStyle='#faf8fa'
    c.fillRect(0,0,768,512)
    for(let j=-4;j<390;j++) {
      const a=Math.sin(j*47.428),b=Math.cos(j*95.92)
      c.beginPath()
      c.moveTo(j*2,0)
      c.bezierCurveTo(j*2+4+a*2,187,j*2-5+b*2,303,j*2,512)
      c.lineWidth=1.14+.54*a
      c.strokeStyle=j%3===0?'rgba(255,248,229,0.53)':'rgba(42,19,35,'+(.108+.098*b)+')'
      c.stroke()
    }
  })
  return m
}

// Each hair section has its own width, thickness and twist along a swept path.
type Node=[number,number,number,number,number]
type Guide=(p:Vector3,t:number)=>Vector3
const crown:Guide=p=>new Vector3(p.x,p.y-1.1,p.z+.079).normalize()
const forward:Guide=()=>new Vector3(0,0,1)
const capShade=new Color('#221922')

function wave(root:Group,mat:MeshStandardMaterial,name:string,hex:string,rows:Node[],guide:Guide=crown,fine=false) {
  const path=curve(rows.map(r=>[r[0],r[1],r[2]]))
  const shape=rows.map((r,i)=>[i/(rows.length-1),r[3],r[4]])
  const steps=fine?24:44,base=new Color(hex)
  let w=0,d=0,center=new Vector3(),across=new Vector3(),normal=new Vector3()
  patch(root,name,mat,fine?12:36,steps,(u,t,c)=>{
    if(u===0) {
      center=path.getPoint(t)
      const dir=path.getTangent(t)
      across.crossVectors(dir,guide(center,t)).normalize()
      normal.crossVectors(across,dir).normalize()
      w=Math.max(.0006,section(shape,t,1))
      d=Math.max(.0006,section(shape,t,2))
    }
    const a=(u-.5)*tau
    const b=a+.087*Math.sin(t*pi*1.4)
    const groove=Math.sin(9*b+.79)+.55*Math.sin(14*b+1.4)+.24*Math.sin(22*b)
    const size=1+(fine?.002:.0105)*groove
    const lobe=bell((t-.35-.052*Math.sin(a*3))/.165,0)
    const shine=.97+.15*lobe+.062*groove+.075*Math.cos(5*b+1.7)
    c.copy(base).lerp(capShade,clamp(.55*(1-Math.cos(a))+.26*(2*t-1)**6)).multiplyScalar(shine)
    return center.clone().addScaledVector(across,Math.sin(a)*w*size).addScaledVector(normal,Math.cos(a)*d*size).toArray()
  },{wrap:true})
}

function bangs(root:Group,m:MeshStandardMaterial) {
  // Long sweep over the right temple, with a raised part and a curled tip.
  wave(root,m,'Parting R','#473441',[
    [-.191,2.011,.351,.021,.011],[-.039,2.103,.582,.197,.141],[.246,1.926,.792,.302,.144],
    [.496,1.525,.894,.308,.138],[.781,1.175,.765,.26,.109],[1.033,.954,.421,.202,.098],
    [1.104,.924,.016,.171,.103],[1.023,1.04,-.52,.107,.081],[.7,1.15,-.943,0,0],
  ])
  wave(root,m,'Fringe R','#483541',[
    [-.195,1.917,.586,.009,.004],[-.055,1.949,.794,.124,.081],[.14,1.777,.982,.162,.079],
    [.428,1.425,1.002,.13,.067],[.726,1.103,.829,.113,.054],[.977,.947,.561,.071,.045],
    [1.136,.922,.308,.069,.038],[1.132,1.056,.058,0,0],
  ])
  wave(root,m,'Silhouette R','#40303c',[
    [-.187,2.08,.292,.045,.021],[.155,2.222,.396,.189,.156],[.503,2.064,.535,.254,.167],
    [.809,1.731,.617,.259,.135],[1.066,1.33,.458,.247,.11],[1.172,1.14,-.006,.145,.086],
    [1.107,1.155,-.48,.081,.036],[.79,1.245,-.853,0,0],
  ])
  wave(root,m,'Fringe wisps R','#44303b',[
    [-.126,1.883,.716,.006,.004],[.112,1.732,1.043,.024,.018],[.327,1.44,1.055,.018,.015],
    [.533,1.198,.981,.013,.01],[.802,1.036,.775,.001,.001],
  ],forward,true)
  wave(root,m,'Parting L','#493542',[
    [-.116,2.036,.488,.031,.014],[-.299,2.1,.578,.188,.149],[-.549,1.871,.756,.242,.174],
    [-.774,1.503,.744,.231,.15],[-.985,1.203,.572,.202,.132],
    [-1.079,.942,.301,.159,.091],[-1.087,.789,.181,.085,.059],[-1.051,.644,.218,0,0],
  ])
  wave(root,m,'Fringe L','#423039',[
    [-.072,1.938,.596,.005,.003],[-.242,1.917,.818,.115,.073],[-.477,1.761,.924,.146,.089],
    [-.672,1.437,.919,.118,.072],[-.875,1.164,.774,.116,.075],
    [-1.042,.945,.55,.078,.054],[-1.082,.764,.465,.029,.026],[-.981,.593,.454,0,0],
  ])
  wave(root,m,'Silhouette L','#402c37',[
    [-.157,2.09,.322,.04,.032],[-.419,2.14,.345,.172,.136],[-.846,1.803,.456,.205,.123],
    [-1.086,1.361,.299,.247,.114],[-1.137,1.104,-.218,.165,.097],[-.891,1.097,-.777,0,0],
  ])
  wave(root,m,'Loose curl','#52363e',[
    [-.329,1.82,.881,0,0],[-.562,1.58,1.007,.019,.019],[-.822,1.278,.899,.018,.017],
    [-1.047,.994,.693,.017,.016],[-1.108,.775,.592,.011,.01],[-.998,.576,.512,0,0],
  ],forward,true)
  for(const s of sides) {
    wave(root,m,'Tucked temple '+s,'#392632',[
      [s*.938,1.34,.525,.01,.006],[s*.989,1.072,.427,.192,.109],[s*.928,.794,.436,.136,.113],
      [s*.916,.604,.419,.086,.069],[s*.865,.388,.47,.043,.041],[s*.766,.236,.483,0,0],
    ],p=>new Vector3(p.x*.68,0,1))
    wave(root,m,'Side tendril '+s,'#4b343c',[
      [s*.952,1.11,.617,.009,.003],[s*.887,.793,.578,.027,.024],
      [s*.862,.572,.511,.024,.016],[s*.804,.334,.563,.016,.011],[s*.707,.221,.558,0,0],
    ],forward,true)
  }
}

function lengths(root:Group,m:MeshStandardMaterial) {
  const bulk=[[0,.002,.002,-.88],[.063,.611,.295,-.873],[.192,.995,.425,-.81],
    [.387,1.079,.506,-.723],[.646,1.039,.526,-.662],[.84,1.057,.602,-.532],[1,.934,.522,-.336]]
  patch(root,'Hair mantle',m,108,52,(u,t,c)=>{
    const a=(u-.5)*tau,b=a+.121*Math.sin(t*pi*2)
    c.set('#30202b').multiplyScalar(.88+.123*Math.cos(17*b))
    return [section(bulk,t,1)*Math.sin(a)+.062*Math.sin(6*t),blend(-1.995,1.16,t),section(bulk,t,3)+section(bulk,t,2)*Math.cos(a)+.017*Math.cos(17*b)]
  },{wrap:true})
  for(let i=0;i<15;i++) {
    const a=-1.55+3.1*i/14,x=Math.sin(a),z=-Math.cos(a),f=Math.sin(13.645*i),s=i<7?-1:1
    const tint=['#392733','#44303d','#3d2b37','#3e2935'][i%4]
    const tail=-1.963+.393*x*x+.082*f
    wave(root,m,'Cascade '+i,tint,[
      [x*.64,1.54,z*.791-.162,.016,.014],[x*1.023,1.026,z*.748-.485,.208,.133],
      [x*1.026,.206,z*.601-.718,.213,.112],[x*1.084-.069,-.58,z*.549-.76,.217,.139],
      [x*1.088+.05*f,-1.18,z*.481-.817,.183,.146],
      [x*.876+.135*f,tail+.22,z*.349-.866,.127,.104],[x*.621-.083*s+.112*f,tail+.058*f,z*.184-.984,.002,.002],
    ],()=>new Vector3(x,0,z))
  }
  for(const s of sides) {
    wave(root,m,'Outer wave '+s,'#402c39',[
      [s*.955,1.17,-.148,.015,.016],[s*1.015,.608,-.331,.272,.126],[s*.987,-.016,-.278,.269,.125],
      [s*1.065,-.748,-.316,.281,.124],[s*1.043,-1.236,-.435,.206,.107],
      [s*.876,-1.584,-.581,.117,.069],[s*.684,-1.738,-.71,0,0],
    ],p=>new Vector3(.78*p.x,0,.91))
  }
}

export function makeHair() {
  const root=new Group(),m=silk()
  root.name='Half-up hairstyle'
  patch(root,'Crown',m,108,50,(u,v,c)=>{
    const a=(u-.5)*tau,cs=Math.cos(a)
    const h=.42+1.347*clamp((cs-.047)/.954)**1.54+.067*bell((a+.103)/.24,0)
    const phi=Math.acos((h-1.13)/1.174)*(1-.999*v)
    const r=Math.sin(phi)**.949*(1+.01*Math.sin(a*17+v))
    c.set('#33242f').multiplyScalar(.9+.14*Math.cos(a*18))
    return [1.12*Math.sin(a)*r,1.13+1.174*Math.cos(phi),-.052+1.172*cs*r]
  },{wrap:true})
  lengths(root,m)
  for(const s of sides) {
    for(let i=0;i<5;i++) {
      const r=i/4
      wave(root,m,'Half-up sweep '+s+' '+i,i%2?'#44313e':'#3d2c39',[
        [-.09,2.175,.074+r*.32,.003,.01],[s*(.119+.579*r),2.24-.199*r,.022+.26*r,.184,.084],
        [s*(.161+.925*r),2.103-.637*r,-.577+.616*r,.262,.095],
        [s*(.138+.912*r),1.932-.67*r,-.879+.427*r,.227,.076],
        [s*(.087+.662*r),1.658-.47*r,-1.074+.176*r,.212,.072],
        [s*.143,1.29-.08*r,-1.215,.118,.064],[0,1.242,-1.183,0,0],
      ])
    }
  }
  bangs(root,m)
  return root
}

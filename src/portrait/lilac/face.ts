import { Color, Group } from 'three'
import { bell, blend, clamp, patch, pigment, matte, pi, section, sides, sq, tau, texture, type Patch } from '../sculpt'
import { addEyes } from './eyes'

// The chin is y = 0. Each horizontal section records width and the front and rear poles.
const contour = [
  [0,.00001,.576,.57599],[.015,.195,.68,.258],[.052,.365,.748,-.038],
  [.126,.532,.829,-.32],[.229,.658,.883,-.528],[.348,.742,.914,-.686],
  [.483,.779,.931,-.812],[.679,.804,.938,-.912],[.904,.846,.944,-.959],
  [1.142,.852,.936,-.972],[1.372,.832,.898,-.947],[1.603,.765,.79,-.88],
  [1.829,.629,.629,-.731],[2.01,.426,.389,-.531],[2.087,.232,.189,-.3],
  [2.119,.00001,-.05,-.05001],
]

export function depth(x:number,y:number) {
  const q=x/section(contour,y,1),k=Math.sqrt(Math.max(0,1-q*q))
  const front=section(contour,y,2),back=section(contour,y,3)
  const plane=front+(k-1)*(front-back)*.5
  const lateral=Math.abs(x)
  // Softly bridge the outer orbit to the hairline without adding width at the jaw.
  const temples=.057*bell((lateral-.68)/.181,(y-.858)/.287)
  const cheeks=.032*bell((lateral-.448)/.23,(y-.435)/.178)
  const sockets=.036*bell((lateral-.371)/.223,(y-.776)/.186)
  const button=.027*bell(x/.054,(y-.464)/.051)+.017*bell(x/.064,(y-.521)/.106)
  const lips=.013*bell(x/.132,(y-.266)/.04)-.006*bell((lateral-.159)/.033,(y-.341)/.024)
  return plane+k*(.168*q*q+temples+cheeks-sockets+button+lips)
}

function complexion(boy:boolean) {
  return texture(1024,1024,c=>{
    c.fillStyle='#ffe7d7'
    c.fillRect(0,0,1024,1024)
    c.setTransform(474,0,0,-474,512,1024)
    const bloom=(x:number,y:number,w:number,h:number,tint:string)=>{
      c.save()
      c.translate(x,y)
      c.scale(w,h)
      const gradient=c.createRadialGradient(0,0,0,0,0,1)
      gradient.addColorStop(0,tint)
      gradient.addColorStop(1,tint.slice(0,7)+'00')
      c.fillStyle=gradient
      c.fillRect(-1,-1,2,2)
      c.restore()
    }
    bloom(0,.814,.854,.83,'#fff6e998')
    bloom(0,.486,.107,.071,'#ffaa8739')
    bloom(0,.438,.062,.025,'#e2977b35')
    bloom(-.011,.49,.024,.011,'#fff9ee57')
    const lip=boy?.002:-.009
    bloom(0,.291+lip,.213,.079,boy?'#f7766724':'#f7766749')
    bloom(0,.252+lip,.099,.018,boy?'#ff90832a':'#ff908367')
    bloom(-.013,.256+lip,.06,.009,boy?'#fff6d747':'#fff6d7d0')
    for(const s of sides) {
      bloom(.39*s,.832,.339,.226,'#b967505e')
      bloom(.387*s,.575,.236,.061,'#cc594c30')
      bloom(.53*s,.449,.321,.219,boy?'#ff92703e':'#ff896e1b')
      bloom(.561*s,.442,.204,.136,boy?'#ff967f1d':'#ff967f0c')
      bloom(.154*s,(boy?.315:.322),.027,.021,boy?'#d9584b44':'#d9584b61')
      c.strokeStyle='#ed857810'
      c.lineWidth=.0045
      c.lineCap='round'
      for(let j=-2;!boy&&j<=2;j++) {
        const x=.531*s+j*.027,y=.453+.005*s*j
        c.beginPath()
        c.moveTo(x-.009,y-.021)
        c.lineTo(x+.013,y+.017)
        c.stroke()
      }
    }
  })
}

function ears(group:Group,boy:boolean) {
  const mat=matte('#ffffff',.935,.135)
  const sections=[[0,.001,.105],[.34,.37,.093],[.53,.59,.155],[.692,.804,.168],
    [.807,.986,.114],[.873,1,.073],[.965,.697,-.019],[1,.004,-.051]]
  for(const s of sides) {
    patch(group,'Ear '+s,mat,36,24,(u,v,c)=>{
      const a=tau*u,r=section(sections,v,1)
      const x=r*(boy?.125:.14)*Math.sin(a),y=r*(boy?.174:.197)*Math.cos(a)
      const z=section(sections,v,2)+.043*bell((x+.049)/.057,(y+.067)/.071)
      c.set('#f79f8a').lerp(new Color('#ffdac4'),clamp(v*3-1))
      return [s*((boy?.791:.799)+x+.21*y+z*.095),.507+y,.048+z-.38*x]
    },{wrap:true,reverse:s===-1})
  }
}

export function makeFace(style:'lilac'|'sky'='lilac') {
  const boy=style==='sky'
  const group=new Group()
  group.name='Face'
  const mat=matte('#ffffff',.941,.093)
  mat.map=complexion(boy)
  const shadow=new Color('#ed9983')
  const skin=(happy:boolean):Patch=>(u,v,c)=>{
    const y=2.119*(1-Math.cos(pi*v))*.5,a=(u-.5)*tau
    const x=section(contour,y,1)*Math.sin(a),cs=Math.cos(a)
    const z=cs>0?depth(x,y):blend(section(contour,y,3),section(contour,y,2),.5+.5*cs)
    const hairline=x<.1?1.52-.678*Math.min(1,Math.abs(x-.1)*1.54):1.526-.65*Math.abs(x-.1)
    const occlusion=.082*clamp((y-hairline+.18)/.264)+.078*clamp((y-1.14)/.55)
    c.lerp(shadow,clamp(occlusion+.148*sq(x)+.115*clamp((.111-y)/.11)))
    const lift=happy?Math.max(0,cs)*bell((Math.abs(x)-.454)/.158,(y-.443)/.12):0
    // Only taper the lateral cheek below the eye. The smile and orbits
    // stay on the same surface, including at the end of the smile morph.
    const taper=boy?.025*bell((y-.394)/.184,0)*clamp((Math.abs(x)-.48)/.24)**2:0
    const jaw=((boy?-.022:-.008)*bell((y-.26)/.226,0)-taper)*sq(Math.sin(a))
    return [x*(1+jaw),y+.022*lift,z+.025*lift]
  }
  patch(group,'Face sculpt',mat,148,118,skin(false),{
    wrap:true,smile:skin(true),uv:([x,y,z])=>[z<0?(boy&&x>0?.996:.004):.5+x*474/1024,y*474/1024],
  })
  ears(group,boy)
  addEyes(group,depth,boy)
  const smile=(happy:boolean):Patch=>(u,v,c)=>{
    const p=2*u-1,x=p*(happy?.176:boy?.15:.157),edge=sq(p)
    const thickness=Math.sin(pi*u)**.62
    const arc=(boy?.293:.283)+edge*(happy?.047:boy?.018:.028)+edge*edge*.009+p*(boy?-.008:.006)
    const y=arc+thickness*(v-.72)*(boy?(happy?.034:.016):(happy?.052:.029))
    c.set('#941e20').lerp(new Color('#ff9682'),(1-v)**.84)
    c.lerp(new Color('#c1422f'),.27*(1-edge))
    return [x,y,depth(x,y)+.003+.002*thickness*Math.sin(pi*v)]
  }
  patch(group,'Rose smile',pigment('#ffffff',.85),52,10,smile(false),{smile:smile(true)})
  group.scale.x=boy?1.028:.991
  return group
}

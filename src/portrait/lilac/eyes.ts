import { Color, Group } from 'three'
import { blend, clamp, patch, matte, pigment, pi, sides, tau, texture, type Patch } from '../sculpt'

type Depth=(x:number,y:number)=>number

function paintIris(boy:boolean) {
  return texture(768,768,c=>{
    c.fillStyle='#f5f3f1'
    c.fillRect(0,0,768,768)
    c.setTransform(1200,0,0,1200,384,384)
    const oval=(x:number,y:number,w:number,h:number,fill:string|CanvasGradient)=>{
      c.fillStyle=fill
      c.beginPath()
      c.ellipse(x,y,w,h,0,0,tau)
      c.fill()
    }
    // Dark limbal rim with a warm, translucent lower iris. Both eyes share
    // these texture coordinates, so their reflections face the same light.
    const iris=c.createLinearGradient(0,-.167,0,.19)
    iris.addColorStop(0,'#100d16')
    iris.addColorStop(.3,boy?'#1c1416':'#19131b')
    iris.addColorStop(.55,boy?'#402924':'#362229')
    iris.addColorStop(.78,boy?'#86554a':'#784e4b')
    iris.addColorStop(1,boy?'#af7a63':'#af7b71')
    oval(0,0,.17,.199,'#241419')
    oval(0,.003,.157,.189,iris)
    // Vary the length of each radial marking and keep it under the glaze.
    for(let j=0;j<120;j++){
      const a=j*tau/120+.007*Math.sin(3.7*j),r=.102+.019*Math.sin(8.1*j)
      const end=.167+.013*Math.sin(2.31*j)
      c.beginPath()
      c.moveTo(.84*r*Math.sin(a),r*Math.cos(a))
      c.lineTo(.85*end*Math.sin(a),end*Math.cos(a))
      c.strokeStyle=j%3?'#ffcaad0b':'#240f1a16'
      c.lineWidth=.001+.0025*(.5+.5*Math.cos(5.6*j))
      c.stroke()
    }
    const bounce=c.createRadialGradient(-.02,.144,.008,-.02,.144,.146)
    bounce.addColorStop(0,boy?'#ffd4ac44':'#fec2b337')
    bounce.addColorStop(.68,'#f9b89e1b')
    bounce.addColorStop(1,'#ed884400')
    oval(0,0,.154,.187,bounce)
    const pupil=c.createLinearGradient(0,-.115,0,.101)
    pupil.addColorStop(0,'#0d0b13')
    pupil.addColorStop(.64,'#100c10')
    pupil.addColorStop(1,boy?'#251719':'#24151a')
    oval(0,-.002,.089,.098,pupil)
    // A cool reflected arc, with a single clean catchlight just above
    // the pupil. Keep the edge distinct at the island's smaller scale.
    c.save()
    c.beginPath()
    c.ellipse(0,.001,.157,.188,0,0,tau)
    c.clip()
    const sky=c.createLinearGradient(0,-.158,0,-.012)
    sky.addColorStop(0,'#9caff313')
    sky.addColorStop(.64,'#b8c4ff1b')
    sky.addColorStop(1,'#9eafe900')
    c.beginPath()
    c.moveTo(-.17,-.16)
    c.lineTo(.17,-.16)
    c.lineTo(.17,-.032)
    c.bezierCurveTo(.085,-.066,-.049,-.079,-.17,.014)
    c.closePath()
    c.fillStyle=sky
    c.fill()
    c.restore()
    const glint=c.createRadialGradient(.061,-.082,.019,.061,-.082,.044)
    glint.addColorStop(0,'#fcf9ff48')
    glint.addColorStop(1,'#f2f5ff00')
    oval(.061,-.082,.044,.044,glint)
    oval(.061,-.082,boy?.029:.03,.027,'#f8fcff')
  })
}

function eyelid(p:number,upper:boolean,happy:boolean,boy:boolean) {
  const arc=Math.sqrt(Math.max(0,1-p*p))
  const base=boy?.717+.012*p:.69+.026*p
  if(happy)return base-.013+.079*(1-p*p)+(upper?.0007:-.0007)*arc
  if(boy)return base+.90*(upper?.187:-.164)*arc**(upper?.93:1.21)*(1-.068*p)
  return base+.92*(upper?.206:-.172)*arc**(upper?.94:1.19)*(1-.082*p)
}

export function addEyes(group:Group,z:Depth,boy=false) {
  const factor=boy?.90:.92
  const separation=boy?.383:.416,halfWidth=factor*(boy?.196:.224)
  const lid=(p:number,upper:boolean,happy:boolean)=>eyelid(p,upper,happy,boy)
  const irisWidth=factor*(boy?.536:.57),irisHeight=factor*(boy?.595:.627),irisY=boy?.738:.701
  const lens=matte('#ffffff',.77,.103),hair=pigment('#ffffff',.9)
  lens.map=paintIris(boy)
  lens.emissive.set('#ffffff')
  lens.emissiveMap=lens.map
  lens.emissiveIntensity=.144
  for(const s of sides) {
    const reverse=s===-1
    const ball=(happy:boolean):Patch=>(u,v,c)=>{
      const p=-Math.cos(pi*u),x=s*(separation+p*halfWidth)
      const y=blend(lid(p,false,happy),lid(p,true,happy),v)
      const bulge=happy?.0002:.0026+.032*Math.max(0,4*v*(1-v)*(1-p*p))**.89
      c.set('#ffffff').lerp(new Color('#925f5d'),clamp(.77*v**4.8+.085*(1-v)**8+.29*p**6))
      return [x,y,z(x,y)+bulge]
    }
    patch(group,'Eye '+s,lens,44,28,ball(false),{
      reverse,smile:ball(true),uv:([x,y])=>[.5+(x-s*(separation-.029))/irisWidth,.5+(y-irisY)/irisHeight],
    })
    const rim=(happy:boolean):Patch=>(u,v,c)=>{
      const p=-Math.cos(pi*u),x=s*(separation+p*halfWidth)
      const w=Math.sin(pi*u)**.68
      const y=lid(p,false,happy)-(1-v)*(happy?.001:.011)*w
      c.set('#fcd5bc').lerp(new Color('#9d5e51'),(.26+.49*p*p+.134*p)*v)
      return [x,y,z(x,y)+.0017]
    }
    patch(group,'Lower lid '+s,hair,48,4,rim(false),{reverse,smile:rim(true)})
    // Sample around the opening by angle. Offsetting along the normal
    // keeps the line full at the outside corner, where a vertical strip
    // would vanish. The closed pose still collapses onto the smile arc.
    const liner=(happy:boolean):Patch=>(u,v,c)=>{
      const a=pi*u,p=-Math.cos(a),y0=lid(p,true,happy)
      const t=Math.sin(a)
      const slope=(lid(-Math.cos(a+.001),true,happy)-lid(-Math.cos(a-.001),true,happy))/.002
      const dx=halfWidth*t,len=Math.hypot(dx,slope)||1
      const inner=clamp((u-.019)/.38)
      const outer=clamp((1-u)/.209)
      const weight=inner**.95*outer**.72*(.87+.435*p+.175*p*p)
      const thick=happy?.034*t**.54*(1+.83*p):(boy?.041:.057)*weight
      const offset=(v-(happy?.27:boy?.52:.358))*thick
      // Two small flicks on the rim itself, clear of the glasses.
      const flick=boy&&!happy?v*v*(.012*clamp(1-52*Math.abs(u-44/52))
        +.017*clamp(1-52*Math.abs(u-47/52))):0
      const x=s*(separation+halfWidth*p+flick-(happy?0:slope/len*offset))
      const y=y0+(happy?offset:dx/len*offset-.018*clamp(p)**15+.48*flick)
      const d=happy?.004:.006+.011*(1-v)*t
      c.set('#180e12').lerp(new Color('#4a2520'),v*v*.25+.19*clamp(-p))
      return [x,y,z(x,y)+d+.002*Math.sin(pi*v)]
    }
    patch(group,'Upper lash '+s,hair,52,4,liner(false),{reverse,smile:liner(true)})
    for(let j=0;j<(boy?0:3);j++) {
      // Each patch holds two tapered tips. Fan them out from different
      // points along the lid without adding meshes or expression channels.
      const taper=(happy:boolean):Patch=>(u,v,c)=>{
        const angle=pi*(.626+.105*j+.105*u),q=-Math.cos(angle)
        const first=u<.5,tip=first?.25:.75
        const tuft=clamp(1-4*Math.abs(u-tip))**1.36
        const reach=(first?[.039,.046,.042]:[.043,.052,.051])[j]
        const r=v*(.016+reach*tuft)
        const bend=angle-pi*.5+.186-.22*tuft*v
        const x=s*(separation+halfWidth*q+r*(happy?.79:Math.sin(bend)))
        const y=lid(q,true,happy)+(happy?.004+.31*r:.006+r*Math.cos(bend))
        c.set('#211116').lerp(new Color('#4e211c'),.25*v)
        return [x,y,z(x,y)+.008+.002*v]
      }
      patch(group,'Eyelash '+s+' '+j,hair,12,3,taper(false),{reverse,smile:taper(true)})
    }
    const crease=(happy:boolean):Patch=>(u,v,c)=>{
      const p=1.65*u-.832,x=s*(separation+halfWidth*p)
      const y=lid(p,true,happy)+(boy?.037:.05)+(v-.5)*.012*Math.sin(pi*u)**.66
      c.set(v===0?'#fff1d8':'#9c5347').lerp(new Color('#ffdbc7'),happy?.96:.19+.67*Math.abs(2*u-1))
      return [x,y,z(x,y)+.0019]
    }
    patch(group,'Eyelid '+s,hair,36,2,crease(false),{reverse,smile:crease(true)})
    const brow=(happy:boolean):Patch=>(u,v,c)=>{
      const x=s*(boy?.18+.409*u:.195+.361*u)
      const h=boy?.071*Math.sin(pi*u)**.43*(1.28-.65*u):.063*Math.sin(pi*u)**.57*(1.37-u)
      const y=(boy?1.064+.069*Math.sin(pi*u)-u*.031:1.066+.056*Math.sin(pi*u)-u*.019)+(v-.5)*h+(happy?.015:0)
      c.set(boy?'#35242a':'#543537').lerp(new Color('#bf886b'),.064+.2*(1-v)**2+.115*Math.cos(u*5.4)**4)
      return [x,y,z(x,y)+.003+.004*Math.sin(v*pi)]
    }
    patch(group,'Brow '+s,hair,38,6,brow(false),{reverse,smile:brow(true)})
  }
}

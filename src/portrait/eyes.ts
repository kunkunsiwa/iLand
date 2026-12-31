import { Color, Group } from 'three'
import { bell, blend, clamp, patch, pigment, pi, sides, sq, tau, texture, type Patch, type Point } from './sculpt'
import { faceDepth } from './face'

const half=.221,center=.425
function eyeTexture() {
  return texture(768,768,c=>{
    c.fillStyle='#fff9f5'
    c.fillRect(0,0,768,768)
    c.setTransform(1280,0,0,1280,384,384)
    function ellipse(x:number,y:number,rx:number,ry:number,fill:CanvasGradient|string) {
      c.beginPath()
      c.ellipse(x,y,rx,ry,0,0,tau)
      c.fillStyle=fill
      c.fill()
    }
    const iris=c.createLinearGradient(0,-.16,0,.171)
    iris.addColorStop(0,'#1d131c')
    iris.addColorStop(.47,'#3e2224')
    iris.addColorStop(.78,'#915136')
    iris.addColorStop(1,'#bf7147')
    ellipse(0,0,.136,.173,'#442228')
    ellipse(0,0,.128,.164,iris)
    c.save()
    c.scale(.781,1)
    for(let j=0;j<146;j++) {
      const a=j*tau/146,r=.115+.019*Math.cos(j*4.18)
      c.beginPath()
      c.moveTo(r*Math.sin(a),r*Math.cos(a))
      c.lineTo(.16*Math.sin(a+.01),.16*Math.cos(a+.01))
      c.strokeStyle=j%3?'#ffd28b14':'#34161632'
      c.lineWidth=.0027
      c.stroke()
    }
    c.restore()
    ellipse(0,-.009,.087,.114,'#24151d')
    const gleam=c.createLinearGradient(0,-.15,0,-.016)
    gleam.addColorStop(0,'#dbc0ec65')
    gleam.addColorStop(1,'#f2dafa00')
    ellipse(.004,-.064,.116,.068,gleam)
    ellipse(-.045,-.068,.023,.025,'#fffefa')
    ellipse(.056,.085,.009,.01,'#ffdeb4')
    ellipse(.074,.066,.004,.004,'#ffddb0')
    ellipse(-.048,.105,.028,.008,'#f6a75969')
  })
}

function rim(p:number,upper:boolean,closed:boolean) {
  const h=Math.sqrt(Math.max(0,1-p*p))
  const base=.79+.016*p
  if(closed)return base-.024+.086*(1-p*p)+(upper?.0005:-.0005)*h
  return base+(upper?.171:-.124)*h*(1-.115*p)
}

function lashes(s:number,smile:boolean):Patch {
  return (u,v,c)=>{
    const p=2*u-1,x=s*(center+half*p)
    const y0=rim(p,true,smile)
    const t=Math.sin(u*pi)**.53*(1+.62*p)
    const y=y0+t*(v-.22)*(smile?.036:.039)
    c.set('#341a21').lerp(new Color('#58312c'),.16+.59*v)
    return [x,y,Math.max(faceDepth(x,y),faceDepth(x,y0))+.0045+.007*t*Math.sin(v*pi)]
  }
}

function flick(s:number,smile:boolean,j:number):Patch {
  return (u,v,c)=>{
    const p=.69+j*.092
    const x=s*(center+half*p+(.107-.009*j)*u)
    const y=rim(p,true,smile)+(smile?.007:-.008)+u*(smile?-.008:.005+j*.01)+u*u*.031+(v-(smile?.18:.38))*(smile?.024:.044-.008*j)*(1-u)**1.25
    c.set('#412126')
    return [x,y,faceDepth(x,y)+.004]
  }
}

export function makeEyes(group:Group) {
  const white=pigment('#ffffff',.54),hair=pigment('#ffffff',.82)
  white.map=eyeTexture()
  for(const s of sides) {
    const reverse=s===-1
    const lens=(smile:boolean):Patch=>(u,v,c)=>{
      const p=-Math.cos(pi*u),x=s*(center+half*p)
      const y=blend(rim(p,false,smile),rim(p,true,smile),v)
      const z=faceDepth(x,y)+(smile?.0002:.003+.061*Math.pow(4*v*(1-v)*(1-sq(p)),.86))
      c.set('#fff9f6').lerp(new Color('#b67069'),clamp(.74*v**5+.27*(1-v)**7+.38*p**6))
      return [x,y,z]
    }
    patch(group,'Eye '+s,white,60,32,lens(false),{
      reverse,smile:lens(true),uv:([x,y])=>[.5+(x-s*(center-.026))/.6,.5+(y-.829)/.6],
    })
    patch(group,'Upper eyelid '+s,hair,60,5,lashes(s,false),{reverse,smile:lashes(s,true)})
    for(let j=0;j<3;j++)patch(group,'Lash '+s+' '+j,hair,15,3,flick(s,false,j),{reverse,smile:flick(s,true,j)})
    const crease=(closed:boolean):Patch=>(u,v,c)=>{
      const p=1.74*u-.92,x=s*(center+half*p)
      const y=rim(p,true,closed)+.064-.017*p+.009*v*Math.sin(pi*u)
      c.set('#ebac92').lerp(new Color('#ffdcc6'),closed?1:Math.abs(u-.5)*1.45)
      return [x,y,faceDepth(x,y)+.0014]
    }
    patch(group,'Lid fold '+s,hair,40,2,crease(false),{reverse,smile:crease(true)})
    const brow=(closed:boolean):Patch=>(u,v,c)=>{
      const x=s*(.18+.461*u)
      const y=1.148+.059*Math.sin(pi*u)-.023*u+(v-.5)*.062*Math.sin(pi*(.001+.998*u))**.48*(1.23-.54*u)+(closed?.014:0)
      const z=faceDepth(x,y)+.004+.009*Math.sin(pi*u)*Math.sin(pi*v)
      c.set('#503436').lerp(new Color('#986451'),.29*Math.cos(pi*v)+.17+bell(u/.11,0)*.18)
      return [x,y,z]
    }
    patch(group,'Brow '+s,hair,40,8,brow(false),{reverse,smile:brow(true)})
  }
}

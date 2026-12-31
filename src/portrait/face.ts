import { Color, Group } from 'three'
import { bell, blend, clamp, oval, patch, pigment, pi, section, sides, sq, tau, texture, type Patch, type Point } from './sculpt'
import { makeEyes } from './eyes'

// y, half-width, front, back. The origin is the underside of the chin.
const sections=[
  [0,.01,.505,.49],[.016,.235,.681,.092],[.076,.438,.826,-.221],
  [.16,.635,.9,-.494],[.29,.817,.958,-.726],[.456,.928,.991,-.887],
  [.6,.964,1.001,-.969],[.804,.973,.983,-1.034],[1.04,.987,.996,-1.071],
  [1.32,1.004,.992,-1.066],[1.55,.957,.935,-1.018],[1.76,.849,.793,-.9],
  [1.98,.618,.534,-.742],[2.118,.349,.249,-.469],[2.174,.012,-.097,-.124],
]
const radius=(y:number)=>section(sections,y,1)
const front=(y:number)=>section(sections,y,2)
const back=(y:number)=>section(sections,y,3)
export function smileLine(p:number) {return .336+.034*sq(p)+.003*sq(sq(p))}
export function faceDepth(x:number,y:number) {
  const w=radius(y),cs=Math.sqrt(Math.max(0,1-sq(x/w)))
  const z=front(y),d=(z-back(y))/2
  const cheek=bell((Math.abs(x)-.499)/.243,(y-.562)/.213)
  const socket=bell((Math.abs(x)-.42)/.235,(y-.85)/.15)
  const nose=.06*bell(x/.071,(y-.564)/.068)+.027*bell(x/.075,(y-.633)/.126)
  const mouth=.011*bell(x/.155,(y-.316)/.039)-.006*bell(x/.172,(y-smileLine(x/.198))/.028)
  return z+d*(cs-1)+cs*(.131*sq(x/w)+.034*cheek-.037*socket+nose+mouth)
}

function cheeks() {
  return texture(1024,1024,ctx=>{
    ctx.fillStyle='#ffdbc6'
    ctx.fillRect(0,0,1024,1024)
    ctx.setTransform(465,0,0,-465,512,1024)
    function glow(x:number,y:number,w:number,h:number,c:string) {
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(w,h)
      const gradient=ctx.createRadialGradient(0,0,.01,0,0,1)
      gradient.addColorStop(0,c)
      gradient.addColorStop(1,c.slice(0,7)+'00')
      ctx.fillStyle=gradient
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
    glow(0,1.02,.83,1.05,'#fff4da86')
    glow(0,.33,.296,.104,'#fa81674d')
    glow(0,.56,.119,.079,'#ff896546')
    glow(0,.532,.05,.035,'#cb67472e')
    glow(0,.591,.034,.021,'#fff2d8cc')
    glow(0,.269,.113,.04,'#ffac9168')
    for(const s of sides) {
      glow(s*.444,.865,.364,.254,'#e7796365')
      glow(s*.483,.684,.348,.124,'#dc675651')
      glow(s*.566,.494,.351,.21,'#ff707482')
      glow(s*.541,.478,.258,.121,'#fe7e806c')
      glow(s*.2,.371,.04,.035,'#dd4d3e60')
      ctx.lineCap='round'
      ctx.lineWidth=.006
      ctx.strokeStyle='#eb62635c'
      for(let i=-2;i<=2;i++) {
        const x=.534*s+i*.049,y=.474+.007*i*s
        ctx.beginPath()
        ctx.moveTo(x-.015,y-.024)
        ctx.lineTo(x+.014,y+.023)
        ctx.stroke()
      }
    }
    ctx.beginPath()
    ctx.moveTo(-.054,.311)
    ctx.quadraticCurveTo(-.018,.304,.017,.314)
    ctx.lineWidth=.008
    ctx.strokeStyle='#fff4cd99'
    ctx.stroke()
  })
}

function ears(group:Group) {
  const ear=pigment('#ffffff',.8)
  for(const s of sides) {
    const profile=[[0,.001,.116],[.33,.39,.121],[.51,.58,.166],[.65,.71,.203],[.77,.92,.185],[.85,1,.124],[.96,.76,.012],[1,.001,-.007]]
    patch(group,'Ear '+s,ear,44,28,(u,v,c)=>{
      const a=tau*u,r=section(profile,v,1)
      const dx=r*.187*Math.sin(a),dy=r*.197*Math.cos(a)
      const depth=section(profile,v,2)
      c.set('#f49c83').lerp(new Color('#ffcab0'),clamp(v*2.9-1.09))
      return [s*(.955+dx+dy*.21+depth*.13),.456+dy,.065+depth-.35*dx]
    },{wrap:true,reverse:s===-1})
    oval(group,'Ear fold '+s,'#ffc1a6',[s*.953,.398,.197],[.045,.059,.032],-.2*s)
  }
}

export function makeFace() {
  const group=new Group()
  group.name='Portrait'
  const skin=pigment('#ffffff',.8)
  skin.map=cheeks()
  patch(group,'Cheeks and nose',skin,184,142,(u,v,c)=>{
    const y=2.174*(.5-.5*Math.cos(pi*v)),a=tau*(u-.5)
    const x=radius(y)*Math.sin(a),cs=Math.cos(a)
    const depth=cs>=0?faceDepth(x,y):blend(back(y),front(y),(1+cs)*.5)
    const shade=clamp(.134*sq(x)+.35*clamp((y-1.02)/.69)+.14*clamp((.19-y)/.16))
    c.set('#ffffff').lerp(new Color('#e2917a'),shade)
    return [x,y,depth]
  },{wrap:true,uv:([x,y,z])=>[z<0?.005:.5+x*465/1024,y*465/1024]})
  ears(group)
  makeEyes(group)
  const lips=pigment('#ad3e32',.89)
  function mouth(smile:boolean):Patch {
    return (u,v,c):Point=>{
      const p=u*2-1,x=p*(smile?.222:.196)
      const t=Math.sin(pi*u)**.56,y=smileLine(p)+(smile?.02*p*p:0)+(v-.5)*t*.019
      c.set('#b04435').lerp(new Color('#ef7155'),Math.pow(1-v,2))
      return [x,y,faceDepth(x,y)+.0021+.003*t*Math.sin(pi*v)]
    }
  }
  patch(group,'Smile',lips,60,6,mouth(false),{smile:mouth(true)})
  return group
}

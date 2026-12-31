import { CanvasTexture, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three'
import { animalPart, type XYZ } from './animalParts'
import { fabric, profile, sides, skin, surface, tau, type Row } from './residentStyle'

// Front projection keeps the facial features in the same coordinates as the sculpt.
function faceMap(girl:boolean) {
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const ctx=c.getContext('2d')!
  ctx.setTransform(1024/24,0,0,-1024/24,512,1024)
  ctx.fillStyle=skin
  ctx.fillRect(-12,0,24,24)
  ctx.lineCap='round'
  ctx.lineJoin='round'
  function oval(x:number,y:number,w:number,h:number,color:string|CanvasGradient) {
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,0,0,tau)
    ctx.fillStyle=color
    ctx.fill()
  }
  function haze(x:number,y:number,w:number,h:number,color:string) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w,h)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,color.slice(0,7)+'00')
    oval(0,0,1,1,g)
    ctx.restore()
  }
  function fill(path:string,color:string|CanvasGradient) {
    ctx.fillStyle=color
    ctx.fill(new Path2D(path))
  }
  function stroke(path:string,color:string,width:number) {
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke(new Path2D(path))
  }
  haze(0,12,7,10,'#fff1cf95')
  haze(0,3.9,2.7,1.05,'#e6656370')
  haze(0,2.25,1.35,.38,'#ba615321')
  for(const side of sides) {
    ctx.save()
    ctx.scale(side,1)
    haze(5.15,7.26,3.45,2.24,girl?'#fa788152':'#fc86853e')
    haze(5.25,7.24,2.44,.9,'#ffae9c46')
    haze(3.5,10.3,3.5,2.45,'#bb64557a')
    haze(3.45,8.78,2.63,.77,'#da7e6369')
    haze(1.04,7.6,.65,1.42,'#d7826b3b')
    ctx.translate(3.45,girl?9.72:9.89)
    ctx.scale(girl?1.02:1,girl?1.04:.96)
    const lid='M-2.01,-.11 C-1.35,1.28 .72,1.68 1.99,.42 Q1.7,-.86 .18,-1.04 Q-1.26,-1.09 -2.01,-.11 Z'
    const sclera=ctx.createLinearGradient(0,-1,0,1.23)
    sclera.addColorStop(0,'#fffefa')
    sclera.addColorStop(.55,'#fff5ec')
    sclera.addColorStop(1,'#b98182')
    fill(lid,sclera)
    ctx.save()
    ctx.clip(new Path2D(lid))
    const iris=ctx.createLinearGradient(0,-1.14,0,1)
    iris.addColorStop(0,'#ad6a41')
    iris.addColorStop(.35,'#79452f')
    iris.addColorStop(.76,'#422a27')
    iris.addColorStop(1,'#20171d')
    const ir=girl?1.10:1.026
    oval(-.17,.04,ir,ir*1.065,'#331d22')
    oval(-.17,.08,ir-.115,ir,iris)
    oval(-.18,.17,ir*.57,ir*.72,'#211620')
    haze(-.15,-.69,.54,.21,'#ffce8090')
    oval(-.15-.41*side,.52,.245,.235,'#fffdfa')
    oval(-.15+.45*side,-.43,.092,.097,'#ffe7bd')
    ctx.restore()
    fill('M-2.06,-.2 C-1.53,1.13 .55,1.66 1.89,.26 L2.39,.83 Q2.09,.71 1.72,1.03 C.32,1.95 -1.65,1.28 -2.06,-.2','#412529')
    if(girl) {
      fill('M1.13,.98 Q2.02,.68 2.42,1.34 Q2.15,.61 1.72,.51 Z','#40252a')
      fill('M1.3,1.1 Q1.86,1 2.06,1.48 Q2.04,1.05 1.79,.84 Z','#40252a')
    }
    stroke('M1.97,.39 Q1.63,-.77 .36,-1.02','#713e3b',.078)
    stroke('M-1.74,.98 Q-.14,2.31 1.54,1.43','#a36056a6',.072)
    stroke('M.8,-1.26 Q1.25,-1.21 1.56,-.99','#f9b398',.086)
    ctx.restore()
    ctx.save()
    ctx.scale(side,1)
    ctx.translate(3.5,girl?12.43:12.58)
    fill(girl?'M-2.1,-.06 Q-.03,1.19 2.39,.06 Q.19,.76 -1.98,-.37 Z':
      'M-2.24,.14 Q.63,1.31 2.63,.06 Q.48,.69 -2.02,-.39 Z',girl?'#654440':'#503636')
    ctx.restore()
  }
  haze(0,6.72,1.44,.85,'#e26f655b')
  haze(0,6.4,.87,.34,'#c3746533')
  haze(0,7.15,.61,.31,'#fff7dfc4')
  for(const side of sides) haze(.49*side,6.49,.285,.116,'#b7645894')
  ctx.save()
  ctx.translate(0,4.03)
  ctx.scale(girl?1:1.13,1)
  fill('M-1.78,.35 Q-.9,.14 -.4,.26 Q0,.16 .4,.26 Q1,.12 1.78,.35 Q.06,-.95 -1.78,.21',girl?'#da6d68':'#d98675')
  haze(0,-.27,1.22,.39,girl?'#ff9c93dd':'#ffa494cd')
  stroke('M-1.74,.36 Q-.79,-.11 0,-.03 Q.96,-.12 1.76,.38','#97483e',.098)
  stroke('M-.43,-.31 Q-.1,-.37 .2,-.32','#ffe2d1bc',.085)
  ctx.restore()
  const texture=new CanvasTexture(c)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function spectacles() {
  const part=animalPart()
  const rim='#392d36',metal='#8d6752'
  for(const s of sides) {
    const frame:XYZ[]=[]
    const power=(n:number)=>Math.sign(n)*Math.pow(Math.abs(n),.69)
    for(let i=0;i<=48;i++) {
      const a=tau*i/48,x=3.79+3.24*power(Math.cos(a))
      const y=9.84+2.28*power(Math.sin(a))+.12*(x-3.8)/3.2
      frame.push([s*x,y,10.78-.036*x*x+.085*(y-10)])
    }
    for(let k=0;k<48;k+=6) part.line(rim,.093,frame.slice(k,k+7))
    part.line(rim,.132,[[s*6.81,10.85,9.17],[s*7.82,11.02,8.6],[s*8.72,10.88,4.1],[s*8.94,10.22,.6],[s*8.95,8.9,-.6]])
    part.oval(metal,[s*7.12,10.87,9.14],[.25,.116,.148])
    part.oval('#edb59c',[s*.94,9.57,9.99],[.2,.49,.29],[0,0,s*.27])
  }
  part.line(rim,.12,[[-.78,10.34,10.78],[-.44,10.56,10.87],[0,10.64,10.98],[.44,10.56,10.87],[.78,10.34,10.78]])
  return part.finish('眼镜',fabric(.32))
}

export function makeFace(girl:boolean) {
  const root=new Group()
  const jaw=girl?1:1.055
  const rows:Row[]=[
    [0,.17,.28,5.6],[.32,2.22,2.65,4.6],[1.3,3.54*jaw,5.5,2.75],
    [3.25,5.61*jaw,7.37,1.42],[5.78,7.29,8.46,.91],[7.84,7.99,8.98,.55],
    [10.1,8.22,9.36,.03],[12.78,8.42,9.63,-.08],[15.6,8.64,9.52,-.4],
    [18.2,7.92,8.56,-.65],[20.6,6.26,6.61,-.7],[22,3.54,4,-.67],[22.48,.1,.1,-.74],
  ]
  const gauss=(x:number,y:number)=>Math.exp(-x*x-y*y)
  const geo=surface(112,90,(a,t)=>{
    const [y,w,d,z]=profile(rows,t),x=w*Math.sin(a),c=Math.cos(a)
    let depth=z+d*c
    if(c>0) {
      depth+=.33*d*c*Math.sin(a)**2
      depth+=1.09*gauss(x/1.04,(y-7.23)/1.16)+.65*gauss(x/.94,(y-8.99)/2.35)
      depth+=.21*gauss((Math.abs(x)-.79)/.49,(y-6.85)/.51)
      depth+=.35*gauss(x/1.64,(y-4.15)/.57)+.195*gauss(x/1.25,(y-3.62)/.33)
      depth+=.32*gauss((Math.abs(x)-3.37)/1.91,(y-9.86)/1.12)
      depth-=.24*gauss((Math.abs(x)-3.15)/2.32,(y-10.96)/.95)
    }
    return [x,y,depth]
  })
  const p=geo.attributes.position,uv:number[]=[]
  for(let i=0;i<p.count;i++) uv.push(p.getZ(i)>0?.5+p.getX(i)/24:.02,p.getY(i)/24)
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  const face=new Mesh(geo,new MeshStandardMaterial({map:faceMap(girl),roughness:.83}))
  face.name='面部'
  face.castShadow=face.receiveShadow=true
  root.add(face)
  const ears=animalPart()
  for(const side of sides) {
    ears.oval(skin,[side*8.14,8.12,.26],[1.29,2.35,1.26],[-.14,0,-side*.2],22)
    ears.oval('#eea58e',[side*8.64,8.24,1.01],[.66,1.37,.57],[.08,0,-side*.24])
    ears.oval(skin,[side*8.24,7.78,1.22],[.53,.86,.51])
    if(girl) ears.oval('#fff2dc',[side*8.75,6.78,1.37],[.32,.32,.32])
  }
  root.add(ears.finish('耳朵'))
  if(!girl) {
    const frames=spectacles()
    frames.castShadow=false
    root.add(frames)
  }
  return root
}

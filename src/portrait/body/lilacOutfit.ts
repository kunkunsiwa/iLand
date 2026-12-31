import { animalPart, type XYZ } from '../../scene/animalParts'
import { cut, facing, sides, tau, type Row } from '../../scene/residentStyle'
import { bell, clamp, section } from '../sculpt'
import { lilac, metal, seam, sewn, skin } from './pattern'

const bodice:[number,number,number,number][]=[[39.84,6.76,4.35,0],[41.53,7.02,4.66,0],[44.42,7.26,4.85,.08],
  [47.26,7.89,5.27,.36],[49.32,8.15,5.53,.48],[51.46,8.06,5.39,.44],
  [53.44,7.99,5.06,.36],[53.66,7.91,4.97,.33]]
function panel(x:number,y:number):XYZ {
  return [x,y,section(bodice,y,3)+section(bodice,y,2)*Math.sqrt(clamp(1-(x/section(bodice,y,1))**2))+.063]
}
export function neckline(girl:boolean) {
  const n=animalPart()
  if(girl)cut(n,skin,[[48.62,6.16,4.58,.31],[52.74,7.41,4.88,.3],[54.74,7.24,4.78,.19],
    [56.61,6.47,4.37,.03],[57.75,4.96,3.76,-.15],[58.89,2.98,3.04,-.23],[61.93,2.93,3.03,-.26],[63,3.64,3.3,-.22]])
  else cut(n,skin,[[63.2,3.63,3.6,-.09],[66,3.12,3.21,-.32],[69.95,3.13,3.16,-.29],[72.02,3.46,3.47,-.25]])
  const neck=sewn(n,'颈肩')
  const {color,position}=neck.geometry.attributes
  for(let i=0;i<position.count;i++){
    const t=clamp((position.getY(i)-(girl?56:65))/4.7)
    color.setXYZ(i,color.getX(i)*(1-.19*t),color.getY(i)*(1-.33*t),color.getZ(i)*(1-.39*t))
  }
  return neck
}

export function dress() {
  const p=animalPart()
  cut(p,lilac,bodice,([x,y,z],a,t)=>{
    const gathers=.089*Math.cos(18*a+.24*y)*clamp((44.8-y)/3)
    return [x+gathers*Math.sin(a),y+.013*x*x*t**6,z+gathers*Math.cos(a)]
  },64,3)
  for(const s of sides) {
    const inner:XYZ[]=[[s*3.86,53.81,4.8],[s*3.96,54.93,4.44],[s*4.16,56.68,3.71],[s*4.42,58,2.12],
      [s*4.63,58.34,-.24],[s*4.59,57.44,-3.04],[s*4.01,55.54,-4.15],[s*3.89,53.45,-4.36]]
    const outer:XYZ[]=[[s*7.63,53.31,2.28],[s*8.32,54.93,2.59],[s*8.67,56.02,2.42],[s*8.47,57.06,1.81],
      [s*8.15,57.39,-.34],[s*8.09,56.62,-2.57],[s*8.18,55.24,-3.22],[s*7.78,53.34,-2.34]]
    facing(p,lilac,inner,outer,.4)
    seam(p,'#d2a9f6',.105,inner)
    seam(p,'#a57bd2',.056,[panel(s*2.96,41.46),panel(s*3.14,44.32),panel(s*3.68,49.32),panel(s*3.89,53.37)])
  }
  seam(p,'#d4aef8',.095,Array.from({length:17},(_,i):XYZ=>{
    const x=(i-8)*.487
    return [x,53.62+.013*x*x,5.04*Math.sqrt(1-(x/7.95)**2)+.35]
  }))
  for(const y of [52.66,51.51,50.36]) {
    const [, ,z]=panel(0,y)
    p.oval('#9062b9',[0,y-.065,z],[.195,.185,.126])
    p.oval('#dfbcff',[0,y,z+.085],[.166,.166,.145])
  }
  cut(p,'#a476d9',[[39.14,7.44,4.91],[39.22,7.87,5.27],[39.51,7.86,5.27],[41.22,7.43,5.03],
    [41.49,7.34,4.92],[41.54,7.01,4.71]],undefined,60,2)
  for(const y of [39.51,41.23])seam(p,'#be95ed',.048,Array.from({length:42},(_,i):XYZ=>{
    const a=tau*i/42
    return [(y<40?7.88:7.44)*Math.sin(a),y,(y<40?5.29:5.04)*Math.cos(a)]
  }),true)
  return sewn(p,'方领连衣裙',6)
}

export function skirt() {
  const p=animalPart()
  // The lining turns inward at the hem. Wide pleats open as the skirt
  // flares, with smaller gathers only where they meet the waistband.
  const panels:Row[]=[[22.24,16.73,12.08,-.34],[21.74,17.05,12.34,-.34],
    [21.58,17.28,12.53,-.34],[21.77,17.47,12.69,-.34],[22.53,17.16,12.5,-.34],
    [25.81,15.91,11.47,-.24],[31.21,13.48,9.82,-.14],[36.51,10.33,7.49,-.02],
    [38.8,8.27,5.84],[39.65,7.48,4.92],[40.3,7.04,4.76]]
  const folds=([x,y,z]:XYZ,a:number):XYZ=>{
    const v=clamp((39.9-y)/18.4),fall=clamp((39.74-y)/2.11)
    const angle=a*12+.54*Math.sin(3*a)+.27*Math.sin(5*a+.85)+.27*v*Math.sin(a*4)
    const ripple=.053*Math.cos(angle)+.019*Math.sin(2*angle-.76)+.009*Math.sin(5*a+.3)
    const r=1+fall*((.74+.26*v)*ripple+.022*Math.sin(a*24+.73)*bell((y-37.42)/2.8,0))
    return [x*r,y+v**3*(.23*Math.cos(3*a)+.133*Math.cos(angle)+.084*Math.sin(a*5)),z*r]
  }
  cut(p,'#b68ae7',panels,folds,120,3)
  cut(p,'#d7b0f8',[[22.21,17.331,12.639,-.34],[22.32,17.285,12.598,-.34]],folds,120,1)
  const m=sewn(p,'Pleated skirt',6.2)
  const {position,color}=m.geometry.attributes
  for(let i=0;i<position.count;i++) {
    const drop=clamp((39.42-position.getY(i))/18)
    color.setXYZ(i,color.getX(i)*(.9+.17*drop),color.getY(i)*(.83+.24*drop),color.getZ(i)*(.95+.047*drop))
  }
  return m
}

export function necklace() {
  const p=animalPart()
  for(const s of sides){
    seam(p,'#cf9557',.072,[[s*2.9,59.24,-.35],[s*3.42,58.64,1.86],[s*3.61,57.46,3.03],
      [s*2.72,56.72,4.19],[s*1.46,56.13,4.78],[0,55.85,5.09]])
    p.oval('#ffe4ad',[s*1.61,56.21,4.79],[.15,.155,.125])
  }
  seam(p,'#e2ae64',.086,[[0,55.8,5.1],[0,55.53,5.27],[0,55.16,5.31]])
  for(let i=0;i<5;i++){
    const a=i*tau/5
    p.oval(i%2?'#c499eb':'#af77da',[.72*Math.sin(a),54.92+.72*Math.cos(a),5.36-.088*Math.cos(a)],
      [.437,.638,.256],[0,0,-a],18)
  }
  p.oval('#ffd583',[0,54.92,5.61],[.378,.38,.25],undefined,18)
  return metal(p,'花朵项链')
}

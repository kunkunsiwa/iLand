import { animalPart, type XYZ } from '../../scene/animalParts'
import { cut, facing, sides, surface, tau, type Part, type Row } from '../../scene/residentStyle'
import { bell, blend, clamp, section } from '../sculpt'
import { denim, metal, seam, sewn, sideName, skin, sky } from './pattern'

const shirtRows:[number,number,number,number][]=[
  [42,8.55,6.21,0],[44,8.95,6.5,0],[45,9.6,6.9,.06],[46.4,9.46,6.8,.12],
  [49,9.03,6.48,.08],[54.3,9.47,6.78,.21],[59.6,10.02,7.02,.19],
  [62.6,10.36,6.86,.1],[64.65,10.26,6.21,-.06],[66.16,8.75,5.43,-.22],
  [67.37,5.96,4.17,-.32],[68.26,3.24,3.38,-.39],
]
function shirtFront(x:number,y:number) {
  const d=section(shirtRows,y,2),w=section(shirtRows,y,1)
  return section(shirtRows,y,3)+d*Math.sqrt(Math.max(0,1-(x/w)**2))
}
function cotton([x,y,z]:XYZ,a:number):XYZ {
  const fold=bell((y-45.52)/2.49,0)*(.2*Math.sin(9*a+.4*y)+.26*Math.cos(5*a-1.61*y))
    +.14*Math.sin(13*a+.23*y)*bell((y-51)/5.6,0)
    +.17*Math.sin(11*a-1.2*y)*bell((y-61)/3,0)
  const r=fold*clamp(Math.abs(x)/4.5)
  const slit=clamp(1-Math.abs(x)/3.4)*clamp((y-62.8)/4.55)*Math.max(0,Math.cos(a))
  return [x+r*Math.sin(a),y,z+r*Math.cos(a)-2.45*slit]
}
function collar(p:Part) {
  cut(p,'#527ac0',[[64.1,3.84,3.91,-.27],[67.43,3.74,3.78,-.35],[69.14,3.37,3.54,-.29],
    [69.19,3.06,3.3,-.27]],([x,y,z],a)=>[x,y-1.97*Math.max(0,Math.cos(a))**3,z])
  for(const s of sides){
    const inside:XYZ[]=[[s*.12,62.99,6.98],[s*.93,64.93,6.24],[s*2.25,66.84,4.53],
      [s*2.95,68.69,2.29],[s*3.22,69,.07],[s*2.48,69.19,-2.7]]
    const edge:XYZ[]=[[s*3.45,60.97,7.15],[s*4.32,62.12,6.88],[s*5.15,64.44,5.84],
      [s*4.83,66.95,3.44],[s*4.39,67.66,.22],[s*3.49,67.85,-3.15]]
    facing(p,'#769fe5',inside,edge,.49)
    seam(p,'#4a72b5',.105,edge)
    seam(p,'#96b6ec',.067,[inside[0],[s*1.71,62.04,7.48],edge[0]])
    seam(p,'#6285c7',.087,inside)
    if(s===1)facing(p,skin,inside.map(([x,y,z])=>[-x,y,z]),inside,.09)
    seam(p,'#81a9e6',.052,[[s*4.3,67.28,2.7],[s*6.68,66.45,2.58],[s*8.69,65.54,2.44]])
  }
}

function pocket(p:Part) {
  const pt=(x:number,y:number):XYZ=>[x,y,shirtFront(x,y)+.138]
  const left=[pt(3.37,53.34),pt(2.63,54.16),pt(2.6,56.9),pt(2.61,58.22)]
  const right=[pt(6.36,53.34),pt(7.14,54.16),pt(7.27,56.9),pt(7.23,58.22)]
  facing(p,'#6894d6',left,right,.39)
  seam(p,'#5c84bf',.056,[...left.slice().reverse(),pt(4.84,53.33),...right])
  seam(p,'#8caee6',.074,[left[3],pt(4.77,58.22),right[3]])
  seam(p,'#597fb9',.048,[pt(2.64,57.83),pt(4.77,57.83),pt(7.23,57.83)])
}

export function shirt() {
  const p=animalPart()
  cut(p,sky,shirtRows,cotton,72,4)
  const strip=(x:number):XYZ[]=>[43.4,44.9,46.2,49,54.3,59.6,62.6,63.25].map(y=>[x,y,shirtFront(x,y)+.09])
  facing(p,'#6a98df',strip(-.79),strip(.79),.087)
  seam(p,'#567fc4',.057,strip(-.79))
  seam(p,'#89ade8',.049,strip(.79))
  for(const y of [45.85,49.94,54.1,58.29,62.36]){
    const z=shirtFront(0,y)+.202
    p.oval('#4b70ab',[.018,y-.077,z],[.284,.272,.097])
    p.oval('#ebeff4',[0,y,z+.095],[.238,.238,.09])
    for(const s of sides)p.oval('#748bbc',[s*.066,y,z+.181],[.034,.043,.016])
  }
  collar(p)
  pocket(p)
  return sewn(p,'卷袖衬衫',6.8)
}

export function waist() {
  const p=animalPart(),b=animalPart()
  cut(p,denim,[[33.71,.13,.08,-.34],[34.6,4.9,1.7,-.32],[37.89,8.7,4.32,-.35],[40.1,9,5.86,-.17],[43.1,8.82,6.13,0]])
  cut(p,'#322933',[[41.16,9.28,6.69,-.05],[41.27,9.67,6.95,-.05],[41.47,9.71,6.97,-.05],
    [43.27,9.48,6.85,-.05],[43.43,9.36,6.73,-.05],[43.46,8.81,6.29,-.05]],undefined,60,2)
  for(const a of [-2.49,-1.53,-.604,.604,1.53,2.49,Math.PI]) {
    const sn=Math.sin(a),cs=Math.cos(a)
    const loop=(y:number,w:number,d:number):Row=>[y,w,d,6.8*cs-.04,9.53*sn]
    cut(p,'#464556',[loop(40.89,.29,.22),loop(41.21,.48,.385),loop(42.98,.47,.405),
      loop(43.67,.44,.34),loop(43.89,.3,.22)],undefined,14,2)
  }
  for(const y of [41.45,43.12])seam(p,'#51444a',.031,Array.from({length:42},(_,j):XYZ=>{
    const a=tau*j/42
    return [(y>42?9.51:9.73)*Math.sin(a),y,(y>42?6.88:6.99)*Math.cos(a)-.05]
  }),true)
  seam(b,'#d6b797',.152,[[-1.71,41.77,7.09],[-1.59,41.4,7.12],[-1.25,41.33,7.13],
    [1.27,41.33,7.13],[1.61,41.41,7.1],[1.72,41.75,7.09],[1.72,42.91,7.09],[1.57,43.26,7.1],
    [1.25,43.31,7.13],[-1.25,43.31,7.13],[-1.59,43.23,7.1],[-1.71,42.91,7.09]],true)
  b.line('#dfc39f',.104,[[.12,42.32,7.08],[1,42.32,7.17],[1.84,42.32,7.14]])
  for(const x of [2.42,3.26,4.1])b.oval('#201d26',[x,42.32,6.93*Math.sqrt(1-(x/9.58)**2)-.03],[.103,.098,.049])
  return [sewn(p,'长裤与腰带',5.2),metal(b,'Buckle')]
}

const trouserRows:Required<Row>[]=[
  [7.39,4.17,4.05,-.45,5.66],[9.24,4.27,4.39,-.56,5.68],[10.86,4.06,4.03,-.61,5.65],
  [12.58,4.27,4.27,-.62,5.61],[18.1,4.36,4.52,-.43,5.45],[21.74,4.22,4.68,.13,5.36],
  [23.48,4.35,4.72,.21,5.3],[25.8,4.32,4.83,.08,5.28],[30.6,4.53,5.05,-.17,5.12],
  [34.2,4.97,5.52,-.32,4.95],[37.84,5.01,6.3,-.4,4.94],[40.6,4.82,6.56,-.14,4.75],[42.16,4.69,6.36,-.08,4.62],
]
export function jeansLeg(s:number) {
  const p=animalPart()
  // Ease from a round leg to the corresponding half of the waistband.
  const legAt=(a:number,y:number):XYZ=>{
    const w=section(trouserRows,y,1),d=section(trouserRows,y,2)
    const z=section(trouserRows,y,3),center=section(trouserRows,y,4)
    const x=s*center+w*Math.sin(a),cs=Math.cos(a)
    const k=clamp((y-32.04)/4.83)
    const panel=d*Math.sqrt(clamp(1-(x/(center+w))**2))*Math.tanh(17*cs)
    const fold=(.136*bell((y-23)/1.97,0)+.103*bell((y-11)/1.96,0))*Math.sin(4*a+y*2.33)
    return [x+fold*Math.sin(a),y,z+blend(d*cs,panel,k*k*(3-2*k))+fold*cs]
  }
  p.paint(surface(56,60,(a,t)=>legAt(a,blend(7.39,42.16,t))),denim)
  const cuff:Row[]=[[7.24,4.17,4.24,-.47],[7.04,4.5,4.48,-.47],[7.26,4.63,4.54,-.47],
    [9.72,4.59,4.6,-.47],[9.89,4.49,4.51,-.47],[9.84,4.09,4.21,-.47]]
  cut(p,'#515160',cuff,([x,y,z],a)=>[x+s*5.65,y+.078*s*x+.06*Math.cos(3*a),z],40,2)
  for(const y of [7.44,9.48])seam(p,'#716b73',.029,Array.from({length:32},(_,i):XYZ=>{
    const a=tau*i/32,x=4.63*Math.sin(a)
    return [s*5.65+x,y+.078*s*x+.06*Math.cos(3*a),4.56*Math.cos(a)-.47]
  }),true)
  const at=(x:number,y:number,back=false):XYZ=>{
    const k=(x-section(trouserRows,y,4))/section(trouserRows,y,1)
    const angle=Math.asin(s*Math.min(1,Math.max(-1,k)))
    const pt=legAt(back?Math.PI-angle:angle,y)
    pt[2]+=back?-.049:.049
    return pt
  }
  seam(p,'#796970',.059,[at(4.01,41.16),at(5.32,39.18),at(7.13,38.03),at(8.86,37.48),at(9.72,37.61)])
  const back=(x:number,y:number)=>at(x,y,true)
  seam(p,'#746776',.067,[back(1.79,39.5),back(1.99,37.58),back(2.12,36.7),back(3.03,36.13),back(4.53,35.61),
    back(5.81,35.88),back(7.39,36.39),back(7.6,37.48),back(7.95,39.48),back(6.56,39.53),back(4.88,39.55),back(3.12,39.56),back(1.79,39.5)])
  seam(p,'#595462',.047,Array.from({length:44},(_,i)=>legAt(s*Math.PI/2,9.62+i*.719)))
  if(s>0)seam(p,'#696071',.056,[at(1.34,41.25),at(1.34,39.7),at(1.19,38.06),at(.88,37.53),at(.18,37.19)])
  return sewn(p,'Denim'+sideName(s),5.3)
}

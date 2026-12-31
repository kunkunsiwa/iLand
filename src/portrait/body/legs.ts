import { animalPart, type XYZ } from '../../scene/animalParts'
import { section } from '../sculpt'
import { cut, tau, type Part, type Row } from '../../scene/residentStyle'
import { seam, sewn, cream, pivot, sideName, skin } from './pattern'
import { jeansLeg } from './skyOutfit'

function footprint([x,y,z]:XYZ,a:number):XYZ {
  // Wider toe box, a slight waist through the arch and a rounded heel.
  const cs=Math.cos(a)
  return [x*(1+.102*cs+.23*cs*cs),y,z]
}
function sole(p:Part,girl:boolean) {
  const w=girl?3.12:4.23,d=girl?6.22:7.92,z=girl?1.91:2.49
  const h=girl?1.03:1.59
  const rim=(y:number,k:number):Row=>[y,w*k,d*k,z]
  cut(p,girl?'#c39e85':'#b8afa8',[rim(0,.001),rim(0,.89),rim(.167,.968),rim(.39,.994),rim(.49,.985)],footprint,48,2)
  cut(p,girl?'#ecddce':'#e4dfdb',[rim(.34,.985),rim(.46,1),rim(h-.14,1),rim(h,.989),rim(h+.084,.944)],footprint,48,2)
  seam(p,girl?'#ccae96':'#c6bcb4',.053,Array.from({length:44},(_,i):XYZ=>{
    const a=tau*i/44
    return footprint([w*Math.sin(a),h-.26,d*Math.cos(a)+z],a)
  }),true)
}

function sneaker(p:Part,s:number) {
  const upper:[number,number,number,number][]=[[1.35,4.17,7.85,2.49],[1.68,4.15,7.83,2.49],[2.46,4.11,7.72,2.43],
    [3.29,4.02,7.34,2.14],[3.91,3.9,6.75,1.63],[4.46,3.79,5.94,.98],
    [5.41,3.63,4.79,.19],[6.5,3.57,4.28,-.36],[7.13,3.46,4.06,-.39],[7.3,3.18,3.67,-.43]]
  cut(p,cream,upper,footprint,56,4)
  const point=(a:number,y:number,lift=.051):XYZ=>{
    const x=Math.sin(a)*(section(upper,y,1)+lift)
    const z=section(upper,y,3)+Math.cos(a)*(section(upper,y,2)+lift)
    return footprint([x,y,z],a)
  }
  cut(p,'#d6d4d6',[[6.84,3.26,3.81,-.41],[7.5,3.16,3.62,-.43],[9.23,3.27,3.67,-.51]],undefined,32,2)
  for(const q of [-1,1]){
    seam(p,'#c8beb6',.061,[point(q*.734,1.68),point(q*.662,2.42),point(q*.526,3.18),
      point(q*.347,3.69),point(q*.184,3.84),point(0,3.92)])
    seam(p,'#d0c7bf',.082,[point(q*1.415,1.68),point(q*1.377,2.61),point(q*1.332,3.64),
      point(q*1.331,4.64),point(q*1.457,5.32),point(q*1.743,6.29)])
    seam(p,'#d8cec8',.11,[point(q*.526,3.68),point(q*.553,4.47),point(q*.596,5.36),point(q*.712,6.32)])
  }
  for(const y of [4.29,4.82,5.41,6.08]){
    for(const q of [-1,1])p.oval('#aca198',point(q*.43,y-.103,.102),[.239,.168,.208],undefined,10)
    seam(p,'#fdf9f5',.167,Array.from({length:9},(_,i)=>{
      const u=(i-4)*.25
      return point(.434*u,y-.11*u*u,.167-.088*u*u)
    }))
  }
  seam(p,'#c5bbb3',.077,[point(s*1.77,2.27),point(s*1.93,2.83),point(s*2.18,3.43),point(s*2.46,4.13)])
}

function flats(p:Part,s:number) {
  cut(p,'#eddfd4',[[.87,3.11,6.19,1.91],[1.36,3.09,6.12,1.93],[2.28,3.01,5.82,1.83],
    [2.93,2.93,5.45,1.61],[3.36,2.77,4.72,1.13],[3.67,2.47,3.11,.24],[3.74,2.21,2.85,.15]],
    ([x,y,z],a,t)=>footprint([x,y-.64*t**2*Math.sin(a)**2,z],a),44,3)
  // Arching strap and button sit on the instep, above the shoe opening.
  const band:Row[]=[[-.13,2.91,2.3,-1.78],[.02,2.972,2.39,-1.78],[1.03,2.96,2.43,-1.78],[1.19,2.89,2.3,-1.78]]
  cut(p,'#f2e6dc',band,([x,y,z])=>[x,1.33+Math.log1p(Math.exp((-z-1.33)*5))*.2,y+1.02],32,2)
  p.oval('#d1ac78',[s*2.72,3.02,1.81],[.31,.43,.39],[0,s*.28,0],16)
  p.oval('#ffeed6',[s*2.89,3.06,1.94],[.18,.246,.236])
  seam(p,'#d6bfae',.051,[[-2.78,2.02,4.59],[-2.12,2.92,5.14],[-1.04,3.39,5.46],
    [0,3.53,5.55],[1.04,3.39,5.46],[2.12,2.92,5.14],[2.78,2.02,4.59]])
}

function shoe(girl:boolean,s:number,x:number) {
  const p=animalPart()
  sole(p,girl)
  if(girl)flats(p,s)
  else sneaker(p,s)
  const mesh=sewn(p,s===1?'左脚':'右脚',0,.73)
  mesh.rotation.y=s*(girl?.071:.116)
  mesh.position.x=x
  return pivot('Ankle'+sideName(s),[x,girl?4.42:6.57,-.46],mesh)
}
export function chibiLeg(girl:boolean,s:number) {
  const ankle=shoe(girl,s,(girl?3.6:5.6)*s)
  if(!girl)return pivot('Hip'+sideName(s),[s*4.95,38.5,-.28],jeansLeg(s),ankle)
  const leg=animalPart()
  cut(leg,skin,[[2.31,2.21,3.04,.25,s*3.6],[3.66,2.11,2.69,.08,s*3.61],
    [5.63,1.89,2.2,-.69,s*3.58],[7.44,1.96,2.19,-.89,s*3.47],[10.91,2.39,2.66,-.87,s*3.31],
    [14.7,2.91,3.04,-.65,s*3.26],[17.41,2.84,3.16,.04,s*3.13],[19.54,2.66,3.02,.41,s*3.12],
    [21.51,2.84,3.13,.18,s*3.25],[25.87,3.45,3.7,-.17,s*3.62],[34.1,4.04,4.19,-.38,s*4.16],
    [35.21,3.42,3.38,-.38,s*4.16]],undefined,36,4)
  return pivot('Hip'+sideName(s),[s*4.11,34.2,-.38],sewn(leg,'Leg'+sideName(s)),ankle)
}

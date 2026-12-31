import { animalPart, type XYZ } from '../../scene/animalParts'
import { cut, tau, type Row } from '../../scene/residentStyle'
import { bell, clamp } from '../sculpt'
import { lilac, pivot, seam, sewn, sideName, skin, sky } from './pattern'

// Shoulder attachments of the approved Q portraits, in centimetres.
const shoulder={sky:[9.546613842671559,63.17447352371575],lilac:[8.50597124851312,54.5672288518423]}
function puff(s:number) {
  const p=animalPart()
  const rows:Row[]=[[48.79,2.44,2.81,-.42,s*10.54],[49.39,3.37,3.56,-.38,s*10.48],
    [50.72,3.76,4.13,-.34,s*10.11],[52.69,3.69,4.14,-.34,s*9.71],[54.77,3.42,3.8,-.41,s*9.1],
    [56.62,2.47,2.84,-.35,s*8.48],[57.31,1.35,1.63,-.22,s*8.27],[57.61,.025,.02,-.22,s*8.05]]
  cut(p,lilac,rows,([x,y,z],a,t)=>{
    const gather=.208*bell((y-49.86)/1.74,0)+.122*bell((y-56.1)/1.63,0)+.045
    const r=gather*Math.cos(9*a+.178*y+.42*Math.sin(3*a))*(1-t**4)
    return [x+r*Math.sin(a),y+.26*s*Math.sin(a)*(1-t),z+r*Math.cos(a)]
  },60,4)
  cut(p,'#a97cdd',[[47.41,2.37,2.61,-.35,s*10.74],[47.51,2.75,2.95,-.35,s*10.71],
    [48.77,2.96,3.16,-.35,s*10.44],[49.14,2.87,3.09,-.36,s*10.37],[49.27,2.56,2.91,-.35,s*10.34]],
    ([x,y,z],a)=>[x,y+.38*s*Math.sin(a),z],40,2)
  seam(p,'#ceaaed',.067,Array.from({length:30},(_,j):XYZ=>{
    const a=tau*j/30
    return [s*10.67+2.8*Math.sin(a),47.73+s*.38*Math.sin(a),-.35+2.98*Math.cos(a)]
  }),true)
  return sewn(p,'Puff sleeve'+sideName(s),5.7)
}
function rolled(s:number) {
  const p=animalPart()
  cut(p,sky,[[45.3,3.12,3.66,-.48,s*13.02],[47.69,3.24,3.82,-.57,s*12.82],
    [48.77,3.56,3.94,-.62,s*12.64],[49.89,3.23,3.63,-.71,s*12.54],
    [52.24,3.31,3.86,-.66,s*12.23],[57.87,3.62,4.24,-.25,s*11.35],
    [62.1,3.82,4.34,-.12,s*10.48],[64.18,3.32,3.49,-.28,s*9.87],
    [65.57,2.16,2.39,-.28,s*9.16],[65.99,.02,.02,-.29,s*8.97]],
    ([x,y,z],a,t)=>{
      const r=(.22*bell((y-49.2)/2.66,0)*Math.cos(a*3+y*2.61)+.092*Math.sin(7*a+y*.17))*(1-t**4)
      return [x+r*Math.sin(a),y+.49*Math.sin(2*a)*bell((y-49)/3,0),z+r*Math.cos(a)]
    },48,4)
  cut(p,'#7ba3df',[[43.59,2.91,3.18,-.37,s*13.25],[43.68,3.36,3.79,-.39,s*13.24],
    [44.08,3.42,3.85,-.41,s*13.22],[46.97,3.59,4,-.52,s*12.92],[47.38,3.45,3.94,-.56,s*12.84],
    [47.47,3.03,3.38,-.54,s*12.83]],([x,y,z],a)=>[x,y+.37*s*Math.sin(a),z],40,3)
  for(const top of [false,true])seam(p,top?'#577cb8':'#94b6e7',.054,Array.from({length:32},(_,j):XYZ=>{
    const a=tau*j/32
    return [s*(top?12.91:13.23)+(top?3.58:3.429)*Math.sin(a),(top?46.99:44.1)+s*.37*Math.sin(a),
      (top?-.52:-.41)+(top?4:3.85)*Math.cos(a)]
  }),true)
  p.oval('#d6e0ee',[s*15.58,45.86,2.21],[.29,.28,.14],[0,s*.79,0],14)
  return sewn(p,'Rolled sleeve'+sideName(s),6)
}

function hand(girl:boolean,s:number,at:XYZ) {
  const p=animalPart(),k=girl?.88:1
  const [x,y,z]=at
  // Turn the palm inward and relax the fingertips towards the thigh.
  const row=(h:number,w:number,d:number,across:number,forward:number):Row=>{
    const out=(girl?-.329:.019)*h
    return [y+k*h,k*w,k*d,z+k*(forward-.14*h),x+s*k*(across+out)]
  }
  cut(p,skin,[row(-3.92,.48,1.14,-.026,-.08),row(-3.35,1.13,1.88,.04,-.06),
    row(-2.52,1.29,2.02,.09,-.015),row(-1.39,1.31,1.9,.045,0),
    row(-.41,1.21,1.55,0,0),row(.39,1.17,1.51,0,-.025),row(.76,.86,1.01,0,-.06)],undefined,28,3)
  for(let j=0;j<4;j++){
    const len=[2.19,2.46,2.28,1.84][j],r=[.536,.555,.529,.464][j]
    const f=1.384-.916*j
    const finger:Row[]=[1,.938,.78,.42,0].map(t=>{
      const rad=r*Math.sqrt(Math.max(.001,1-clamp((t-.72)/.28)**2))
      return row(-3.026-t*len,rad*1.23,rad,.352-.035*j-.17*t-.48*t*t,f*(1+.032*t)-.14*t)
    })
    cut(p,skin,finger,undefined,12,2)
  }
  cut(p,skin,[row(-3.48,.05,.045,-1.2,1.65),row(-3.21,.5,.48,-1.23,1.68),
    row(-2.63,.65,.69,-1.15,1.7),row(-1.85,.76,.73,-.79,1.52),
    row(-1.16,.674,.63,-.57,1.28),row(-.6,.18,.23,-.37,1)],undefined,18,3)
  const palm=sewn(p,'Palm'+sideName(s))
  const geo=palm.geometry,pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const h=(pos.getY(i)-y)/k,t=clamp((-h-.21)/4.39)
    const a=-s*(girl?.46:.397)*t*t*(3-2*t)
    const xc=x+s*k*(girl?-.329:.019)*h,zc=z-.14*h*k
    const dx=pos.getX(i)-xc,dz=pos.getZ(i)-zc
    pos.setX(i,xc+dx*Math.cos(a)+dz*Math.sin(a))
    pos.setZ(i,zc+dz*Math.cos(a)-dx*Math.sin(a))
  }
  geo.computeVertexNormals()
  return pivot('Wrist'+sideName(s),at,palm)
}

export function chibiArm(girl:boolean,s:number) {
  const p=animalPart()
  const wrist:XYZ=girl?[s*14.36,34.61,2.42]:[s*13.37,36.79,2.17]
  const rows:Row[]=girl?[[34.27,1.05,1.31,2.5,s*14.47],[35.08,1.13,1.39,2.21,s*14.21],
    [38.41,1.52,1.72,1.14,s*13.03],[41.63,1.86,1.97,.19,s*11.96],[43.06,1.87,2.09,-.31,s*11.53],
    [44.11,1.925,2.135,-.42,s*11.31],[44.51,1.89,2.082,-.456,s*11.24],[45.05,1.61,1.72,-.49,s*11.13]]:
    [[36.48,1.22,1.49,2.26,s*13.38],[37.72,1.34,1.65,1.87,s*13.47],[40.72,1.76,2.17,.79,s*13.51],
    [43.67,2.32,2.87,-.16,s*13.21],[45.75,2.41,2.95,-.44,s*13.05],[47.06,2.04,2.38,-.54,s*12.96]]
  cut(p,skin,rows,undefined,28,4)
  const [x,y]=girl?shoulder.lilac:shoulder.sky
  const elbow:XYZ=girl?[s*11.35,43.91,-.38]:[s*13.06,45.4,-.41]
  const lower=pivot('Elbow'+sideName(s),elbow,sewn(p,'Forearm'+sideName(s)),hand(girl,s,wrist))
  const joint=pivot('Shoulder'+sideName(s),[s*x,y,0],girl?puff(s):rolled(s),lower)
  if(girl){
    const upper=animalPart()
    cut(upper,skin,[[43.01,1.58,1.8,-.31,s*11.53],[43.68,1.869,2.066,-.391,s*11.39],
      [44.11,1.925,2.135,-.42,s*11.31],[44.97,1.99,2.18,-.45,s*11.16],[48.61,2.28,2.46,-.39,s*10.46],[50.41,2.3,2.45,-.34,s*10.13]],undefined,28,3)
    const mesh=sewn(upper,'Upper arm'+sideName(s))
    mesh.position.sub(joint.position)
    joint.add(mesh)
  }
  return joint
}

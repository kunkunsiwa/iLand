import { Box3, Group } from 'three'
import { animalPart } from './animalParts'
import { makeFace } from './residentFace'
import { styleHair } from './residentHair'
import { outfit } from './residentClothes'
import { blue, cut, lilac, sides, skin, type Part } from './residentStyle'

export const heights={male:170,female:160} as const

function hand(p:Part,girl:boolean,s:number) {
  const base=girl?82.6:86.5,scale=girl?.89:1,x=girl?23.85:24.35
  cut(p,skin,[
    [base-9*scale,1.26,2.49,2.13,s*(x-.13)],
    [base-8*scale,1.75,3.25,2.34,s*(x+.24)],
    [base-5*scale,1.98,3.39,2.5,s*(x+.3)],
    [base-1*scale,1.85,2.63,2.12,s*x],
    [base+1.5,1.85,2.55,1.78,s*x],
  ])
  for(let i=0;i<4;i++) {
    const z=4.56-i*1.54,length=[6.62,7.32,6.84,5.11][i]*scale
    const y=base-8*scale,r=(i===3?.673:.78)*scale
    const offset=(i-1.5)*.33
    cut(p,skin,[[y-length,.1,.1,z+.21,s*(x-1.39+offset)],[y-length+.5,r*.85,r*.81,z+.18,s*(x-1.27+offset)],
      [y-length*.6,r,r,z+.13,s*(x-.54+offset)],[y-.61,r,r,z,s*(x+.13+offset)],[y+1.3,r,r,z,s*(x+.17+offset)]],undefined,12,2)
  }
  p.oval(skin,[s*(x-1.01),base-5.9*scale,5.42],[1.06,3.41,1.15],[-.48,0,-s*.18],18)
}

export function arm(girl:boolean,s:number,shapeHand=hand) {
  const p=animalPart()
  if(girl) {
    cut(p,skin,[[82.12,1.83,2.57,2.01,s*23.86],[86,2.21,2.88,1.04,s*23.41],
      [97,3.2,3.49,-.37,s*21.88],[103,3.03,3.27,-1.1,s*21.15],[107,3.29,3.46,-1.61,s*20.56],
      [116,3.76,4.25,-.95,s*19.13],[125,4.06,4.58,-.47,s*17.76]])
    cut(p,lilac,[[117.88,4.12,5.1,-.83,s*19.18],[120.45,5.02,5.69,-.62,s*19.06],[122.63,6.38,7.03,-.69,s*18.85],
      [126.86,6.17,7.62,-.69,s*17.27],[131.64,5.9,7.18,-.59,s*15.48],
      [135.11,4.39,5.42,-.55,s*14.65],[136.73,2.81,3.62,-.33,s*14.29],[137.14,.15,.36,-.28,s*14.14]],
      ([x,y,z],a,t)=>[x+.24*Math.sin(12*a)*Math.sin(a),y+.36*Math.cos(10*a)*(1-t),z+.29*Math.sin(12*a)*Math.cos(a)],64)
    cut(p,'#a986d7',[[117.22,4.01,4.81,-.81,s*19.36],[117.54,4.66,5.36,-.8,s*19.36],[120.35,5.03,5.79,-.78,s*19.03],[120.71,4.84,5.54,-.78,s*19.03]],
      ([x,y,z],a)=>[x,y+.55*s*Math.sin(a),z])
  } else {
    cut(p,skin,[[86.01,2.04,2.59,2.03,s*24.37],[90.36,2.64,3.06,1.37,s*24.06],
      [97.67,3.66,4.04,.3,s*23.71],[105,4.38,4.81,-.72,s*23.46],[113.5,4.28,4.82,-.81,s*23.03]])
    cut(p,blue,[[104,4.93,5.94,-.72,s*23.38],[110,5.42,6.49,-.76,s*23.01],[113,5.88,6.77,-1.18,s*22.93],
      [115,5.39,6.43,-1.58,s*22.63],[123,5.58,6.73,-1.16,s*21.86],[138,6.59,7.83,-.58,s*19.83],
      [144,6.19,7.27,-.29,s*18.67],[148,5.26,5.73,-.59,s*16.87],[150.06,2.78,3.47,-.66,s*15.35],[150.59,.17,.16,-.62,s*14.95]],
      ([x,y,z],a)=>[x,y+Math.max(0,1-Math.abs(y-114)/7)*1.11*Math.sin(a*2),z])
    cut(p,'#80abe6',[[103.78,4.88,5.85,-.79,s*23.54],[104.11,5.76,6.58,-.79,s*23.54],
      [109.36,6.18,7.23,-.8,s*23.16],[110.61,6.28,7.31,-.86,s*23.12],[111.15,5.79,6.75,-.85,s*23.1]],
      ([x,y,z],a)=>[x,y+.42*Math.sin(a),z])
    p.oval('#c4d6ef',[s*29.18,106.77,.72],[.21,.36,.37])
  }
  shapeHand(p,girl,s)
  const mesh=p.finish(s<0?'右臂':'左臂')
  const pivot=new Group()
  pivot.position.set(s*(girl?15.3:18.88),girl?131.6:143,0)
  mesh.position.copy(pivot.position).negate()
  pivot.add(mesh)
  return pivot
}

export function feet(girl:boolean,s:number) {
  const p=animalPart()
  const white=girl?'#fff3df':'#fffcf7'
  if(girl) {
    cut(p,skin,[[3.12,3.52,5.09,.21],[5,3.61,5.31,.03],[9.67,2.79,3.95,-1.42],
      [15,2.9,3.41,-1.7],[24,3.97,4.52,-1.93],[32.24,5.01,5.72,-1.79],
      [39.34,4.76,5.41,-.62],[46,4.55,5.28,.13],[54,5.54,6.51,-.36],[66,6.54,7.44,-.71]])
  }
  const w=girl?4.59:5.58,d=girl?11.87:13.33
  cut(p,girl?'#ca9977':'#e3dedc',[[0,w*.83,d*.91,5],[.28,w*.98,d*.99,5],[girl?1.41:2.36,w,d,5],[girl?1.51:2.56,w*.97,d*.99,5]])
  cut(p,white,girl?[[1.28,4.58,11.76,5],[2.36,4.61,11.83,5],[3.63,4.5,11.46,5.02],[4.52,4.25,10.27,4.47],
    [5.41,4.14,7.67,1.02],[6.81,3.76,5.92,-.63],[7.16,3.61,5.64,-.74]]:
    [[2.27,5.53,13.29,5],[3.44,5.58,13.16,5.06],[5.58,5.32,12.84,4.98],[6.76,5.11,11.72,4.33],
      [8.17,4.96,9.16,2.24],[10.72,4.88,6.51,-.52],[11.54,4.68,6.11,-.74],[12.14,3.81,5.55,-.64]])
  if(girl) {
    for(const sign of sides) p.oval('#f1d6bf',[sign*1.03,4.98,10.09],[1.38,.48,.84],[0,-sign*.19,0])
    p.oval('#eed1ae',[0,5.37,10.16],[.53,.43,.56])
  } else {
    for(let i=0;i<4;i++) {
      const y=6.91+.83*i,z=13.68-1.87*i
      p.line('#ede6dc',.25,[[-2.77,y-.52,z-.72],[0,y+.29,z],[2.77,y-.52,z-.72]])
    }
    p.line('#e3dfda',.14,[[s*4.09,4.25,13.52],[s*4.91,5.28,9.84],[s*5.11,6.67,3.01],[s*4.45,8.53,-1.74]])
  }
  const mesh=p.finish(s===1?'左脚':'右脚')
  mesh.position.x=(girl?6.62:9.1)*s
  mesh.rotation.y=s*(girl?.071:.116)
  return mesh
}

export function createResident(girl:boolean) {
  const root=new Group(),head=makeFace(girl)
  root.name=girl?'女生':'男生'
  head.name='头部'
  head.add(styleHair(girl))
  head.position.y=girl?141.3:156.3
  const clothing=outfit(girl)
  root.add(clothing,head)
  const arms=sides.map(s=>arm(girl,s))
  root.add(...arms,...sides.map(s=>feet(girl,s)))
  const girth=girl?.918:.915
  clothing.scale.x=girth
  for(const arm of arms) {
    arm.scale.x=girth
    arm.position.x*=girth
  }
  for(const foot of root.children.slice(-2)) foot.position.x*=girth
  const height=girl?heights.female:heights.male
  const bounds=new Box3().setFromObject(root,true)
  root.scale.setScalar(height/(bounds.max.y-bounds.min.y)/100)
  return {root,head,arms,height}
}

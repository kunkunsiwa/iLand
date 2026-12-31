import { sakuraScale, widenIslandX, widenIslandZ } from './islandFootprint'
import type { ModelSpec } from './models'
import { channel, pondCenter, spillEnd } from './channel'

const modelUrl=(name:string)=>import.meta.env.BASE_URL+'models/'+name+'.glb'
const dinnerAngle=1.03

// Add an asset entry here when a Blender export is ready. Anchors are in slot-local units.
export const layout: ModelSpec[] = [
  { id:'island', kind:'island', asset:{
    url:modelUrl('island'),compactUrl:modelUrl('island-start'),
    detailMaps:{map:import.meta.env.BASE_URL+'models/island-color.webp',normalMap:import.meta.env.BASE_URL+'models/island-normal.webp'},
    scale:[7.5,5.1,6.9],offset:[0,-7.29,0],material:{metalness:0,roughness:.9},
  }, anchors:{ waterfall:[widenIslandX(5.02),.07,widenIslandZ(4.28)], pond:[widenIslandX(4.05),.05,2.8] } },
  { id:'house', kind:'house', position:[2.4,.035,-4.28], rotation:[0,-.13,0], scale:1.18 },
  { id:'sakura', kind:'sakura', position:[-5.0,.035,-2.65], scale:sakuraScale },
  { id:'table', kind:'table', position:[-1.72,.035,-2.34], rotation:[0,.06,0] },
  { id:'dinner', kind:'dinner', scale:.79, position:[3.12,.04,1.82], rotation:[0,dinnerAngle,0] },
  { id:'rabbit', kind:'rabbit', position:[-.65,.035,3.45], scale:.28 },
  { id:'swing', kind:'swing', position:[-5.057,.25,-.188], rotation:[0,.22,0], asset:{url:modelUrl('swing-seat'),fitHeight:1.95,material:{roughness:.86,metalness:0}} },
  { id:'lantern', kind:'lantern', position:[3.8,.035,-.38] },
  { id:'lantern-path', kind:'lantern', position:[-2.25,.035,1.87], scale:.82 },
  { id:'garden', kind:'garden', position:[0,.04,0] },
  { id:'lotus-white', kind:'decoration', position:[-.97,-.098,1.53], rotation:[0,.5,0], asset:{url:modelUrl('lotus-white'),fitHeight:.60,material:{roughness:.87,metalness:0}} },
  { id:'lotus-pink', kind:'decoration', position:[1.12,-.098,2.74], rotation:[0,-.4,0], asset:{url:modelUrl('lotus-pink'),fitHeight:.56,material:{roughness:.84,metalness:0}} },
  { id:'lotus-pink-edge', kind:'decoration', position:[-1.56,-.098,2.97], rotation:[0,1.26,0],asset:{url:modelUrl('lotus-pink'),fitHeight:.37,material:{roughness:.84,metalness:0}} },
  { id:'clematis', kind:'decoration', position:[4.95,.085,-3.25],rotation:[0,1.25,0],asset:{url:modelUrl('clematis'),fitHeight:1.5,material:{roughness:.9,metalness:0}} },
  { id:'gramophone', kind:'decoration', position:[-1.60,.83,-2.38], rotation:[0,.25,0],asset:{url:modelUrl('gramophone'),fitHeight:.66,clips:{music:'play_record'}} },
]

export const sculptedIsland = {
  // Heights and pond footprint measured against the optimized island in world units.
  pond:pondCenter,
  waterfall:[channel(spillEnd).x,channel(spillEnd).y,spillEnd],
  positions:{
    house:[3.0,.11,-5.56],
    sakura:[-6.3,.115,-2.9],
    table:[-2.35,.074,-3.65],
    dinner:[7.03,.032,1.63],
    rabbit:[-3.78,.08,3.30],
    swing:[-6.357,.34,-.4376],
    lantern:[5.44,.10,-1.43],
    'lantern-path':[-4.58,.062,-2.10],
    gramophone:[-2.23,.869,-3.69],
    clematis:[5.55,.085,-4.53],
  },
} as const

// Both paths meet at the foot of the porch. Keep a clear strip on either side.
export const swingPath=[
  [2.06,-1.91],[1.45,-1.75],[.82,-1.64],[.18,-1.56],[-.46,-1.5],[-1.10,-1.46],
  [-1.69,-1.32],[-2.18,-1.02],[-2.61,-.57],[-3.03,-.14],[-3.50,.23],[-4.07,.49],
  [-4.66,.64],[-5.27,.75],[-5.87,.93],
] as const

export function nearCottage(x:number,z:number){
  const [cx,,cz]=sculptedIsland.positions.house
  const dx=x-cx,dz=z-cz
  const side=dx*Math.cos(.13)+dz*Math.sin(.13)
  const front=dz*Math.cos(.13)-dx*Math.sin(.13)
  return Math.abs(side)<2.84&&front>-2.02&&front<(Math.abs(side)<1.98?3.55:2.42)
}

export function nearTreeOrSwing(x:number,z:number){
  const {sakura,swing}=sculptedIsland.positions
  return Math.hypot(x-sakura[0],z-sakura[2])<1.04||
    Math.hypot((x-swing[0])/1.31,(z-swing[2])/1.02)<1
}

export function insideTeaArea(x:number,z:number){
  const [cx,,cz]=sculptedIsland.positions.table
  return Math.abs(x-cx)<1.38&&Math.abs(z-cz)<.77
}

export function insideDiningArea(x:number,z:number){
  const [cx,,cz]=sculptedIsland.positions.dinner
  const a=dinnerAngle,dx=x-cx,dz=z-cz
  const across=dx*Math.cos(a)-dz*Math.sin(a),front=dx*Math.sin(a)+dz*Math.cos(a)
  return Math.abs(across)<1.86&&Math.abs(front)<(Math.abs(across)<.88?1.02:.64)
}

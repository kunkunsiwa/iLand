import { CatmullRomCurve3, Group, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { flowersOnBranches } from './ceibaFlowers'
import type { Spray } from './ceibaFlowers'
import { branch, makeTrunk, point, wood } from './ceibaWood'
import type { Point } from './ceibaWood'
import type { Placeholder } from './models'
import { seeded } from './sky'

// Individually sculpted leaders leave openings above the swing and by the attic.
// Each leader starts inside the trunk or at a control point of a heavier branch.
type Leader=[number,...Point[]]
const leaders:Leader[]=[
  [.284,[.82,2.59,.04],[.36,3.48,-.34],[-.85,4.24,-.63],[-2.37,4.53,-.86],[-4.33,4.65,-1.16],[-5.93,4.28,-1.18]],
  [.177,[-.85,4.24,-.63],[-1.75,4.95,-1.15],[-3.25,5.57,-1.55],[-4.69,5.63,-1.62],[-5.92,5.9,-1.37]],
  [.116,[-3.25,5.57,-1.55],[-3.67,6.23,-1.85],[-4.27,6.36,-2.13],[-4.94,6.66,-2.13]],
  [.144,[-2.37,4.53,-.86],[-3.11,4.99,.13],[-4.27,5.1,.74],[-5.16,5.49,1.04]],
  [.103,[-4.33,4.65,-1.16],[-4.96,4.91,-.33],[-5.97,4.98,.24],[-6.54,4.79,.47]],
  [.129,[-2.8,3.96,1.56],[-3.62,4.32,2.1],[-4.68,4.38,2.65],[-5.39,4.04,2.97]],
  [.083,[-3.73,4.02,1.84],[-4.4,3.93,1.35],[-5.29,3.72,1.12],[-5.92,3.43,1.35]],
  [.102,[-.81,3.59,1.82],[-1.53,4.14,2.29],[-2.34,4.35,2.84],[-3.18,4.28,3.26]],
  [.207,[1.28,3.11,-.03],[1.86,3.75,1.02],[2.91,4.25,1.89],[4.28,4.46,2.18],[5.09,4.28,2.61]],
  [.12,[2.91,4.25,1.89],[3.11,4.87,2.34],[3.84,5.24,2.71],[4.25,5.68,2.88]],
  [.124,[1.86,3.75,1.02],[1.62,4.29,2.02],[2.21,4.61,2.85],[2.66,4.64,3.59]],
  [.199,[1.55,3.68,-.13],[2.68,4.08,-.31],[4.36,4.62,-.59],[5.69,4.93,-.94],[6.47,4.78,-1.13]],
  [.145,[2.68,4.08,-.31],[3.22,4.94,-1.27],[4.12,5.53,-1.79],[5.35,5.7,-2.15]],
  [.1,[4.36,4.62,-.59],[5.04,5.14,.15],[5.86,5.55,.53],[6.35,5.92,.51]],
  [.148,[2.34,4.75,-.28],[3.55,5.64,.18],[4.65,5.96,.67],[5.35,6.35,1.28]],
  [.125,[2.63,5.28,-.24],[3.05,6.25,-.46],[3.49,6.77,-.77],[4.36,7.04,-1.12]],
  [.107,[2.63,5.28,-.24],[2.52,6.07,.74],[2.93,6.53,1.56],[3.13,6.73,2.09]],
  [.218,[1.28,3.11,-.03],[.84,4.39,-.32],[.09,5.17,-.62],[-.48,6.15,-.78],[-1.74,6.75,-.95],[-2.83,7.03,-1.06]],
  [.14,[.09,5.17,-.62],[-1.34,5.62,-.14],[-2.39,6.02,.31],[-3.56,6.14,.71],[-4.42,6.4,.85]],
  [.11,[-1.34,5.62,-.14],[-1.86,6.51,.63],[-2.12,7.08,1.08],[-2.66,7.46,1.55]],
  [.122,[-.48,6.15,-.78],[-.34,6.91,-1.25],[-.87,7.42,-1.53],[-1.17,7.87,-1.61]],
  [.166,[1.87,4.24,-.23],[1.56,5.46,-.37],[1.67,6.43,-.21],[1.03,7.35,-.11],[.89,7.86,.18]],
  [.107,[1.67,6.43,-.21],[2.26,7.02,-.7],[2.96,7.23,-1.13],[3.11,7.58,-1.63]],
  [.148,[1.55,3.68,-.13],[.68,4.54,1.13],[-.26,5.26,2.13],[-1.45,5.51,2.66],[-2.09,5.81,2.96]],
  [.108,[.68,4.54,1.13],[.56,5.31,2.03],[.98,5.89,2.6],[1.89,6.08,3.15]],
  [.106,[-.26,5.26,2.13],[-.54,6.09,2.4],[-.1,6.81,2.22],[.21,7.17,2.14]],
  [.132,[1.28,3.11,-.03],[.87,4.14,-1.44],[-.27,4.72,-2.38],[-1.27,4.97,-3.55]],
  [.124,[.87,4.14,-1.44],[1.46,4.74,-2.32],[2.48,5.07,-2.92],[3.03,5.35,-3.45]],
  [.103,[.09,5.17,-.62],[-.41,5.81,-1.96],[-1.37,6.19,-2.53],[-2.36,6.34,-3.36]],
  [.084,[.68,4.54,1.13],[.04,4.65,1.57],[-.43,4.79,2.21],[-1.12,4.68,2.55]],
  [.074,[1.56,5.46,-.37],[1.77,5.78,.73],[2.16,6.12,1.33],[2.71,6.21,1.75]],
  [.106,[-.48,6.15,-.78],[-.11,6.58,-.11],[.47,6.81,.42],[.87,7.1,.87]],
  [.123,[1.56,5.46,-.37],[1.05,6.08,-1.61],[.53,6.62,-2.41],[.16,6.99,-2.94]],
]

export function createCeiba():Placeholder {
  const root=new Group(),crown=new Group()
  root.name='美丽异木棉 · Ceiba speciosa'
  root.add(crown)
  const bark=makeTrunk(root)
  const random=seeded(235)
  const boughs:BufferGeometry[]=[],sprays:Spray[]=[],sources:Vector3[]=[]
  for(const [radius,...points] of leaders){
    const path=points.map(point)
    // Keep the swing clearance while fitting the topmost sprays in the fly-in view.
    for(const p of path)p.y-=Math.max(0,p.y-5.35)*.24
    const curve=new CatmullRomCurve3(path)
    boughs.push(branch(path,radius,.016))
    const forks=radius>.14?6:4
    for(let i=0;i<forks;i++){
      const t=.39+.61*i/(forks-1)
      const start=curve.getPointAt(t),axis=curve.getTangentAt(t)
      const across=new Vector3(-axis.z,0,axis.x).normalize().multiplyScalar(i%2?1:-1)
      const tip=start.clone().addScaledVector(axis,.16+random()*.29)
        .addScaledVector(across,.27+random()*.52)
      tip.y+=.026+random()*.39
      const elbow=start.clone().lerp(tip,.54)
      elbow.y-=.114
      boughs.push(branch([start,elbow,tip],.04,.011))
      const other=elbow.clone().addScaledVector(axis,.18+random()*.23).addScaledVector(across,-.25)
      other.y+=.12+random()*.22
      boughs.push(branch([elbow,other],.023,.007))
      sprays.push({base:tip,direction:tip.clone().sub(elbow).normalize(),size:.43+random()*.2},
        {base:other,direction:other.clone().sub(elbow).normalize(),size:.33+random()*.15})
    }
  }
  wood(crown,boughs,bark).name='spreading flowering limbs'
  flowersOnBranches(crown,sprays,sources)
  root.userData.blossomSources=sources
  return {
    object:root,
    update(_dt,time){
      crown.rotation.z=.006*Math.sin(time*.8)+.0028*Math.sin(time*1.69)
      crown.rotation.x=.004*Math.sin(time*.91)
    },
  }
}

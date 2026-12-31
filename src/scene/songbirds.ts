import { CatmullRomCurve3, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { animalPart } from './animalParts'
import { branch, point } from './ceibaWood'
import { createBulbul } from './bulbul'
import { createKingfisher } from './kingfisher'

// The perch is part of the tree, so the two birds follow its transform and sway.
export function createSongbirds(bark:MeshStandardMaterial){
  const root=new Group()
  root.name='birds on the lower bough'
  const limb=[point([.88,2.67,.04]),point([1.33,2.94,.70]),point([1.84,2.81,1.43]),
    point([2.46,2.77,1.84]),point([3.09,2.87,2.04]),point([3.52,3.11,2.19])]
  const curve=new CatmullRomCurve3(limb)
  root.add(new Mesh(branch(limb,.135,.023),bark))
  const spray=animalPart()
  for(const [progress,side] of [[.33,-1],[.89,1],[.98,-1]]){
    const p=curve.getPointAt(progress)
    const end=p.clone().add(new Vector3(.25*side,.15,.37))
    root.add(new Mesh(branch([p,p.clone().lerp(end,.46).add(new Vector3(0,.02,.05)),end],.032,.009),bark))
    for(let i=0;i<5;i++){
      const a=i*1.257
      spray.oval(i%2?'#699452':'#a4bd5d',[end.x+.10*Math.sin(a),end.y+.032,end.z+.10*Math.cos(a)],
        [.046,.023,.128],[-.32,a,0])
    }
  }
  function perch(t:number){
    const p=curve.getPointAt(t)
    p.y+=.023+.112*(1-t)**.85
    return p
  }
  const fork=curve.getPointAt(.36)
  const tip=fork.clone().add(new Vector3(.85,-.105,.83))
  const twig=[fork,fork.clone().add(new Vector3(.11,-.13,.31)),
    fork.clone().add(new Vector3(.49,-.17,.62)),tip]
  root.add(new Mesh(branch(twig,.059,.014),bark))
  for(const a of [.4,1.58,2.9]){
    spray.oval(a<1?'#91b652':'#739e4a',[tip.x+.087*Math.sin(a),tip.y+.035,tip.z+.087*Math.cos(a)],
      [.051,.018,.114],[-.37,a,0])
  }
  root.add(spray.finish('fresh leaves'))
  const lower=new CatmullRomCurve3(twig).getPointAt(.65)
  lower.y+=.014+.045*.35**1.12
  const bulbul=createBulbul(perch(.538),lower)
  const kingfisher=createKingfisher(perch(.764))
  root.add(bulbul.root,kingfisher.root)
  return {root,bulbul,kingfisher,setLookout:kingfisher.setLookout,update(t:number,night:number,reduced=false,wet=0){
    bulbul.update(t,night,reduced,wet)
    kingfisher.update(t,night,reduced)
  }}
}

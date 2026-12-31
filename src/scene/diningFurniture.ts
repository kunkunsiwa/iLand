import {
  BufferGeometry, CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute, Group,
  LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, RepeatWrapping,
  SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import type { Material, Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { matte, part } from './meshParts'
import { seeded } from './sky'

type Pair=[number,number]
type Triple=[number,number,number]

export function turned(parent:Object3D,material:Material,profile:Pair[],x=0,y=0,z=0,sides=32){
  return part(parent,new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),sides),material,x,y,z)
}
export function oval(parent:Object3D,m:Material,x:number,y:number,z:number,w:number,h:number,d:number){
  return part(parent,new SphereGeometry(1,12,8),m,x,y,z).scale.set(w,h,d)
}
export function curve(parent:Object3D,m:Material,r:number,path:Triple[],segments=12,closed=false){
  const line=new CatmullRomCurve3(path.map(p=>new Vector3(...p)),closed)
  return part(parent,new TubeGeometry(line,segments,r,6,closed),m,0,0,0)
}

// Merge only the static pieces, keeping glass and live flames independent.
export function batchFurniture(root:Group){
  const groups=new Map<Material,BufferGeometry[]>()
  root.updateMatrixWorld(true)
  root.traverse(obj=>{
    if(!(obj instanceof Mesh))return
    const pieces=groups.get(obj.material)??[]
    const geometry=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
    if(!obj.material.map&&!obj.material.bumpMap)geometry.deleteAttribute('uv')
    geometry.applyMatrix4(obj.matrixWorld)
    pieces.push(geometry)
    groups.set(obj.material,pieces)
    obj.geometry.dispose()
  })
  root.clear()
  for(const [material,parts] of groups){
    const mesh=new Mesh(mergeGeometries(parts),material)
    mesh.receiveShadow=mesh.castShadow=!material.transparent
    root.add(mesh)
    for(const piece of parts)piece.dispose()
  }
}

function cloth(table:Group,trim:MeshStandardMaterial) {
  const linen=matte('#fff0db')
  linen.side=DoubleSide
  const positions:number[]=[],indices:number[]=[],colors:number[]=[]
  const hem:Triple[]=[],edge:Triple[]=[]
  const count=160
  const shade=new Color()
  for(let i=0;i<=count;i++){
    const a=i/count*Math.PI*2
    const fold=.043*Math.sin(16*a+.65*Math.sin(5*a))+.014*Math.sin(32*a)
    for(let j=0;j<=12;j++){
      const t=Math.max(0,(j-3)/9)
      const r=j<4?[0,.72,.798,.816][j]:.816+.116*t+fold*t
      const h=j<4?[.96,.96,.958,.938][j]:.938-t*(.314+.028*Math.cos(16*a)+.012*Math.sin(5*a))
      const x=Math.cos(a),z=Math.sin(a)
      positions.push(r*x,h,r*z)
      shade.setScalar(1+t*fold*2.45)
      colors.push(shade.r,shade.g,shade.b)
      if(i<count&&j===11)hem.push([x*(r+.003),h,z*(r+.003)])
      if(i<count&&j===12)edge.push([x*r,h,z*r])
      const k=i*13+j
      if(i&&j)indices.push(k-14,k-1,k,k-14,k,k-13)
    }
  }
  const surface=new BufferGeometry()
  surface.setAttribute('position',new Float32BufferAttribute(positions,3))
  surface.setAttribute('color',new Float32BufferAttribute(colors,3))
  surface.setIndex(indices)
  surface.computeVertexNormals()
  linen.vertexColors=true
  part(table,surface,linen,0,0,0)
  curve(table,trim,.004,hem,200,true)
  curve(table,trim,.007,edge,200,true)
}

// In tube UVs, u follows the length of the bent wood. Keep the pores parallel to it.
function chairFinish(kind:'ash'|'linen',tint:string){
  const n=128, pixels=new Uint8Array(n*n*4),random=seeded(193)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*Math.PI*2/n,v=y*Math.PI*2/n
    const grain=v*11+1.2*Math.sin(u+v*3)+.45*Math.sin(u*3+v)
    const yarn=Math.cos(u*24)*Math.sin(v*12)+Math.cos(v*24)*Math.sin(u*12)
    const value=kind==='ash'?214+19*Math.sin(grain)+10*Math.cos(grain*2)+10*random()
      :221+13*yarn+12*(random()-.5)
    pixels.set([value,value,value,255],4*(y*n+x))
  }
  const map=new DataTexture(pixels,n,n)
  map.wrapS=map.wrapT=RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return new MeshStandardMaterial({color:tint,map,bumpMap:map,bumpScale:kind==='ash'?.013:.022,roughness:kind==='ash'?.59:.96})
}

function upholsteredSeat(chair:Group,fabric:Material,piping:Material){
  const profile:Pair[]=[[0,.508],[.342,.508],[.374,.519],[.385,.54],[.385,.574],[.374,.593]]
  for(let i=23;i>=0;i--)profile.push([i*.0155,.641-.034*(i/23)**3])
  const cushion=turned(chair,fabric,profile,0,0,0,56)
  const {position,uv}=cushion.geometry.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const d2=(Math.abs(x)-.139)**2+(Math.abs(z)-.139)**2
    if(y>.59)position.setY(i,y-.027*Math.exp(-d2/.0026))
    uv.setXY(i,x*2,z*2)
  }
  cushion.geometry.computeVertexNormals()
  cushion.scale.z=.94
  for(const x of [-.139,.139])for(const z of [-.131,.131]){
    oval(chair,piping,x,.614,z,.018,.008,.018)
  }
  const rim:Triple[]=Array.from({length:48},(_,j)=>{
    const a=Math.PI*2*j/48
    return [.378*Math.cos(a),.589,.355*Math.sin(a)]
  })
  curve(chair,piping,.006,rim,48,true)
}

function caneBack(chair:Group,frame:Material,reed:Material,binding:Material){
  const back=(x:number,y:number,depth=0):Triple=>[
    x*.344*(1+.074*y),1.119+y*.398,-.406-.07*y+.038*x*x+depth,
  ]
  const rim=(r:number,depth:number)=>Array.from({length:56},(_,i)=>{
    const a=i*Math.PI/28
    return back(r*Math.cos(a),r*Math.sin(a),depth)
  })
  curve(chair,frame,.037,rim(1,0),56,true)
  curve(chair,binding,.012,rim(.901,.012),56,true)
  curve(chair,reed,.006,rim(1,.036),56,true)
  // Diagonal double strands leave the characteristic open diamonds of woven cane.
  for(const direction of [-1,1])for(let j=-5;j<=5;j++){
    for(const offset of [-.014,.014]){
      const v=j*.16+offset,span=Math.sqrt(.91**2-v*v)
      const strand:Triple[]=[]
      for(let k=0;k<=12;k++){
        const u=span*(k/6-1)
        const depth=direction*.004*Math.cos(Math.PI*(u/.16+j))
        strand.push(back((u-v*direction)*Math.SQRT1_2,(direction*u+v)*Math.SQRT1_2,depth))
      }
      curve(chair,reed,.0055,strand,12)
    }
  }
}

export function diningFurniture(){
  const table=new Group()
  const oak=matte('#92542e'),honey=matte('#be8050'),trim=matte('#eac183')
  const ash=chairFinish('ash','#ecd6af'),linen=chairFinish('linen','#f4c9cf')
  const reed=matte('#e3c798'),binding=matte('#b99568'),piping=matte('#fff0d8')
  turned(table,oak,[[0,.06],[.185,.06],[.19,.125],[.125,.185],[.153,.24],[.10,.33],[.074,.55],[.14,.69],[.115,.76],[.24,.86],[.24,.92],[0,.92]])
  for(let i=0;i<4;i++){
    const leg=new Group()
    leg.rotation.y=Math.PI*.5*i+.42
    table.add(leg)
    curve(leg,oak,.059,[[0,.21,0],[.19,.16,0],[.33,.054,0],[.46,.037,0]])
    oval(leg,honey,.445,.033,0,.08,.055,.067)
  }
  turned(table,honey,[[0,.875],[.77,.875],[.81,.9],[.81,.95],[0,.95]],0,0,0,64)
  cloth(table,trim)
  for(const side of [-1,1]){
    const chair=new Group()
    table.add(chair)
    chair.position.set(side*1.218,0,.035)
    chair.rotation.y=-side*1.29
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        curve(chair,ash,.032,[[s*.32,-.048,k*.288],[s*.285,.16,k*.233],[s*.315,.39,k*.267],[s*.266,.512,k*.216]])
        oval(chair,binding,s*.32,.007,k*.288,.036,.043,.036)
      }
      curve(chair,ash,.031,[[s*.278,.433,-.235],[s*.301,.71,-.321],[s*.336,1.08,-.369],[s*.33,1.265,-.398]])
    }
    turned(chair,ash,[[0,.451],[.334,.451],[.38,.472],[.381,.51],[.345,.525],[0,.525]]).scale.z=.94
    turned(chair,binding,[[.377,.474],[.382,.477],[.382,.484],[.377,.487]]).scale.z=.94
    upholsteredSeat(chair,linen,piping)
    caneBack(chair,ash,reed,binding)
  }
  return table
}

import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, MathUtils, MeshStandardMaterial, Quaternion, SphereGeometry, TubeGeometry, Vector3, Vector4,
  type Object3D } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { palmOffset, reach } from '../portrait/duet'
import type { Actor } from '../portrait/rig'
import { matte, part } from './meshParts'

const radius=.765
const ease=MathUtils.smoothstep

// Ten curved fabric panels. Their hems and ribs follow the same surface
// as the fabric, even when the umbrella is starting to fold.
function canopy(){
  const top=new Group()
  const vertices:number[]=[],colors:number[]=[],triangles:number[]=[]
  const trim:BufferGeometry[]=[]
  const cloth=[new Color('#b399e6'),new Color('#cfb4f3')]
  const hem=new Color('#f7deff')
  function sample(panel:number,u:number,v:number){
    const a=(panel+u)*Math.PI/5
    const scallop=Math.sin(Math.PI*u)
    const r=radius*v*(1-.046*scallop*v)
    return new Vector3(Math.sin(a)*r,-.303*v*v+v*v*scallop*(.043-.011*v),Math.cos(a)*r)
  }
  for(let panel=0;panel<10;panel++){
    const edge:Vector3[]=[],rib:Vector3[]=[]
    for(let j=0;j<=12;j++){
      const v=j/12
      rib.push(sample(panel,0,v))
      edge.push(sample(panel,v,1))
      const tint=cloth[panel%2].clone().lerp(hem,j===12?.86:.26*(1-v))
      for(let i=0;i<=12;i++){
        const index=vertices.length/3
        vertices.push(...sample(panel,i/12,v).toArray())
        colors.push(...tint.toArray())
        if(i&&j)triangles.push(index-14,index-1,index,index-14,index,index-13)
      }
    }
    trim.push(new TubeGeometry(new CatmullRomCurve3(edge),12,.0055,5),
      new TubeGeometry(new CatmullRomCurve3(rib),12,.003,5),
      new SphereGeometry(.013,8,6).translate(...rib[12].toArray()))
  }
  const fabric=new BufferGeometry()
  fabric.setAttribute('position',new Float32BufferAttribute(vertices,3))
  fabric.setAttribute('color',new Float32BufferAttribute(colors,3))
  fabric.setIndex(triangles)
  fabric.computeVertexNormals()
  const satin=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.78,emissive:'#401f52',emissiveIntensity:.28})
  part(top,fabric,satin,0,0,0)
  part(top,mergeGeometries(trim),matte('#fff1cd'),0,0,0)
  for(const g of trim)g.dispose()
  part(top,new SphereGeometry(.028,12,8),matte('#d49c53'),0,.012,0).scale.y=1.55
  return top
}

export function sharedUmbrella(parent:Group,actors:Actor[],house:Object3D){
  const root=new Group(),top=canopy()
  root.name='同一把伞'
  root.visible=false
  root.add(top)
  parent.add(root)
  const shaft=part(root,new CylinderGeometry(.008,.009,1,10),matte('#b38358'),0,0,0)
  const hook=new CatmullRomCurve3([[0,.065],[0,-.075],[.013,-.118],[.055,-.124],[.076,-.095]]
    .map(([x,y])=>new Vector3(x,y,0)))
  part(root,new TubeGeometry(hook,20,.014,8),matte('#784134'),0,0,0)
  const shelter=new Vector4(0,0,0,0)
  const local=new Vector3(),point=new Vector3(),grip=new Vector3(),up=new Vector3(0,1,0)
  const q=new Quaternion(),elbow=new Quaternion()
  let open=0,holder=0,hand=1
  function raise(a:Actor,arm:Actor['limbs'][number],weight:number){
    q.copy(arm.shoulder.quaternion)
    elbow.copy(arm.elbow.quaternion)
    reach(arm,a,point,1)
    arm.shoulder.quaternion.slerp(q,1-weight)
    arm.elbow.quaternion.slerp(elbow,1-weight)
  }
  function outside(i:number){
    house.worldToLocal(local.copy(actors[i].root.position))
    return Math.abs(local.x)>1.77||local.z>2.89
  }
  function update(dt:number,still:boolean,rain:boolean,canStand:boolean,otherCanStand:boolean){
    const left=canStand&&outside(0),right=otherCanStand&&outside(1)
    if(open===0)holder=left?0:1
    const show=rain&&(holder===0?left:right)
    open=still?Number(show):MathUtils.clamp(open+(show?1.45:-2.3)*dt,0,1)
    root.visible=open>0
    if(!root.visible){shelter.w=0;return 0}
    const k=ease(open,0,1)
    const a=actors[holder],b=actors[1-holder]
    const gap=a.root.position.distanceTo(b.root.position)
    const together=1-ease(gap,.65,1.17)
    a.root.worldToLocal(local.copy(b.root.position))
    // Pass the shaft in front of the body when the pair turns around.
    const side=Math.abs(local.x)>.10&&gap<1.12?Math.sign(local.x):hand
    hand=still?side:MathUtils.damp(hand,side,6,dt)
    point.set(.199*hand,a.girl?.485:.536,.163+.05*(1-Math.abs(hand)))
    a.root.localToWorld(point)
    for(const arm of a.limbs){
      const weight=k*ease(arm.s*hand,-.68,-.06)
      if(weight)raise(a,arm,weight)
    }
    const arm=a.limbs[hand>0?1:0]
    palmOffset(a,arm,grip)
    arm.wrist.localToWorld(grip)
    // When walking abreast, the second hand comes to rest just above
    // the first. Let go as soon as the partners turn away from one another.
    b.root.worldToLocal(local.copy(grip))
    const join=k*(1-ease(gap,.51,.61))*ease(local.z,.06,.14)*
      (1-ease(Math.abs(local.x),.27,.36))*ease(Math.abs(hand),.63,.98)
    if(join>0){
      point.copy(grip)
      point.y+=.054
      raise(b,b.limbs[local.x>0?1:0],join)
    }
    root.position.copy(grip)
    // The canopy centres over both heads. Keep the shaft in front of the faces.
    point.copy(a.root.position).lerp(b.root.position,.5*together)
    point.y=grip.y
    point.sub(grip).clampLength(0,.16)
    point.y=Math.max(a.root.position.y,MathUtils.lerp(a.root.position.y,b.root.position.y,together))+1.48-grip.y
    const length=point.length()*(.55+.45*ease(open,.04,.49))
    root.quaternion.setFromUnitVectors(up,point.normalize())
    shaft.position.y=length*.5
    shaft.scale.y=length
    top.position.y=length
    const width=ease(open,.32,.97)
    top.scale.set(.045+.955*width,1.35-.35*width,.045+.955*width)
    root.scale.setScalar(ease(open,0,.21))
    top.getWorldPosition(point)
    shelter.set(point.x,point.y,point.z,radius*width)
    return k
  }
  return {shelter,update,outside}
}

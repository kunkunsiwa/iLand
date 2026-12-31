import {
  BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, DataTexture, Float32BufferAttribute,
  Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial,
  Object3D, RepeatWrapping, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { seeded } from './sky'

export type Point=[number,number,number]
// Tree-local design coordinates: across the island, height, towards the home camera.
export const point=([u,y,w]:Point)=>new Vector3(.8*u+.6*w,y,-.6*u+.8*w)
export const swingLimbName='sakura-swing-limb'

const barkColors=[
  new Color('#90704e'),new Color('#c0a37a'),new Color('#4c3f30'),
]

function barkGrain() {
  const width=256, height=256
  const data=new Uint8Array(width*height*4)
  const random=seeded(723)
  for(let y=0;y<height;y++) {
    const v=y/height*Math.PI*2
    for(let x=0;x<width;x++) {
      const u=x/width*Math.PI*2
      const vein=Math.sin(u*15+.64*Math.sin(v)+.31*Math.sin(v*3+u*2))
      const fine=Math.sin(u*37+.47*Math.sin(v*2+u*5))
      const split=Math.pow(Math.max(0,vein),9)
      const furrow=Math.sin(u*7+Math.sin(v*2+u)+.18*fine)
      const value=Math.min(255,220-split*91+fine*18+furrow*22+(random()-.5)*46)
      const i=(y*width+x)*4
      data.set([value,value,value,255],i)
    }
  }
  const texture=new DataTexture(data,width,height)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.magFilter=LinearFilter
  texture.minFilter=LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

export function branch(points:Vector3[], from:number, to:number, trunk=false) {
  const curve=new CatmullRomCurve3(points)
  const segments=from<.055?4:points.length*(trunk?7:3)
  const sides=trunk?36:from>.125?14:from>.05?8:5, stride=sides+1
  curve.arcLengthDivisions=segments*3
  const length=curve.getLength()
  const frames=curve.computeFrenetFrames(segments,false)
  const position:number[]=[], colors:number[]=[], uv:number[]=[], indices:number[]=[]
  const center=new Vector3(), vertex=new Vector3(), color=new Color()
  for(let i=0;i<=segments;i++) {
    const t=i/segments
    curve.getPointAt(t,center)
    const taper=trunk?Math.pow(1-t,1.04):Math.pow(1-t,from>.12?.85:1.12)
    const radius=to+(from-to)*taper+(trunk?.22*Math.exp(-t*21)+.068*Math.sin(t*8.5)*Math.exp(-t*3):0)
    for(let j=0;j<=sides;j++) {
      const angle=j/sides*Math.PI*2
      const grain=.54*Math.cos(angle*5+t*2.1)+.28*Math.sin(angle*3-t*4)+.18*Math.cos(angle*7+t*11)
      const edgeRadius=radius*(1+grain*(trunk?.105:.075))
      vertex.copy(center).addScaledVector(frames.normals[i],Math.cos(angle)*edgeRadius)
      vertex.addScaledVector(frames.binormals[i],Math.sin(angle)*edgeRadius)
      position.push(vertex.x,vertex.y,vertex.z)
      color.copy(barkColors[0]).lerp(grain>0?barkColors[1]:barkColors[2],Math.abs(grain)*.8)
      colors.push(color.r,color.g,color.b)
      uv.push(j/sides*(trunk?2:1),t*length/(trunk?2.8:1.85))
      if(i===segments||j===sides) continue
      const a=i*stride+j, b=a+1
      indices.push(a,b,a+stride,b,b+stride,a+stride)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(position,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normals=geometry.getAttribute('normal')
  for(let i=0;i<=segments;i++) {
    const first=i*stride, last=first+sides
    center.fromBufferAttribute(normals,first).add(vertex.fromBufferAttribute(normals,last)).normalize()
    normals.setXYZ(first,center.x,center.y,center.z)
    normals.setXYZ(last,center.x,center.y,center.z)
  }
  return geometry
}


export function wood(parent:Group,parts:BufferGeometry[],material:MeshStandardMaterial) {
  const geometry=mergeGeometries(parts)
  for(const part of parts) part.dispose()
  const mesh=new Mesh(geometry,material)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}

export function makeTrunk(root:Group) {
  const grain=barkGrain()
  const bark=new MeshStandardMaterial({
    vertexColors:true,map:grain,bumpMap:grain,bumpScale:.071,roughness:.94,
  })
  const path:Point[]=[
    [0,-.26,0],[-.065,.32,.025],[.05,1.1,.08],[.39,1.94,.09],
    [.82,2.59,.04],[1.28,3.11,-.03],[1.55,3.68,-.13],[1.87,4.24,-.23],
    [2.34,4.75,-.28],[2.63,5.28,-.24],[2.84,5.91,-.25],
  ]
  const stem=branch(path.map(point),.675,.065,true)
  const parts=[stem]
  const random=seeded(2254)
  for(let i=0;i<10;i++){
    const angle=i*.628+random()*.31
    const reach=1.05+random()*.72
    const radial=(r:number,h:number,a=angle)=>new Vector3(r*Math.cos(a),h,r*Math.sin(a))
    parts.push(branch([
      radial(.21,.96+random()*.65),radial(.505,.53),radial(.77,.19,angle+.105),
      radial(reach*.82,.038,angle+.08),radial(reach,-.14,angle-.065),
    ],.21+random()*.091,.022))
  }
  // Use sampled trunk vertices so the small woody prickles stay on the curved surface.
  const spikes=new InstancedMesh(new ConeGeometry(1,1,6),new MeshStandardMaterial({color:'#846345',roughness:.93}),76)
  const temp=new Object3D(),axis=new Vector3(0,1,0),normal=new Vector3()
  for(let i=0;i<spikes.count;i++){
    const index=(8+Math.floor(random()*33))*37+Math.floor(random()*36)
    const size=.019+random()*.023
    normal.fromBufferAttribute(stem.attributes.normal,index).normalize()
    temp.position.fromBufferAttribute(stem.attributes.position,index).addScaledVector(normal,size*.56)
    temp.quaternion.setFromUnitVectors(axis,normal)
    temp.scale.set(size,size*1.9,size)
    temp.updateMatrix()
    spikes.setMatrixAt(i,temp.matrix)
  }
  spikes.receiveShadow=true
  root.add(spikes)
  wood(root,parts,bark).name='fluted silk floss trunk and roots'
  // These two points pass through the verticals above the seat's actual rope ends.
  const support=[
    point([.61,2.29,.08]),point([.27,2.91,.88]),point([-.26,3.35,1.56]),
    new Vector3(.45,3.59,1.94),new Vector3(-.595,3.72,2.17),
    point([-2.8,3.96,1.56]),point([-3.73,4.02,1.84]),point([-4.98,3.92,1.93]),
  ]
  wood(root,[branch(support,.335,.047)],bark).name=swingLimbName
  return bark
}

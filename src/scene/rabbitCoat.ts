import {
  BufferGeometry, Color, Float32BufferAttribute, MathUtils, Mesh, MeshStandardMaterial,
  SphereGeometry, Vector3,
} from 'three'
import { seeded } from './sky'

type Sculpt=(p:Vector3,dye:Color)=>void
const smooth=MathUtils.smoothstep
const white=new Color('#fff9ed'),honey=new Color('#ebcba9')
const blush=new Color('#ff998e'),shadow=new Color('#bc876a'),shell=new Color('#ffb6ac')
const gaussian=(x:number,y:number)=>Math.exp(-x*x-y*y)

// The facial markings follow the actual surface. Use the same profile for
// the tiny features so they sit on the muzzle even when viewed in profile.
function width(y:number){
  return .31*(1+.112*Math.exp(-((y+.073)**2)/.012)-.035*y)
}
export function faceDepth(x:number,y:number){
  const u=Math.abs(x)
  const z=Math.sqrt(Math.max(0,1-(x/width(y))**2-(y/.278)**2))
  const muzzle=.063*gaussian((u-.024)/.119,(y+.068)/.088)
  const cheek=.019*gaussian((u-.154)/.107,(y+.074)/.082)
  const socket=.012*gaussian((u-.16)/.064,(y-.014)/.069)
  return (.272+muzzle+cheek-socket)*z
}

export function createCoat(){
  const random=seeded(892)
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.96})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float velvet=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.91,.81)*velvet*.19;
      #include <opaque_fragment>
    `)
  }

  function sculpt(name:string,segments:number,fibers:number,sculptPoint:Sculpt,fluff=.009){
    const surface=new SphereGeometry(1,segments,Math.ceil(segments*.65))
    const p=surface.attributes.position,point=new Vector3(),dye=new Color()
    const positions:number[]=[],normals:number[]=[],colors:number[]=[]
    const indices=Array.from(surface.index!.array)
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i)
      dye.copy(white).lerp(honey,.10+.21*Math.max(0,-point.y))
      sculptPoint(point,dye)
      p.setXYZ(i,point.x,point.y,point.z)
      positions.push(point.x,point.y,point.z)
      colors.push(dye.r,dye.g,dye.b)
    }
    surface.computeVertexNormals()
    const n=surface.attributes.normal
    for(let i=0;i<n.count;i++)normals.push(n.getX(i),n.getY(i),n.getZ(i))
    // Short, tapered locks follow the skin normals, combed down toward the
    // haunches. They share the skin's draw call, shading and joint transform.
    const base=new Vector3(),normal=new Vector3(),edge=new Vector3(),tangent=new Vector3()
    const triangles=indices.length/3
    for(let j=0;j<fibers;j++){
      const k=Math.floor(random()*triangles)*3
      const u=Math.sqrt(random()),v=random()
      base.setScalar(0);normal.setScalar(0);dye.setScalar(0)
      for(let s=0;s<3;s++){
        const i=indices[k+s],w=s===0?1-u:s===1?u*(1-v):u*v
        base.addScaledVector(point.fromBufferAttribute(p,i),w)
        normal.addScaledVector(point.fromBufferAttribute(n,i),w)
        dye.r+=colors[3*i]*w
        dye.g+=colors[3*i+1]*w
        dye.b+=colors[3*i+2]*w
      }
      if(name==='cheeks'&&base.z>.17&&Math.abs(base.x)<.218&&base.y<.105)continue
      normal.normalize()
      tangent.set(random()-.5,-.8,-.35+random()*.21)
      tangent.addScaledVector(normal,-normal.dot(tangent)).normalize()
      edge.crossVectors(tangent,normal).normalize()
      const size=fluff*(.4+random()*.64),start=positions.length/3
      dye.multiplyScalar(.79+.32*random())
      for(const side of [-1,1,0]){
        const tip=side===0
        point.copy(base).addScaledVector(normal,tip?size*.65:-.001)
          .addScaledVector(edge,side*size*.24).addScaledVector(tangent,tip?size:0)
        positions.push(point.x,point.y,point.z)
        normals.push(normal.x,normal.y,normal.z)
        colors.push(dye.r,dye.g,dye.b)
      }
      indices.push(start,start+1,start+2)
    }
    surface.dispose()
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
    geometry.setAttribute('normal',new Float32BufferAttribute(normals,3))
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
    const mesh=new Mesh(geometry,material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }

  function face(){
    return sculpt('cheeks',96,5200,(p,c)=>{
      const y=p.y*.278,x=p.x*width(y)
      if(p.z>0){
        const u=Math.abs(x)
        c.lerp(white,.84*gaussian(u/.148,(y+.087)/.108))
        c.lerp(blush,.78*gaussian((u-.203)/.069,(y+.055)/.039))
        c.lerp(shadow,.47*gaussian((u-.16)/.053,(y-.017)/.053))
      }
      p.set(x,y,p.z>0?faceDepth(x,y):p.z*.272)
    },.0105)
  }
  function ear(side:number){
    return sculpt('cupped ear',48,900,(p,c)=>{
      const t=(p.y+1)*.5
      const bowl=p.z>0?smooth(p.z,.46,.79)*smooth(t,.16,.39)*(1-smooth(t,.79,.94)):0
      c.lerp(shell,bowl).lerp(blush,bowl*(1-t)*.67)
      const bend=side===1?.063:.024
      p.set(.099*p.x*(.72+.46*t)+side*(.038*Math.sin(t*3.8)-.023*t),
        .516*t-.036,.066*p.z-.062*bowl-.035*Math.sin(t*3)+bend*t**5)
    },.006)
  }
  function body(){
    return sculpt('pear-shaped torso',48,3200,(p,c)=>{
      c.lerp(white,smooth(p.z,.42,.9)).lerp(honey,.32*smooth(-p.z,.1,.85))
      c.multiplyScalar(1-.17*smooth(p.y,.2,.86)-.11*smooth(-p.y,.55,.95))
      p.set(p.x*(.268-.058*p.y),.263*p.y,p.z*(.331-.057*p.y)+p.y*.103)
    },.014)
  }
  function paw(hind:boolean){
    return sculpt(hind?'hind foot':'front paw',28,190,(p,c)=>{
      const crease=gaussian((Math.abs(p.x)-.31)/.098,(p.z-.8)/.32)
      c.lerp(honey,crease*.73)
      p.set(p.x*(hind?.094:.075),p.y*(hind?.069:.062)-crease*.007,p.z*(hind?.168:.101)-crease*.012)
    },.005)
  }
  function haunch(){
    return sculpt('folded thigh',32,680,(p,c)=>{
      c.lerp(honey,.19)
      p.set(p.x*.143,p.y*.179,p.z*.178+.036*p.y)
    },.009)
  }
  function foreleg(){
    return sculpt('foreleg',24,280,p=>p.set(p.x*(.071+p.y*.018),p.y*.14-.091,p.z*.077),.006)
  }
  function tail(){
    return sculpt('powder puff',28,1500,(p,c)=>{
      const r=.121+.005*Math.cos(p.x*13+p.z*6)*Math.sin(p.y*16)
      p.multiplyScalar(r);c.lerp(white,.67)
    },.026)
  }
  return {face,ear,body,paw,haunch,foreleg,tail}
}

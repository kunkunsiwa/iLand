import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three'

// The scene builds a lighter copy after first paint. Restrict the setting
// to this synchronous factory call so exports always use the original detail.
export let islandDetail=false
export function forIsland<T>(build:()=>T):T {
  const previous=islandDetail
  islandDetail=true
  try{return build()}finally{islandDetail=previous}
}

export type Point=[number,number,number]
export const pi=Math.PI, tau=2*pi
export const sides=[-1,1] as const
export const sq=(x:number)=>x*x
export const clamp=(t:number)=>Math.min(1,Math.max(0,t))
export const blend=(a:number,b:number,t:number)=>a+(b-a)*t
export const curve=(points:Point[])=>new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
export const bell=(u:number,v:number)=>Math.exp(-u*u-v*v)

export function pigment(hex:string,roughness=.78) {
  return new MeshStandardMaterial({color:hex,roughness,vertexColors:true,side:DoubleSide})
}

export function texture(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d')!)
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}

// A dielectric with controlled reflections. The specular strength also travels
// with the model through KHR_materials_specular in the GLB.
export function matte(hex:string,roughness:number,specularIntensity:number) {
  return new MeshPhysicalMaterial({color:hex,roughness,specularIntensity,vertexColors:true,side:DoubleSide})
}

// Parametric patches share one representation for the neutral and smiling poses.
export type Patch=(u:number,v:number,color:Color)=>Point
export function patch(parent:Object3D,name:string,mat:MeshStandardMaterial,nu:number,nv:number,
  sample:Patch,options:{wrap?:boolean,reverse?:boolean,smile?:Patch,uv?:(point:Point,u:number,v:number)=>number[]}={}) {
  if(islandDetail&&nu*nv>300){
    const ratio=nu*nv>1800?.49:.69
    nu=Math.max(10,Math.round(nu*ratio/2)*2)
    nv=Math.max(4,Math.round(nv*ratio/2)*2)
  }
  const pos:number[]=[],uv:number[]=[],rgb:number[]=[],tri:number[]=[],closed:number[]=[]
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
    const u=i/nu,v=j/nv,c=new Color()
    const point=sample(u,v,c)
    pos.push(...point)
    uv.push(...(options.uv?options.uv(point,u,v):[u,v]))
    rgb.push(c.r,c.g,c.b)
    if(options.smile) closed.push(...options.smile(u,v,c))
    if(!i||!j)continue
    const k=i+j*(nu+1),a=k-nu-2,b=a+1,d=k-1
    if(options.reverse)tri.push(a,d,b,b,d,k)
    else tri.push(a,b,d,b,k,d)
  }
  function normals(p:number[]) {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(p,3))
    g.setIndex(tri)
    g.computeVertexNormals()
    const n=g.attributes.normal
    if(options.wrap) for(let j=0;j<=nv;j++) {
      const a=j*(nu+1),b=a+nu
      const sum=new Vector3().fromBufferAttribute(n,a).add(new Vector3().fromBufferAttribute(n,b)).normalize()
      n.setXYZ(a,sum.x,sum.y,sum.z)
      n.setXYZ(b,sum.x,sum.y,sum.z)
    }
    // Thin lash ends can converge to a point. Inherit the adjacent normal there.
    for(let k=0;k<n.count;k++) {
      const normal=new Vector3().fromBufferAttribute(n,k)
      if(normal.lengthSq()>.5)continue
      for(const adjacent of [k-1,k+1,k-nu-1,k+nu+1]) {
        if(adjacent<0||adjacent>=n.count)continue
        normal.fromBufferAttribute(n,adjacent)
        if(normal.lengthSq()>.5)break
      }
      if(normal.lengthSq()<.5)normal.set(0,0,1)
      n.setXYZ(k,normal.x,normal.y,normal.z)
    }
    return g
  }
  const geometry=normals(pos)
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  if(closed.length) {
    const target=normals(closed)
    target.attributes.position.name='Smile'
    geometry.morphAttributes.position=[target.attributes.position]
    geometry.morphAttributes.normal=[target.attributes.normal]
  }
  const mesh=new Mesh(geometry,mat)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

export function oval(parent:Object3D,name:string,hex:string,center:Point,size:Point,tilt=0) {
  const geo=new SphereGeometry(1,32,22)
  geo.scale(...size)
  geo.rotateZ(tilt)
  geo.translate(...center)
  const mesh=new Mesh(geo,new MeshStandardMaterial({color:hex,roughness:.6}))
  mesh.name=name
  parent.add(mesh)
  return mesh
}

// Smooth profile with monotone derivatives near the chin, lip and crown.
export function section(values:number[][],t:number,column:number) {
  const last=values.length-1
  let i=0
  while(i<last-1 && values[i+1][0]<t)i++
  const f=(j:number)=>values[j][column],x=(j:number)=>values[j][0]
  function slope(j:number) {
    if(j===0||j===last)return 0
    const a=(f(j)-f(j-1))/(x(j)-x(j-1)),b=(f(j+1)-f(j))/(x(j+1)-x(j))
    return a*b<=0?0:2*a*b/(a+b)
  }
  const len=x(i+1)-x(i),v=clamp((t-x(i))/len),u=1-v
  return blend(f(i),f(i+1),v*v*(3-2*v))+len*v*u*(u*slope(i)-v*slope(i+1))
}

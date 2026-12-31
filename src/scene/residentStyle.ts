import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three'
import { animalPart, type XYZ } from './animalParts'

export type Part = ReturnType<typeof animalPart>
export type Row = [height:number, halfWidth:number, depth:number, z?:number, x?:number]
export const sides = [-1,1] as const
export const tau = Math.PI*2
export const skin = '#ffd3be'
export const lilac = '#b898e5'
export const blue = '#6b9ade'
export const fabric = (roughness = .8) => new MeshStandardMaterial({vertexColors:true,roughness})

// All tailoring and head measurements are in centimetres. One welded ring per row.
export function surface(around:number, steps:number, sample:(angle:number,t:number)=>XYZ) {
  const xyz:number[] = [], index:number[] = []
  for(let j=0;j<=steps;j++) {
    for(let i=0;i<around;i++) {
      xyz.push(...sample(i*tau/around,j/steps))
      const p=j*around+i,q=j*around+(i+1)%around
      if(j) index.push(p-around,q-around,p,q-around,q,p)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

export function profile(rows:Row[], t:number) {
  const last=rows.length-1,k=Math.min(last-1,Math.floor(t*last))
  const v=t*last-k,u=1-v
  return [0,1,2,3,4].map(i=>{
    const a=rows[k][i]??0,b=rows[k+1][i]??0
    const pre=rows[Math.max(0,k-1)][i]??0,post=rows[Math.min(last,k+2)][i]??0
    // Limit tangents on short intervals so cuffs and the soles keep their silhouettes.
    const slope=(x:number,y:number)=>x*y<=0?0:2*x*y/(x+y)
    return a+(b-a)*v*v*(3-2*v)+u*v*(u*slope(a-pre,b-a)-v*slope(b-a,post-b))
  })
}

export function cut(part:Part,color:string,rows:Row[],change?:(p:XYZ,a:number,t:number)=>XYZ,n=32,sub=3) {
  part.paint(surface(n,(rows.length-1)*sub,(a,t)=>{
    const [y,w,d,z,x]=profile(rows,t)
    const p:XYZ=[x+Math.sin(a)*w,y,z+Math.cos(a)*d]
    return change?change(p,a,t):p
  }),color)
}

// Flattened ribbons sweep along a guide curve, with the broad side facing 'normal'.
export function lock(part:Part,color:string,points:XYZ[],width:number,depth:number,normal:XYZ=[0,0,1],fullness=.54) {
  const guide=new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
  const forward=new Vector3(...normal).normalize()
  const sections=22, across=new Vector3(),out=new Vector3(),mid=new Vector3()
  let w=0
  part.paint(surface(10,sections,(a,t)=>{
    if(a===0) {
      const dir=guide.getTangent(t)
      across.crossVectors(dir,forward).normalize()
      out.crossVectors(across,dir).normalize()
      guide.getPoint(t,mid)
      w=.005+Math.sin(Math.PI*t)**fullness*(1.15-.34*t)
    }
    return mid.clone().addScaledVector(across,w*width*Math.sin(a)).addScaledVector(out,w*depth*Math.cos(a)).toArray()
  }),color)
}

// Smooth cloth patch between two edge curves, e.g. an open collar or a shoulder strap.
export function facing(part:Part,color:string,left:XYZ[],right:XYZ[],bulge=.27) {
  const curves=[left,right].map(pts=>new CatmullRomCurve3(pts.map(pt=>new Vector3(...pt))))
  const geometry=new BufferGeometry()
  const rows=24,width=10,points:number[]=[],indices:number[]=[]
  for(let i=0;i<=rows;i++) {
    const [a,b]=curves.map(c=>c.getPoint(i/rows))
    for(let j=0;j<=width;j++) {
      const p=a.clone().lerp(b,j/width)
      p.z+=bulge*Math.sin(j/width*Math.PI)
      points.push(...p.toArray())
      const k=i*(width+1)+j
      if(i&&j) indices.push(k-width-2,k-width-1,k-1,k-width-1,k,k-1)
    }
  }
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  if(right[1][0]<left[1][0]) {
    for(let i=0;i<indices.length;i+=3) [indices[i],indices[i+1]]=[indices[i+1],indices[i]]
  }
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  part.paint(geometry,color)
}

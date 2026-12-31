import {
  Color, DirectionalLight, Group, HemisphereLight, Matrix3, Mesh, Scene, Vector3,
} from 'three'
import { clamp, islandDetail, tau } from './sculpt'

// Project the sculpt from directions on a sphere. This stores diffuse contact
// shading in vertex colors, so the flat-light GLB also keeps soft hair shadows.
export function shadePortrait(head:Group,stand:Group) {
  const parts:Mesh[]=[]
  let count=0,indexCount=0
  for(const group of [head,stand]) {
    group.updateMatrixWorld(true)
    group.traverse(obj=>{
      if(!(obj instanceof Mesh)||!obj.geometry.index||obj.material.transparent)return
      if(/^(Eye |Lower lid |Eyelash|Upper lash|Eyelid|Brow|Rose smile|Clear lens|Frame|Temple |Hinge|Bridge|Rivet)/.test(obj.name))return
      parts.push(obj)
      count+=obj.geometry.attributes.position.count
      indexCount+=obj.geometry.index.count
    })
  }
  const points=new Float32Array(count*3),normals=new Float32Array(count*3)
  const indices=new Uint32Array(indexCount)
  const tmp=new Vector3(),basis=new Matrix3()
  let off=0,k=0
  for(const part of parts) {
    const geo=part.geometry,{position,normal}=geo.attributes
    basis.getNormalMatrix(part.matrixWorld)
    for(let i=0;i<position.count;i++) {
      tmp.fromBufferAttribute(position,i).applyMatrix4(part.matrixWorld)
      tmp.y-=.57
      tmp.toArray(points,(off+i)*3)
      tmp.fromBufferAttribute(normal,i).applyNormalMatrix(basis).toArray(normals,(off+i)*3)
    }
    for(const i of geo.index!.array)indices[k++]=off+i
    off+=position.count
  }

  const n=islandDetail?148:208,s=n/5.76,depth=new Float32Array(n*n)
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count)
  const occ=new Float32Array(count),weight=new Float32Array(count)
  const samples=islandDetail?12:44
  for(let j=0;j<samples;j++) {
    const a=j*tau*.618033989,b=(j+.5)*2/samples-1,d=Math.sqrt(1-b*b)
    const ca=Math.cos(a),sa=Math.sin(a),dx=sa*d,dy=b,dz=ca*d
    const energy=.52+.42*dy+.74*Math.max(0,.71*dz-.34*dx+.6*dy)**3
    depth.fill(-10)
    for(let i=0,p=0;i<count;i++,p+=3) {
      const X=points[p],Y=points[p+1],Z=points[p+2]
      x[i]=(ca*X-sa*Z)*s+n*.5
      y[i]=(d*Y-b*(sa*X+ca*Z))*s+n*.5
      z[i]=dx*X+dy*Y+dz*Z
    }
    for(let t=0;t<indexCount;t+=3) {
      const A=indices[t],B=indices[t+1],C=indices[t+2]
      const ax=x[A],bx=x[B],cx=x[C],ay=y[A],by=y[B],cy=y[C]
      const l=Math.ceil(Math.min(ax,bx,cx)),r=Math.floor(Math.max(ax,bx,cx))
      if(l>r)continue
      const top=Math.ceil(Math.min(ay,by,cy)),bottom=Math.floor(Math.max(ay,by,cy))
      if(top>bottom)continue
      const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,den=ux*vy-uy*vx
      if(Math.abs(den)<1e-6)continue
      for(let py=top;py<=bottom;py++)for(let px=l;px<=r;px++) {
        const u=((px-ax)*vy-(py-ay)*vx)/den,v=((py-ay)*ux-(px-ax)*uy)/den
        if(u<0||v<0||u+v>1)continue
        const at=py*n+px,h=z[A]+u*(z[B]-z[A])+v*(z[C]-z[A])
        if(depth[at]<h)depth[at]=h
      }
    }
    for(let i=0,p=0;i<count;i++,p+=3) {
      const cos=normals[p]*dx+normals[p+1]*dy+normals[p+2]*dz
      if(cos<=.08)continue
      const w=cos*energy
      weight[i]+=w
      const delta=depth[Math.round(y[i])*n+Math.round(x[i])]-z[i]
      if(delta>.011+.016/cos)occ[i]+=w/(1+.82*delta*delta)
    }
  }
  for(let i=0;i<count;i++)occ[i]/=Math.max(.0001,weight[i])
  // Smooth in the surface lattice, not screen space. Keep the parts separate.
  const sum=new Float32Array(count),amount=new Uint16Array(count)
  for(let pass=0;pass<5;pass++) {
    sum.fill(0)
    amount.fill(0)
    for(let t=0;t<indexCount;t+=3) {
      const a=indices[t],b=indices[t+1],c=indices[t+2]
      sum[a]+=occ[b]+occ[c];sum[b]+=occ[c]+occ[a];sum[c]+=occ[a]+occ[b]
      amount[a]+=2;amount[b]+=2;amount[c]+=2
    }
    for(let i=0;i<count;i++)occ[i]=(sum[i]+occ[i]*2)/(amount[i]+2)
  }
  off=0
  const tint=new Color()
  for(const part of parts) {
    const {color,position}=part.geometry.attributes
    const skin=/Face sculpt|Ear [-1]|Neck/.test(part.name)
    if(color)for(let i=0;i<position.count;i++) {
      const q=clamp(occ[off+i]*1.32)
      tint.fromBufferAttribute(color,i)
      if(skin) {
        tint.r*=1-.36*q
        tint.g*=1-.62*q
        tint.b*=1-.68*q
      } else tint.multiplyScalar(1-.74*q)
      color.setXYZ(i,tint.r,tint.g,tint.b)
    }
    off+=position.count
  }
}

export function studio(scene:Scene) {
  scene.add(new HemisphereLight('#ffeeef','#ffe1dd',1.39))
  function lamp(x:number,y:number,z:number,color:string,intensity:number) {
    const light=new DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  lamp(-3.8,5.8,5.6,'#fff5ed',1.28)
  lamp(4.6,1.6,4.4,'#fff6f9',.92)
  lamp(.5,-3,3.6,'#ffe4dc',.5)
  lamp(3.8,5,-3,'#eee4ff',3.32)
  lamp(-3,1.6,-3,'#ffdbbd',2.68)
}

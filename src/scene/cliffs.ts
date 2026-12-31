import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Raycaster, Vector3,
} from 'three'
import { seeded } from './sky'
import type { Ground } from './ground'

const tau=Math.PI*2
const at=(angle:number,r:number,y:number)=>new Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r)
const palette=(...colors:string[])=>colors.map(c=>new Color(c))

// Broken, sloping ledges with a weathered upper lip and darker fracture planes.
function crag(){
  const geo=new IcosahedronGeometry(1,2),p=geo.attributes.position
  const colors:number[]=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const seam=Math.sin(x*5+z*3+y*1.5)*Math.cos(z*5-y*3)
    const taper=1+Math.min(y,0)*.67+.13*seam
    const cliff=(u:number)=>Math.sign(u)*Math.abs(u)**.52*taper
    p.setXYZ(i,cliff(x)+y*.21,Math.sign(y)*Math.abs(y)**.53+seam*.122+x*.14,cliff(z))
    const value=.83+y*.22+seam*.08
    colors.push(value,value,value)
  }
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}

function weatheredStone(){
  const material=new MeshStandardMaterial({vertexColors:true,roughness:1})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 ledgePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n ledgePos=(instanceMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader=`
      varying vec3 ledgePos;
      float grit(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float stoneNoise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vec2(ledgePos.x+ledgePos.z*.71,ledgePos.y+.16*ledgePos.z);
      float grain=stoneNoise(p*7.)*.42+stoneNoise(p*21.)*.33+stoneNoise(p*62.)*.25;
      float layer=p.y*3.+stoneNoise(p*1.4)*.75+grain*.24;
      float crack=1.-smoothstep(.012,.075,abs(fract(layer)-.5));
      float moss=smoothstep(.50,.71,stoneNoise(p*2.6)*.55+grain*.45+ledgePos.y*.04);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.24,.069),moss)*(.57+grain*.89-crack*.28);
    `)
  }
  return material
}

export function createCliffs(island:Object3D,ground:Ground){
  const root=new Group(),random=seeded(9812)
  root.name='weathered-ledges-and-hanging-gardens'
  const stone=palette('#ad968b','#ab9282','#9d8b84','#aa9387','#9c8b85','#baa599')
  const green=palette('#738738','#879e44','#5b803c','#95ae4c','#516e38')
  const petals=palette('#fff1bb','#ecabbf','#e7ceff')
  const rocks=new InstancedMesh(crag(),weatheredStone(),240)
  const foliage=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshStandardMaterial({roughness:.88}),5500)
  const moss=new InstancedMesh(new IcosahedronGeometry(1,1),new MeshStandardMaterial({roughness:1}),520)
  const dummy=new Object3D()
  for(const mesh of [rocks,foliage,moss]){
    mesh.count=0
    mesh.receiveShadow=true
    root.add(mesh)
  }
  function place(mesh:InstancedMesh,center:Vector3,sx:number,sy:number,sz:number,color:Color,turn:number,tilt=0){
    const n=mesh.count++
    dummy.position.copy(center)
    dummy.scale.set(sx,sy,sz)
    dummy.rotation.set(.14*Math.sin(turn*3),turn,tilt,'YXZ')
    dummy.updateMatrix()
    mesh.setMatrixAt(n,dummy.matrix)
    mesh.setColorAt(n,color)
  }
  const pick=(colors:Color[])=>colors[Math.floor(random()*colors.length)]
  const vertices:number[]=[],indices:number[]=[],tints:number[]=[]
  function tendril(nodes:Vector3[],thickness:number,leafy:boolean){
    const path=new CatmullRomCurve3(nodes),steps=leafy?14:20
    const frames=path.computeFrenetFrames(steps,false)
    const hue=new Color(leafy?'#667b36':'#73513c')
    for(let i=0;i<=steps;i++){
      const t=i/steps,center=path.getPointAt(t)
      for(let j=0;j<5;j++){
        const a=tau*j/5,r=thickness*(1-.93*t)
        const p=center.clone().addScaledVector(frames.normals[i],Math.cos(a)*r)
          .addScaledVector(frames.binormals[i],Math.sin(a)*r)
        const k=vertices.length/3
        vertices.push(p.x,p.y,p.z)
        tints.push(hue.r,hue.g,hue.b)
        const next=j===4?k-4:k+1
        if(i)indices.push(k-5,next-5,k,k,next-5,next)
      }
      if(!leafy||i===0)continue
      const a=i*2.4+center.x,size=(.11+random()*.075)*(1-.47*t)
      center.add(at(a,size*.4,-size*.22))
      place(foliage,center,size*.78,size,size*.38,pick(green),a,.65)
      if(i%5===2&&random()<.4)place(foliage,center.add(at(a,.068,-.055)),.065,.061,.066,pick(petals),a)
    }
  }
  function trail(start:Vector3,a:number,length:number){
    const drift=random()*.48-.24
    const nodes=[start]
    for(let j=1;j<=5;j++){
      const t=j/5
      nodes.push(start.clone().add(at(a,.16*Math.sin(t*3.1)+.04,-length*t))
        .add(at(a+1.57,t*drift+Math.sin(t*7)*.071,0)))
    }
    tendril(nodes,.022,true)
  }
  const ray=new Raycaster()
  function radius(a:number,y:number){
    ray.set(at(a,14,y),at(a,-1,0))
    const hit=ray.intersectObject(island,true)[0]
    return hit?14-hit.distance:0
  }
  // Probe the actual GLB at each shelf, so outcrops stay seated in the rock.
  for(let i=0;i<39;i++){
    const a=(i+random()*.54)*tau/39
    if(a>1.09&&a<1.65)continue
    const r=radius(a,-.48)
    if(!r)continue
    const h=ground(Math.cos(a)*(r-.57),Math.sin(a)*(r-.57))??-.15
    const ledge=at(a,r-.20,Math.min(-.19,h-.21))
    const size=.52+random()*.63
    if(i%3!==0)place(rocks,ledge.clone().add(at(a,-.28,-.52)),size,.28+random()*.33,.49,pick(stone),-a+1.57,.11)
    for(let j=0;j<6;j++){
      const p=ledge.clone().add(at(a,random()*.35,-random()*.26)).add(at(a+1.57,(random()-.5)*1.35,0))
      place(moss,p,.14+random()*.22,.05+random()*.10,.23,pick(green),-a+1.57,random()*.32)
    }
    if(random()<.58){
      const length=.68+random()*2.76
      for(let j=0;j<3;j++)trail(ledge.clone().add(at(a,.29,-.08)).add(at(a+1.57,(j-1)*.22,0)),a,length*(j===1?1:.32+random()*.54))
    }
    if(i%3===1)continue
    const y=-1.43-random()*1.51,base=radius(a,y)
    if(!base)continue
    const center=at(a,base-.25,y)
    place(rocks,center,size*1.1,.38+random()*.63,.61,pick(stone),-a+1.55,random()*.46-.23)
    place(rocks,center.clone().add(at(a+1.57,.64,-.24)),.41,.63,.45,pick(stone),-a+1.43,.22)
    if(i%3===0){
      for(let k=0;k<3;k++)place(moss,center.clone().add(at(a,.52,.55)).add(at(a+1.57,k*.23-.25,0)),.33,.14,.30,pick(green),a)
      trail(center.clone().add(at(a,.69,.49)),a,1.36+random()*1.8)
    }
  }
  // Tapering roots emerge below the silk floss tree and fork over the shelf.
  for(const a of [2.35,2.72,3.05,3.42,3.73,4.13]){
    const r=radius(a,-.54)
    if(!r)continue
    const elbow=at(a+.045,r+.28,-1.16)
    tendril([at(a-.11,r-1.45,-.32),at(a,r+.04,-.44),elbow,at(a+.14,r-.12,-2.15),
      at(a+.18,r-.45,-3.56),at(a+.12,r-.48,-4.16)],.148,false)
    tendril([elbow,at(a-.05,r+.28,-1.65),at(a-.11,r,-2.53),at(a-.14,r-.22,-3.08)],.072,false)
  }
  for(let i=0;i<17;i++){
    const a=tau*i/17,y=-3.55-random()*2.4,r=radius(a,y)
    if(r&&i%3!==0)place(rocks,at(a,r-.41,y),.42+random()*.49,.54+random()*1.18,.59,pick(stone),-a+1.57,.20)
  }
  for(const [x,y,z,s] of [[-10.4,-2.48,5.4,.83],[10.85,-2.58,1.55,.74],[6.2,-4.28,6.6,.44],[-4.15,-4.6,7.46,.36],[2.34,-3.44,-10.3,.57],[-10.26,-3.78,-4.04,.46]]){
    const pos=new Vector3(x,y,z)
    place(rocks,pos,s,s*.91,s*.86,pick(stone),x,.13)
    place(rocks,pos.clone().add(new Vector3(.08,-s*.75,0)),s*.54,s*.73,s*.53,pick(stone),z,.25)
    for(let k=0;k<3;k++)place(moss,pos.clone().add(at(k*2.1,s*.24,s*.73)),s*.53,s*.23,s*.47,pick(green),k)
    if(s>.5)trail(pos.clone().add(at(1,s*.59,s*.68)),1,s*1.94)
    for(let k=0;k<3;k++){
      const w=s*(.11+random()*.21)
      place(rocks,pos.clone().add(at(k*2,s*1.2,-s*(1+random()*1.51))),w,w*1.46,w,pick(stone),k,.4)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new Float32BufferAttribute(tints,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  root.add(new Mesh(geo,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.93})))
  return root
}

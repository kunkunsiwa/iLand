// Rebuild only the island copies. The two original exports stay in 模型.
// Run from the project root with Node, meshoptimizer and Python/Pillow.
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { fitLegs, inset, refineGirlMesh } from './girl-fit.mjs'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])

function encode(bytes,width,quality) {
  const result=spawnSync(process.env.PYTHON||'python',['-c',`
import sys,io
from PIL import Image
im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
im.thumbnail((${width},${width}),Image.Resampling.LANCZOS)
im.save(sys.stdout.buffer,'JPEG',quality=${quality},optimize=True,subsampling=0)
`],{input:bytes,maxBuffer:16<<20})
  if(result.status!==0)throw result.error||Error(result.stderr.toString())
  return result.stdout
}

function simplify(girl){
  const data=readFileSync('模型/'+(girl?'女孩':'男孩')+'/base_basic_pbr.glb')
  const end=data.readUInt32LE(12)+20
  const d=JSON.parse(data.subarray(20,end)),bin=data.subarray(end+8)
  const m=d.meshes[0].primitives[0]
  const read=i=>{const b=d.bufferViews[i];return bin.subarray(b.byteOffset,b.byteOffset+b.byteLength)}
  function attr(i,T=Float32Array){
    const a=d.accessors[i],b=read(a.bufferView)
    assert(!a.byteOffset&&!d.bufferViews[a.bufferView].byteStride)
    return new T(b.buffer,b.byteOffset,b.length/T.BYTES_PER_ELEMENT)
  }
  const p=attr(m.attributes.POSITION),n=attr(m.attributes.NORMAL),uv=attr(m.attributes.TEXCOORD_0)
  const indices=attr(m.indices,Uint32Array)
  assert(d.meshes.length===1&&indices.length===3000000&&Math.abs(d.accessors[0].max[1]-1.9)<.001)
  // Keep the UV atlas continuous on the eyelids, glasses and tiny clothing details.
  // Retain the very narrow transition from the iris to the sclera.
  const locked=girl?new Uint8Array(p.length/3):null
  let detail=0
  if(locked)for(let i=0;i<locked.length;i++){
    const dx=Math.abs(p[i*3]+.005)-.098,dy=p[i*3+1]-1.528
    if(p[i*3+2]>.155&&Math.hypot(dx,dy)<.052&&
        (dx<-.024||Math.abs(Math.hypot(dx+.008,dy)-.015)<.0025)){
      locked[i]=1
      detail+=2
    }
  }
  const [tri,err]=MeshoptSimplifier.simplifyWithAttributes(indices,p,3,uv,2,[.16,.16],locked,
    (girl?45000+detail:42000)*3,.006,['Permissive'])
  const [order,count]=MeshoptEncoder.reorderMesh(tri,true,true)
  assert(count<65535)
  const compact=(src,stride)=>{const dst=new Float32Array(count*stride)
    for(let i=0;i<order.length;i++)if(order[i]<count)for(let j=0;j<stride;j++)dst[order[i]*stride+j]=src[i*stride+j]
    return dst}
  console.log(girl?'girl':'boy',count,'vertices',tri.length/3,'triangles',err)
  const mat=d.materials[m.material],image=t=>read(d.images[d.textures[t.index].source].bufferView)
  return {...repairAtlas(compact(p,3),compact(n,3),compact(uv,2),Uint16Array.from(tri)),
    color:encode(image(mat.pbrMetallicRoughness.baseColorTexture),2048,94),
    normal:encode(image(mat.normalTexture),1024,91)}
}

// A permissive collapse may connect UV islands across a single narrow
// triangle. Copy only that corner onto its neighbours' chart. Preserve the
// source position and normal so welded skin weights still match exactly.
function repairAtlas(p,n,uv,tri){
  const xyz=Array.from(p),normals=Array.from(n),coords=Array.from(uv)
  const d=(a,b)=>Math.hypot(uv[2*a]-uv[2*b],uv[2*a+1]-uv[2*b+1])
  const length=(a,b)=>Math.hypot(p[3*a]-p[3*b],p[3*a+1]-p[3*b+1],p[3*a+2]-p[3*b+2])
  const copy=(i,u,v)=>{
    const index=xyz.length/3
    xyz.push(...p.subarray(3*i,3*i+3))
    normals.push(...n.subarray(3*i,3*i+3))
    coords.push(u,v)
    return index
  }
  for(let t=0;t<tri.length;t+=3){
    const ids=tri.subarray(t,t+3)
    const error=[0,1,2].map(j=>d(ids[j],ids[(j+1)%3])/(length(ids[j],ids[(j+1)%3])+.0002))
    if(Math.max(...error)<1.1)continue
    const j=error.indexOf(Math.min(...error)),a=ids[j],b=ids[(j+1)%3],c=ids[(j+2)%3]
    if(error[j]>1.1){
      for(let k=1;k<3;k++)ids[(j+k)%3]=copy(ids[(j+k)%3],uv[2*a],uv[2*a+1])
    }else{
      const q=clamp((length(a,c)**2-length(b,c)**2)/Math.max(1e-10,2*length(a,b)**2)+.5)
      ids[(j+2)%3]=copy(c,lerp(uv[2*a],uv[2*b],q),lerp(uv[2*a+1],uv[2*b+1],q))
    }
  }
  assert(xyz.length/3<65535)
  return {p:Float32Array.from(xyz),n:Float32Array.from(normals),uv:Float32Array.from(coords),tri,count:xyz.length/3}
}

const clamp=v=>Math.min(1,Math.max(0,v))
function smooth(x,a,b){const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const lerp=(a,b,t)=>a+(b-a)*t
const mix=(a,b,t)=>[[a,1-t],[b,t]]

// Landmarks in source space, Y up. Joint axes stay aligned with the pose
// controller. The offsets preserve the relaxed A-pose (including the wrists).
function rig(girl){
  const bones=[],scale=(girl?1:1.1)/1.9,cx=girl?-.005:0,cz=girl?.039:.049
  const point=(x,y,z)=>[(x-cx)*scale,y*scale,(z-cz)*scale]
  function joint(name,parent,x,y,z){
    bones.push({name,parent,at:point(x,y,z)})
  }
  joint('Hips',-1,cx,girl?.868:.842,cz)
  joint('Spine',0,cx,girl?1.032:.984,cz)
  joint('Chest',1,cx,girl?1.18:1.16,girl?.049:.058)
  joint('Neck',2,cx,girl?1.33:1.355,girl?.045:.047)
  joint('Head',3,cx,girl?1.414:1.436,girl?.052:.049)
  for(const s of [-1,1]){
    const tag=s>0?'.L':'.R',a=bones.length
    joint('Shoulder'+tag,2,cx+s*(girl?.145:.156),girl?1.223:1.252,girl?.045:.044)
    joint('Elbow'+tag,a,cx+s*(girl?.226:.216),girl?1.014:1.069,girl?.056:.043)
    joint('Wrist'+tag,a+1,cx+s*(girl?.32:.239),girl?.852:.872,girl?.082:.089)
    joint('Hip'+tag,0,cx+s*(girl?.103:.083),girl?.85:.838,cz)
    joint('Knee'+tag,a+3,cx+s*(girl?.144-inset(.465):.104),girl?.465:.504,girl?.044:.061)
    joint('Ankle'+tag,a+4,cx+s*(girl?.181-inset(.118):.12),girl?.118:.142,girl?.031:.024)
  }
  function bind(X,y,z,part){
    const x=Math.abs(X-cx),s=X>cx?11:5
    const arm=part==='arm'||(!part&&(girl ? y>.67&&y<1.33&&z>-.036&&
      x>(y<1.10?.232+.489*(1.055-y):.123) - (y<1.10?.065:0)
      : y>.683&&y<1.34&&x>(y<.93?.178:y<1.112?.15:.138)))
    if(arm){
      const w=girl?.852:.872,e=girl?1.014:1.069
      if(y<w+.065)return mix(s+2,s+1,smooth(y,w-.034,w+.042))
      if(y<e+.088)return mix(s+1,s,smooth(y,e-.073,e+.076))
      const pull=smooth(x,girl?.101:.118,girl?.17:.19)*(1-smooth(y,1.257,girl?1.328:1.34))
      return mix(2,s,pull)
    }
    if(y>1.3||girl&&z<-.041&&y>.73&&part!=='dress'){
      if(girl&&z<-.041&&y<1.43){
        const ends=smooth(-z,.116,.204)*smooth(y,.727,.811)
        if(y<.94)return mix(0,2,ends)
        return mix(2,4,smooth(y,1.065,1.422))
      }
      if(z<-.024||z>.126||x>.083||y>1.438)return [[4,1]]
      const level=girl?1.338:1.37
      return y<level?mix(2,3,smooth(y,level-.065,level)):mix(3,4,smooth(y,level,level+.053))
    }
    const leg=girl? part==='leg'||(!part&&(y<.413||(y<.802&&Math.hypot(x-(.191-.097*y),z-.038)<.097)))
      : y<.948
    if(leg){
      const ankle=girl?.118:.142,knee=girl?.465:.504
      if(y<.27)return mix(s+5,s+4,smooth(y,ankle-.009,ankle+.076))
      if(y<.655)return mix(s+4,s+3,smooth(y,knee-.099,knee+.101))
      return mix(0,s+3,(1-smooth(y,girl?.75:.721,girl?.808:.937))*smooth(x,0,.079))
    }
    const y0=girl?.997:.946
    return y<y0+.058?mix(0,1,smooth(y,y0-.119,y0+.056))
      :mix(1,2,smooth(y,y0+.058,1.166))
  }
  return {bones,point,scale,bind,cx,cz,girl}
}

// Diffuse across surface neighbours, including both sides of UV seams.
// Opposing surfaces (hand/trousers, arm/hair, skirt/leg) stay independent.
function skin(model,skeleton){
  const {p,tri,count}=model,{bones,bind}=skeleton
  const welded=new Map(),ids=[],adj=[]
  const xyz=[],part=[]
  let w=[]
  for(let i=0;i<count;i++){
    const x=p[3*i],y=p[3*i+1],z=p[3*i+2],key=x+','+y+','+z
    let id=welded.get(key)
    if(id===undefined){
      id=welded.size;welded.set(key,id);adj.push(new Set())
      xyz.push([x,y,z])
    }
    ids.push(id)
  }
  for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){
    const a=ids[tri[i+j]],b=ids[tri[i+(j+1)%3]]
    adj[a].add(b);adj[b].add(a)
  }
  // Follow the welded surface up to the armpit and the hidden edge
  // of the skirt; a fingertip may be closer to a pocket than to its wrist.
  function classify(level,choose){
    const seen=new Set()
    for(let i=0;i<adj.length;i++)if(!seen.has(i)&&xyz[i][1]<level){
      const group=[i];seen.add(i)
      let bottom=i
      for(const a of group){
        if(xyz[a][1]<xyz[bottom][1])bottom=a
        for(const b of adj[a])if(!seen.has(b)&&xyz[b][1]<level){group.push(b);seen.add(b)}
      }
      const [x,y,z]=xyz[bottom],kind=choose(Math.abs(x),y,z,group.length)
      if(kind)for(const a of group)part[a]=kind
    }
  }
  classify(skeleton.girl?1.081:1.012,(x,y,z,n)=>y>.65&&y<.915&&x>.165&&z>-.01?'arm':y<.12?'body':null)
  if(skeleton.girl)classify(.738,(x,y,z,n)=>y<.2?'leg':y<.56?'dress':null)
  w=xyz.map(([x,y,z],i)=>{
    const row=new Float32Array(bones.length)
    for(const [j,v] of bind(x,y,z,part[i]))row[j]+=v
    return row
  })
  for(let pass=0;pass<5;pass++)w=w.map((row,i)=>{
    const sum=new Float32Array(bones.length)
    for(const id of adj[i])for(let j=0;j<sum.length;j++)sum[j]+=w[id][j]
    for(let j=0;j<sum.length;j++)sum[j]=lerp(row[j],sum[j]/adj[i].size,.51)
    return sum
  })
  const joints=new Uint8Array(4*count),weights=new Uint8Array(4*count)
  for(const [i,id] of ids.entries()){
    const row=w[id],top=Array.from(row.keys()).sort((a,b)=>row[b]-row[a]).slice(0,4)
    const sum=top.reduce((v,j)=>v+row[j],0)
    let remain=255
    for(let k=3;k>=0;k--){
      joints[i*4+k]=top[k]
      const q=k===0?remain:Math.round(row[top[k]]*255/sum)
      assert(q>=0&&q<=255)
      weights[i*4+k]=q;remain-=q
    }
  }
  return {weights,joints,parts:ids.map(i=>part[i])}
}

// Store the bind pose and its corrective shapes in a regular glTF skin.
// No island code or custom shader is needed to animate the skeleton in Blender.
function writeModel(model,rig,skin){
  const {p,n,uv,count,tri}=model,{bones,point,girl,cx,cz,scale}=rig
  const name=girl?'Lilac-Q':'Sky-Q',route=girl?'girl':'boy'
  const d={asset:{version:'2.0',generator:'iLand resident rig'},scene:0,scenes:[{nodes:[0,17]}],
    nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[],images:[],textures:[],materials:[],skins:[]}
  const chunks=[]
  let len=0
  const view=(arr,target)=>{
    const data=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
    d.bufferViews.push({buffer:0,byteOffset:len,byteLength:data.length,target})
    const pad=Buffer.alloc((-data.length)&3)
    chunks.push(data,pad);len+=data.length+pad.length
    return d.bufferViews.length-1
  }
  function add(a,type,components,target,options={}){
    const componentType=a instanceof Uint8Array?5121:a instanceof Uint16Array?5123:5126
    d.accessors.push({bufferView:view(a,target),componentType,type,count:a.length/components,...options})
    return d.accessors.length-1
  }
  const bounds=(xyz)=>{
    const min=[0,0,0],max=[0,0,0]
    for(let i=0;i<xyz.length;i++){
      const j=i%3
      min[j]=Math.min(min[j],xyz[i]);max[j]=Math.max(max[j],xyz[i])
    }
    return {min,max}
  }
  const ibm=[]
  for(const [i,{name,parent,at}] of bones.entries()){
    const translation=parent<0?at:at.map((x,j)=>x-bones[parent].at[j])
    d.nodes.push({name,translation})
    if(parent>=0)(d.nodes[parent].children??=[]).push(i)
    ibm.push(1,0,0,0,0,1,0,0,0,0,1,0,-at[0],-at[1],-at[2],1)
  }
  d.skins.push({name:name+' Rig',skeleton:0,joints:bones.map((_,i)=>i),inverseBindMatrices:add(Float32Array.from(ibm),'MAT4',16)})
  d.nodes.push({name,mesh:0,skin:0})
  const attrs={},targets=[],names=[]
  function morph(name,fn){
    const indices=[],values=[]
    for(let i=0;i<count;i++){
      const offset=fn(p[3*i]-cx,p[3*i+1],p[3*i+2]-cz,i)
      if(offset&&offset.some(x=>Math.abs(x)>.00001)){indices.push(i);values.push(...offset)}
    }
    const xyz=Float32Array.from(values)
    assert(indices.length>0)
    const sparse={count:indices.length,indices:{bufferView:view(Uint16Array.from(indices)),componentType:5123},
      values:{bufferView:view(xyz)}}
    targets.push({POSITION:d.accessors.length})
    d.accessors.push({componentType:5126,type:'VEC3',count,sparse,...bounds(xyz)})
    names.push(name)
  }
  morph('Smile',(x,y,z)=>{
    const width=girl?.045:.052,dy=y-(girl?1.429:1.457)
    const u=Math.abs(x)/width
    if(z<.119||u>1.65||Math.abs(dy)>.045)return
    const k=(1-smooth(u,.81,1.65))*(1-smooth(Math.abs(dy),.009,.042))
    return [x*.066*k,(.0057*smooth(u,.05,.92)-.00094)*k,.0007*k]
  })
  // Eyelid motion lives behind the bridge of the glasses. The texture moves
  // with its original vertices; the brows and the frame must stay in place.
  morph('Blink',(x,y,z)=>{
    const side=x>0?1:-1
    const u=(x-(girl?side*.098:side*.071+.006))/(girl?.049:.037)
    const dy=y-(girl?1.528:1.543)
    if(Math.abs(u)>1.48||Math.abs(dy)>.081||z<.078)return
    const mask=(1-smooth(Math.abs(u),.79,1.46))*(1-smooth(Math.abs(dy),girl?.048:.034,girl?.081:.064))
    const lens=girl?1:1-smooth(z+.23*side*(x-side*.071),.144,.168)
    const line=.007-.012*u*u
    return [0,(line-dy)*.934*scale*mask*lens,-.002*mask*lens]
  })
  // Both rolled sleeves were fused to the shirt below the shoulder.
  // Lift the narrow strip of shared fabric as each arm swings outward.
  if(!girl)for(const side of [-1,1])morph(side<0?'SleeveR':'SleeveL',(x,y,z)=>{
    const seam=.149-.08*(y-1.05)
    const blend=(1-smooth(Math.abs(x*side-seam),.002,.052))*(1-smooth(Math.abs(z),.021,.094))
    const lift=smooth(y,.963,1.015)*(1-smooth(y,1.02,1.247))
    return [0,.081*lift*blend,0]
  })
  if(girl){
    // One continuous fold across the pleats; both layers use the same mapping.
    function skirt(x,y,z,i){
      if(y>1.044||y<.392||skin.parts[i]==='leg'||skin.parts[i]==='arm')return
      if(y>.725&&z<-.204+.39*(y-.72)&&skin.parts[i]!=='dress')return
      const r=Math.hypot(x,z),u=clamp((1.045-y)/.614)
      if(r<.066||y>.733&&y<.807&&Math.hypot(Math.abs(x)-.113,z)<.081)return
      return {u,r,front:(z/r+1)/2,x:x*scale,y:y*scale,z:z*scale}
    }
    for(const grass of [false,true])morph(grass?'Grass':'Seat',(...args)=>{
      const v=skirt(...args)
      if(!v)return
      const {x,y,z,u,front,r}=v
      // Let the fabric arch over the lap and turn gently below the knees.
      // Only the front bends over the shins; gather the back onto the seat.
      const fold=smooth(u,.003,.32),hem=smooth(u,grass?.81:.63,1)
      const top=smooth(front,grass?.09:.16,.80)
      const pleat=(r-(.119+.232*u))*scale
      const bend=grass?0:Math.sin(Math.PI*u)*front
      const h=.388+(grass?.173:.143)*top-(grass?.013:.085*top)*hem+.007*(1-u)+.006*bend
      const along=lerp(-.08,grass?.352:.312,front)
      const depth=u*along+(1-u)*z+pleat*.33*(front-.5)+.061*bend
      return [-(grass?.05:.088+.052*hem)*x*fold,(h-y+pleat*.18)*fold,(depth-z)*fold]
    })
    for(const side of [-1,1])morph(side<0?'StepR':'StepL',(...args)=>{
      const v=skirt(...args)
      if(!v)return
      const k=smooth(v.u,.03,.89)*smooth(v.x*side,-.065,.064)
      return [v.x*.09*k,.017*k,(.075+.046*v.front)*k]
    })
    morph('Drape',(...args)=>{
      const v=skirt(...args)
      if(!v)return
      return [0,0,Math.max(0,-.066-v.z)*smooth(v.u,0,.66)]
    })
  }
  for(let i=0;i<count;i++)p.set(point(p[3*i],p[3*i+1],p[3*i+2]),3*i)
  attrs.POSITION=add(p,'VEC3',3,34962,bounds(p))
  attrs.NORMAL=add(n,'VEC3',3,34962)
  attrs.TEXCOORD_0=add(Uint16Array.from(uv,x=>Math.round(clamp(x)*65535)),'VEC2',2,34962,{normalized:true})
  attrs.JOINTS_0=add(skin.joints,'VEC4',4,34962)
  attrs.WEIGHTS_0=add(skin.weights,'VEC4',4,34962,{normalized:true})
  d.meshes.push({name,primitives:[{attributes:attrs,indices:add(tri,'SCALAR',1,34963),material:0,targets}],
    weights:targets.map(()=>0),extras:{targetNames:names}})
  for(const img of [model.color,model.normal]){
    d.textures.push({source:d.images.length})
    d.images.push({mimeType:'image/jpeg',bufferView:view(img)})
  }
  d.materials.push({name:name+' original',doubleSided:true,
    pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.84},
    normalTexture:{index:1,scale:.42}})
  d.buffers.push({byteLength:len})
  let json=Buffer.from(JSON.stringify(d))
  json=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)])
  function words(...values){return Buffer.from(new Uint32Array(values).buffer)}
  const file=Buffer.concat([words(0x46546c67,2,28+json.length+len,json.length,0x4e4f534a),json,words(len,0x004e4942),...chunks])
  writeFileSync('public/models/'+route+'-rig.glb',file)
  console.log(name,file.length,'bytes',Object.fromEntries([...new Set(skin.parts)].map(x=>[x,skin.parts.filter(v=>v===x).length])))
}
for(const girl of process.argv.includes('--girl')?[true]:[false,true]){
  const model=simplify(girl),skeleton=rig(girl)
  if(girl)refineGirlMesh(model,skeleton.cx)
  const weights=skin(model,skeleton)
  if(girl)fitLegs(model,weights,skeleton.cx)
  writeModel(model,skeleton,weights)
}
await import('./mobile-residents.mjs')

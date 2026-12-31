import assert from 'node:assert/strict'

const smooth=(a,b,v)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
  return t*t*(3-2*t)
}

// Offsets are in the original 1.90-unit scan, before conversion to metres.
// Translate whole cross-sections (especially shoes), never scale their width.
export function inset(y){
  return .088*(1-smooth(.13,.737,y))
}

export function fitLegs(model,skin,cx){
  const {p,n,count}=model
  for(let i=0;i<count;i++){
    const j=i*3,x=p[j]-cx,y=p[j+1],side=Math.sign(x)
    if(skin.parts[i]==='leg'){
      p[j]-=side*inset(y)
      const slope=(inset(y+.001)-inset(y-.001))/.002
      n[j+1]+=side*slope*n[j]
      const length=Math.hypot(n[j],n[j+1],n[j+2])||1
      for(let k=0;k<3;k++)n[j+k]/=length
    }
  }
}

function centerEyes({p,n,count},cx){
  for(let i=0;i<count;i++){
    const j=i*3,x=p[j]-cx,y=p[j+1],z=p[j+2],side=Math.sign(x)
    // Centre the complete iris, including the recessed pupil. Taper the
    // displacement inside the sclera to preserve the canthi and eyelashes.
    const u=Math.abs(x),dy=y-1.528
    if(z<.159||u>.15||Math.abs(dy)>.065)continue
    const w=smooth(.046,.058,u)*(1-smooth(.119,.144,u))*
      (1-smooth(.031,.054,Math.abs(dy)))*(1-smooth(.220,.235,z))
    const delta=(side<0?.0097:.0085)*w
    p[j]+=side*delta
    p[j+1]+=.0018*w
    p[j+2]-=.30*delta
    // The scanned pupil is a raised cylinder on a hollow iris. Blend that
    // step into the neighbouring eye surface while retaining its colour.
    const v=u+delta-.099,h=dy+.0018*w
    const blend=(1-smooth(.029,.043,Math.hypot(v,h*.91)))*smooth(.172,.19,z)
    const depth=.208-.38*v-3.6*(v*v+h*h)
    p[j+2]+=(depth-p[j+2])*.88*blend
    const dir=[side*(.38+7.2*v),7.2*h,1]
    for(let k=0;k<3;k++)n[j+k]+=(dir[k]-n[j+k])*blend
  }
}

// The source has a second wing and tail welded into the viewer-right side
// of the hair. Replace just the affected rear surface using the clean half
// of the same export. Clip through the knot, with the outer seam in the hair.
export function refineGirlMesh(model,axis){
  centerEyes(model,axis)
  const {p,n,uv,tri}=model
  const cut=(x,y,z)=>Math.max(Math.min(-z-.145,y-1.586),
    Math.min(Math.abs(x-axis)-.180-.24*Math.max(0,1.584-y),-z-.202,y-1.378))
  const key=v=>v.p.map(x=>Math.round(x*1e8)).join(',')
  const distance=(a,b)=>Math.hypot(...a.p.map((x,k)=>x-b.p[k]))
  function interpolate(a,b,t){
    const at=(v,w)=>v.map((x,i)=>x+(w[i]-x)*t)
    return {p:at(a.p,b.p),n:at(a.n,b.n),uv:at(a.uv,b.uv),f:a.f+(b.f-a.f)*t}
  }
  function clip(poly,field){
    const out=[]
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],u=field(a),v=field(b)
      if(u>=0)out.push(a)
      if(u*v<0)out.push(interpolate(a,b,u/(u-v)))
    }
    return out
  }
  const vertices=Array.from({length:model.count},(_,i)=>({
    p:Array.from(p.subarray(i*3,i*3+3)),n:Array.from(n.subarray(i*3,i*3+3)),
    uv:[uv[2*i],uv[2*i+1]],f:cut(p[i*3],p[i*3+1],p[i*3+2]),
  }))
  // At the nose the original irises touched skin. Carry the original
  // outer sclera across the newly exposed crescent, on the same surface.
  for(const v of vertices){
    const u=Math.abs(v.p[0]-axis),dy=v.p[1]-1.53
    const r=dy/.036,mid=.06+.016*r*r
    v.white=Math.min(.0052*(1-r**4)-Math.abs(u-mid),v.p[2]-.176)
  }
  function sclera(v){
    const [x,y]=v.p
    const u=Math.abs(x-axis),h=y-1.53
    const margin=smooth(0,.004,v.white||0)
    return {...v,uv:[.6326+(u-.064)*.036,.049+h*.011],
      n:[(.24-.48*(1-margin))*Math.sign(x-axis),-Math.abs(h)*12-.44*(1-margin),1]}
  }
  const original=[],replacement=[]
  const edge=v=>Math.abs(v.f)<1e-8
  const left=v=>axis-v.p[0]
  const mirror=v=>({...v,p:[2*axis-v.p[0],v.p[1],v.p[2]],n:[-v.n[0],v.n[1],v.n[2]]})
  const add=(parts,poly)=>{if(poly.length>=3)parts.push(poly)}
  for(let t=0;t<tri.length;t+=3){
    const face=[vertices[tri[t]],vertices[tri[t+1]],vertices[tri[t+2]]]
    if(face.some(v=>v.white>0)){
      add(original,clip(face,v=>-v.white))
      add(original,clip(face,v=>v.white).map(sclera))
      continue
    }
    if(face.every(v=>v.f<0)){original.push(face);continue}
    const front=clip(face,v=>-v.f)
    // Split the cut edge only. Splitting the entire front triangle at
    // the axis would leave a T-junction on its uncut neighbour.
    const outside=[]
    for(let i=0;i<front.length;i++){
      const a=front[i],b=front[(i+1)%front.length]
      outside.push(a)
      if(edge(a)&&edge(b)&&left(a)*left(b)<0)outside.push(interpolate(a,b,left(a)/(left(a)-left(b))))
    }
    add(original,outside)
    const clean=clip(clip(face,v=>v.f),left)
    if(clean.length>=3){
      original.push(clean)
      replacement.push(clean.map(mirror).reverse())
    }
  }
  // Pair the two cut contours by arc length, independent of the original
  // triangle density and UV seams. Both sides receive every boundary vertex.
  function contour(parts){
    const nodes=new Map()
    function node(v){
      const id=key(v)
      if(!nodes.has(id))nodes.set(id,{...v,near:new Set()})
      return nodes.get(id)
    }
    for(const poly of parts)for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length]
      if(!edge(a)||!edge(b)||Math.min(a.p[0],b.p[0])<axis-1e-7||key(a)===key(b))continue
      const u=node(a),v=node(b)
      u.near.add(v);v.near.add(u)
    }
    const ends=[...nodes.values()].filter(v=>v.near.size===1).sort((a,b)=>b.p[1]-a.p[1])
    assert.equal(ends.length,2,'Expected one open contour through the hair')
    const chain=[ends[0]]
    while(chain.at(-1)!==ends[1]){
      const next=[...chain.at(-1).near].find(v=>v!==chain.at(-2))
      assert(next&&chain.length<nodes.size,'Broken hair contour')
      chain.push(next)
    }
    assert.equal(chain.length,nodes.size)
    let length=0
    chain[0].u=0
    for(let i=1;i<chain.length;i++)chain[i].u=length+=distance(chain[i-1],chain[i])
    for(const v of chain)v.u/=length
    function sample(u){
      const j=Math.max(1,chain.findIndex(v=>v.u>=u))
      const a=chain[j-1],b=chain[j]
      return interpolate(a,b,(u-a.u)/(b.u-a.u))
    }
    return {nodes,chain,sample}
  }
  const a=contour(original),b=contour(replacement)
  const union=[...new Set([...a.chain,...b.chain].map(v=>v.u))].sort((x,y)=>x-y)
  const line=new Map(union.map(u=>[u,interpolate(a.sample(u),b.sample(u),.5)]))
  const pos=[],normal=[],tex=[],indices=[],used=new Map()
  function index(v){
    const id=[...v.p,...v.uv].map(x=>Math.round(x*1e7)).join(',')
    if(!used.has(id)){
      used.set(id,pos.length/3)
      pos.push(...v.p);tex.push(...v.uv)
      const length=Math.hypot(...v.n)||1
      normal.push(...v.n.map(x=>x/length))
    }
    return used.get(id)
  }
  for(const [parts,{nodes}] of [[original,a],[replacement,b]])for(const poly of parts){
    const ring=[]
    for(let i=0;i<poly.length;i++){
      const v=poly[i],w=poly[(i+1)%poly.length]
      const u=edge(v)&&nodes.get(key(v)),t=edge(w)&&nodes.get(key(w))
      if(!u){ring.push(v);continue}
      ring.push({...line.get(u.u),uv:v.uv})
      if(!t||t===u)continue
      const extra=union.filter(h=>h>Math.min(u.u,t.u)&&h<Math.max(u.u,t.u))
      if(t.u<u.u)extra.reverse()
      for(const h of extra)ring.push({...line.get(h),uv:interpolate(v,w,(h-u.u)/(t.u-u.u)).uv})
    }
    const emit=(x,y,z)=>{if(x!==y&&y!==z&&z!==x)indices.push(x,y,z)}
    const ids=ring.map(index)
    if(ids.length===3)emit(...ids)
    else{
      const center=index(ring.reduce((v,w,i)=>i?interpolate(v,w,1/(i+1)):v))
      ids.forEach((v,j)=>emit(center,v,ids[(j+1)%ids.length]))
    }
  }
  assert(pos.length/3<65535)
  Object.assign(model,{p:Float32Array.from(pos),n:Float32Array.from(normal),uv:Float32Array.from(tex),
    tri:Uint16Array.from(indices),count:pos.length/3})
}

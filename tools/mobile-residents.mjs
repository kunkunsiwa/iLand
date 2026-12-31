// Make small web copies from the standard rigs. All joints, vertices and
// morph targets keep their original ordering. No Blender source required.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { MeshoptEncoder as encoder, MeshoptDecoder as decoder } from 'meshoptimizer'
await Promise.all([encoder.ready,decoder.ready])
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


const ext='EXT_meshopt_compression'
const words=(...values)=>Buffer.from(new Uint32Array(values).buffer)
for(const tag of process.argv.includes('--girl')?['girl']:['boy','girl']){
  const dir='public/models/'+tag
  const source=readFileSync(dir+'-rig.glb'),end=20+source.readUInt32LE(12)
  const doc=JSON.parse(source.subarray(20,end)),bin=source.subarray(end+8)
  const prim=doc.meshes[0].primitives[0],parts=[]
  let length=0
  function append(bytes){
    const ref={buffer:0,byteOffset:length,byteLength:bytes.length}
    const pad=Buffer.alloc(-bytes.length&3)
    parts.push(bytes,pad)
    length+=bytes.length+pad.length
    return ref
  }
  for(const [id,view] of doc.bufferViews.entries()){
    const bytes=bin.subarray(view.byteOffset,view.byteOffset+view.byteLength)
    const image=doc.images.findIndex(img=>img.bufferView===id)
    if(image>=0){
      const packed=image===0?encode(bytes,1536,90):encode(bytes,512,83)
      Object.assign(view,append(packed))
      continue
    }
    const index=doc.accessors.findIndex(a=>a.bufferView===id)
    const sparse=doc.accessors.find(a=>a.sparse?.values.bufferView===id)
    const count=sparse?.sparse.count??doc.accessors[index]?.count
    if(!count||doc.accessors[index]?.type==='MAT4'){
      Object.assign(view,append(bytes))
      continue
    }
    const mode=prim.indices===index?'TRIANGLES':'ATTRIBUTES'
    const stride=bytes.length/count
    const filter=stride===12?'EXPONENTIAL':'NONE'
    let raw=bytes
    if(filter==='EXPONENTIAL'){
      const floats=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
      const normal=index===prim.attributes.NORMAL
      raw=encoder.encodeFilterExp(floats,count,stride,normal?11:18,'SharedComponent')
      const decoded=new Uint8Array(bytes.length)
      const packed=encoder.encodeGltfBuffer(raw,count,stride,mode,0)
      decoder.decodeGltfBuffer(decoded,count,stride,packed,mode,filter)
      const values=new Float32Array(decoded.buffer)
      const bounds=doc.accessors[index]??sparse
      for(let i=0;i<values.length;i++){
        assert(Math.abs(values[i]-floats[i])<(normal?.003:.000025))
        if(bounds.min){
          bounds.min[i%3]=Math.min(bounds.min[i%3],values[i])
          bounds.max[i%3]=Math.max(bounds.max[i%3],values[i])
        }
      }
    }
    const packed=encoder.encodeGltfBuffer(raw,count,stride,mode,0)
    if(packed.length>=bytes.length){
      Object.assign(view,append(bytes))
      continue
    }
    view.buffer=1
    view.extensions={[ext]:{...append(packed),count,byteStride:stride,mode,filter}}
  }
  doc.buffers=[{byteLength:length},{byteLength:bin.length,extensions:{[ext]:{fallback:true}}}]
  doc.extensionsUsed=doc.extensionsRequired=[ext]
  const json=Buffer.from(JSON.stringify(doc))
  const padded=Buffer.concat([json,Buffer.alloc(-json.length&3,32)])
  const out=Buffer.concat([words(0x46546c67,2,28+padded.length+length,padded.length,0x4e4f534a),
    padded,words(length,0x004e4942),...parts])
  assert(out.length<source.length)
  writeFileSync(dir+'-mobile.glb',out)
  console.log(tag,source.length,'->',out.length)
}

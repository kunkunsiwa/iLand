import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Mesh,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector2,
} from 'three'
import type { Ground } from './ground'
import { seeded } from './sky'
import { createFeeding } from './feeding'

function koi(pattern:number,clock:{value:number}){
  const pos:number[]=[],colors:number[]=[],indices:number[]=[]
  const cream=new Color('#fff2cc'),orange=new Color(pattern===1?'#ff9814':'#ff4515').multiplyScalar(1.65),ink=new Color('#392e38')
  const add=(x:number,y:number,z:number,color:Color)=>{
    pos.push(x,y,z)
    colors.push(color.r,color.g,color.b)
  }
  // Longitudinal rings, from the tail stock towards the snout.
  const count=16,rows=25
  for(let j=0;j<=rows;j++){
    const t=j/rows,z=t*.54-.27
    const radius=.092*Math.sqrt(Math.max(0,1-(t*2-1)**2))*(.42+.89*t)+.018*(1-t)
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count,x=Math.cos(a)*radius,y=Math.sin(a)*radius*.86
      const blotch=Math.sin(t*17+pattern*2+x*18)+.42*Math.sin(z*31-x*39)
      const eye=t>.82&&t<.95&&Math.abs(Math.abs(x)-.054)<.012&&y>.005&&y<.037
      const tint=eye?ink:pattern===1?orange:blotch>.08||t>.77&&t<.9?orange:pattern===2&&blotch<-.81?ink:cream
      add(x,y,z,tint)
      const k=j*count+i,n=j*count+(i+1)%count
      if(j)indices.push(k-count,n-count,k,n-count,n,k)
    }
  }
  function fin(coords:number[][]){
    const start=pos.length/3
    for(const [i,[x,y,z]] of coords.entries()){
      add(x,y,z,i===0?orange:cream)
      if(i>=2)indices.push(start,start+i-1,start+i)
    }
  }
  for(const s of [-1,1]){
    fin([[0,0,-.22],[s*.045,.008,-.29],[s*.097,.021,-.414],[s*.038,.002,-.385],[0,0,-.33]])
    fin([[s*.057,0,.123],[s*.139,.002,.064],[s*.162,.013,-.033],[s*.096,-.008,-.012],[s*.052,0,.028]])
    fin([[s*.035,0,-.076],[s*.097,0,-.178],[s*.027,0,-.15]])
  }
  fin([[0,.058,.09],[0,.105,.012],[0,.067,-.147],[0,.032,-.162]])
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.66,emissive:'#723011',emissiveIntensity:.16})
  material.onBeforeCompile=shader=>{
    shader.uniforms.swimClock=clock
    shader.vertexShader='uniform float swimClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flex=1.-smoothstep(-.44,.18,position.z);
      transformed.x+=.105*flex*flex*sin(7.2*swimClock+position.z*9.);
      transformed.y+=.017*smoothstep(.08,.15,abs(position.x))*sin(5.3*swimClock);
    `)
  }
  const fish=new Mesh(geometry,material)
  fish.name='brocade-carp-'+pattern
  return fish
}

export function pondLife(root:Group,clock:{value:number},ground:Ground,waterline:number){
  const feeding=createFeeding(root,waterline)
  const random=seeded(327)
  const pebbles=new InstancedMesh(new SphereGeometry(1,8,6),new MeshStandardMaterial({roughness:.85}),192)
  const tints=['#948b76','#638180','#9aa991','#79827c','#b8ae92','#638a8e'].map(c=>new Color(c).multiplyScalar(.74))
  const dummy=new Object3D()
  pebbles.count=0
  for(let i=0;i<pebbles.instanceMatrix.count;i++){
    const a=random()*Math.PI*2,r=.25+.69*Math.sqrt(random()),x=2.32*Math.cos(a)*r,z=2.20*Math.sin(a)*r
    const y=ground(root.position.x+x,root.position.z+z)
    if(y===undefined||y>-.089)continue
    const size=.033+random()**2*.092
    dummy.position.set(x,y-root.position.y+.003,z)
    dummy.scale.set(size*1.24,size*.43,size*.88)
    dummy.rotation.set(.12,a,.08)
    dummy.updateMatrix()
    pebbles.setMatrixAt(pebbles.count,dummy.matrix)
    pebbles.setColorAt(pebbles.count++,tints[i%tints.length])
  }
  pebbles.receiveShadow=true
  root.add(pebbles)
  const wakes=[new Vector2(),new Vector2(),new Vector2()]
  const fish=wakes.map((_,i)=>{
    const mesh=koi(i,clock)
    mesh.scale.setScalar([1.09,.83,.94][i]*.40)
    root.add(mesh)
    return mesh
  })
  function update(time:number,dt=0,reduced=false){
    feeding.update(dt,reduced)
    fish.forEach((mesh,i)=>{
      const a=time*.39+i*2.094+.19*Math.sin(time*.51+i)
      const rx=1.07+.21*Math.sin(.34*time+i),rz=.86+.16*Math.cos(.33*time+i)
      const x=rx*Math.cos(a),z=rz*Math.sin(a)+.20*Math.sin(2*a)
      const heading=Math.atan2(-rx*Math.sin(a),rz*Math.cos(a)+.4*Math.cos(2*a))
      if(!feeding.guide(mesh,i,x,z,heading,time,dt)){
        mesh.position.set(x,-.078+.022*Math.sin(time*1.23+i),z)
        mesh.rotation.y=heading
      }
      const tail=.28*mesh.scale.z
      wakes[i].set(mesh.position.x-tail*Math.sin(mesh.rotation.y),mesh.position.z-tail*Math.cos(mesh.rotation.y))
    })
  }
  update(0)
  return {wakes,update,fish,feeding}
}

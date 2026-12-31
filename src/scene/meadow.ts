import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  Mesh, MeshStandardMaterial, Object3D, Vector2,
} from 'three'
import { insideDiningArea, insideTeaArea, nearCottage, nearTreeOrSwing, swingPath } from './layout'
import { channel } from './channel'
import type { Ground } from './ground'
import { seeded } from './sky'
import { meadowWind } from './meadowWind'

// The sculpted island packs grass, paths and rock into one diffuse atlas.
// Recolour only the yellow-green turf, before lighting and the day/night tint.
export function tuneIslandGrass(island:Object3D,rain:{value:number}){
  island.traverse(object=>{
    if(!(object instanceof Mesh))return
    for(const material of [object.material].flat()){
      if(!(material instanceof MeshStandardMaterial)||!material.map)continue
      material.onBeforeCompile=shader=>{
        const varying='varying vec2 lawn;\n'
        shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec3 site=(modelMatrix*vec4(transformed,1.)).xyz;
          lawn.x=smoothstep(-.95,-.19,site.y);
          lawn.y=.5+.25*sin(site.x*1.67+site.z*.87)+.25*cos(site.z*2.13-site.x*.91);
        `)
        shader.uniforms.rain=rain
        shader.fragmentShader='uniform float rain;\n'+varying+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          vec3 base=diffuseColor.rgb;
          vec2 ratios=base.rb/max(base.g,.001);
          float turf=lawn.x*smoothstep(.30,.72,1.-ratios.y)*(1.-smoothstep(.99,1.27,ratios.x));
          float lightness=dot(base,vec3(.22,.73,.05));
          float fresh=.58*lawn.y+.42*smoothstep(.09,.38,lightness);
          vec3 grassTint=mix(vec3(.19,1.18,.36),vec3(.45,1.23,.19),fresh);
          diffuseColor.rgb=mix(base,grassTint*(.88*lightness+.031),turf);
          diffuseColor.rgb*=1.-rain*lawn.x*(.14+.17*lawn.y);
        `).replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.31+.22*lawn.y,rain*lawn.x);
        `)
      }
    }
  })
}

// Small clumps share a single bent-blade mesh. Local height weights the wind,
// leaving every root fixed while the tips follow the same passing gust.
function tuft(flower:boolean){
  const vertices:number[]=[],colors:number[]=[],indices:number[]=[]
  const add=(x:number,y:number,z:number,c:Color)=>{
    vertices.push(x,y,z)
    colors.push(c.r,c.g,c.b)
  }
  const bottom=new Color('#91b79b'),mid=new Color('#dcf4db'),tip=new Color('#fffedb')
  for(let i=0;i<(flower?1:6);i++){
    const a=i*2.4,dx=Math.sin(a),dz=Math.cos(a)
    const k=vertices.length/3
    const h=flower?1:.63+.37*Math.cos(i*1.34)**2
    const lean=flower?.12:.31+.28*Math.sin(i*1.3)**2
    const w=flower?.019:.086
    for(const side of [-1,1])add(dx*.11+side*w*dz,0,dz*.11-side*w*dx,bottom)
    for(const side of [-1,1])add(dx*(.11+lean*.23)+side*w*.68*dz,h*.55,dz*(.11+lean*.23)-side*w*.68*dx,mid)
    add(dx*(.11+lean),h,dz*(.11+lean),tip)
    indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
  if(flower){
    const white=new Color('#fffdf0'),gold=new Color('#ffb628')
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,x=Math.cos(a),z=Math.sin(a),k=vertices.length/3
      add(0,.985,.23,white)
      add(x*.163-z*.083,1.024,.23+z*.163+x*.083,white)
      add(x*.226,1.065,.23+z*.226,white)
      add(x*.163+z*.083,1.024,.23+z*.163-x*.083,white)
      indices.push(k,k+1,k+2,k,k+2,k+3)
      add(0,1.069,.23,gold)
      add(x*.079,1.018,.23+z*.079,gold)
      add(Math.cos(a+Math.PI/3)*.079,1.018,.23+Math.sin(a+Math.PI/3)*.079,gold)
      indices.push(k+4,k+5,k+6)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function createMeadow(ground:Ground,path:Vector2[]){
  const root=new Group(),random=seeded(7134),clock={value:0}
  root.name='windblown-grass-and-daisies'
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.93,side:DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.breeze=clock
    shader.vertexShader=meadowWind+'uniform float breeze;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
      vec3 base=instanceMatrix[3].xyz;
      float height=length(instanceMatrix[1].xyz);
      float tip=clamp(position.y,0.,1.);
      vec2 bend=meadowWind(base.xz,breeze)*.175*tip*tip;
      mvPosition.xz+=bend*height;
      mvPosition.y-=.5*dot(bend,bend)*height;
      mvPosition=modelViewMatrix*mvPosition;
      gl_Position=projectionMatrix*mvPosition;
    `)
  }
  const grass=new InstancedMesh(tuft(false),material,4700),blooms=new InstancedMesh(tuft(true),material,490)
  const greens=['#60b468','#83c86b','#71bd7d','#65aa5c','#45995e','#98ce71'].map(c=>new Color(c))
  const flowers=['#fff6df','#ffdf8e','#fff8f2','#ffced7','#e0ccff'].map(c=>new Color(c))
  grass.count=blooms.count=0
  const dummy=new Object3D()
  function open(x:number,z:number){
    if(insideDiningArea(x,z)||insideTeaArea(x,z))return false
    if(nearCottage(x,z)||nearTreeOrSwing(x,z))return false
    if(Math.hypot((x-.18)/2.94,(z-2.19)/2.65)<1)return false
    if(z>3.95&&Math.abs(x-channel(z).x)<channel(z).halfWidth+.14)return false
    // The original large stepping stones are baked into the island mesh.
    if(Math.hypot((x+3.10)/.72,(z+1.55)/1.18)<1||Math.hypot((x+2.02)/.64,(z+3.02)/.92)<1)return false
    if(Math.hypot((x+4.90)/1.25,(z+.48)/.72)<1||Math.hypot((x+7.34)/1.18,(z-.78)/.76)<1)return false
    if(swingPath.some(([px,pz])=>(x-px)**2+(z-pz)**2<.44))return false
    return !path.some(p=>(x-p.x)**2+(z-p.y)**2<.52)
  }
  function plant(mesh:InstancedMesh,x:number,y:number,z:number,h:number,c:Color){
    dummy.position.set(x,y-.024,z)
    dummy.scale.setScalar(h)
    dummy.rotation.set(random()*.18,random()*6.28,(random()-.5)*.32)
    // Leave a clear patch for the blanket without moving the surrounding tufts.
    if(Math.abs(x+4.96)<.73&&Math.abs(z-1.366)<.76)return
    dummy.updateMatrix()
    mesh.setMatrixAt(mesh.count,dummy.matrix)
    mesh.setColorAt(mesh.count++,c)
  }
  for(let i=0;i<11200&&grass.count<grass.instanceMatrix.count;i++){
    const x=random()*22.5-11.25,z=random()*21-10.5
    if(!open(x,z))continue
    const y=ground(x,z)
    if(y===undefined||y<-.21||y>.158)continue
    const density=.52+.23*Math.sin(x*3.1+z)+.18*Math.cos(z*3.6-x*1.15)
    if(random()>.40+density*.72)continue
    const height=.079+(.056+random()*.15)*density
    plant(grass,x,y,z,height,greens[Math.floor(random()*greens.length)])
    if(density<.6||random()>.084)continue
    const tint=flowers[Math.floor(random()*flowers.length)]
    for(let j=0;j<3&&blooms.count<blooms.instanceMatrix.count;j++){
      const px=x+random()*.36-.18,pz=z+random()*.36-.18,py=ground(px,pz)
      if(py!==undefined&&Math.abs(py-y)<.071&&open(px,pz))plant(blooms,px,py,pz,.12+random()*.087,tint)
    }
  }
  const count=grass.count
  grass.receiveShadow=blooms.receiveShadow=true
  root.add(grass,blooms)
  return {root,update(time:number,lightweight:boolean,tier=0,overview=false){
    clock.value=time
    const density=(overview?.49:.66)-tier*.085
    grass.count=lightweight?Math.ceil(count*density):count
  }}
}

import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Raycaster, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three'
import { widenIslandZ } from './islandFootprint'
import { seeded } from './sky'
import { pondLife } from './pondLife'
import { pondReflection } from './pondReflection'
import type { Ground } from './ground'

const sculptedShore = [
  [2.90,-.08],[2.76,.60],[2.21,1.08],[1.62,1.63],[1.29,2.23],[.63,2.37],
  [-.11,2.47],[-1.08,2.28],[-1.84,1.76],[-2.34,1.22],[-2.55,.53],[-2.75,-.11],
  [-2.36,-.82],[-1.97,-1.32],[-1.52,-1.78],[-.82,-2.19],[-.30,-2.33],
  [.18,-2.45],[.90,-2.19],[1.47,-1.90],[2.00,-1.53],[2.48,-1.00],[2.72,-.58],
]
const westStone=[-2.54,-.45,.40]
const stoneSites = [
  westStone,[-2.36,-.91,.32],[-1.63,-1.77,.42],[-1.23,-1.94,.26],
  [-.38,-2.33,.36],[.44,-2.24,.39],[.86,-2.15,.28],[1.96,-1.53,.43],
  [2.23,-1.24,.29],[2.47,-.65,.24],[2.42,.68,.34],[1.71,1.72,.37],
  [-.63,2.30,.24],[-1.32,2.12,.36],[-1.69,1.79,.27],[-2.19,1.37,.37],
  [.10,3.78,.28],[.31,3.68,.19],[2.27,3.70,.29],[2.13,3.86,.18],
]
const reedSites = [
  [-2.34,-.66,.46],[-1.78,-1.55,.56],[-.71,-2.13,.43],[.71,-2.13,.48],[1.77,-1.60,.55],
  [2.43,-.82,.40],[2.38,.93,.46],[1.86,1.76,.43],[-.29,2.42,.34],[-1.66,1.97,.42],[-2.33,1.20,.46],
]
const padSites = [
  [-1.40,-.59,.35],[-1.76,-.37,.27],[-1.77,.04,.33],[-1.40,.07,.23],[-1.28,.75,.24],
  [-1.65,.69,.26],[-1.89,.93,.17],[-.98,-.81,.19],
  [.70,.56,.32],[1.24,.42,.37],[1.39,-.03,.29],[1.71,.45,.30],
  [1.46,.92,.27],[.93,1.01,.32],[1.67,1.18,.19],[.58,1.24,.20],
  [1.20,-1.32,.20],[1.50,-1.22,.17],[1.60,-1.51,.20],[-.19,-1.85,.18],
  [.62,-1.27,.24],[.88,-1.42,.20],
]
const waterline=.053

function surfaceGeometry(sculpted:boolean) {
  const outline=sculpted?new CatmullRomCurve3(
    sculptedShore.map(([x,z])=>new Vector3(x,0,z)),true,
  ):undefined
  const sides=72, rings=6
  const contour=outline?.getPoints(sides)
  const positions=[0,0,0], shore=[0], indices:number[]=[]
  for(let ring=1;ring<=rings;ring++) {
    const reach=ring/rings
    for(let i=0;i<sides;i++) {
      const angle=i/sides*Math.PI*2
      const point=contour?.[i]
      positions.push((point?.x??1.43*Math.cos(angle))*reach,0,(point?.z??Math.sin(angle))*reach)
      shore.push(reach)
      const current=1+(ring-1)*sides+i
      const next=1+(ring-1)*sides+(i+1)%sides
      if(ring===1) indices.push(0,next,current)
      else indices.push(current-sides,next,current,current-sides,next-sides,next)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('shore',new Float32BufferAttribute(shore,1))
  geometry.setIndex(indices)
  return geometry
}

function reedGeometry() {
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([
    -.12,0,0,.12,0,0, -.10,.36,.08,.10,.36,.08, -.066,.70,.26,.066,.70,.26, 0,1,.55,
  ],3))
  geometry.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6])
  geometry.computeVertexNormals()
  return geometry
}

function padGeometry() {
  const positions=[.06,.027,0], colors=[.84,1,.50]
  const indices:number[]=[]
  for(let i=0;i<=26;i++) {
    const angle=.23+i/26*(Math.PI*2-.46)
    const radius=(i===0||i===26?.19:1)*(.95+.031*Math.sin(angle*7))
    positions.push(radius*Math.cos(angle),Math.sin(angle*3)*.025,radius*Math.sin(angle))
    const tone=.82+(i%2)*.13
    colors.push(tone*.89,tone,tone*.65)
    if(i>0) indices.push(0,i+1,i)
  }
  // Subtle raised veins sit in the same mesh as the pad.
  for(const angle of [.68,1.40,2.17,2.97,3.82,4.57,5.39]) {
    const index=positions.length/3
    const ct=Math.cos(angle), st=Math.sin(angle)
    positions.push(.065-st*.017,.037,ct*.017,.065+st*.017,.037,-ct*.017,ct*.82,.035,st*.82)
    for(let i=0;i<3;i++) colors.push(.90,.99,.52)
    indices.push(index,index+2,index+1)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function addShore(root:Group,island:Object3D) {
  const random=seeded(959)
  const ray=new Raycaster()
  const down=new Vector3(0,-1,0)
  const dummy=new Object3D()
  island.updateWorldMatrix(true,true)
  function bankHeight(x:number,z:number) {
    ray.set(new Vector3(root.position.x+x,root.position.y+2,root.position.z+z),down)
    const hit=ray.intersectObject(island,true)[0]
    return hit?hit.point.y-root.position.y:waterline
  }
  const neutral=new MeshStandardMaterial({color:'#ffffff',roughness:.93})
  const boulder=new SphereGeometry(1,10,7)
  const vertices=boulder.getAttribute('position')
  const rockColors:number[]=[]
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
    const grain=Math.sin(x*6+z*4)*Math.cos(z*8+y*3)
    const offset=1+.13*grain
    vertices.setXYZ(i,x*offset,y*offset,z*offset)
    const moss=Math.max(0,y*.51+grain*.30)
    const light=.95+grain*.16
    rockColors.push(light-moss*.31,light-moss*.10,light-moss*.42)
  }
  boulder.setAttribute('color',new Float32BufferAttribute(rockColors,3))
  boulder.computeVertexNormals()
  const granite=new MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.94})
  const rocks=new InstancedMesh(boulder,granite,stoneSites.length)
  const stoneColors=['#bfaf98','#a69d81','#b5a590','#a6a58c','#c1b39e'].map(color=>new Color(color))
  for(const [i,[x,originalZ,size]] of stoneSites.entries()) {
    const z=widenIslandZ(root.position.z+originalZ)-root.position.z
    dummy.position.set(x,Math.max(waterline-.064,bankHeight(x,z))-.047,z)
    dummy.scale.set(size*(1.06+random()*.24),size*(.53+random()*.21),size*.80)
    dummy.rotation.set((random()-.5)*.44,random()*Math.PI,(random()-.5)*.38)
    dummy.updateMatrix()
    rocks.setMatrixAt(i,dummy.matrix)
    rocks.setColorAt(i,stoneColors[i%stoneColors.length])
  }
  rocks.castShadow=rocks.receiveShadow=true
  // Sample the actual rotated rock surface in pond coordinates once at setup.
  ray.set(new Vector3(westStone[0]+.065,2,westStone[1]+.085),down)
  const landing=ray.intersectObject(rocks,false)[0]?.point.add(root.position)
  const bladesPerClump=17
  const reedMaterial=new MeshStandardMaterial({color:'#ffffff',roughness:.85,side:DoubleSide})
  const reeds=new InstancedMesh(reedGeometry(),reedMaterial,reedSites.length*bladesPerClump)
  const roundedLeaf=new IcosahedronGeometry(1,1)
  const sprigs=new InstancedMesh(roundedLeaf,neutral,reedSites.length*9)
  const groundLeaves=new InstancedMesh(roundedLeaf,neutral,reedSites.length*8)
  const reedTints=['#587c31','#71923d','#88a44a','#a3b657','#658a35'].map(color=>new Color(color))
  const flowerTints=['#ffd8b3','#ffb2c6','#fbd8e1','#e4c7f5'].map(color=>new Color(color))
  for(const [i,[x,z,height]] of reedSites.entries()) {
    const y=Math.max(waterline-.018,bankHeight(x,z))
    for(let blade=0;blade<bladesPerClump;blade++) {
      const angle=blade*2.399
      const offset=.032+random()*.16
      dummy.position.set(x+Math.cos(angle)*offset,y,z+Math.sin(angle)*offset)
      const length=height*(.53+random()*.72)
      dummy.scale.set(length*.55,length,length*.68)
      dummy.rotation.set(.06+random()*.50,angle,(random()-.5)*.45)
      dummy.updateMatrix()
      const index=i*bladesPerClump+blade
      reeds.setMatrixAt(index,dummy.matrix)
      reeds.setColorAt(index,reedTints[(i+blade)%reedTints.length])
    }
    for(let leaf=0;leaf<8;leaf++) {
      const angle=leaf*2.399, distance=.13+random()*.19
      dummy.position.set(x+Math.cos(angle)*distance,y+.047+random()*.08,z+Math.sin(angle)*distance)
      dummy.scale.set(.103,.043,.070)
      dummy.rotation.set(.30,angle,-.31)
      dummy.updateMatrix()
      const index=i*8+leaf
      groundLeaves.setMatrixAt(index,dummy.matrix)
      groundLeaves.setColorAt(index,reedTints[leaf%reedTints.length])
    }
    for(let bloom=0;bloom<9;bloom++) {
      const angle=bloom*2.399
      const distance=.10+random()*.14
      const size=.030+random()*.023
      dummy.position.set(x+Math.cos(angle)*distance,y+.095+random()*height*.45,z+Math.sin(angle)*distance)
      dummy.scale.set(size*1.12,size*.72,size)
      dummy.rotation.set(.1,angle,0)
      dummy.updateMatrix()
      const index=i*9+bloom
      sprigs.setMatrixAt(index,dummy.matrix)
      sprigs.setColorAt(index,flowerTints[(i+bloom)%flowerTints.length])
    }
  }
  reeds.receiveShadow=sprigs.receiveShadow=groundLeaves.receiveShadow=true
  root.add(rocks,reeds,groundLeaves,sprigs)
  return landing
}

function addPads(root:Group) {
  const random=seeded(842)
  const pads=new InstancedMesh(padGeometry(),new MeshStandardMaterial({
    color:'#ffffff',vertexColors:true,roughness:.57,metalness:0,
  }),padSites.length)
  const dummy=new Object3D()
  const tints=['#a7c75b','#b9d26a','#95b44e','#78a04c','#b3c75e'].map(color=>new Color(color))
  const phases=padSites.map(()=>random()*Math.PI*2)
  for(let i=0;i<padSites.length;i++) pads.setColorAt(i,tints[i%tints.length])
  pads.instanceMatrix.setUsage(DynamicDrawUsage)
  pads.receiveShadow=true
  root.add(pads)
  function update(time:number) {
    for(const [i,[x,z,size]] of padSites.entries()) {
      const phase=phases[i], wave=time*1.49+phase
      dummy.position.set(x,waterline+.012+Math.sin(wave)*.008,z)
      dummy.rotation.set(Math.sin(wave)*.025,phase+Math.sin(wave*.68)*.04,Math.cos(wave)*.035)
      dummy.scale.set(size,size,size*(.83+.15*Math.sin(phase)))
      dummy.updateMatrix()
      pads.setMatrixAt(i,dummy.matrix)
    }
    pads.instanceMatrix.needsUpdate=true
  }
  update(0)
  return update
}

export function createPond(pondAt:Vector3,lipAt:Vector3,clock:{value:number},shade:{value:number},island?:Object3D,ground?:Ground) {
  const root=new Group()
  root.name='pond-basin-and-shore'
  root.position.copy(pondAt)
  const life=ground?pondLife(root,clock,ground,waterline):undefined
  const impact=new Vector3(0,0,1)
  const reflection=pondReflection(pondAt.clone().add(new Vector3(0,island?waterline:.022,0)))
  if(!island) root.rotation.y=-.33
  const flow=new Vector2(lipAt.x-pondAt.x,lipAt.z-pondAt.z)
    .rotateAround(new Vector2(),root.rotation.y).normalize()
  const water=new Mesh(surfaceGeometry(!!island),new ShaderMaterial({
    transparent:!!island,depthWrite:!island,
    uniforms:{
      clock,shade,rain:{value:0},flow:{value:flow},overBasin:{value:island?1:0},impact:{value:impact},
      moonWorld:{value:new Vector3()},moonlight:{value:0},pondCenter:{value:pondAt},
      foodRing:{value:life?.feeding.ring??new Vector3(0,0,1)},
      ...reflection.uniforms,wakes:{value:life?.wakes??[new Vector2(),new Vector2(),new Vector2()]},
      deep:{value:new Color('#0e8cb6')},shallows:{value:new Color('#5bcbb2')},
      skyBlue:{value:new Color('#78d9f1')},sunGlint:{value:new Color('#e2fff8')},
    },
    vertexShader:/* glsl */`
      attribute float shore;
      varying float vShore;
      varying vec2 vBed;
      varying vec3 vWorld;
      void main() {
        vShore=shore;
        vBed=position.xz;
        vec4 world=modelMatrix*vec4(position,1.);
        vWorld=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:/* glsl */`
      uniform float clock,shade,overBasin,rain;
      uniform vec2 flow;
      uniform vec2 wakes[3];
      uniform vec3 impact;
      uniform vec3 foodRing;
      uniform sampler2D mirrorImage;
      uniform mat4 mirrorMatrix;
      uniform vec3 deep,shallows,skyBlue,sunGlint;
      uniform vec3 moonWorld,pondCenter;
      uniform float moonlight;
      varying float vShore;
      varying vec2 vBed;
      varying vec3 vWorld;

      float ring(vec2 p,vec2 center,float age) {
        vec2 offset=p-center;
        float distance=length(offset);
        float front=age*1.19+.05;
        float width=max(.026,fwidth(distance)*1.2);
        float delta=(distance-front)/width;
        float wave=exp(-delta*delta);
        float broken=.57+.43*sin(offset.x*8.+offset.y*12.+age*5.);
        return wave*broken*smoothstep(0.,.13,age)*(1.-smoothstep(.39,1.,age));
      }

      // Each cell gets a fresh impact point per cycle. The entire wave stays
      // inside the cell so the two interleaved layers need no neighbour reads.
      float rainRing(vec2 p,float t){
        vec2 cell=floor(p);
        float cycle=t+fract(dot(cell,vec2(.618,.373))+sin(dot(cell,vec2(41.3,11.2)))*37.8);
        vec3 r=fract(vec3(cell,floor(cycle))*vec3(.1031,.11369,.13787));
        r+=dot(r,r.yzx+19.19);
        vec2 center=.32+.36*fract((r.xx+r.yz)*r.zy);
        float age=fract(cycle);
        float d=length(fract(p)-center);
        float front=.012+.30*age;
        float width=max(.014,.82*fwidth(d));
        vec2 delta=(d-vec2(front,front*.62))/width;
        vec2 ridge=exp(-delta*delta);
        return (ridge.x+.35*ridge.y)*smoothstep(.0,.08,age)*(1.-smoothstep(.19,1.,age))
          *min(1.,.055/width);
      }

      // Keep the scenery in the mirror cache, but let the moving waves
      // break up the silver path on each frame, along the moon's bearing.
      vec2 moonPath(float wave,float riffles,float ripples){
        vec2 view=normalize(cameraPosition.xz-pondCenter.xz+vec2(.0001));
        vec2 right=vec2(view.y,-view.x);
        vec2 light=normalize(moonWorld.xz-pondCenter.xz);
        float facing=smoothstep(.32,.94,-dot(view,light));
        vec2 pos=vWorld.xz-pondCenter.xz;
        float x=dot(pos,right)-dot(right,light)*1.56;
        float z=dot(pos,view)+.48;
        float lines=sin(38.*z+clock*2.7+wave*1.18+sin(12.*x+z*3.)*.41);
        float slope=.47*lines+.29*riffles+.24*wave;
        float warp=x+.051*wave+.042*lines+.035*ripples;
        float radius=length(vec2(warp,z*.71+.075*slope));
        float aa=max(fwidth(radius),.026);
        float disc=1.-smoothstep(.234-aa,.234+aa,radius);
        float track=exp(-warp*warp*5.6-z*z*.81);
        float bits=smoothstep(.21,.71,slope+.18*ripples);
        float gleam=disc*(.59+.36*lines)+track*bits*1.42;
        return vec2(gleam,track*.23+.26*exp(-radius*4.))*facing*moonlight;
      }

      void main() {
        float along=dot(vBed,flow);
        float across=dot(vBed,vec2(-flow.y,flow.x));
        float wave=sin(along*6.9-clock*2.2+sin(across*4.4-clock*.43)*1.45);
        float crossWave=sin(across*8.8+along*4.-clock*1.52+sin(along*6.+clock*.65));
        float riffles=sin(along*18.+across*8.-clock*3.1+crossWave*1.8);
        float shimmer=smoothstep(.52,.97,wave)*smoothstep(-.24,.80,crossWave);
        float caustic=smoothstep(.76,.995,riffles*.58+crossWave*.42);
        float ripples=ring(vBed,vec2(-1.30,-.48),fract(clock*.47))
                     +2.4*ring(vBed-foodRing.xy,vec2(0.),foodRing.z)
                     +ring(vBed,vec2(1.10,.56),fract(clock*.51+.56))
                     +1.35*ring((vBed-impact.xy)*2.1,vec2(0.),impact.z);
        for(int i=0;i<3;i++){
          ripples+=.34*overBasin*ring((vBed-wakes[i])*4.2,vec2(0.),fract(clock*.68+float(i)*.33));
        }
        if(rain>.001){
          float drops=rainRing(vBed*1.42,clock*1.39)+.68*rainRing(vBed*1.91+7.13,clock*1.65);
          ripples+=rain*drops*.96;
          shimmer*=1.-rain*.7;
        }
        float bank=smoothstep(.51,.98,vShore+wave*.023);
        float skyReflection=pow(1.-max(0.,normalize(cameraPosition-vWorld).y),2.);
        float sun=smoothstep(.56,1.,shade);
        vec3 water=mix(deep,shallows,bank*.60+crossWave*.044+.08);
        water=mix(water,skyBlue,.13+skyReflection*.22+wave*.045);
        vec4 projected=mirrorMatrix*vec4(vWorld,1.);
        vec2 uv=projected.xy/max(.001,projected.w)*.5+.5;
        uv+=vec2(crossWave,wave)*.008+vec2(riffles,ripples)*.004;
        vec3 reflection=texture2D(mirrorImage,uv).rgb;
        float visible=1.-smoothstep(.44,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
        water=mix(water,reflection,(.29+.33*skyReflection)*visible);
        water=mix(water,sunGlint,(shimmer*.19+caustic*.09+ripples*.57)*mix(.54,1.,sun));
        float surfaceAlpha=(.46+skyReflection*.36+bank*.07+shimmer*.09+ripples*.23)*(1.-smoothstep(.94,1.,vShore));
        vec3 lit=water*mix(.72,1.,sun)*shade;
        if(moonlight>.001){
          vec2 silver=moonPath(wave,riffles,ripples);
          lit=mix(lit,lit*vec3(.70,.76,1.27)+vec3(.006,.018,.075),moonlight);
          lit+=vec3(1.14,1.24,1.48)*silver.x+vec3(.21,.54,1.)*silver.y;
          surfaceAlpha=mix(surfaceAlpha,.93,clamp(silver.x+silver.y,0.,1.)*(1.-smoothstep(.7,.96,vShore)));
        }
        gl_FragColor=vec4(lit,mix(1.,surfaceAlpha,overBasin));
        #include <colorspace_fragment>
      }
    `,
  }))
  water.position.y=island?waterline:.022
  water.renderOrder=1
  root.add(water)
  const surface={water,impact,sculpted:!!island}

  if(island) {
    const landing=addShore(root,island)
    const lookout=landing&&life?{landing,fish:life.fish[0]}:undefined
    const pads=addPads(root)
    return {root,reflection,surface,lookout,feed:life?.feeding.feed,update(time:number,dt:number,reduced:boolean){
      pads(time)
      life?.update(time,dt,reduced)
    }}
  }

  const stoneMaterial=new MeshStandardMaterial({color:'#a6b49c',roughness:.94})
  const stoneGeometry=new IcosahedronGeometry(1,1)
  const random=seeded(817)
  for(let i=0;i<17;i++) {
    const angle=i/17*Math.PI*2
    if(angle>.15&&angle<1.7) continue
    const stone=new Mesh(stoneGeometry,stoneMaterial)
    stone.position.set(Math.cos(angle)*1.5,.04,Math.sin(angle)*1.05)
    const size=.1+random()*.12
    stone.scale.set(size*1.3,size*.60,size)
    stone.rotation.y=random()*Math.PI
    stone.castShadow=stone.receiveShadow=true
    root.add(stone)
  }
  return {root,reflection,surface}
}

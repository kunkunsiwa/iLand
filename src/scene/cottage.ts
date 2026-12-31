import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Float32BufferAttribute,
  Group, InstancedMesh, Path, RepeatWrapping, Shape, ShapeGeometry, SphereGeometry,
  TorusGeometry, TubeGeometry, Vector3, Object3D,
} from 'three'
import type { MeshStandardMaterial } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { furnishCottage, makeCurtains, makeLantern, warmLight } from './cottageInterior'
import { beam, box, matte, part } from './meshParts'
import type { Placeholder } from './models'
import { seeded } from './sky'
import { createVapour } from './vapour'

type Instance = { position: Vector3, scale: Vector3, color: Color, rotation?: Vector3 }
const v = (x:number,y:number,z:number) => new Vector3(x,y,z)
const palette = (...hex:string[]) => hex.map(color=>new Color(color))

function instances(parent:Object3D, geometry:BufferGeometry, material:MeshStandardMaterial, parts:Instance[], shadows=true) {
  const mesh=new InstancedMesh(geometry,material,parts.length)
  const dummy=new Object3D()
  parts.forEach(({position,scale,color,rotation},index)=>{
    dummy.position.copy(position)
    dummy.scale.copy(scale)
    dummy.rotation.set(rotation?.x??0,rotation?.y??0,rotation?.z??0)
    dummy.updateMatrix()
    mesh.setMatrixAt(index,dummy.matrix)
    mesh.setColorAt(index,color)
  })
  mesh.castShadow=shadows
  mesh.receiveShadow=true
  parent.add(mesh)
}

function surfaceTexture(kind:'plaster'|'wood'|'stone',seed:number) {
  const random=seeded(seed)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const context=canvas.getContext('2d')
  if(!context) return null
  const pixels=context.createImageData(128,128)
  const grain=Array.from({length:128},()=>random())
  for(let y=0;y<128;y++) for(let x=0;x<128;x++) {
    const flecks=random()
    const coarse=Math.sin(x*.31+Math.sin(y*.28)*1.6)*Math.cos(y*.47+x*.08)
    const streak=grain[Math.round((x+y*.015+Math.sin(y*.068)*1.4+128)%127)]
    const value=kind==='wood'?124+streak*77+flecks*25+coarse*18
      :kind==='stone'?132+coarse*45+flecks*60
      :157+coarse*23+flecks*53
    const index=(y*128+x)*4
    pixels.data.set([value,value,value,255],index)
  }
  context.putImageData(pixels,0,0)
  const texture=new CanvasTexture(canvas)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.anisotropy=4
  return texture
}

function arch(width:number,height:number) {
  const radius=width*.5
  const spring=height-radius
  const shape=new Shape()
  shape.moveTo(-radius,0)
  shape.lineTo(radius,0)
  shape.lineTo(radius,spring)
  shape.absarc(0,spring,radius,0,Math.PI,false)
  shape.closePath()
  return shape
}

function panel(parent:Object3D,outline:Shape,material:MeshStandardMaterial,x:number,y:number,z:number) {
  const mesh=part(parent,new ShapeGeometry(outline,20),material,x,y,z)
  mesh.castShadow=false
  return mesh
}


const cottageWidth=4.30
const eave=2.40
const ridge=4.32
const wallDepth=.14
const floor=.35

function rectangle(x:number,y:number,width:number,height:number) {
  const shape=new Shape()
  shape.moveTo(x,y)
  shape.lineTo(x+width,y)
  shape.lineTo(x+width,y+height)
  shape.lineTo(x,y+height)
  shape.closePath()
  return shape
}

function wallWithOpening(parent:Object3D, material:MeshStandardMaterial, width:number, height:number, opening:{x:number;y:number;width:number;height:number}) {
  const shell=rectangle(-width*.5,0,width,height)
  const inset=rectangle(opening.x-opening.width*.5,opening.y,opening.width,opening.height)
  shell.holes.push(new Path(inset.getPoints()))
  part(parent,new ExtrudeGeometry(shell,{depth:wallDepth,bevelEnabled:false}),material,0,0,-wallDepth)
}

function gableWall(parent:Object3D, material:MeshStandardMaterial, half:number, bottom:number, eaves:number, peak:number,z:number, opening?:Path) {
  const profile=new Shape()
  profile.moveTo(-half,bottom)
  profile.lineTo(half,bottom)
  profile.lineTo(half,eaves)
  profile.lineTo(0,peak)
  profile.lineTo(-half,eaves)
  profile.closePath()
  if(opening) profile.holes.push(opening)
  part(parent,new ExtrudeGeometry(profile,{depth:wallDepth,bevelEnabled:false,curveSegments:24}),material,0,0,z-wallDepth)
}

function timber(parent:Object3D, material:MeshStandardMaterial, a:Vector3,b:Vector3,width:number,depth:number) {
  const axis=b.clone().sub(a)
  const center=a.clone().lerp(b,.5)
  const plank=box(parent,material,center.x,center.y,center.z,width,axis.length(),depth)
  plank.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize())
  return plank
}

export function createCottage():Placeholder {
  const root=new Group()
  root.name='open storybook cottage'
  const random=seeded(773)
  const plaster=matte('#eddbc8'), oak=matte('#9e653e'), lightOak=matte('#c28c5d')
  const planks=matte('#ffffff'), stone=matte('#ffffff'), slate=matte('#ffffff')
  const mortar=matte('#8f8274'), sillStone=matte('#c7b293'), slateBase=matte('#425265')
  const metal=matte('#573b2f'), curtain=matte('#f6deca','#af7752',.13)
  curtain.side=DoubleSide
  const ties=matte('#daba9b')
  const panes=matte('#e8e1b5','#ffbc6d',.20), upperGlass=matte('#ffd894','#ffab43',.63)
  for(const [material,opacity] of [[panes,.30],[upperGlass,.66]] as const) {
    material.name='window-glow'
    material.userData.cottageZone=material===upperGlass?'loft':'room'
    material.userData.warmBase=material.emissiveIntensity
    material.transparent=true
    material.opacity=opacity
    material.depthWrite=false
    material.roughness=.27
    material.side=DoubleSide
  }
  const woodGrain=surfaceTexture('wood',26), grit=surfaceTexture('stone',19)
  plaster.bumpMap=surfaceTexture('plaster',48)
  plaster.bumpScale=.037
  for(const material of [oak,lightOak,planks]) {
    material.bumpMap=woodGrain
    material.bumpScale=.029
  }
  for(const material of [stone,sillStone,slate]) {
    material.bumpMap=grit
    material.bumpScale=.030
  }
  slate.roughness=.86
  metal.metalness=.36

  const stoneBlocks:Instance[]=[], leaves:Instance[]=[], petals:Instance[]=[], boards:Instance[]=[]
  const unitBlock=new RoundedBoxGeometry(1,1,1,2,.12)
  const roofTile=new RoundedBoxGeometry(1,1,1,2,.105)
  const tileVertices=roofTile.getAttribute('position')
  for(let index=0;index<tileVertices.count;index++) {
    const x=tileVertices.getX(index), y=tileVertices.getY(index), z=tileVertices.getZ(index)
    tileVertices.setXYZ(index,x+.035*Math.cos(z*9),y+.13*Math.sin(z*6)+.079*Math.sin(x*7+z),z+.022*Math.sin(x*8))
  }
  roofTile.computeVertexNormals()
  const ridgeTile=new CylinderGeometry(1,1,1,10)
  const stoneTones=palette('#bbab94','#bdab9b','#d3bfa8','#ad9a8d','#cbb6a4','#baaa99')
  const slateTones=palette('#4f617d','#546884','#5a6c87','#627491','#596984','#566986','#65758c','#5e708a')
  const woodTones=palette('#a5704b','#b17d54','#a36b45','#b8855e','#b48058','#a87550')
  const ivyTones=palette('#435c2c','#5b7534','#728c3f','#8da14c','#647b34','#9bab55')
  const pinkTones=palette('#d8779b','#efa4b7','#f5b5c4','#f7c4c9','#e789a4','#f9d8d3')
  const creamTones=palette('#ffefd0','#f7e8c5','#fff5dc')
  const pollen=new Color('#e8b76b')
  function pick(colors:Color[]) { return colors[Math.floor(random()*colors.length)] }

  function stoneAt(x:number,y:number,z:number,w:number,h:number,d:number,turn=0) {
    stoneBlocks.push({position:v(x,y,z),scale:v(w,h,d),color:pick(stoneTones),rotation:v(0,turn,(random()-.5)*.054)})
  }

  function roof(parent:Object3D, name:string,run:number,rise:number,peak:number,depth:number,center:number,rows:number,columns:number) {
    const roof=new Group()
    roof.name=name
    parent.add(roof)
    const pitch=Math.atan2(rise,run), slope=Math.hypot(run,rise)
    const spacing=slope/rows, span=depth/columns
    const tiles:Instance[]=[], ridgeCaps:Instance[]=[]
    for(const side of [-1,1]) {
      box(roof,slateBase,side*run*.5,peak-rise*.5-.029,center,slope,.103,depth).rotation.z=-side*pitch
      for(const z of [center-depth*.5+.052,center+depth*.5-.048]) {
        timber(roof,oak,v(0,peak-.094,z),v(side*run,peak-rise-.109,z),.158,.15)
      }
      for(let joist=1;joist<6;joist++) {
        const z=center-depth/2+joist*depth/6
        timber(roof,lightOak,v(0,peak-.094,z),v(side*(run-.04),peak-rise-.087,z),.062,.065)
      }
      box(roof,oak,side*(run-.034),peak-rise-.091,center,.142,.119,depth)
      for(let row=0;row<rows;row++) for(let col=0;col<columns;col++) {
        const t=(row+.46)/rows
        const z=center-depth*.5+(col+.5)*span+((row%2)-.5)*span*.17
        tiles.push({position:v(side*run*t,peak-rise*t+.030+random()*.016,z),
          scale:v(spacing*1.27,.068+random()*.018,span*(.98+random()*.07)),
          rotation:v(0,0,-side*pitch+(random()-.5)*.036),color:pick(slateTones)})
      }
    }
    for(let col=0;col<columns;col++) {
      ridgeCaps.push({position:v(0,peak+.049,center-depth*.5+(col+.5)*span),
        scale:v(.11,span*1.06,.093),rotation:v(Math.PI/2,0,0),color:pick(slateTones)})
    }
    instances(roof,roofTile,slate,tiles)
    instances(roof,ridgeTile,slate,ridgeCaps)
  }

  function leaf(position:Vector3,size:number) {
    leaves.push({position,scale:v(size*.79,size,size*.91),color:pick(ivyTones),
      rotation:v((random()-.50)*2.1,(random()-.5)*2.6,(random()-.5)*Math.PI*1.9)})
  }

  function flower(origin:Vector3,size:number,pink:boolean) {
    const color=pick(pink?pinkTones:creamTones)
    for(let i=0;i<5;i++) {
      const angle=i*Math.PI*.4
      petals.push({position:origin.clone().add(v(Math.cos(angle)*size*.56,Math.sin(angle)*size*.56,0)),
        scale:v(size*.57,size*.37,size*.30),rotation:v(0,0,angle),color})
    }
    petals.push({position:origin.clone().add(v(0,0,size*.28)),scale:v(size*.23,size*.23,size*.21),color:pollen})
  }

  const tendril=matte('#687846')
  function vine(points:Vector3[],count:number,flowersEvery:number) {
    const curve=new CatmullRomCurve3(points)
    part(root,new TubeGeometry(curve,Math.ceil(count*.68),.017,5,false),tendril,0,0,0).castShadow=false
    for(let i=0;i<count;i++) {
      const middle=curve.getPoint((i+random()*.7)/count)
      for(const sign of [-1,1]) {
        const lateral=v(sign*(.029+random()*.134),(random()-.37)*.17,random()*.122)
        leaf(middle.clone().add(lateral),.081+random()*.047)
      }
      if(i%flowersEvery===1) {
        for(let j=0;j<3;j++) flower(middle.clone().add(v((random()-.5)*.11,.035+random()*.092,.067+random()*.068)),.049+random()*.041,(i+j)%4!==0)
      }
    }
  }

  function windowBox(parent:Object3D,width:number,bottom:number,count:number) {
    box(parent,oak,0,bottom-.077,.139,width+.115,.132,.219)
    box(parent,lightOak,0,bottom-.021,.263,width+.14,.035,.047)
    parent.updateWorldMatrix(true,false)
    for(let i=0;i<count;i++) {
      const x=(random()-.5)*width
      const center=root.worldToLocal(parent.localToWorld(v(x,bottom+.022+random()*.057,.235+random()*.051)))
      leaf(center.clone(),.057+random()*.038)
      if(i%2===0) flower(center.add(v(0,.047,.036)),.041+random()*.024,i%3!==0)
    }
  }

  // Windows are actual openings in the shell, with freestanding mullions and translucent panes.
  function gridWindow(parent:Object3D,w:number,h:number,y:number,columns:number,rows:number,planter=false) {
    const edge=.069
    for(const side of [-1,1]) {
      box(parent,oak,side*(w*.5+.012),y+h*.5,.016,edge,h+.113,.105)
      box(parent,oak,0,y+(side+1)*h*.5,.016,w+.104,edge,.107)
    }
    for(let i=1;i<columns;i++) box(parent,lightOak,-w*.5+w*i/columns,y+h*.5,.053,.043,h,.065)
    for(let i=1;i<rows;i++) box(parent,lightOak,0,y+h*i/rows,.053,w,.042,.065)
    const glass=panel(parent,rectangle(-w*.5,y,w,h),panes,0,0,.003)
    glass.renderOrder=1
    part(parent,new RoundedBoxGeometry(w+.178,.065,.219,2,.020),sillStone,0,y-.039,.078)
    if(planter) windowBox(parent,w,y,15)
  }

  const frontZ=1.43, backZ=-1.43, wallHeight=eave-floor
  const half=cottageWidth*.5, entryWidth=2.87
  box(root,mortar,0,.173,0,cottageWidth+.12,.33,3.02)
  box(root,oak,0,.310,.25,cottageWidth+.10,.08,3.48)
  for(let column=0;column<18;column++) {
    const x=(column-8.5)*.24
    const stagger=(column%3-1)*.155
    const seams=[-1.49,-.42+stagger,.77+stagger,1.985]
    for(let index=1;index<seams.length;index++) {
      const start=seams[index-1], end=seams[index]
      boards.push({position:v(x,.329,(start+end)*.5),scale:v(.233,.043,end-start-.008),color:pick(woodTones)})
    }
  }
  for(const [z,w,level] of [[2.105,2.84,.227],[2.374,2.99,.121]]) {
    box(root,oak,0,level*.5,z,w,level,.50)
    for(let section=0;section<4;section++) boards.push({position:v((section-1.5)*w/4,level,z),scale:v(w/4-.009,.031,.49),color:pick(woodTones)})
  }
  instances(root,unitBlock,planks,boards,false)
  for(let row=0;row<2;row++) {
    for(const side of [-1,1]) {
      for(let col=0;col<11;col++) stoneAt((col-5)*.396+(row-.50)*.087,.089+row*.144,side*1.463,.391,.146,.15)
      for(let col=0;col<8;col++) stoneAt(side*2.16,.089+row*.144,(col-3.5)*.363,.357,.144,.161,Math.PI/2)
    }
  }

  const wings=(cottageWidth-entryWidth)*.5
  for(const side of [-1,1]) {
    const wing=new Group()
    wing.position.set(side*(entryWidth*.5+wings*.5),floor,frontZ)
    root.add(wing)
    wallWithOpening(wing,plaster,wings,wallHeight,{x:0,y:.524,width:.60,height:.976})
    gridWindow(wing,.60,.976,.524,2,3,true)
    const sideWall=new Group()
    sideWall.position.set(side*half,floor,0)
    sideWall.rotation.y=side*Math.PI/2
    root.add(sideWall)
    wallWithOpening(sideWall,plaster,2.86,wallHeight,{x:-.28,y:.493,width:1.21,height:1.12})
    const sideWindow=new Group()
    sideWindow.position.x=-.28
    sideWall.add(sideWindow)
    gridWindow(sideWindow,1.21,1.12,.493,3,3,true)
    for(const depth of [frontZ+.022,backZ-.020]) {
      box(root,oak,side*(half-.046),1.366,depth,.142,2.05,.142)
      for(let i=0;i<5;i++) stoneAt(side*(half-.14),.46+i*.20,depth+.035*Math.sign(depth),.145+i%2*.083,.115,.115)
    }
    box(root,oak,side*(entryWidth*.5+.006),1.377,frontZ+.087,.186,2.08,.20)
    box(root,oak,side*half,2.361,0,.14,.136,2.92)
  }

  const back=new Group()
  back.position.set(0,floor,backZ)
  back.rotation.y=Math.PI
  root.add(back)
  // A real rear opening lets light through the bedroom even when seen from the porch.
  wallWithOpening(back,plaster,cottageWidth,wallHeight,{x:-.37,y:.454,width:1.184,height:1.051})
  const rearWindow=new Group()
  rearWindow.position.x=-.37
  back.add(rearWindow)
  gridWindow(rearWindow,1.184,1.051,.454,3,3)
  for(const x of [-1.37,1.41]) box(back,oak,x,1.03,.03,.083,2.061,.084)
  box(root,oak,0,2.355,backZ,cottageWidth,.132,.14)

  const frontRound=new Path()
  frontRound.absarc(0,3.43,.472,0,Math.PI*2,true)
  gableWall(root,plaster,half,eave,eave+.12,ridge+.064,frontZ,frontRound)
  const rearGable=new Group()
  rearGable.rotation.y=Math.PI
  root.add(rearGable)
  gableWall(rearGable,plaster,half,eave,eave+.12,ridge+.064,-backZ)
  const oculus=new Group()
  oculus.name='circular attic window'
  oculus.position.set(0,3.43,frontZ+.036)
  root.add(oculus)
  const disc=new Shape()
  disc.absarc(0,0,.454,0,Math.PI*2)
  panel(oculus,disc,upperGlass,0,0,.003)
  for(const [radius,thick,color,depth] of [[.480,.064,oak,0],[.424,.023,lightOak,.051]] as const) {
    part(oculus,new TorusGeometry(radius,thick,10,38),color,0,0,depth)
  }
  box(oculus,oak,0,0,.055,.044,.857,.058)
  box(oculus,oak,0,0,.055,.861,.044,.058)
  for(const a of [-1,1]) for(const b of [-1,1]) {
    timber(oculus,lightOak,v(a*.17,b*.157,.061),v(a*.278,b*.299,.061),.027,.037)
  }
  for(const [x,y,width] of [[-1.22,2.70,.093],[1.22,2.70,.093],[0,4.083,.131]]) {
    box(root,oak,x,y,frontZ+.022,width,x===0?.38:.59,.105)
  }

  roof(root,'layered blue slate main roof',2.36,2.01,4.42,3.32,.005,10,15)
  roof(root,'tiled porch gable',1.65,.63,2.923,1.22,1.74,5,8)
  box(root,oak,0,2.283,2.052,3.04,.153,.183)
  timber(root,oak,v(0,2.345,2.288),v(0,2.813,2.288),.111,.127)
  for(const side of [-1,1]) {
    timber(root,lightOak,v(0,2.36,2.284),v(side*.695,2.638,2.284),.101,.130)
    timber(root,lightOak,v(side*1.50,1.92,1.69),v(side*1.32,2.233,2.01),.098,.109)
    box(root,oak,side*1.482,1.29,1.97,.152,1.89,.156)
  }
  const curtainRail=matte('#80583c')
  const textileGroup=new Group()
  textileGroup.name='open porch curtains'
  root.add(textileGroup)
  beam(textileGroup,v(-1.409,2.219,1.899),v(1.409,2.219,1.899),.019,.019,curtainRail)
  const porchCurtains=makeCurtains(textileGroup,2.79,1.855,2.192,1.909,curtain,ties,.17)

  const loftFloor=new Group()
  loftFloor.name='loft floor and open stair landing'
  root.add(loftFloor)
  const atticBoards:Instance[]=[]
  for(let row=0;row<13;row++) {
    const z=-1.336+row*.204
    for(let column=0;column<4;column++) {
      if(column===3&&row>=3&&row<=8) continue
      atticBoards.push({position:v(-1.53+column*1.02,2.482,z),scale:v(1.012,.081,.193),color:pick(woodTones)})
    }
  }
  instances(loftFloor,unitBlock,planks,atticBoards,false)
  for(const z of [-1.19,-.605,.001,.62,1.15]) box(loftFloor,oak,-.21,2.403,z,3.66,.067,.088)
  for(const z of [-.80,-.52,-.22]) box(loftFloor,oak,1.475,2.695,z,.051,.398,.054)
  box(loftFloor,lightOak,1.475,2.886,-.49,.078,.072,.68)

  const dormer=new Group()
  dormer.name='side dormer and arched loft window'
  dormer.position.set(1.36,2.92,-.325)
  dormer.rotation.y=Math.PI/2
  root.add(dormer)
  const dormerOpening=new Path(arch(.68,.809).getPoints(26).map(point=>point.setY(point.y+.069)))
  gableWall(dormer,plaster,.588,0,.775,1.235,.622,dormerOpening)
  for(const side of [-1,1]) {
    box(dormer,plaster,side*.548,.318,-.020,.091,.704,1.236)
    box(dormer,oak,side*.539,.392,.650,.098,.839,.108)
  }
  roof(dormer,'dormer slate tiles',.706,.552,1.260,1.42,.006,5,7)
  const archFrame=arch(.80,.934)
  archFrame.holes.push(new Path(arch(.65,.786).getPoints(20).map(point=>point.setY(point.y+.064))))
  part(dormer,new ExtrudeGeometry(archFrame,{depth:.055,bevelEnabled:true,bevelSegments:1,bevelThickness:.013,bevelSize:.012,curveSegments:18}),oak,0,.019,.639)
  panel(dormer,arch(.682,.811),upperGlass,0,.068,.623)
  box(dormer,lightOak,0,.464,.702,.043,.785,.048)
  for(const y of [.318,.541]) box(dormer,lightOak,0,y,.697,.659,.044,.052)
  const planter=new Group()
  planter.position.z=.64
  dormer.add(planter)
  windowBox(planter,.64,.062,12)

  const chimney={x:.61,z:-.905}
  const chimneyTop=4.832
  box(root,mortar,chimney.x,4.245,chimney.z,.45,1.18,.422)
  for(let row=0;row<8;row++) for(const side of [-1,1]) for(let col=0;col<3;col++) {
    const shift=(col-1)*.153+(row%2-.5)*.033
    const y=3.693+row*.152
    stoneAt(chimney.x+shift,y,chimney.z+side*.214,.148,.145,.080)
    stoneAt(chimney.x+side*.222,y,chimney.z+shift,.148,.146,.081,Math.PI/2)
  }
  box(root,sillStone,chimney.x,chimneyTop,chimney.z,.622,.142,.575)
  for(const side of [-1,1]) for(const end of [-1,1]) {
    box(root,sillStone,chimney.x+side*.195,chimneyTop+.154,chimney.z+end*.169,.086,.214,.084)
  }
  box(root,matte('#a49b90'),chimney.x,chimneyTop+.264,chimney.z,.584,.096,.548)
  box(root,metal,chimney.x,chimneyTop+.081,chimney.z,.23,.025,.29)
  const smoke=createVapour(root,'smoke',chimney.x,chimneyTop+.145,chimney.z)

  for(const side of [-1,1]) {
    const a=side*1.585,b=side*2.077
    for(const x of [a,b]) {
      box(root,oak,x,.641,1.837,.121,.605,.126)
      softCorner(root,lightOak,x,.966,1.837)
    }
    for(const y of [.506,.897]) box(root,lightOak,(a+b)*.5,y,1.838,.519,.069,.094)
    timber(root,lightOak,v(a,.55,1.839),v(b,.859,1.839),.044,.066)
    timber(root,oak,v(a,.858,1.847),v(b,.548,1.847),.041,.063)
    beam(root,v(side*1.48,1.78,2.045),v(side*1.57,1.72,2.246),.025,.014,metal)
    makeLantern(root,side*1.57,1.509,2.249,1.0)
    makeLantern(root,side*1.535,.385,2.40,.83)
  }
  warmLight(root,-1.52,1.46,2.229,.50,4.30,2.66)
  warmLight(root,1.52,1.46,2.229,.50,4.30,2.66)

  vine([v(-2.21,.35,1.57),v(-2.32,1.12,1.63),v(-2.26,2.07,1.69),v(-2.02,2.60,1.66),v(-1.57,3.09,1.65),v(-.92,3.72,1.64),v(-.30,4.26,1.63)],68,6)
  vine([v(.13,4.47,1.05),v(.52,4.16,1.41),v(.91,3.83,1.60),v(1.35,3.38,1.64),v(1.80,2.97,1.66),v(2.29,2.49,1.62),v(2.27,1.60,1.66),v(2.14,.62,1.66)],66,6)
  vine([v(0,4.49,-1.49),v(.10,4.43,-.89),v(.031,4.48,-.20),v(.12,4.44,.47),v(.17,4.42,1.42)],43,9)
  vine([v(-1.45,2.377,2.339),v(-.90,2.631,2.354),v(-.18,2.906,2.363),v(.50,2.794,2.35),v(1.20,2.548,2.36),v(1.54,2.295,2.31),v(1.49,1.53,2.04),v(1.40,.740,2.03),v(1.57,.335,2.151)],75,7)
  vine([v(2.24,2.48,1.52),v(2.273,2.47,.91),v(2.28,2.45,.28),v(2.29,2.45,-.51),v(2.30,2.43,-1.49),v(2.227,1.623,-1.48)],47,8)
  vine([v(-1.42,.24,1.98),v(-1.56,.862,1.98),v(-1.54,1.493,2.09),v(-1.50,2.19,2.22)],29,8)

  for(const side of [-1,1]) {
    for(const [x,y,z,spread] of [[1.78,.27,2.09,.37],[2.11,.23,1.86,.38],[2.206,.20,1.28,.26]]) {
      for(let leafIndex=0;leafIndex<22;leafIndex++) {
        const angle=random()*Math.PI*2, reach=random()*spread
        leaf(v(side*x+Math.cos(angle)*reach,y+random()*.32,z+Math.sin(angle)*reach),.081+random()*.122)
      }
      for(let head=0;head<7;head++) {
        const center=v(side*x+(random()-.5)*spread*1.85,y+.23+random()*.24,z+(random()-.5)*spread*1.58)
        for(let floret=0;floret<8;floret++) {
          const angle=floret*2.39996
          flower(center.clone().add(v(Math.cos(angle)*.078,Math.sin(angle)*.074,random()*.085)),.044+random()*.025,head%4!==0)
        }
      }
      if(x>2) stoneAt(side*(x-.013),.15,z,.40,.28,.34)
    }
  }

  const rearCurtains=furnishCottage(root)
  instances(root,unitBlock,stone,stoneBlocks)
  const ivyMaterial=matte('#ffffff')
  ivyMaterial.side=DoubleSide
  ivyMaterial.vertexColors=true
  ivyMaterial.roughness=.92
  instances(root,ivyLeaf(),ivyMaterial,leaves,false)
  instances(root,new SphereGeometry(1,7,5),matte('#ffffff'),petals,false)
  return {object:root,update(_dt,time){
    smoke(time)
    porchCurtains(time)
    rearCurtains(time)
  }}
}

function ivyLeaf() {
  const shape=[
    [0,-1,0],[.25,-.78,.015],[.66,-.63,.018],[.84,-.32,-.045],
    [.50,-.23,-.024],[.70,.17,.026],[.45,.22,.040],[.27,.58,.065],
    [0,1,.038],[-.24,.55,-.026],[-.48,.29,-.009],[-.72,.16,-.042],
    [-.51,-.22,-.031],[-.82,-.29,-.087],[-.63,-.67,-.018],[-.24,-.80,.043],
  ]
  const positions=[0,-.08,.26,...shape.flat()]
  const colors=[1.14,1.16,.97]
  const indices:number[]=[]
  for(let i=0;i<shape.length;i++) {
    const shade=i%2===0?.75:.92
    colors.push(shade,shade,shade*.92)
    indices.push(0,i+1,(i+1)%shape.length+1)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function softCorner(parent:Object3D,material:MeshStandardMaterial,x:number,y:number,z:number) {
  part(parent,new RoundedBoxGeometry(.155,.072,.159,2,.023),material,x,y,z)
}

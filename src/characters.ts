import {
  Box3, CanvasTexture, DirectionalLight, Group, HemisphereLight, Mesh,
  MeshBasicMaterial, OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createChibi, heights as chibiHeights } from './portrait/full'
import { studio } from './portrait/studio'
import { createResident, heights as residentHeights } from './scene/resident'

const params = new URLSearchParams(location.search)
const chibi=params.has('chibi')||document.body.hasAttribute('data-chibi')
const heights=chibi?chibiHeights:residentHeights
const shot=params.get('shot')
if(shot) document.body.classList.add('clean')
const renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.outputColorSpace=SRGBColorSpace
renderer.shadowMap.enabled=!chibi
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=PCFShadowMap
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
document.body.append(renderer.domElement)
const scene=new Scene()
const camera=new OrthographicCamera(-1,1,1,-1,.1,16)
camera.position.set(0,.85,4)
const controls=new OrbitControls(camera,renderer.domElement)
controls.enablePan=false
controls.minZoom=.74
controls.maxZoom=4
controls.minPolarAngle=.5
controls.maxPolarAngle=2.16
controls.rotateSpeed=.64
const pair=chibi?[createChibi(false),createChibi(true)]:[createResident(false),createResident(true)]
const expression=document.querySelector<HTMLButtonElement>('#expression')
if(expression&&chibi) {
  expression.hidden=false
  expression.onclick=()=>{
    const active=expression.getAttribute('aria-pressed')!=='true'
    for(const member of pair)if('smile' in member)member.smile(active?1:0)
    expression.setAttribute('aria-pressed',String(active))
    expression.textContent=active?'睁眼':'笑脸'
    draw()
  }
}
for(const {root,height} of pair) {
  const size=new Box3().setFromObject(root,true)
  if(Math.abs(size.max.y*100-height)>.01 || Math.abs(size.min.y)>.001) throw new Error('人物高度错误')
  scene.add(root)
}
document.querySelector('#heights')!.textContent='男生 '+heights.male+' cm　·　女生 '+heights.female+' cm'
if(chibi)studio(scene)
else {
scene.add(new HemisphereLight('#fff7fa','#f8e4e0',1.82))
function softbox(color:string,power:number,x:number,y:number,z:number) {
  const light=new DirectionalLight(color,power)
  light.position.set(x,y,z)
  if(x<0) {
    light.castShadow=true
    light.target.position.set(0,1,0)
    scene.add(light.target)
    Object.assign(light.shadow.camera,{left:-1.1,right:1.1,top:1.04,bottom:-1.04,near:3,far:11})
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.mapSize.set(2048,2048)
    light.shadow.bias=-.00031
    light.shadow.normalBias=.0025
    light.shadow.radius=2.1
  }
  scene.add(light)
}
softbox('#fff1e2',1.44,-3,4.9,4.8)
softbox('#e7ecff',.55,4,1,2)
softbox('#ffe4ed',2.82,1.4,2,-3.6)
}
const shadows=new Group()
scene.add(shadows)
const disk=document.createElement('canvas')
disk.width=disk.height=256
const ctx=disk.getContext('2d')!
const grad=ctx.createRadialGradient(128,128,0,128,128,128)
grad.addColorStop(0,'#54416d61')
grad.addColorStop(.36,'#54416d35')
grad.addColorStop(1,'#54416d00')
ctx.fillStyle=grad
ctx.fillRect(0,0,256,256)
const texture=new CanvasTexture(disk)
texture.colorSpace=SRGBColorSpace
function shade(x:number,z:number,w:number,d:number) {
  const mesh=new Mesh(new PlaneGeometry(w,d),new MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}))
  mesh.position.set(x,-.001,z)
  mesh.rotation.x=-Math.PI/2
  shadows.add(mesh)
}
shade(0,-.05,chibi?1.25:1.62,chibi?.73:.98)
for(const s of [-1,1]) {
  shade(s*.277,.02,chibi?.41:.59,chibi?.31:.44)
  for(const foot of [-1,1]) shade(s*.277+foot*(chibi?(s<0?.062:.04):.08),chibi?.031:.048,chibi?.152:.22,chibi?.233:.34)
}

const buttons=document.querySelectorAll<HTMLButtonElement>('button[data-view]')
let view=shot||'front'
const draw=()=>renderer.render(scene,camera)
function compose() {
  const w=window.innerWidth,h=window.innerHeight,ratio=w/h
  const close=['faces','together'].includes(view)
  const together=view==='together'
  const horizontal=chibi?(close?1.076:1.215):close?(together?.702:.89):1.32
  const vertical=chibi?(close?.729:1.236):close?.57:1.94
  const pad=shot?1:h<520?1.16:Math.max(1.12,h/Math.max(h-167,295))
  const size=Math.max(vertical*pad,horizontal/ratio)
  const y=(chibi?(close?.802:.549):close?(together?1.46:1.481):.84)-(shot?0:size*(h<520?.052:.018))
  camera.zoom=1
  camera.left=-size*ratio/2
  camera.right=-camera.left
  camera.top=size/2
  camera.bottom=-size/2
  camera.position.set(0,y+(chibi?(close?.042:.218):close?.06:.39),4)
  controls.target.set(0,y,0)
  camera.updateProjectionMatrix()
  renderer.setSize(w,h,false)
  pair.forEach(({root,head,arms},i)=>{
    const s=i===0?-1:1
    root.position.set(s*(chibi?(together?.218:.277):together?.215:close?.211:.277),0,together&&i===1?(chibi?.207:.105):0)
    const yaw=view==='side'?-Math.PI/2:view==='back'?Math.PI:close?-s*.14:0
    root.rotation.set(0,yaw,together?s*(chibi?.016:.07):0)
    head.rotation.set(0,close?s*.055:0,together?(i===0?-.085:chibi?.134:.235):0)
    arms[1-i].rotation.x=together?(i===0?.31:-.24):0
  })
  shadows.visible=!close
  for(const btn of buttons) btn.setAttribute('aria-pressed',String(btn.dataset.view===view))
  renderer.shadowMap.needsUpdate=true
  controls.update()
  draw()
  document.body.dataset.view=view
}
for(const btn of buttons) btn.onclick=()=>{view=btn.dataset.view!;compose()}
window.addEventListener('resize',compose)
controls.addEventListener('change',draw)
compose()
if(params.has('export')) {
  import('three/addons/exporters/GLTFExporter.js').then(async ({GLTFExporter})=>{
    const exporter=new GLTFExporter()
    for(const {root} of pair) {
      const copy=root.clone()
      copy.position.set(0,0,0)
      const data=await exporter.parseAsync(copy,{binary:true,onlyVisible:true})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([data as ArrayBuffer],{type:'model/gltf-binary'}))
      link.download=root.name+'.glb'
      link.click()
    }
  })
}

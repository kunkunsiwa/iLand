import {
  Box3, DirectionalLight, Group, HemisphereLight, Mesh, OrthographicCamera,
  PCFShadowMap, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makePortrait, presentationStand } from './model'

const param=new URLSearchParams(location.search)
const shot=param.get('shot')
if(shot)document.body.classList.add('clean')
const renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.outputColorSpace=SRGBColorSpace
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=PCFShadowMap
renderer.shadowMap.autoUpdate=false
document.body.appendChild(renderer.domElement)
const scene=new Scene()
const camera=new OrthographicCamera(-2,2,2,-2,.1,40)
camera.position.set(0,.9,8)
const controls=new OrbitControls(camera,renderer.domElement)
controls.minZoom=.6
controls.maxZoom=2.75
controls.minPolarAngle=.52
controls.maxPolarAngle=2.52
controls.rotateSpeed=.6
controls.panSpeed=.6
const {head,smile}=makePortrait(),stand=presentationStand()
const swivel=new Group()
swivel.add(head,stand)
scene.add(swivel)
scene.add(new HemisphereLight('#fff6fa','#ffe1ce',1.97))
function lamp(x:number,y:number,z:number,tint:string,power:number,key=false) {
  const l=new DirectionalLight(tint,power)
  l.position.set(x,y,z)
  l.target.position.set(0,.66,0)
  if(key) {
    l.castShadow=true
    Object.assign(l.shadow.camera,{left:-2.85,right:2.85,top:2.85,bottom:-2.85,near:1,far:18})
    l.shadow.camera.updateProjectionMatrix()
    l.shadow.mapSize.set(2048,2048)
    l.shadow.radius=3
    l.shadow.bias=-.0006
    l.shadow.normalBias=.012
  }
  scene.add(l,l.target)
}
lamp(-3.6,5.2,5.7,'#fff2e3',1.12,true)
lamp(4,2.1,4,'#e9e1ff',.58)
lamp(3,4,-4,'#ffe6fa',3.2)
lamp(-3,.4,-3,'#ffce9d',2.37)
const modes=['hero','front','side','back','smile']
const btns=document.querySelectorAll<HTMLButtonElement>('[data-angle]')
let pose=shot||'hero'
const render=()=>renderer.render(scene,camera)
function display() {
  const w=innerWidth,h=innerHeight,ratio=w/h
  const i=Math.max(0,modes.indexOf(pose)),full=pose==='back'||pose==='side'
  const y=(full?.189:.942)-(shot?0:ratio<.83?.54:.065)
  const hh=full?4.86:3.29
  const height=Math.max(hh*(shot?1:h<530?1.23:1.14),(full?3.49:3.56)/ratio)
  camera.top=height*.5
  camera.bottom=-camera.top
  camera.right=camera.top*ratio
  camera.left=-camera.right
  camera.zoom=1
  camera.position.set(0,y+(full?.11:.041),9)
  controls.target.set(0,y,0)
  camera.updateProjectionMatrix()
  renderer.setSize(w,h,false)
  swivel.rotation.y=[-.571,0,-1.55,Math.PI,.36][i]
  swivel.position.x=i===0?-.085:i===4?.026:0
  head.rotation.z=i===4?.208:i===0?-.096:0
  head.rotation.x=i===0?-.078:0
  head.traverse(child=>{
    if(child instanceof Mesh && child.name.startsWith('Eye ')) {
      const map=child.material.map
      map.offset.set(i===0?.048:0,i===0?-.016:0)
    }
  })
  smile(i===4?1:0)
  stand.visible=!full
  renderer.shadowMap.needsUpdate=true
  controls.update()
  render()
  for(const b of btns)b.setAttribute('aria-pressed',String(b.dataset.angle===pose))
  document.body.dataset.pose=pose
}
for(const b of btns)b.onclick=()=>{pose=b.dataset.angle!;display()}
controls.addEventListener('change',render)
window.addEventListener('resize',display)
display()

async function download() {
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
  const model=head.clone()
  model.rotation.set(0,0,0)
  // A 160 cm character at three heads tall. The trailing hair is excluded from this measurement.
  const crown=new Box3().setFromObject(model,true).max.y
  model.scale.setScalar(1.6/(3*crown))
  model.traverse(m=>{if(m instanceof Mesh&&m.morphTargetInfluences)m.morphTargetInfluences[0]=0})
  const glb=await new GLTFExporter().parseAsync(model,{binary:true})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([glb as ArrayBuffer],{type:'model/gltf-binary'}))
  a.download='iLand-chibi-head.glb'
  a.click()
}
if(param.has('export'))void download()

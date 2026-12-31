import {
  Group, Mesh, OrthographicCamera,
  Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { shadePortrait, studio } from '../studio'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makePortrait } from './model'
import { standIn } from './stand'

const param=new URLSearchParams(location.search)
const shot=param.get('shot')
if(shot)document.body.classList.add('clean')
const renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.outputColorSpace=SRGBColorSpace
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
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
const {head,smile,scale}=makePortrait(),stand=standIn()
const swivel=new Group()
swivel.add(head,stand)
scene.add(swivel)
studio(scene)
shadePortrait(head,stand)
const modes=['hero','front','side','back','smile']
const btns=document.querySelectorAll<HTMLButtonElement>('[data-angle]')
let pose=shot||'hero'
const render=()=>renderer.render(scene,camera)
function display() {
  const w=innerWidth,h=innerHeight,ratio=w/h
  const i=Math.max(0,modes.indexOf(pose)),full=pose==='back'||pose==='side'
  const y=(full?.218:.864)-(shot?0:ratio<.83?.54:.065)
  const hh=full?4.52:3.215
  const height=Math.max(hh*(shot?1:h<530?1.23:1.14),(full?3.26:3.18)/ratio)
  camera.top=height*.5
  camera.bottom=-camera.top
  camera.right=camera.top*ratio
  camera.left=-camera.right
  camera.zoom=1
  camera.position.set(0,y+(full?.11:.041),9)
  controls.target.set(0,y,0)
  camera.updateProjectionMatrix()
  renderer.setSize(w,h,false)
  swivel.rotation.y=[-.532,0,-1.54,Math.PI,.313][i]
  swivel.position.x=i===0?.023:i===4?.019:0
  head.rotation.z=i===4?.14:i===0?.142:0
  head.rotation.x=i===0?.028:0
  head.traverse(child=>{
    if(child instanceof Mesh && child.name.startsWith('Eye ')) {
      const map=child.material.map
      map.offset.set(i===0?-.038:0,i===0?.005:0)
    }
  })
  smile(i===4?1:0)
  stand.visible=!full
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
  model.scale.setScalar(scale)
  model.traverse(m=>{if(m instanceof Mesh&&m.morphTargetInfluences)m.morphTargetInfluences[0]=0})
  const glb=await new GLTFExporter().parseAsync(model,{binary:true})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([glb as ArrayBuffer],{type:'model/gltf-binary'}))
  a.download='iLand-lilac-head.glb'
  a.click()
}
if(param.has('export'))void download()

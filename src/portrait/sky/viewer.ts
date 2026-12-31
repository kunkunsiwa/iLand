import {
  Group, Mesh, OrthographicCamera,
  Scene, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { shadePortrait, studio } from '../studio'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeBoy, heightMetres as hisHeight, headMetres as hisHead } from './model'
import { shirtStand } from './stand'
import { makePortrait, heightMetres as herHeight, headMetres as herHead } from '../lilac/model'
import { standIn } from '../lilac/stand'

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
const {head,frames,smile,scale}=makeBoy(),stand=shirtStand()
const second=new Group()
let girl:ReturnType<typeof makePortrait>|undefined
function showPair() {
  if(!girl) {
    girl=makePortrait()
    const herStand=standIn()
    shadePortrait(girl.head,herStand)
    second.add(girl.head,herStand)
    second.rotation.y=-.178
    girl.head.rotation.z=.155
    second.position.set(1.099,-.223,.784)
    scene.add(second)
  }
  // Both portraits use the same world scale. Place the chins from standing heights.
  const units=1/girl.scale
  swivel.scale.setScalar(scale*units)
  swivel.position.set(-1.089,second.position.y+((hisHeight-hisHead)-(herHeight-herHead))*units,0)
}
const swivel=new Group()
swivel.add(head,stand)
scene.add(swivel)
studio(scene)
shadePortrait(head,stand)
const modes=['hero','front','side','back','smile','pair','bare']
const toggle=document.querySelector<HTMLButtonElement>('.frames')!
let glassesOn=shot!=='bare'
toggle.onclick=()=>{
  frames.visible=glassesOn=!glassesOn
  toggle.setAttribute('aria-pressed',String(glassesOn))
  toggle.textContent=glassesOn?'摘下眼镜':'戴上眼镜'
  render()
}
const btns=document.querySelectorAll<HTMLButtonElement>('[data-angle]')
let pose=shot||'hero'
const render=()=>renderer.render(scene,camera)
function display() {
  const w=innerWidth,h=innerHeight,ratio=w/h
  const i=Math.max(0,modes.indexOf(pose)),pair=i===5
  const full=i===2||i===3
  const y=(pair?1.022:full?1.139:.959)-(shot?0:.062)
  const hh=pair?3.54:full?3.04:3.323
  const height=Math.max(hh*(shot?1:h<530?1.24:1.19),(pair?5.09:3.12)/ratio)
  camera.top=height*.5
  camera.bottom=-camera.top
  camera.right=camera.top*ratio
  camera.left=-camera.right
  camera.zoom=1
  camera.position.set(0,y+(full?.11:.041),9)
  controls.target.set(0,y,0)
  camera.updateProjectionMatrix()
  renderer.setSize(w,h,false)
  swivel.rotation.y=[.438,0,-Math.PI/2,Math.PI,-.281,.177,0][i]
  swivel.scale.setScalar(1)
  swivel.position.set(i===0?-.026:0,0,0)
  second.visible=pair
  if(pair)showPair()
  frames.visible=glassesOn
  head.rotation.z=pair?-.097:i===4?.04:i===0?-.061:0
  head.rotation.x=i===0?.014:0
  head.traverse(child=>{
    if(child instanceof Mesh && child.name.startsWith('Eye ')) {
      const map=child.material.map
      map.offset.set(i===0?.014:pair?.004:0,i===0?.004:0)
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
  a.download='iLand-sky-head.glb'
  a.click()
}
if(param.has('export'))void download()

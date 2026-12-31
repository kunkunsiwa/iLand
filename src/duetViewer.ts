import { Clock, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, WebGLRenderer, CanvasTexture } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createDuet, pose, type Gesture, type PairMode } from './portrait/duet'
import { studio } from './portrait/studio'
import { residentRig } from './portrait/residentRig'
import { rigChibi } from './portrait/rig'

const params=new URLSearchParams(location.search)
const shot=params.get('shot') as Gesture|null
const renderer=new WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,12)
camera.position.set(0,.78,4)
const controls=new OrbitControls(camera,renderer.domElement)
controls.target.set(0,.548,0)
controls.minZoom=.67
controls.maxZoom=3
controls.enablePan=false
controls.minPolarAngle=.55
controls.maxPolarAngle=1.92
controls.update()
document.body.append(renderer.domElement)
studio(scene)
async function start(){
  const pair=createDuet(await Promise.all([residentRig(false,rigChibi),residentRig(true,rigChibi)]))
  scene.add(pair.root)
  const pad=document.createElement('canvas')
  pad.width=pad.height=128
  const c=pad.getContext('2d')!,gradient=c.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#47395668')
  gradient.addColorStop(1,'#51436a00')
  c.fillStyle=gradient
  c.fillRect(0,0,128,128)
  const map=new CanvasTexture(pad)
  for(const a of pair.actors){
    const shadow=new Mesh(new PlaneGeometry(.56,.36),new MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    shadow.rotation.x=-Math.PI*.5
    shadow.position.set(a.root.position.x,-.001,.02)
    scene.add(shadow)
  }
  function resize(){
    renderer.setSize(innerWidth,innerHeight,false)
    const aspect=innerWidth/innerHeight
    const height=Math.max(shot?1.28:1.48,1.195/aspect,shot?0:1.17*innerHeight/Math.max(220,innerHeight-174))
    camera.top=height/2;camera.bottom=-camera.top
    camera.right=camera.top*aspect;camera.left=-camera.right
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize',resize)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const buttons=document.querySelectorAll<HTMLButtonElement>('button[data-mode]')
  for(const button of buttons)button.onclick=()=>pair.play(button.dataset.mode as PairMode,reduced.matches)
  document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{camera.zoom=1;camera.position.set(0,.78,4);controls.target.set(0,.548,0);controls.update();resize()}
  const clock=new Clock()
  function draw() {
    if(!shot)pair.update(clock.getDelta(),reduced.matches)
    renderer.render(scene,camera)
    if(document.body.dataset.action!==pair.mode){
      document.body.dataset.action=pair.mode
      for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.mode===pair.mode))
    }
  }
  if(shot){
    document.body.classList.add('clean')
    if(params.has('side'))pair.root.rotation.y=-.84
    const t=Number(params.get('t')||2.35)
    pose(pair.actors,pair.root,shot,t,t)
    draw()
    if(params.has('export'))void import('./portrait/duetExport').then(m=>m.exportDuet(pair))
  }else renderer.setAnimationLoop(draw)
  document.body.dataset.ready='true'
}
void start()

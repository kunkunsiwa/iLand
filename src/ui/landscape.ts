import { computed, onBeforeUnmount, ref } from 'vue'

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => void
}
type FullscreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void }
type LockableOrientation = ScreenOrientation & { lock?: (mode:'landscape') => Promise<void> }

export function useLandscape(){
  const doc=document as FullscreenDocument
  const root=doc.documentElement as FullscreenRoot
  const orientation=screen.orientation as LockableOrientation | undefined
  const portrait=matchMedia('(orientation: portrait)')
  const upright=ref(portrait.matches)
  const landscape=ref(false)
  const sideways=computed(()=>landscape.value&&upright.value)
  const native=()=> (doc.fullscreenElement??doc.webkitFullscreenElement)===root
  let requestedLock=false
  let entered=false

  function sizeChanged(){upright.value=portrait.matches}
  function reset(){
    landscape.value=false
    entered=false
    if(requestedLock){
      requestedLock=false
      try{orientation?.unlock()}catch{/* The browser may already have released it. */}
    }
  }
  function changed(){
    if(native())entered=true
    else if(entered)reset()
  }
  async function exitLandscape(){
    reset()
    if(!native())return
    try{
      if(doc.exitFullscreen)await doc.exitFullscreen()
      else doc.webkitExitFullscreen?.()
    }catch{changed()}
  }
  async function enterLandscape(){
    landscape.value=true
    // Request directly from the menu click while user activation is available.
    try{
      if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
      else root.webkitRequestFullscreen?.()
    }catch{/* Keep the page-sized landscape layout if fullscreen is denied. */}
    if(!landscape.value){
      if(native())await exitLandscape()
      return
    }
    entered=native()
    if(orientation?.lock&&(portrait.matches||navigator.maxTouchPoints>0)){
      requestedLock=true
      try{await orientation.lock('landscape')}catch{requestedLock=false}
    }
  }

  portrait.addEventListener('change',sizeChanged)
  doc.addEventListener('fullscreenchange',changed)
  doc.addEventListener('webkitfullscreenchange',changed)
  onBeforeUnmount(()=>{
    portrait.removeEventListener('change',sizeChanged)
    doc.removeEventListener('fullscreenchange',changed)
    doc.removeEventListener('webkitfullscreenchange',changed)
    if(landscape.value)void exitLandscape()
  })
  return {landscape,sideways,enterLandscape,exitLandscape}
}

// A CSS quarter turn changes the canvas axes but pointer coordinates still
// refer to the physical screen. OrbitControls also reads pageX/Y on document.
export function landscapePointer(event:PointerEvent){
  const canvas=event.target
  if(!(canvas instanceof HTMLCanvasElement)||!event.isTrusted)return
  const box=canvas.getBoundingClientRect()
  const mapped=new PointerEvent(event.type,{
    bubbles:true,cancelable:true,view:window,
    clientX:box.left+event.clientY-box.top,clientY:box.top+box.right-event.clientX,
    pointerId:event.pointerId,pointerType:event.pointerType,isPrimary:event.isPrimary,
    button:event.button,buttons:event.buttons,pressure:event.pressure,
    shiftKey:event.shiftKey,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey,
  })
  event.stopImmediatePropagation()
  if(!canvas.dispatchEvent(mapped))event.preventDefault()
}

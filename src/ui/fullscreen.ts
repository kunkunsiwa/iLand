import { computed, onBeforeUnmount, ref } from 'vue'

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => void
}
type FullscreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void }

export function useFullscreen(){
  const doc=document as FullscreenDocument
  const root=doc.documentElement as FullscreenRoot
  const native=()=> (doc.fullscreenElement??doc.webkitFullscreenElement)===root
  const mode=ref<'window'|'page'|'native'>(native()?'native':'window')
  const fullscreen=computed(()=>mode.value!=='window')
  let pending=false
  let disposed=false

  function changed(){
    if(native())mode.value='native'
    else if(mode.value==='native')mode.value='window'
  }
  async function exitFullscreen(){
    mode.value='window'
    if(!native())return
    try{
      if(doc.exitFullscreen)await doc.exitFullscreen()
      else doc.webkitExitFullscreen?.()
    }catch{changed()}
  }
  async function enterFullscreen(){
    if(pending||fullscreen.value)return
    pending=true
    // The device controls orientation. The scene's ResizeObserver adjusts
    // the camera and the canvas together, including during a rotation.
    try{
      if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
      else root.webkitRequestFullscreen?.()
    }catch{
      // Some mobile browsers only allow native fullscreen for video.
    }finally{
      pending=false
    }
    if(disposed){
      if(native())await exitFullscreen()
      return
    }
    mode.value=native()?'native':'page'
  }

  doc.addEventListener('fullscreenchange',changed)
  doc.addEventListener('webkitfullscreenchange',changed)
  onBeforeUnmount(()=>{
    disposed=true
    doc.removeEventListener('fullscreenchange',changed)
    doc.removeEventListener('webkitfullscreenchange',changed)
    if(native())void exitFullscreen()
  })
  return {fullscreen,pageOnly:computed(()=>mode.value==='page'),enterFullscreen,exitFullscreen}
}

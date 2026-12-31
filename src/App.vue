<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from './ui/IslandIcon.vue'
import IslandMenu from './ui/IslandMenu.vue'
import { useFullscreen } from './ui/fullscreen'
import { createIslandScene } from './scene/world'
import type { TimeOfDay } from './scene/sky'
import type { Routine as PairMode } from './scene/lifeRoutes'
import type { Interaction } from './scene/interactions'

const viewport=ref<HTMLDivElement>()
const {fullscreen,pageOnly,enterFullscreen,exitFullscreen}=useFullscreen()
const fullscreenLabel=computed(()=>fullscreen.value?'退出全屏':'全屏')
async function toggleFullscreen(){
  closePopup()
  releaseStick()
  if(fullscreen.value)await exitFullscreen()
  else{
    await enterFullscreen()
    if(pageOnly.value)notice('已铺满网页，浏览器可能保留地址栏')
  }
}
const ready=ref(false)
const failed=ref(false)
const mode=ref<TimeOfDay>('day')
const raining=ref(false)
function toggleRain(){
  raining.value=!raining.value
  world?.setRain(raining.value)
}
const orbiting=ref(false)
const islandView=ref<'overview'|'island'|'cottage'|'dinner'|'walk'|'swing'|'couple'>('overview')
const walking=computed(()=>islandView.value==='walk')
const atSwing=computed(()=>islandView.value==='swing')
const seated=ref(false)
const visiting=computed(()=>islandView.value==='island')
const arriving=ref(false)
const lifeCaption=ref('')
const withCouple=computed(()=>islandView.value==='couple'||visiting.value)
const followPeople=ref(false)
const pairMode=ref<PairMode|'error'>()
const popup=ref<'menu'|'activities'>()
const menuButton=ref<HTMLButtonElement>()
const activityButton=ref<HTMLButtonElement>()
const activityPanel=ref<HTMLDivElement>()
const clean=ref(false)
const showHint=ref(true)
const actions=[
  {id:'auto',label:'日常'},{id:'stroll',label:'散步'},{id:'feed',label:'喂鱼'},{id:'meal',label:'吃饭'},
  {id:'hold',label:'牵手'},{id:'pat',label:'摸头'},{id:'hug',label:'拥抱'},{id:'sofa',label:'靠肩'},
  {id:'swing',label:'秋千'},{id:'push',label:'推秋千'},{id:'stars',label:'看星星'},{id:'rest',label:'休息'},
] as const
const action=computed(()=>actions.find(a=>a.id===pairMode.value)??actions[0])
function activityLabel(a:typeof actions[number]){
  return a.id==='stars'&&(mode.value==='day'||mode.value==='sunset')?'树下观景':a.label
}
function closePopup(restoreFocus=false){
  const button=popup.value==='menu'?menuButton:activityButton
  popup.value=undefined
  if(restoreFocus)void nextTick(()=>button.value?.focus({preventScroll:true}))
}
function togglePopup(name:'menu'|'activities',event:MouseEvent){
  popup.value=popup.value===name?undefined:name
  if(popup.value==='activities'&&event.detail===0){
    void nextTick(()=>activityPanel.value?.querySelector('button')?.focus())
  }
}
function chooseAction(id:typeof actions[number]['id']){
  world?.gesture(id)
  closePopup(true)
}
function hideInterface(){
  closePopup()
  clean.value=true
  releaseStick()
}
function restoreInterface(){
  if(!clean.value)return false
  clean.value=false
  return true
}
function setFollow(enabled:boolean){
  closePopup()
  followPeople.value=enabled
  world?.setCoupleFollow(enabled)
  refreshOrbit()
}
function meet(){
  if(!world||!ready.value)return
  if(!pairMode.value){notice('两人正在来岛上的路上');return}
  if(pairMode.value==='error'){notice('暂时没能加载人物，请刷新重试');return}
  setFollow(false)
  seated.value=false
  message.value=''
  releaseStick()
  islandView.value='couple'
}
function toggleSeat(){
  seated.value=!seated.value
  if(seated.value)world?.sit()
  else world?.leaveSeat()
  message.value=''
}
const message=ref('')
const stick=ref({x:0,y:0})
let noticeTimer:number|undefined
function notice(text:string){
  window.clearTimeout(noticeTimer)
  message.value=text
  noticeTimer=window.setTimeout(()=>{message.value=''},2400)
}
function interact(kind:Interaction){
  if(!ready.value)return
  if(kind==='couple'){
    if(withCouple.value&&!arriving.value)world?.gesture('hold')
    else meet()
    return
  }
  if(kind==='gramophone'){void toggleSound('music');return}
  if(kind==='swing'){
    followPeople.value=false
    seated.value=false
    islandView.value='swing'
    refreshOrbit()
    closePopup()
    releaseStick()
  }
  notice(({swing:'再点一下秋千，轻轻推一把',rabbit:'小兔子注意到你了',pond:'撒下鱼食，等锦鲤游过来',bulbul:'红耳鹎',kingfisher:'普通翠鸟'})[kind])
}
function toggleWalk(){
  if(!world)return
  if(walking.value){resetCamera();return}
  closePopup()
  releaseStick()
  world.walk()
  seated.value=false
  islandView.value='walk'
  refreshOrbit()
  notice('轻点两人、秋千、小兔、小鸟或池塘')
}
function steer(e:PointerEvent){
  const pad=e.currentTarget as HTMLElement
  if(e.type==='pointerdown')pad.setPointerCapture(e.pointerId)
  if(!pad.hasPointerCapture(e.pointerId))return
  const box=pad.getBoundingClientRect()
  const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2
  const scale=Math.max(31,Math.hypot(x,y))
  stick.value={x:x/scale*31,y:y/scale*31}
  world?.camera.setStick(x/scale,-y/scale)
}
function releaseStick(){
  stick.value={x:0,y:0}
  world?.camera.setStick(0,0)
}
function escape(e:KeyboardEvent){
  if(e.key!=='Escape')return
  if(restoreInterface())return
  if(popup.value)closePopup(true)
  else if(fullscreen.value)void exitFullscreen()
  else if(islandView.value!=='overview'||orbiting.value)resetCamera()
}
let returnTime:TimeOfDay|undefined
const music=ref(true)
const ambient=ref(true)
const volume=ref(58)
const soundError=ref('')
const audioGestures=['pointerdown','pointerup','touchend','keydown','click'] as const
let world:ReturnType<typeof createIslandScene>|undefined

watch([visiting,popup,clean,message,orbiting],()=>{
  world?.guideVisibility(visiting.value,!!popup.value||clean.value||!!message.value||orbiting.value)
})
function welcome(moving:boolean,line:string){
  arriving.value=moving
  lifeCaption.value=line
}
onMounted(async()=>{
  if(!viewport.value) return
  window.addEventListener('keydown',escape)
  const arrival=document.getElementById('arrival')
  const report=(value:number)=>arrival?.style.setProperty('--loaded',String(Math.max(.035,value)))
  try {
    const scene=createIslandScene(viewport.value,report,value=>{orbiting.value=value},interact,m=>{pairMode.value=m},restoreInterface,welcome)
    world=scene
    await scene.ready
    if(world===scene){
      ready.value=true
      for(const event of audioGestures)window.addEventListener(event,resumeSound,{capture:true,passive:true})
      applySound(true)
    }
  } catch(error) {
    console.error(error)
    failed.value=true
    world?.dispose()
    world=undefined
  } finally {
    arrival?.classList.add('done')
    if(arrival)window.setTimeout(()=>arrival.remove(),500)
  }
})
onBeforeUnmount(()=>{
  window.removeEventListener('keydown',escape)
  for(const event of audioGestures)window.removeEventListener(event,resumeSound,true)
  window.clearTimeout(noticeTimer)
  world?.dispose()
  world=undefined
})

function setMode(value:TimeOfDay){
  returnTime=undefined
  mode.value=value
  world?.setTime(value)
}
function showDinner(){
  if(!world)return
  if(islandView.value==='dinner'){resetCamera();return}
  closePopup()
  message.value=''
  world.viewDinner()
  islandView.value='dinner'
  if(mode.value==='day'){
    setMode('twilight')
    returnTime='day'
  }
  refreshOrbit()
}
function refreshOrbit(){orbiting.value=world?.camera.orbiting??false}
function enterIsland(){
  if(!world||!ready.value)return
  message.value=''
  followPeople.value=false
  islandView.value='island'
  world.enterIsland()
  refreshOrbit()
}
function showCottage(){
  if(!world) return
  if(islandView.value==='cottage') resetCamera()
  else {
    world.viewCottage()
    islandView.value='cottage'
    refreshOrbit()
  }
}
function resetCamera(){
  closePopup()
  followPeople.value=false
  seated.value=false
  message.value=''
  releaseStick()
  if(returnTime)setMode(returnTime)
  world?.camera.reset()
  islandView.value='overview'
  refreshOrbit()
}
function toggleOrbit(){
  if(withCouple.value&&followPeople.value)setFollow(false)
  world?.camera.setOrbit(!orbiting.value)
  refreshOrbit()
}
function navigate(target:'walk'|'orbit'|'house'|'dinner'|'reset'){
  closePopup()
  if(target==='orbit'){toggleOrbit();return}
  if(target!=='dinner'&&returnTime)setMode(returnTime)
  followPeople.value=false
  seated.value=false
  releaseStick()
  message.value=''
  if(target==='walk')toggleWalk()
  else if(target==='house')showCottage()
  else if(target==='dinner')showDinner()
  else resetCamera()
}
function applySound(automatic=false){
  const scene=world
  if(!scene)return
  soundError.value=''
  scene.setMusicVisual(music.value)
  void scene.audio.setPlayback(music.value,ambient.value).catch(()=>{
    if(world===scene&&!automatic)soundError.value='声音暂时无法播放，请轻点画面重试。'
  })
}
function resumeSound(){
  if(world&&!world.audio.running&&(music.value||ambient.value))applySound()
}
function toggleSound(type:'music'|'ambient'){
  if(type==='music')music.value=!music.value
  else ambient.value=!ambient.value
  applySound()
}
function adjustVolume(value:number){
  volume.value=value
  world?.audio.setVolume(value/100)
}
</script>

<template>
  <div class="island-frame" :class="{'page-fullscreen':pageOnly}">
  <main class="island-app" :data-time="mode" :data-view="islandView">
    <div ref="viewport" class="viewport" aria-label="余生岛 3D 场景"
      @pointerdown="showHint=false" @wheel.passive="showHint=false"></div>
    <template v-if="!clean">
      <div v-if="islandView==='overview'" class="screen-wash" aria-hidden="true"></div>
      <div v-if="popup" class="dismiss" aria-hidden="true" @click="closePopup()"></div>
      <header class="topbar">
        <div v-if="islandView==='overview'" class="wordmark" aria-label="iLand 余生岛">
          <svg class="brand-icon" viewBox="0 0 38 38" fill="none" aria-hidden="true">
            <circle cx="19" cy="19" r="18" />
            <path d="M9 21.8c4.5 0 6-6.9 10.1-6.9 3.8 0 4 4.4 9.9 4.4M10.2 25.2h17.5M15.4 28.6h7.4" stroke-linecap="round" />
            <path d="M23.5 11.6h.02" stroke-width="3" stroke-linecap="round" />
          </svg>
          <span>iLand</span>
        </div>
        <button v-else class="pill back" type="button" @click="resetCamera">
          <Icon name="back"/>{{ walking?'退出漫游':'返回全景' }}
        </button>
        <div class="menu-host">
          <button ref="menuButton" class="pill menu-toggle" type="button" :disabled="!ready"
            :aria-expanded="popup==='menu'" aria-controls="island-menu" @click="togglePopup('menu',$event)">
            <Icon :name="popup==='menu'?'close':'menu'"/>菜单
          </button>
          <button class="pill fullscreen-toggle" type="button" :disabled="!ready"
            :title="fullscreenLabel" :aria-label="fullscreenLabel" :aria-pressed="fullscreen" @click="toggleFullscreen">
            <Icon :name="fullscreen?'shrink':'expand'"/>
          </button>
          <IslandMenu v-if="popup==='menu'" :time="mode" :rain="raining" :view="islandView" :orbit="orbiting"
            :music="music" :ambient="ambient" :volume="volume" :error="soundError"
            @rain="toggleRain" @time="setMode" @navigate="navigate" @volume="adjustVolume"
            @sound="toggleSound" @hide="hideInterface"/>
        </div>
      </header>

      <section v-if="islandView==='overview'" class="intro" :inert="popup==='menu'" aria-labelledby="island-title">
        <p class="eyebrow"><span></span>云上漫游</p>
        <h1 id="island-title">余生岛</h1>
        <p class="intro-copy">和喜欢的人，一起慢慢生活。</p>
        <div class="actions">
          <button class="pill primary" type="button" :disabled="!ready" @click="enterIsland">
            进入岛屿<Icon name="forward"/>
          </button>
        </div>
      </section>

      <Transition name="caption">
        <p v-if="visiting&&lifeCaption&&!message&&!popup" class="life-caption" :class="{approach:arriving}" role="status">
          {{ lifeCaption }}
        </p>
      </Transition>
      <div v-if="withCouple&&!arriving&&pairMode&&pairMode!=='error'" class="couple-tools" :inert="popup==='menu'">
        <div v-if="popup==='activities'" ref="activityPanel" class="panel activity-panel" id="activities" role="group" aria-label="选择双人活动">
          <button v-for="a in actions" :key="a.id" type="button" :aria-pressed="pairMode===a.id" @click="chooseAction(a.id)">
            <Icon :name="a.id"/>{{ activityLabel(a) }}
          </button>
        </div>
        <div class="duet-dock">
          <button ref="activityButton" class="activity-toggle" type="button" aria-controls="activities"
            :aria-expanded="popup==='activities'" @click="togglePopup('activities',$event)">
            <Icon :name="action.id==='auto'?'heart':action.id"/>
            {{ action.id==='auto'?'双人日常':activityLabel(action) }}
            <Icon class="chevron" name="chevron"/>
          </button>
          <span class="divider" aria-hidden="true"></span>
          <button class="follow-toggle" type="button" role="switch" :aria-checked="followPeople" @click="setFollow(!followPeople)">
            跟随人物<span class="switch-track" aria-hidden="true"/>
          </button>
        </div>
      </div>
      <button v-else-if="atSwing" :inert="!!popup" class="pill contextual" type="button" :aria-pressed="seated" @click="toggleSeat">
        <Icon name="swing"/>{{ seated?'离开秋千':'坐上秋千' }}
      </button>
      <p v-if="message&&!popup" class="scene-notice" role="status">{{ message }}</p>
      <div v-if="walking" class="walk-pad" aria-label="移动摇杆"
        @pointerdown="steer" @pointermove="steer" @pointerup="releaseStick"
        @pointercancel="releaseStick" @lostpointercapture="releaseStick">
        <span :style="{transform:'translate('+stick.x+'px,'+stick.y+'px)'}"></span>
      </div>
      <p v-if="showHint&&islandView==='overview'" class="gesture-hint">
        <Icon name="drag"/>
        <span class="desktop-hint">拖动旋转 · 滚轮缩放 · 右键平移</span>
        <span class="mobile-hint">单指旋转 · 双指缩放和平移</span>
      </p>
      <p v-if="walking||seated" class="walk-hint">
        <template v-if="seated">拖动环顾四周</template>
        <template v-else><span class="desktop-hint">WASD 或方向键移动 · 拖动看四周</span><span class="mobile-hint">摇杆移动 · 拖动看四周</span></template>
      </p>
    </template>
    <button v-else class="restore" type="button" @click="restoreInterface">恢复界面</button>
    <p v-if="failed" class="status" role="alert">无法打开 3D 场景。可以尝试开启浏览器的硬件加速后刷新。</p>
  </main>
  </div>
</template>

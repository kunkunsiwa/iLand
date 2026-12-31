import {
  ACESFilmicToneMapping, Group, Mesh, MeshStandardMaterial, PointLight, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import type { Residents } from './dailyLife'
import type { Routine } from './lifeRoutes'
import { createAtmosphere } from './atmosphere'
import { IslandAudio } from './audio'
import { loadBambooModel } from './bamboo'
import { setupCamera } from './camera'
import { createSongbirds } from './songbirds'
import { swingLimbName } from './ceibaWood'
import { createCliffs } from './cliffs'
import { groundSampler } from './ground'
import { createGardenDetails } from './gardenDetails'
import { widenSculptedTerrain } from './islandFootprint'
import { layout, sculptedIsland } from './layout'
import { islandGuide } from './islandGuide'
import { createLighting } from './lighting'
import { tuneIslandGrass } from './meadow'
import { mobileQuality } from './mobileQuality'
import { ModelRegistry } from './models'
import { createMotes, createPetals } from './particles'
import { createPollinators } from './pollinators'
import { cottageLights } from './cottageLights'
import { createFireflies } from './fireflies'
import { attachSeatRopes, factories } from './props'
import { createRabbitMotion } from './rabbitMotion'
import { createRain } from './rain'
import { disposeTree } from './resources'
import { createSky } from './sky'
import type { TimeOfDay } from './sky'
import { createWater } from './water'
import { listenForTaps, type Interaction } from './interactions'

export function createIslandScene(container:HTMLDivElement,onProgress:(progress:number)=>void,onOrbitChange:(enabled:boolean)=>void,onInteraction?:(kind:Interaction)=>void,onPair?:(mode:Routine|'error')=>void,consumeTap?:()=>boolean,
  onWelcome?:(arriving:boolean,line:string)=>void) {
  const renderer=new WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  // CPU rasterizers pay a high cost for multisampled HDR and depth resolves.
  const gl=renderer.getContext() as WebGL2RenderingContext
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!info&&/swiftshader|llvmpipe|software rasterizer|microsoft basic render/i.test(
    gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
  )
  renderer.outputColorSpace=SRGBColorSpace
  renderer.toneMapping=ACESFilmicToneMapping
  renderer.toneMappingExposure=1.0
  const scene=new Scene()
  const camera=setupCamera(renderer.domElement,onOrbitChange)
  const sky=createSky(scene)
  const lights=createLighting(scene,renderer)
  const atmosphere=createAtmosphere(renderer)
  const audio=new IslandAudio()
  const assetGroup=new Group()
  scene.add(assetGroup)
  const models=new ModelRegistry(assetGroup,factories)
  let disposed=false
  let readyToDraw=false
  let firstDraw:()=>void
  const firstFrame=new Promise<void>(resolve=>{firstDraw=resolve})
  const deferred=layout.filter(spec=>spec.kind==='decoration'||spec.kind==='swing')
  const tasks=layout.map(spec=>{
    const slot=models.create(spec)
    if(deferred.includes(spec))return slot.load(null)
    return slot.load(spec.asset,fraction=>{if(!disposed)onProgress(fraction*.78)})
  })

  const island=models.get('island')
  const rain=createRain(models.get('house').root)
  scene.add(rain.root)
  const rabbitSlot=models.get('rabbit')
  const gramophone=models.get('gramophone')
  const modelLots=['lotus-white','lotus-pink','lotus-pink-edge'].map(id=>models.get(id))
  const motes=createMotes()
  const fireflies=createFireflies()
  let stopTaps:(()=>void)|undefined
  let ground:ReturnType<typeof groundSampler>|undefined
  let couple:Residents|undefined
  let guide:ReturnType<typeof islandGuide>|undefined
  let quiet=false
  let daylight:TimeOfDay='day',drizzle=false
  let lastMode:Routine='auto'
  let pushSwing=false
  const swingCenter=new Vector3()
  let environment:ReturnType<typeof createWater>|undefined
  let garden:ReturnType<typeof createGardenDetails>|undefined
  let petals:ReturnType<typeof createPetals>|undefined
  let rabbit:ReturnType<typeof createRabbitMotion>|undefined
  let birds:ReturnType<typeof createSongbirds>|undefined
  let insects:ReturnType<typeof createPollinators>|undefined
  let swingMotion:ReturnType<typeof attachSeatRopes>
  let mobile=false
  const quality=mobileQuality()
  let detailTimer:number|undefined
  let evening:ReturnType<typeof cottageLights>|undefined
  const warmLights:PointLight[]=[]
  const glowingMaterials=new Set<MeshStandardMaterial>()
  const ready=Promise.all(tasks).then(()=>{
    if(disposed)return
    onProgress(.82)
    const sculpted=island.status==='asset'
    if(sculpted) {
      widenSculptedTerrain(island.root)
      tuneIslandGrass(island.root,rain.strength)
      for(const [id,position] of Object.entries(sculptedIsland.positions)) {
        models.get(id).root.position.fromArray(position)
      }
      models.get('garden').root.visible=false
      ground=groundSampler(island.root)
      garden=createGardenDetails(ground)
      assetGroup.add(garden.root,createCliffs(island.root,ground))
    }
    const house=models.get('house').root
    const cottage=evening=cottageLights(house)
    assetGroup.traverse(object=>{
      if(object instanceof PointLight&&typeof object.userData.warmPower==='number'){
        if(object.userData.cottageZone)cottage.add(object,object.userData.cottageZone)
        else warmLights.push(object)
      }
      if(object instanceof Mesh&&object.material instanceof MeshStandardMaterial){
        const m=object.material
        if(m.userData.cottageZone)cottage.pane(m,m.userData.cottageZone)
        else if(['lantern-glow','window-glow','interior-glow'].includes(m.name))glowingMaterials.add(m)
      }
    })
    const tree=models.get('sakura').root
    const limb=tree.getObjectByName(swingLimbName)
    if(models.get('sakura').status==='placeholder'&&limb instanceof Mesh){
      birds=createSongbirds(limb.material)
      limb.parent?.add(birds.root)
    }
    const swing=models.get('swing')
    birds?.bulbul.setPerches(house,swing.root,()=>swing.status==='asset')
    swingMotion=attachSeatRopes(swing.root,tree,!!swing.spec.asset)
    for(const lotus of modelLots) lotus.root.visible=sculpted
    const pond=sculpted?new Vector3(...sculptedIsland.pond):island.anchor('pond')
    const lip=sculpted?new Vector3(...sculptedIsland.waterfall):island.anchor('waterfall')
    environment=createWater(pond,lip,sculpted?island.root:undefined,ground)
    environment.surface.water.material.uniforms.rain=rain.strength
    environment.surface.water.material.uniforms.moonWorld.value=sky.moonPosition
    environment.surface.water.material.uniforms.moonlight=sky.night
    if(environment.lookout)birds?.setLookout(environment.lookout)
    environment.reflection.include(scene,[tree,models.get('house').root,swing.root,models.get('dinner').root])
    petals=createPetals(tree,island.root,environment.surface)
    petals?.setMobile(mobile)
    rabbit=createRabbitMotion(rabbitSlot,ground)
    if(rabbit.shadow)scene.add(rabbit.shadow)
    insects=createPollinators(garden?.blossoms??[])
    scene.add(environment.root,petals.root,insects.root)
    const feedingSpot=environment.feed?pond.clone():undefined
    if(sculpted)feedingSpot?.add(new Vector3(1.08,0,-.35))
    guide=islandGuide(feedingSpot,swing.root,rabbitSlot.root,(moving,line)=>onWelcome?.(moving,line))
    scene.add(guide.root)
    swingCenter.copy(swing.root.position)
    const targets:Parameters<typeof listenForTaps>[2]=[
      {kind:'swing',root:swing.root,center:.77},
      {kind:'rabbit',root:rabbitSlot.root,center:.51},
    ]
    if(environment.feed)targets.push({kind:'pond',root:environment.surface.water})
    if(birds)targets.push({kind:'bulbul',root:birds.bulbul.root,center:.32},
      {kind:'kingfisher',root:birds.kingfisher.root,center:.29})
    const blockers=[island.root,models.get('house').root,models.get('dinner').root,models.get('table').root]
    stopTaps=listenForTaps(canvas,camera.camera,targets,blockers,(kind,point)=>{
      guide?.touched(kind)
      if(kind==='swing'){
        camera.focusSwing(swingCenter)
        pushSwing=true
      }
      if(kind==='rabbit')rabbit?.greet(camera.camera.position)
      if(kind==='pond')environment?.feed?.(point)
      if(kind==='bulbul'||kind==='kingfisher'){
        birds?.[kind].fly()
        void audio.chirp(kind).catch(()=>{})
      }
      onInteraction?.(kind)
    },consumeTap,guide.pick)
    // The terrain is the only downloaded model needed for walking and the pond.
    // Keep the seat, its pivot and all tap targets live while the details arrive.
    // Start the phone requests while the GPU presents the island. The offline
    // build already has full-resolution GLBs in memory.
    const compact=mobile&&location.protocol!=='file:'
    const loadResidents=compact?Promise.resolve():firstFrame
    loadResidents.then(()=>{
      if(disposed)return
      const people=import('./couple').then(async({islandCouple})=>{
        if(disposed)return
        const pair=await islandCouple(garden?.walkingSurface??ground,()=>disposed,{
          house:models.get('house').root,table:models.get('dinner').root,swing:swing.root,
          blossoms:garden?.blossoms,
          seatLoaded:()=>swing.status==='asset',feed:environment?.feed,push:()=>{pushSwing=true},
        },compact)
        if(!pair)return
        if(disposed){disposeTree(pair.root);return}
        couple=pair
        fireflies.follow(pair.actors.map(a=>a.root),house)
        rain.shelter.value=pair.shelter
        scene.add(pair.root)
        for(const actor of pair.actors)targets.push({kind:'couple',root:actor.root,center:.68})
        onPair?.('auto')
      }).catch(error=>{
        if(!disposed){console.warn('人物暂时无法加载',error);onPair?.('error')}
      })
      let started=false
      function details(){
        if(disposed||started)return
        started=true
        island.loadDetails()
        if(sculpted)void loadBambooModel().then(source=>{
          if(!source)return
          if(disposed||!garden)disposeTree(source)
          else garden.replaceBamboo(source)
        })
        const queue=deferred.slice()
        async function loadNext(){
          while(!disposed&&queue.length){
            const spec=queue.shift()!
            const slot=models.get(spec.id)
            if(!spec.asset||!slot.root.visible)continue
            const status=await slot.load()
            if(disposed||status!=='asset')continue
            if(slot===gramophone)targets.push({kind:'gramophone',root:slot.root,center:.28})
            if(slot===swing)slot.root.traverse(node=>node.layers.enable(2))
          }
        }
        // Do not stall the remaining assets on a missing or slow character.
        const lanes=mobile?3:queue.length
        for(let i=0;i<lanes;i++)void loadNext()
      }
      if(!compact)details()
      else firstFrame.then(()=>{
        if(disposed)return
        detailTimer=window.setTimeout(details,6000)
        void people.then(()=>{window.clearTimeout(detailTimer);details()})
      })
    })
    onProgress(.92)
    readyToDraw=true
    return firstFrame
  })
  for(const lotus of modelLots) lotus.root.visible=false
  const canvas=renderer.domElement
  scene.add(motes.root,fireflies.root)
  renderer.domElement.setAttribute('aria-hidden','true')
  container.appendChild(renderer.domElement)

  function applyQuality(){
    const {clientWidth:w,clientHeight:h}=container
    const budget=software?Math.min(1,Math.sqrt(720000/Math.max(1,w*h))):mobile?quality.scale:1.65
    const ratio=Math.min(window.devicePixelRatio||1,budget)
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    petals?.setMobile(mobile,mobile?quality.tier:0)
    motes.setMobile(mobile,mobile?quality.tier:0)
  }
  function resize() {
    const {clientWidth:width,clientHeight:height}=container
    if(!width||!height) return
    mobile=width<740||(height<=540&&navigator.maxTouchPoints>0)
    const lightweight=mobile||software
    quality.reset()
    applyQuality()
    renderer.setSize(width,height,false)
    camera.resize(width,height)
    atmosphere.resize(lightweight)
    sky.setMobile(mobile)
    lights.setMobile(lightweight)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(container)
  resize()
  let last=0
  let time=0
  let drawn=false
  let pending:WebGLSync|null=null
  renderer.setAnimationLoop((now)=>{
    if(!readyToDraw||document.hidden){last=0;return}
    // Avoid running a 3D island at 90/120 Hz on high-refresh phones.
    if(mobile&&last&&now-last<15.6)return
    // Do not enqueue another expensive frame while a CPU rasterizer is still busy.
    if(pending){
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED) return
      gl.deleteSync(pending)
      pending=null
    }
    const elapsed=last?(now-last)/1000:0
    if(mobile&&couple&&quality.sample(elapsed))applyQuality()
    const tier=mobile?quality.tier:0
    const dt=Math.min(elapsed,.065)
    const fadeDelta=Math.min(elapsed,.25)
    last=now
    time+=dt
    const reduced=camera.reducedMotion
    swingMotion?.(time,reduced,lights.night,pushSwing,couple?.assistance)
    pushSwing=false
    const pixel=2/(canvas.height*camera.camera.projectionMatrix.elements[5])
    // Weather fades use wall time, even if software rendering skips frames.
    // Motion and reflection refreshes retain their own bounded time steps.
    rain.update(elapsed,reduced,mobile||software,lights.night,pixel,tier)
    const wet=rain.strength.value
    lights.update(elapsed,wet)
    evening?.update(elapsed,daylight,wet,reduced)
    sky.update(elapsed,reduced?time*.35:time,wet,camera.camera,reduced,renderer.getPixelRatio(),camera.arrivalTime)

    environment?.update(time,lights.water,reduced,dt)
    const overview=mobile&&camera.camera.position.lengthSq()>19*19
    garden?.update(reduced?time*.27:time,mobile||software,tier,overview)
    petals?.update(time,reduced)
    motes.update(reduced?time*.35:time,lights.night)
    if(couple){
      couple.conditions(daylight,drizzle)
      couple.update(elapsed,reduced)
      if(couple.mode!==lastMode){lastMode=couple.mode;onPair?.(lastMode)}
    }
    fireflies.update(reduced?time*.29:time,lights.night*(1-wet),mobile,dt,reduced)
    camera.update(dt,elapsed)
    rabbit?.update(dt,reduced,lights.night,couple?.actors,wet)
    birds?.update(time,lights.night,reduced,wet)
    insects?.update(reduced?time*.26:time,Math.max(lights.night,wet),mobile)
    models.update(dt,reduced?time*.35:time)
    guide?.update(Math.min(elapsed,.5),camera.arrivalTime,couple,daylight,drizzle,reduced,renderer.getPixelRatio(),quiet,camera.camera,camera.followsPeople)
    for(const light of warmLights) {
      const warmBase=Number(light.userData.warmBase??0)
      const daytime=warmBase>0?warmBase*.75:1.85
      const glow=lights.night+(1-lights.night)*wet*.45
      light.intensity=(warmBase+daytime*lights.daylight+light.userData.warmPower*glow)*(.97+.03*Math.sin(time*2.1+light.id))
    }
    for(const material of glowingMaterials) {
      const window=material.name==='window-glow'
      const interior=material.name==='interior-glow'
      const base=Number(material.userData.warmBase??(window?.18:.29))
      const nightGlow=interior?.40:window?1.34:1.80
      const sunlitGlow=window?1.55:interior?.55:2.15
      material.emissiveIntensity=base+lights.daylight*sunlitGlow+lights.night*nightGlow
    }
    audio.update()
    atmosphere.draw(scene,camera.camera,sky.sunPosition,lights.daylight*(1-wet))
    if(!drawn){
      drawn=true
      onProgress(1)
      firstDraw()
    }
    environment?.reflection.draw(renderer,scene,camera.camera,lights.water,fadeDelta,mobile||software,tier)
    if(software) pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  })
  return {
    camera,audio,models,ready,
    enterIsland(){
      guide?.begin()
      camera.enter(()=>couple,!!ground)
    },
    guideVisibility(visiting:boolean,hidden:boolean){
      quiet=hidden
      if(!visiting)guide?.end()
    },
    get rabbit(){return rabbit},
    sit(){camera.sit(models.get('swing').root);pushSwing=true},
    leaveSeat(){camera.focusSwing(swingCenter)},
    walk(){camera.walk(ground??groundSampler(island.root))},
    setCoupleFollow(enabled:boolean){
      camera.setCoupleFollow(enabled?couple?.view:undefined)
    },
    gesture(mode:Routine){
      if(!couple)return
      // A menu choice can follow a weather change before the next frame.
      // Apply the weather first so the newer manual action always wins.
      couple.conditions(daylight,drizzle)
      couple.play(mode,camera.reducedMotion)
      lastMode=mode
      onPair?.(mode)
    },
    viewCottage(){camera.focusCottage(models.get('house').root)},
    viewDinner(){camera.focusDinner(models.get('dinner').root)},
    setMusicVisual(playing:boolean){if(playing) gramophone.play('music');else gramophone.stop()},
    setRain(enabled:boolean){drizzle=enabled;rain.set(enabled);audio.setRain(enabled)},
    setTime(mode:TimeOfDay){daylight=mode;camera.setTime(mode);sky.setTime(mode);lights.setTime(mode);audio.setTime(mode)},
    dispose(){
      disposed=true
      window.clearTimeout(detailTimer)
      firstDraw()
      renderer.setAnimationLoop(null)
      if(pending) gl.deleteSync(pending)
      observer.disconnect()
      stopTaps?.()
      audio.dispose()
      camera.dispose()
      atmosphere.dispose()
      environment?.reflection.dispose()
      sky.dispose()
      lights.dispose()
      models.dispose()
      disposeTree(scene)
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

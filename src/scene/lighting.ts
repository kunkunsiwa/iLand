import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Scene, Vector3 } from 'three'
import type { WebGLRenderer } from 'three'
import type { TimeOfDay } from './sky'

const moods={
  day:{ sky:'#dceaff', ground:'#bdafce', key:'#ffe2b8', ambient:1.36, sunlight:3.95, water:1, moon:0, night:0, direction:[-10,12,1] },
  sunset:{ sky:'#ffe5da', ground:'#9e87ad', key:'#ffbb89', ambient:1.4, sunlight:2.25, water:.88, moon:.08, night:.18, direction:[-12,7,4] },
  twilight:{ sky:'#c4d0ff', ground:'#b283a6', key:'#ffd399', ambient:1.22, sunlight:2.6, water:.9, moon:1.24, night:.91, direction:[-13,5,7] },
  night:{ sky:'#a8c2ff', ground:'#7770a6', key:'#a9bafc', ambient:.96, sunlight:0, water:.61, moon:1.62, night:1, direction:[2,10,-8] },
} as const

export function createLighting(scene:Scene, renderer:WebGLRenderer) {
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=PCFShadowMap
  const day=moods.day
  const ambient=new HemisphereLight(day.sky,day.ground,day.ambient)
  const sun=new DirectionalLight(day.key,day.sunlight)
  sun.position.set(...day.direction)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:34})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00025
  sun.shadow.normalBias=.019
  sun.shadow.radius=2.45
  const moon=new DirectionalLight('#a7bbff',0)
  moon.position.set(8,9,-6)
  const rim=new DirectionalLight('#fff0df',1.24)
  const rimDay=rim.color.clone()
  rim.position.set(-3,5,-10)
  const bounce=new DirectionalLight('#c5b5d6',.55)
  bounce.position.set(2,-6,8)
  scene.add(ambient,sun,moon,bounce,rim)
  const targets={sky:new Color(day.sky),ground:new Color(day.ground),key:new Color(day.key),position:new Vector3(...day.direction)}
  let mood: (typeof moods)[TimeOfDay]=day
  let water=1,night=0,daylight=1

  return {
    get daylight(){return daylight},
    setMobile(mobile:boolean){
      const size=mobile?1024:2048
      if(sun.shadow.mapSize.x===size) return
      sun.shadow.mapSize.set(size,size)
      sun.shadow.radius=mobile?2.45:4.9
      sun.shadow.map?.dispose()
      sun.shadow.map=null
    },
    get water(){return water},
    get night(){return night},
    setTime(next:TimeOfDay) {
      mood=moods[next]
      targets.sky.set(mood.sky)
      targets.ground.set(mood.ground)
      targets.key.set(mood.key)
      targets.position.fromArray(mood.direction)
    },
    update(delta:number,rain=0) {
      const t=1-Math.exp(-delta*2.65)
      ambient.color.lerp(targets.sky,t)
      ambient.groundColor.lerp(targets.ground,t)
      sun.color.lerp(targets.key,t)
      sun.position.lerp(targets.position,t)
      ambient.intensity+=(mood.ambient*(1+.16*rain)-ambient.intensity)*t
      sun.intensity+=(mood.sunlight*(1-.74*rain)-sun.intensity)*t
      moon.intensity+=(mood.moon*(1-.43*rain)-moon.intensity)*t
      bounce.intensity+=((.55-night*.3)-bounce.intensity)*t
      daylight+=((mood===day?1:0)-daylight)*t
      const moonEdge=mood===moods.night?1:0
      rim.color.lerp(moonEdge?moon.color:rimDay,t)
      rim.intensity+=((daylight*1.24+moonEdge*.74)*(1-.68*rain)-rim.intensity)*t
      renderer.toneMappingExposure=1+daylight*.115*(1-rain)
      water+=(mood.water*(1-rain*.16)-water)*t
      night+=(mood.night-night)*t
    },
    dispose(){sun.shadow.dispose();moon.dispose();rim.dispose();sun.dispose();bounce.dispose()},
  }
}

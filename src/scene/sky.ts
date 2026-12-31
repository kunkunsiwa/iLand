import { BackSide, Color, FogExp2, Group, Mesh, Scene, ShaderMaterial, SphereGeometry } from 'three'
import type { PerspectiveCamera } from 'three'
import { createNightSky, nightShader } from './nightSky'
import { createClouds } from './clouds'
import { createCelestials } from './celestials'

export type TimeOfDay = 'day' | 'sunset' | 'twilight' | 'night'

export const skies = {
  day: { top:'#297ce3', horizon:'#cfebff', low:'#90bcf6', cloud:'#fff7f3', shadow:'#6899e7', fog:'#c8dfff' },
  sunset: { top:'#9a8ec7', horizon:'#ffcfac', low:'#cfaecb', cloud:'#ffe4c9', shadow:'#b294b5', fog:'#e9bfcb' },
  twilight: { top:'#172754', horizon:'#5d6599', low:'#53447b', cloud:'#e5c9eb', shadow:'#816b9f', fog:'#9488b5' },
  night: { top:'#101838', horizon:'#444681', low:'#182650', cloud:'#738cd6', shadow:'#14204b', fog:'#41437c' },
} as const

export function seeded(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function createSky(scene: Scene) {
  const day = skies.day
  const celestials=createCelestials()
  const portrait={value:0}
  const stars=createNightSky(seeded(9771),portrait,celestials.moonPosition)
  const uniforms = {
    ...stars.uniforms,
    rain:{value:0},
    top: { value:new Color(day.top) }, horizon: { value:new Color(day.horizon) }, low: { value:new Color(day.low) }, twilight:{value:0}, daylight:{value:1}, portrait, drift:{value:0},
  }
  const dome = new Mesh(new SphereGeometry(1, 32, 24), new ShaderMaterial({
    side:BackSide, depthTest:false, depthWrite:false, fog:false, uniforms, toneMapped:false,
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = position;
        // Follow the camera orientation and draw at the far plane, independent of its position.
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 vRay;
      uniform vec3 top, horizon, low;
      uniform float twilight, daylight, portrait, drift, rain;
      ${nightShader}

      float cloudHash(vec2 cell) {
        vec3 p=fract(cell.xyx*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float cloudNoise(vec2 p) {
        vec2 cell=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        return mix(mix(cloudHash(cell),cloudHash(cell+vec2(1.,0.)),t.x),
                   mix(cloudHash(cell+vec2(0.,1.)),cloudHash(cell+vec2(1.)),t.x),t.y);
      }
      float cloudDensity(vec2 p) {
        return cloudNoise(p)*.57
             + cloudNoise(p*2.12+4.3)*.27
             + cloudNoise(p*4.36+8.1)*.11
             + cloudNoise(p*9.1)*.05;
      }
      // The same apparent horizon is used on the dome and the moving cloud shelves.
      vec3 landscape(vec3 sky, vec3 ray) {
        float dip=clamp(cameraPosition.y*.019,-.05,.58);
        float h=ray.y/max(.03,length(ray.xz))+dip;
        vec2 bearing=normalize(ray.xz+vec2(.00001));
        vec3 blue=mix(horizon,top,smoothstep(-.052,.241,h));
        blue=mix(blue,horizon,portrait*.37*smoothstep(.09,.37,h));
        blue=mix(blue,low,smoothstep(.015,.23,-h));
        float sunward=max(0.,dot(bearing,vec2(-.923,-.385)));
        blue+=vec3(.062,.036,.014)*pow(sunward,12.)*exp(-abs(h-.13)*6.);
        vec3 color=mix(sky,blue,daylight);
        if(h>.015 && h<.7) {
          vec2 p=bearing*(2.3/(h+.06))+vec2(drift*.58,0.);
          float vapor=cloudDensity(p*vec2(.85,1.6)+cloudNoise(p*1.3)*.42);
          float streak=smoothstep(.605,.81,vapor)*smoothstep(.015,.11,h)*(1.-smoothstep(.27,.68,h));
          color=mix(color,mix(horizon,vec3(1.,.98,.96),daylight),streak*.48);
        }
        if(h<.07 && h>-.086) {
          for(int i=0;i<3;i++){
            float layer=float(i);
            vec2 p=bearing*(13.+layer*4.)+layer*23.;
            float ridge=.022-.016*layer+(cloudDensity(p)-.51)*.108
                       +(cloudNoise(p*12.)-.5)*.009+(cloudNoise(p*32.)-.5)*.004;
            float mask=(1.-smoothstep(ridge-.0015,ridge+.0015,h))*smoothstep(-.078,ridge+.002,h);
            vec3 tint=mix(top,horizon,.62-.17*layer);
            color=mix(color,tint,mask*(.45+.17*layer));
          }
        }
        if(h<-.025) {
          vec2 p=ray.xz/max(.08,-ray.y)*6.+drift;
          float density=cloudDensity(p);
          vec3 floorColor=mix(low,horizon,smoothstep(.22,.76,density));
          color=mix(color,floorColor,smoothstep(.025,.26,-h)*.78);
        }
        return color;
      }

      void main() {
        vec3 ray=normalize(vRay);
        // Retain the previous world-space palette when the camera is inside the original dome.
        const float referenceRadius=105.;
        float radiusOffset=dot(cameraPosition,cameraPosition)-referenceRadius*referenceRadius;
        float along=dot(cameraPosition,ray);
        vec3 dir=ray;
        if(radiusOffset<0.) {
          float distanceToDome=sqrt(along*along-radiusOffset)-along;
          dir=normalize(cameraPosition+ray*distanceToDome);
        }
        float height=dir.y;
        vec3 color = mix(horizon, top, smoothstep(-.42, .50, height));
        color = mix(color, low, smoothstep(.12, .8, -height));
        if(twilight>.001) {
          float west=dot(dir,vec3(-.79,0.,.61));
          float warm=smoothstep(-.15,.58,west);
          float horizonGlow=exp(-abs(height+.21)*5.);
          vec3 peach=mix(vec3(.62,.16,.25),vec3(1.,.59,.24),horizonGlow);
          peach=mix(peach,vec3(.39,.20,.42),smoothstep(-.14,.45,height));
          vec3 dusk=mix(vec3(.025,.060,.18),vec3(.30,.26,.47),smoothstep(-.04,.47,-height));
          vec3 twilightColor=mix(dusk,peach,warm);
          // High trails catch the last light above the moving lower banks.
          float bank=sin(dir.x*36.+dir.z*39.+sin(height*46.)*2.3)
                    *sin(height*54.+dir.z*11.+sin(dir.x*31.)*1.4);
          float streak=smoothstep(.33,.89,bank)*(1.-smoothstep(.09,.48,abs(height+.16)));
          vec3 cloudTint=mix(vec3(.33,.30,.54),vec3(1.,.59,.46),warm);
          twilightColor=mix(twilightColor,cloudTint,streak*.20);
          float sunDistance=1.-max(0.,dot(dir,normalize(vec3(-.93,-.14,-.34))));
          float glow=exp(-sunDistance*38.)*.71+exp(-sunDistance*9.)*.17;
          twilightColor=mix(twilightColor,vec3(1.,.66,.34),glow);
          color=mix(color,twilightColor,twilight);
        }
        color=landscape(color,ray);
        if(night>.001)color=nightColor(color,ray);
        if(rain>.001){
          vec2 bank=ray.xz/(.32+max(ray.y,0.))*2.9+vec2(drift*.9,0.);
          float billows=cloudDensity(bank+cloudNoise(bank*1.7)*.75);
          float horizonLight=1.-smoothstep(.02,.74,abs(ray.y+.11));
          vec3 overcast=mix(top,horizon,.13+.62*horizonLight);
          overcast*=.66+.58*billows;
          color=mix(color,overcast,rain*.82);
        }
        gl_FragColor = vec4(color,1.);

        #include <colorspace_fragment>
      }
    `,
  }))
  dome.frustumCulled = false
  dome.renderOrder = -100
  const root = new Group()
  root.name = 'sky-and-cloud-sea'
  root.add(dome)
  const fog = new FogExp2(day.fog, .0052)
  scene.fog = fog

  const random = seeded(239)
  const clouds=createClouds(random,day.cloud,day.shadow)
  root.add(clouds.root)

  root.add(stars.root)
  root.add(celestials.root)
  scene.add(root)

  let mode:TimeOfDay='day',night=0
  const target={top:new Color(),horizon:new Color(),low:new Color(),cloud:new Color(),shadow:new Color(),fog:new Color()}
  const rainPalette={
    top:new Color('#526887'),horizon:new Color('#b4cada'),low:new Color('#829eb6'),
    cloud:new Color('#c5d5e0'),shadow:new Color('#687e99'),fog:new Color('#9cb2c8'),
  }
  const wet={top:new Color(),horizon:new Color(),low:new Color(),cloud:new Color(),shadow:new Color(),fog:new Color()}
  function setTime(next:TimeOfDay) {
    mode=next
    for(const key of ['top','horizon','low','cloud','shadow','fog'] as const) target[key].set(skies[mode][key])
  }
  setTime('day')
  return {
    update(dt:number,time:number,rain:number,view:PerspectiveCamera,reduced:boolean,pixelRatio:number,arrival=0) {
      const ease=1-Math.exp(-dt*2.2)
      const brightness=mode==='day'?1:mode==='sunset'?.74:mode==='twilight'?.29:.19
      for(const key of ['top','horizon','low','cloud','shadow','fog'] as const){
        wet[key].copy(rainPalette[key]).multiplyScalar(brightness).lerp(target[key],1-rain*(mode==='sunset'?.61:.84))
      }
      for(const key of ['top','horizon','low'] as const) uniforms[key].value.lerp(wet[key],ease)
      uniforms.rain.value=rain
      uniforms.daylight.value+=((mode==='day'?1:0)-uniforms.daylight.value)*ease
      uniforms.drift.value=time*.012
      night+=((mode==='night'?1:0)-night)*ease
      const clearNight=night*(1-rain)*(1-rain)
      clouds.setColors(wet.cloud,wet.shadow,fog.color,ease,uniforms.twilight.value*(1-rain*.84),uniforms.daylight.value*(1-rain),clearNight)
      fog.color.lerp(wet.fog,ease)
      fog.density=.0052+rain*.008
      const isTwilight=mode==='twilight'
      uniforms.twilight.value+=((isTwilight?1:0)-uniforms.twilight.value)*ease
      celestials.update(mode,ease,time,rain)
      stars.update(time,clearNight,uniforms.twilight.value*(1-rain),pixelRatio)
      stars.meteor.update(dt,clearNight,view,!!portrait.value,reduced)
      clouds.update(time,arrival)
    },
    setTime,sunPosition:celestials.sunPosition,moonPosition:celestials.moonPosition,night:uniforms.night,
    dispose(){clouds.dispose();stars.dispose()},
    setMobile(mobile:boolean){
      uniforms.portrait.value=mobile?1:0
      celestials.setMobile(mobile)
      clouds.setMobile(mobile)
    },
  }
}

import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { TimeOfDay } from './sky'

// Camera-facing quads preserve a circular silhouette through orbit and zoom.
const billboardVertex=`
  varying vec2 vUv;
  void main() {
    vUv=uv;
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    vec2 scale=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    center.xy+=position.xy*scale;
    gl_Position=projectionMatrix*center;
  }
`

const noise=`
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p) {
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p) {
    return noise(p)*.53+noise(p*2.03+3.4)*.27+noise(p*4.11+7.1)*.13+noise(p*8.19)*.07;
  }
`

export function createCelestials() {
  const root=new Group()
  root.name='sun-and-moon'
  const geometry=new PlaneGeometry(1,1)
  const sunUniforms={
    visibility:{value:1},clock:{value:0},daylight:{value:1},
    centerColor:{value:new Color('#fff6d7')},edgeColor:{value:new Color('#ffca79')},haloColor:{value:new Color('#ffc485')},
  }
  const sun=new Mesh(geometry,new ShaderMaterial({
    uniforms:sunUniforms,vertexShader:billboardVertex,
    transparent:true,depthWrite:false,fog:false,toneMapped:false,
    fragmentShader: `
      varying vec2 vUv;
      uniform float visibility,clock,daylight;
      uniform vec3 centerColor,edgeColor,haloColor;
      ${noise}
      void main() {
        vec2 p=(vUv-.5)*2.;
        float d=length(p),r=mix(.275,.148,daylight);
        float aa=max(fwidth(d),.001);
        float body=1.-smoothstep(r-aa,r+aa,d);
        float angle=atan(p.y,p.x+.00001);
        float plume=1.+.10*sin(angle*7.+clock*.035)+.06*sin(angle*13.-clock*.025);
        float halo=exp(-max(0.,d-r)*8./plume)*.31*(1.-smoothstep(.65,1.,d));
        float edge=(d-r-.017)/.024;
        float corona=exp(-edge*edge)*.16;
        float limb=smoothstep(.08,r,d);
        float grain=fbm(p*37.+vec2(clock*.009,0.))-.5;
        vec3 surface=mix(centerColor,edgeColor,limb*.62)+grain*.025;
        float rays=pow(.5+.5*cos(angle*8.+.45+.12*sin(angle*3.)),17.);
        float spokes=rays*exp(-max(0.,d-r)*3.7)*(1.-smoothstep(.60,1.,d));
        float bloom=exp(-max(0.,d-r)*4.2)*(1.-smoothstep(.52,1.,d));
        vec3 color=mix(haloColor,mix(surface,vec3(1.,.985,.91),daylight*.82),body);
        float alpha=max(body,halo+corona+daylight*(spokes*.40+bloom*.19))*visibility;
        // A white core, golden inner corona and a much wider rose-tinted aureole.
        float fade=1.-smoothstep(.66,1.,d);
        float u=max(0.,d-r);
        float shafts=pow(.5+.5*cos(angle*11.+.9*sin(angle*3.)+clock*.013),9.);
        float fine=pow(.5+.5*cos(angle*23.+sin(9.*angle)),16.);
        float glow=exp(-u*4.1)*(.57+.34*shafts+.14*fine)+exp(-u*18.)*.45;
        vec3 haze=mix(vec3(1.,.70,.36),vec3(1.,.72,.71),smoothstep(.12,.63,d));
        haze=mix(haze,vec3(1.,.93,.74),exp(-u*12.)*.78+shafts*.21);
        color=mix(color,mix(haze,vec3(1.,.995,.953),body),daylight);
        alpha=mix(alpha,max(body,min(1.,glow*fade))*visibility,daylight);
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `,
  }))
  const daySun=new Vector3(-57,5,-13)
  const mobileDaySun=new Vector3(-21,23,-46)
  sun.scale.set(28,28,1)
  sun.position.copy(daySun)
  sun.frustumCulled=false

  const moonUniforms={
    visibility:{value:0},
    ivory:{value:new Color('#fff4dc')},shadow:{value:new Color('#7487a3')},haloColor:{value:new Color('#c6dcff')},
  }
  const moon=new Mesh(geometry,new ShaderMaterial({
    uniforms:moonUniforms,vertexShader:billboardVertex,
    transparent:true,depthWrite:false,fog:false,toneMapped:false,
    fragmentShader: `
      varying vec2 vUv;
      uniform float visibility;
      uniform vec3 ivory,shadow,haloColor;
      ${noise}
      float crater(vec2 p,vec2 center,float radius) {
        vec2 q=(p-center)/radius;
        float d=length(q);
        float bowl=-exp(-d*d*2.8)*.075;
        float rim=(d-.88)/.17;
        float lip=exp(-rim*rim)*.052;
        return bowl+lip*(.5+.5*dot(normalize(q+vec2(.001)),normalize(vec2(-.6,.8))));
      }
      void main() {
        vec2 p=(vUv-.5)*2.;
        float d=length(p),r=.30;
        float aa=max(fwidth(d),.001);
        float body=1.-smoothstep(r-aa,r+aa,d);
        vec2 q=p/r;
        vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
        float light=smoothstep(-.15,.92,dot(n,normalize(vec3(-.48,.28,.84))));
        float maria=smoothstep(.34,.64,fbm(q*3.1+vec2(5.3,1.7)));
        float relief=crater(q,vec2(-.45,.26),.21)+crater(q,vec2(.34,-.42),.18)
                    +crater(q,vec2(.24,.47),.15)+crater(q,vec2(-.17,-.23),.12)
                    +crater(q,vec2(-.52,-.42),.11)+crater(q,vec2(.57,.12),.14)
                    +crater(q,vec2(-.06,.62),.09)+crater(q,vec2(.08,.14),.08)
                    +crater(q,vec2(.02,-.63),.1)+crater(q,vec2(-.68,-.04),.08);
        float grain=(fbm(q*36.)-.5)*.025;
        vec3 surface=mix(shadow,ivory,.25+.75*light);
        surface*=1.-maria*.14;
        surface+=relief+grain;
        float halo=exp(-max(0.,d-r)*6.)*.36*(1.-smoothstep(.7,1.,d));
        surface=mix(surface,ivory,.14)+vec3(.10,.088,.058)*smoothstep(.68,1.,length(q));
        vec3 color=mix(haloColor,surface,body);
        gl_FragColor=vec4(color,max(body,halo)*visibility);
        #include <colorspace_fragment>
      }
    `,
  }))
  moon.position.set(-38,1,-49)
  moon.scale.set(12.4,12.4,1)
  moon.frustumCulled=false
  moon.visible=false
  root.add(sun,moon)
  const targetEdge=new Color(),targetCenter=new Color()
  const sunTarget=new Vector3(), moonTarget=new Vector3()
  let mobile=false
  return {
    root,sunPosition:sun.position,moonPosition:moon.position,
    setMobile(next:boolean) {
      if(next===mobile) return
      mobile=next
      if(sunUniforms.daylight.value>.999) {
        sun.position.copy(mobile?mobileDaySun:daySun)
        sun.scale.setScalar(mobile?21:28)
      }
    },
    update(mode:TimeOfDay,ease:number,time:number,rain=0) {
      const night=mode==='night'?1:0
      const twilight=mode==='twilight'
      const day=mode==='day'
      const warm=twilight||mode==='sunset'
      sunUniforms.daylight.value+=((day?1:0)-sunUniforms.daylight.value)*ease
      sunUniforms.visibility.value+=((1-night)*(1-rain)-sunUniforms.visibility.value)*ease
      moonUniforms.visibility.value+=((twilight?1:night)*(1-rain)-moonUniforms.visibility.value)*ease
      sunUniforms.clock.value=time
      targetCenter.set(warm?'#fff0c8':'#fff8de')
      targetEdge.set(warm?'#ffb76f':'#ffda96')
      sunUniforms.centerColor.value.lerp(targetCenter,ease)
      sunUniforms.edgeColor.value.lerp(targetEdge,ease)
      const sunHeight=mobile?(mode==='sunset'?6:9):(mode==='sunset'?-1.5:1.5)
      if(twilight) {
        sunTarget.set(mobile?-37:-43.5,mobile?-5:-7.3,mobile?-22:-21.3)
        moonTarget.set(mobile?-25:-10.6,mobile?16.8:3.1,mobile?-53:-41.1)
      } else {
        if(day) sunTarget.copy(mobile?mobileDaySun:daySun)
        else if(mode==='sunset'&&!mobile) sunTarget.set(-47,-4.8,-23)
        else sunTarget.set(mobile?-22:-30,sunHeight,-47)
        moonTarget.set(mobile?-23:-20.8,mobile?23.5:5.5,mobile?-53:-56.8)
      }
      sun.position.lerp(sunTarget,ease)
      moon.position.lerp(moonTarget,ease)
      sun.scale.setScalar(sun.scale.x+((twilight?13:day?(mobile?21:28):18)-sun.scale.x)*ease)
      moon.scale.setScalar(moon.scale.x+((twilight?17.5:mobile?22.5:18.5)-moon.scale.x)*ease)
      sun.visible=sunUniforms.visibility.value>.001
      moon.visible=moonUniforms.visibility.value>.001
    },
  }
}

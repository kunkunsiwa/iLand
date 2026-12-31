import {
  DepthTexture, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import type { PerspectiveCamera, WebGLRenderer } from 'three'

// Single HDR scene render. Quarter-resolution light scatter reuses its color and
// depth, so no second traversal of the garden or additional shadow map is needed.
export function createAtmosphere(renderer:WebGLRenderer) {
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const frame=new WebGLRenderTarget(1,1,{
    type:HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new DepthTexture(1,1),
  })
  const quarter=()=>new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false})
  const bright=quarter(),soft=quarter()
  const camera=new OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader=`
    varying vec2 vUv;
    void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
  `
  const shared={
    picture:{value:frame.texture},zMap:{value:frame.depthTexture},
    pixel:{value:new Vector2()},sunScreen:{value:new Vector3()},day:{value:1},
    planes:{value:new Vector2()},projection:{value:1},
  }
  function pass(fragmentShader:string,extra:Record<string,{value:unknown}>={}) {
    return new ShaderMaterial({
      uniforms:{...shared,...extra},vertexShader,depthTest:false,depthWrite:false,
      fragmentShader:`
        varying vec2 vUv;
        uniform vec2 pixel,planes;
        uniform vec3 sunScreen;
        uniform float day,projection;
        uniform sampler2D picture,zMap;
      `+fragmentShader,
    })
  }
  const extract=pass(`
    vec3 peak(vec2 uv){
      vec3 c=texture2D(picture,uv).rgb;
      float l=max(c.r,max(c.g,c.b));
      return min(c,vec3(6.))*smoothstep(1.05,2.4,l);
    }
    void main(){
      vec3 glow=peak(vUv+pixel)+peak(vUv-pixel)+peak(vUv+pixel*vec2(-1.,1.))+peak(vUv+pixel*vec2(1.,-1.));
      // Approximate sun shafts by integrating unobstructed sky towards the sun.
      vec2 delta=sunScreen.xy-vUv;
      float distanceToSun=length(delta*vec2(pixel.y/pixel.x,1.));
      float light=day*sunScreen.z*exp(-distanceToSun*2.9);
      float visibility=0.;
      if(light>.008) {
        for(int i=0;i<12;i++){
          float depth=texture2D(zMap,vUv+delta*(float(i)+.5)/12.).r;
          visibility+=step(.999998,depth)/12.;
        }
      }
      gl_FragColor=vec4(glow*.25,visibility*light);
    }
  `)
  const blur=pass(`
    uniform sampler2D source;
    void main(){
      vec4 sum=vec4(0.);
      float weight=0.;
      for(int i=-5;i<=5;i++){
        float t=float(i),w=exp(-t*t*.123);
        sum+=texture2D(source,vUv+vec2(pixel.x*t*5.4,0.))*w;
        weight+=w;
      }
      gl_FragColor=sum/weight;
    }
  `,{source:{value:bright.texture}})
  const composite=pass(`
    uniform sampler2D haze;
    float viewZ(vec2 uv){
      float depth=texture2D(zMap,uv).r;
      return planes.x*planes.y/(planes.y-depth*(planes.y-planes.x));
    }
    float horizon(vec2 delta,float z,float radius){
      float gap=z-viewZ(vUv+delta);
      return clamp((gap-.012)/radius,-1.,1.)*(1.-smoothstep(.22,.82,abs(gap)));
    }
    float contact(float z){
      float sum=0.;
      vec2 axis=vec2(1.,0.);
      for(int i=0;i<6;i++){
        float radius=.065+.034*float(i);
        vec2 delta=axis*pixel*clamp(radius*projection/z,1.,16.);
        sum+=max(0.,horizon(delta,z,radius)+horizon(-delta,z,radius));
        axis=mat2(.362,.932,-.932,.362)*axis;
      }
      return 1.-min(.35,sum*.072);
    }
    void main(){
      vec3 base=texture2D(picture,vUv).rgb;
      vec4 light=vec4(0.);
      float weight=0.;
      for(int i=-5;i<=5;i++){
        float t=float(i),w=exp(-t*t*.123);
        light+=texture2D(haze,vUv+vec2(0.,pixel.y*t*5.4))*w;
        weight+=w;
      }
      light/=weight;
      float z=viewZ(vUv);
      if(z<planes.y*.95) {
        base*=contact(z);
        base+=light.rgb*.25;
        #ifdef TONE_MAPPING
          base=toneMapping(base);
        #endif
      }
      base+=light.rgb*vec3(.087,.064,.045);
      base+=vec3(.17,.094,.041)*light.a;
      gl_FragColor=vec4(base,1.);
      #include <colorspace_fragment>
    }
  `,{haze:{value:soft.texture}})
  const quad=new Mesh(new PlaneGeometry(2,2),extract)
  quad.frustumCulled=false
  const size=new Vector2()
  let enabled=false
  return {
    resize(mobile:boolean) {
      renderer.getDrawingBufferSize(size)
      enabled=supported&&!mobile&&size.x*size.y<=3600000
      const w=enabled?size.x:1,h=enabled?size.y:1
      frame.setSize(w,h)
      for(const target of [bright,soft])target.setSize(Math.ceil(w/4),Math.ceil(h/4))
      shared.pixel.value.set(1/w,1/h)
    },
    draw(scene:Scene,view:PerspectiveCamera,sun:Vector3,daylight:number) {
      if(!enabled){renderer.render(scene,view);return}
      renderer.setRenderTarget(frame)
      renderer.render(scene,view)
      shared.day.value=daylight
      shared.planes.value.set(view.near,view.far)
      shared.projection.value=frame.height*.5*view.projectionMatrix.elements[5]
      const p=shared.sunScreen.value.copy(sun).project(view)
      const visible=p.z<1&&p.z>0?Math.max(0,Math.min(1,(1.18-Math.max(Math.abs(p.x),Math.abs(p.y)))*6)):0
      p.set(p.x*.5+.5,p.y*.5+.5,visible)
      quad.material=extract
      renderer.setRenderTarget(bright)
      renderer.render(quad,camera)
      quad.material=blur
      renderer.setRenderTarget(soft)
      renderer.render(quad,camera)
      quad.material=composite
      renderer.setRenderTarget(null)
      renderer.render(quad,camera)
    },
    dispose(){
      for(const resource of [frame,bright,soft,extract,blur,composite,quad.geometry])resource.dispose()
    },
  }
}

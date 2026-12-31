import {
  BufferGeometry, DataTexture, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter,
  Points, RedFormat, RepeatWrapping, ShaderMaterial, Vector3,
} from 'three'
import { createMeteor } from './meteor'

// Both the star belt and its dust lanes use the same tilted sky coordinates.
// The elevation offset follows the moving horizon used by the cloud shelves.
export const nightShader=/* glsl */`
  uniform float night;
  uniform vec3 moonWorld;
  uniform sampler2D skyNoise;

  float dust(vec2 uv) {return texture2D(skyNoise,uv).r;}
  vec3 nightColor(vec3 base,vec3 ray){
    float dip=clamp(cameraPosition.y*.019,-.05,.58);
    vec2 heading=normalize(ray.xz+vec2(.000001));
    float h=ray.y/max(.01,length(ray.xz))+dip;
    float side=dot(heading,vec2(.802,-.598));
    float forward=dot(heading,vec2(-.598,-.802));
    float height=max(0.,h);
    float up=smoothstep(.01,.30+portrait*.13,height);
    vec3 midnight=mix(vec3(.033,.066,.226),vec3(.003,.008,.047),up);
    float rim=exp(-abs(h-.026)*16.);
    midnight+=vec3(.168,.049,.114)*rim;
    vec3 color=mix(base,midnight,smoothstep(-.05,.075,h));
    if(h>.01){
      float axis=mix(.314,.50,portrait)*forward+.55*side;
      float lat=(h-axis)/sqrt(1.+h*h);
      float skyMask=smoothstep(.008,.118,h);
      if(abs(lat)<.41){
        // Project the unit direction without a longitude seam. Rotated octaves
        // break up the dust into knots, with a darker split through the centre.
        vec2 p=vec2(side-.29*forward,lat)*vec2(.027,.042);
        mat2 turn=mat2(.80,.60,-.60,.80);
        float twist=dust(p+.41)-.5;
        vec2 q=turn*p+vec2(twist,dust(p+.71)-.5)*.003;
        float clouds=dust(q*2.1+.82)*.43+dust(turn*q*4.6+.26)*.29
                    +dust(q*10.8+.37)*.17+dust(turn*q*22.+.56)*.11;
        float fibers=dust(q*17.+.82)*.42+dust(turn*q*41.+.15)*.32+dust(q*90.+.23)*.26;
        float warp=lat+.040*twist+.024*sin(side*5.)+.027*(clouds-.5);
        float halo=exp(-40.*warp*warp);
        float mainBelt=exp(-215.*warp*warp);
        float light=clamp(.49+1.43*(clouds-.5)+.88*(fibers-.5),0.,1.);
        float lane=warp+.012-.036*(clouds-.5)+.009*sin(16.*side);
        float rift=1.-.81*exp(-2100.*lane*lane)*smoothstep(.16,.62,clouds);
        vec3 gas=mix(vec3(.008,.085,.31),vec3(.19,.042,.35),
                     smoothstep(-.41,.32,twist*.41+.26*sin(10.*side)+lat*2.));
        vec3 heart=mix(vec3(.13,.35,.62),vec3(.68,.34,.56),smoothstep(.38,.74,clouds));
        vec3 band=gas*halo*(.17+light*.53)+heart*mainBelt*light*light*.76;
        color+=band*rift*skyMask*(1.-smoothstep(.24,.408,abs(lat)));
      }
      vec3 moonDir=normalize(moonWorld-cameraPosition);
      float d=length(ray-moonDir);
      color+=vec3(.077,.152,.32)*exp(-d*9.2)*skyMask;
    }
    return mix(base,color,night);
  }
`

export function createNightSky(random:()=>number,portrait:{value:number},moonWorld:Vector3){
  const root=new Group()
  root.name='night-sky'
  const noise=new Uint8Array(256*256)
  for(let i=0;i<noise.length;i++)noise[i]=Math.floor(random()*256)
  const texture=new DataTexture(noise,256,256,RedFormat)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.minFilter=LinearMipmapLinearFilter
  texture.magFilter=LinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  const night={value:0},twilight={value:0},clock={value:0},pixels={value:1}
  const positions:number[]=[],properties:number[]=[]
  for(let i=0;i<14500;i++){
    const belt=i>=7200
    const angle=random()*Math.PI*2
    const height=belt?(random()+random()+random()-1.5)*.145:Math.tan(random()*1.535)
    positions.push(Math.sin(angle),height,Math.cos(angle))
    properties.push(random()*6.283,random(),random(),Number(belt))
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('star',new Float32BufferAttribute(properties,4))
  const stars=new Points(geometry,new ShaderMaterial({
    uniforms:{night,twilight,clock,portrait,pixels},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:/* glsl */`
      attribute vec4 star;
      uniform float night,twilight,clock,portrait,pixels;
      varying vec4 vLight;
      varying float vFlare;
      void main(){
        float side=dot(position.xz,vec2(.802,-.598));
        float ahead=dot(position.xz,vec2(-.598,-.802));
        float h=position.y+star.w*(mix(.314,.50,portrait)*ahead+.55*side);
        vec3 ray=vec3(position.x,h-clamp(cameraPosition.y*.019,-.05,.58),position.z);
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*normalize(ray),1.);
        gl_Position=vec4(clip.xy,clip.w*.99997,clip.w);
        float sparkle=.84+.16*sin(star.x+clock*(.72+1.12*star.z));
        float power=pow(star.y,5.)*(1.-star.w*.78);
        float east=dot(position.xz,vec2(.79,-.61));
        float gain=night+twilight*smoothstep(-.45,.47,east)*.48;
        vFlare=smoothstep(.74,.99,power);
        gl_PointSize=(2.14+power*3.8+vFlare*10.6-star.w*.31)*pixels;
        vec3 tint=mix(vec3(.57,.81,1.),vec3(1.,.89,.69),smoothstep(.32,.91,star.z));
        vLight=vec4(tint,gain*smoothstep(.035,.144,h)*sparkle*(.48+.58*star.y)*(1.-star.w*.28));
      }`,
    fragmentShader:/* glsl */`
      varying vec4 vLight;
      varying float vFlare;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float d=length(p);
        float core=1.-smoothstep(.12,mix(1.,.32,vFlare),d);
        float crossRay=exp(-min(p.x,p.y)*15.)*(1.-smoothstep(.08,.94,d));
        float glow=core+vFlare*(.91*crossRay+.48*exp(-d*3.8));
        gl_FragColor=vec4(vLight.rgb,min(1.,glow*vLight.a));
        #include <colorspace_fragment>
      }`,
  }))
  stars.name='starlight'
  stars.frustumCulled=false
  stars.renderOrder=-95
  const meteor=createMeteor()
  root.add(stars,meteor.mesh)
  root.visible=false
  return {
    root, uniforms:{night,moonWorld:{value:moonWorld},skyNoise:{value:texture}},
    update(time:number,strength:number,dusk:number,pixelRatio:number){
      night.value=strength
      twilight.value=dusk
      pixels.value=pixelRatio
      root.visible=strength+dusk>.003
      clock.value=time
    },
    meteor,
    dispose(){texture.dispose()},
  }
}

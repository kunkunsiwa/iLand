import {
  Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  ShaderMaterial, TextureLoader,
} from 'three'

// Cylindrical layers share one atlas and draw call. Back-to-front ordering stays
// stable through a complete orbit, even as the near layers move past each other.
export function createClouds(random:()=>number,cream:string,shadow:string) {
  const root=new Group()
  root.name='cloud-sea'
  const positions:number[]=[], details:number[]=[]
  function row(count:number, elevation:number, spread:number, width:number, height:number, depth:number, opacity:number) {
    for(let i=0;i<count;i++) {
      const angle=(i+random()*.68)/count*Math.PI*2
      const scale=.75+random()*.53
      positions.push(angle,elevation+(random()-.5)*spread,width*scale,height*scale*(.8+.4*random()))
      details.push(Math.floor(random()*6),depth,opacity,random()*6.283)
    }
  }
  // Negative depth marks the few nearby wisps we actually pass between.
  // They share the regular cloud texture and do not add a draw call.
  positions.push(8.2,5.81,10.9,5.9, 15.52,6.37,10.12,5.16, 10.72,5.39,8.7,3.62)
  details.push(2,-23.7,.88,0, 4,-19.46,.86,0, 0,-21.74,.49,0)
  const nearCount=positions.length/4
  // Cloud tops above the ridgeline, the distant shelf, then rolling foreground banks.
  row(13,.085,.094,.33,.145,.03,.75)
  row(46,.010,.019,.22,.061,.10,.87)
  row(41,-.044,.023,.28,.079,.15,.87)
  row(32,-.083,.033,.38,.125,.21,.91)
  row(25,-.153,.054,.44,.184,.31,.90)
  row(20,-.239,.092,.55,.252,.46,.98)
  row(15,-.36,.107,.73,.39,.64,1)
  row(13,-.52,.13,.89,.55,.8,1)
  const compactCount=details.length/4
  row(12,-.80,.15,1.1,.77,.95,1)
  row(11,-1.30,.25,1.45,1.22,1,1)
  const plane=new PlaneGeometry(1,1)
  const geometry=new InstancedBufferGeometry()
  geometry.setIndex(plane.index)
  geometry.setAttribute('position',plane.attributes.position)
  geometry.setAttribute('uv',plane.attributes.uv)
  geometry.setAttribute('cloud',new InstancedBufferAttribute(new Float32Array(positions),4))
  geometry.setAttribute('detail',new InstancedBufferAttribute(new Float32Array(details),4))
  geometry.instanceCount=details.length/4
  plane.dispose()
  const atlas=new TextureLoader().load(import.meta.env.BASE_URL+'cloud-light.webp')
  const uniforms={
    atlas:{value:atlas},clock:{value:0},arrival:{value:0},twilight:{value:0},daylight:{value:1},night:{value:0},
    cream:{value:new Color(cream)},lavender:{value:new Color(shadow)},haze:{value:new Color('#c3dcff')},
  }
  const material=new ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec4 cloud,detail;
      uniform float clock,arrival;
      varying vec2 vUv;
      varying vec4 vInfo;
      void main(){
        float depth=detail.y;
        if(gl_InstanceID<${nearCount}){
          vec4 p=viewMatrix*vec4(cloud.xy,-depth,1.);
          float fade=smoothstep(.3,1.3,arrival)*(1.-smoothstep(2.1,3.35,arrival))*smoothstep(.7,3.4,-p.z);
          p.xy+=position.xy*cloud.zw;
          gl_Position=fade>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
          vUv=uv;
          vInfo=vec4(detail.x,.79,detail.z*fade,.3);
          return;
        }
        float a=cloud.x+clock*(.0011+depth*.0036)+.015*sin(clock*.04+detail.w);
        vec2 dir=vec2(sin(a),cos(a));
        float dip=clamp(cameraPosition.y*.019,-.05,.58);
        vec3 center=vec3(dir.x,cloud.y-dip+.005*sin(detail.w+clock*.061),dir.y);
        center.xz-=cameraPosition.xz*depth*.003;
        vec3 p=mat3(viewMatrix)*center;
        p.xy+=position.xy*cloud.zw;
        // Send all clouds behind geometry, without writing into the island depth buffer.
        vec4 clip=projectionMatrix*vec4(p*65.,1.);
        // Leave headroom for depth rounding when looking steeply down at the island.
        gl_Position=vec4(clip.xy,clip.w*.99998,clip.w);
        vUv=uv;
        vInfo=vec4(detail.xyz,dot(dir,vec2(-.79,.61)));
      }
    `,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec3 cream,lavender,haze;
      uniform float twilight,daylight,night;
      varying vec2 vUv;
      varying vec4 vInfo;
      void main(){
        vec2 tile=vec2(mod(vInfo.x,3.),1.-floor(vInfo.x/3.));
        vec4 data=texture2D(atlas,(tile+clamp(vUv,.006,.994))/vec2(3.,2.));
        if(data.a<.006) discard;
        float depth=vInfo.y;
        float light=smoothstep(.095,1.03,data.r*.59+data.g*.34+data.b*.22);
        light*=1.-daylight*.105*smoothstep(.34,.82,depth);
        vec3 shade=mix(lavender,cream,light);
        float silver=smoothstep(.42,.94,data.r)*(.6+.4*data.g);
        shade+=daylight*vec3(.088,.034,.045)*silver;
        shade+=daylight*vec3(.062,.008,.041)*(1.-abs(light*2.-1.));
        float west=smoothstep(-.2,.65,vInfo.w);
        shade=mix(shade,vec3(1.,.49,.39),twilight*west*(.16+.51*light));
        float mist=(1.-smoothstep(.0,.58,depth))*.67;
        if(depth<.05) mist=.19;
        shade=mix(shade,haze,mist);
        float fade=smoothstep(.015,.29,vUv.y);
        if(night>.001){
          float distanceFade=1.-smoothstep(.08,.86,depth);
          float rim=smoothstep(.49,.98,data.r)*smoothstep(.18,.86,vUv.y);
          float lightSide=1.-smoothstep(-.30,.84,vInfo.w);
          vec3 silverBlue=vec3(.11,.19,.36)*rim*(.21+.79*lightSide);
          vec3 lit=mix(lavender,cream,light*light*.66)+silverBlue;
          lit=mix(lit,haze,.39*distanceFade);
          lit+=vec3(.029,.007,.061)*distanceFade;
          lit*=1.-.39*smoothstep(.26,1.,depth);
          shade=mix(shade,lit,night);
          fade*=1.-night*(depth<.05?.68:.04);
        }
        gl_FragColor=vec4(shade,data.a*vInfo.z*fade);
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh=new Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=-90
  root.add(mesh)
  return {
    root,
    update(time:number,arrival:number){uniforms.clock.value=time;uniforms.arrival.value=arrival},
    setMobile(mobile:boolean){geometry.instanceCount=mobile?compactCount:details.length/4},
    dispose(){atlas.dispose()},
    setColors(top:Color,bottom:Color,haze:Color,ease:number,twilight:number,daylight:number,night:number) {
      uniforms.night.value=night
      uniforms.daylight.value=daylight
      uniforms.twilight.value=twilight
      uniforms.cream.value.lerp(top,ease)
      uniforms.lavender.value.lerp(bottom,ease)
      uniforms.haze.value.copy(haze)
    },
  }
}

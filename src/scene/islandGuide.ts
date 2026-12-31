import { BufferGeometry, Float32BufferAttribute, MathUtils, Points, ShaderMaterial, Vector3,
  type Object3D, type PerspectiveCamera, type Vector2 } from 'three'
import type { Residents } from './dailyLife'
import type { Place } from './lifeRoutes'
import type { Interaction } from './interactions'
import type { TimeOfDay } from './sky'

const together:Record<Place,string>={
  feed:'他们在池边，等锦鲤游过来。',stroll:'他们沿着池岸慢慢散步。',meal:'两个人坐下来，一起吃饭。',
  push:'他在树下，轻轻推着她的秋千。',swing:'他们坐在秋千上，一起吹风。',hold:'他们在池边牵起了手。',
  hug:'花树下，他们抱在了一起。',pat:'他轻轻摸了摸她的头。',stars:'他们在树下，仰头看星星。',
  rest:'小屋里，两个人都睡着了。',sofa:'她靠在他的肩上，歇了一会儿。',
}

// Use what is happening now, not the last button pressed or a future pose.
export function lifeLine(pair:Residents,time:TimeOfDay,rain:boolean){
  const solo=pair.individuals
  if(rain&&pair.destination==='sofa'&&(solo||pair.walking||pair.activity==='hold')){
    const close=pair.actors[0].root.position.distanceTo(pair.actors[1].root.position)<.8
    if(pair.shelter.w>.6&&close)return '一把伞刚好，够两个人一起回家。'
    if(solo?.some(p=>p.goal==='hold'))return '下雨了，他们约在池边碰面。'
    return '雨落下来了，回小屋避一避。'
  }
  if(solo){
    const [a,b]=solo.map(p=>p.activity)
    if(a==='feed'&&b==='push')return '他在池边喂鱼，她在树下荡秋千。'
    if(a==='feed'&&solo[1].goal==='feed')return b==='waiting'?'她站在他身边，等小鱼游过来。':'看见他在喂鱼，她也往池边走去。'
    if(a==='feed'&&b==='stroll')return '他在池边喂鱼，她沿着小路散步。'
    if(b==='flowers'&&a==='walking'&&solo[0].goal==='flowers')return '她在看花，他悄悄走了过来。'
    if(pair.flowerTime>2.6&&pair.flowerTime<9.1)return '他从身后轻轻抱住了她。'
    if(a==='flowers'&&b==='flowers')return '他找到她了，两个人一起看花。'
    if(b==='flowers')return '她正低头看花。'
    if(a==='rest'||b==='rest'){
      const walking=solo[a==='rest'?1:0].goal==='stroll'
      if(walking)return a==='rest'?'他在小屋休息，她在池边散步。':'她在小屋休息，他在池边散步。'
      return a==='rest'?'他在小屋里休息。':'她在小屋里休息。'
    }
    if(b==='push'&&solo[0].goal==='push')return '他正走向秋千，去找她。'
    if(b==='push')return '她在树下荡秋千。'
    if(a==='feed')return '他正在池边喂鱼。'
    if(a==='stroll'||b==='stroll')return a==='stroll'?'他在池边散步。':'她在池边散步。'
    if(solo.every(p=>p.goal==='hold'))return '他们正往池边走。'
    if(solo[0].goal==='flowers')return '他往花丛那边走去。'
    return ''
  }
  const night=time==='night'||time==='twilight'
  if(pair.walking){
    if(pair.activity==='meal'&&pair.destination==='stroll')return '吃过饭，他们一起去池边散步。'
    switch(pair.destination){
      case 'stars':return night?'他们约好去树下看星星。':'他们正一起往树下走。'
      case 'meal':return '他们正一起去吃饭。'
      case 'push':case 'swing':return '他们正往秋千那边走。'
      case 'feed':return '他们准备去池塘喂鱼。'
      case 'sofa':case 'rest':return '他们正沿着小路回家。'
      default:return ''
    }
  }
  if(pair.stage!=='stay')return ''
  if(pair.activity==='stars'&&!night)return '他们在树下，仰头看云。'
  if(pair.activity==='stars'&&pair.lying>.78)return '他们躺在花树下，一起看星星。'
  if(pair.activity==='sofa'&&rain)return pair.activityAge<3.5?'两个人坐在窗边，望着雨中的小岛。':'她靠着他的肩，听屋檐下的雨声。'
  if(pair.activity==='hold'&&pair.shelter.w>.6)return '他们在一把伞下，听雨落在池塘里。'
  return together[pair.activity]
}

const key='iland.discovered.v1'
export function islandGuide(pond:Vector3|undefined,swing:Object3D,rabbit:Object3D,
  report:(arriving:boolean,caption:string)=>void){
  const marks=[
    {kind:'swing',at:new Vector3(),target:swing,height:1.38},
    {kind:'rabbit',at:new Vector3(),target:rabbit,height:1.44},
    ...(pond?[{kind:'pond',at:pond.clone().add(new Vector3(0,.15,0)),target:undefined,height:0}]:[]),
  ] as const
  const geometry=new BufferGeometry()
  const positions=new Float32BufferAttribute(new Float32Array(marks.length*3),3)
  geometry.setAttribute('position',positions)
  const opacity={value:0},clock={value:0},scale={value:1}
  const root=new Points(geometry,new ShaderMaterial({
    uniforms:{opacity,clock,scale},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform float clock,scale;
      varying float pulse;
      void main(){
        pulse=.5+.5*sin(clock*2.9+float(gl_VertexID)*1.7);
        gl_PointSize=(36.+pulse*6.)*scale;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float opacity;
      varying float pulse;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;
        float r=length(p);
        float ring=1.-smoothstep(.018,.082,abs(r-.49-.085*pulse));
        float star=1.-smoothstep(.21,.34,p.x+p.y+11.*p.x*p.y);
        vec3 tint=mix(vec3(1.,.68,.18),vec3(1.,1.,.96),max(star,ring*.9));
        float glow=exp(-5.*r*r)*.91;
        gl_FragColor=vec4(tint,opacity*max(star,glow+ring*.67)*(1.-smoothstep(.78,1.,r)));
      }`,
  }))
  root.name='first visit · pond, swing and rabbit'
  root.frustumCulled=false
  root.visible=false
  root.raycast=()=>{}
  root.renderOrder=9
  const projection=new Vector3()
  let active=false,seen=false,discover=false,arriving=false
  let age=0,landed=0,previous='',line='',remaining=0,cooldown=0
  let offscreen=0,prompted=false
  try{seen=localStorage.getItem(key)==='yes'}catch{/* Private browsing may disable storage. */}
  function begin(){
    discover=!seen
    age=landed=remaining=cooldown=offscreen=0
    prompted=seen
    previous=line=''
    active=arriving=true
    report(true,'')
  }
  function end(){
    if(!active)return
    active=arriving=root.visible=false
    report(false,'')
  }
  function remember(){
    if(seen)return
    seen=true
    try{localStorage.setItem(key,'yes')}catch{/* Remember within this session. */}
  }
  function touched(kind:Interaction){
    if(active&&(kind==='pond'||kind==='rabbit'||kind==='swing')){
      remember()
      discover=false
      root.visible=false
    }
  }
  function update(dt:number,flight:number|undefined,pair:Residents|undefined,time:TimeOfDay,rain:boolean,
    reduced:boolean,pixelRatio:number,quiet:boolean,view?:PerspectiveCamera,following=false){
    if(!active)return
    const flying=flight!==undefined
    const before=line
    if(!quiet){
      age+=dt
      if(!flying)landed+=dt
    }
    root.visible=!quiet&&discover&&(!flying||flight>=2.1)&&landed<12
    if(root.visible){
      scale.value=pixelRatio
      clock.value=reduced?0:age
      opacity.value=reduced?1:MathUtils.smoothstep(age,.15,1)*(1-MathUtils.smoothstep(landed,9,12))
      marks.forEach(({target,at,height},i)=>{
        if(target)target.localToWorld(at.set(0,height,0))
        positions.setXYZ(i,at.x,at.y,at.z)
      })
      positions.needsUpdate=true
    }
    if(!quiet&&(landed>=1||root.visible&&flight!==undefined&&flight>=4))remember()
    // Only offer help once, and only when neither resident is in frame.
    if(following)prompted=true
    const offer='想找到他们，可以打开「跟随人物」。'
    if(view&&pair&&!quiet&&!flying&&!following&&landed<30&&(!prompted||line===offer)){
      view.updateMatrixWorld()
      const visible=pair.actors.some(a=>{
        projection.copy(a.root.position)
        projection.y+=.54
        projection.project(view)
        return Math.abs(projection.x)<=1.02&&Math.abs(projection.y)<=1.02&&Math.abs(projection.z)<=1
      })
      offscreen=visible?0:offscreen+dt
    }else offscreen=0
    cooldown=Math.max(0,cooldown-dt)
    remaining-=dt
    if(flying)line=!quiet&&root.visible&&flight>2.35&&flight<5.8?'试着轻点岛上的微光。':''
    else if(quiet||!pair)line=''
    else{
      const next=lifeLine(pair,time,rain)
      if(remaining<=0||(line===offer?!offscreen:next!==line))line=''
      if(!prompted&&offscreen>=2.5&&!line&&cooldown<6){
        line=offer
        prompted=true
        remaining=4
        cooldown=13
      }else if(landed>.45&&next&&next!==previous&&cooldown===0){
        line=previous=next
        remaining=4.3
        cooldown=13
      }
    }
    if(flying!==arriving||before!==line){
      arriving=flying
      report(flying,line)
    }
  }
  // The glow is deliberately above each small silhouette. Let the same
  // tap reach the object, while respecting the existing occlusion test.
  function pick(coords:Vector2,camera:PerspectiveCamera,width:number,height:number,limit:number){
    if(!root.visible||opacity.value<.14)return
    let best=21,hit
    for(const {at,kind} of marks){
      projection.copy(at).project(camera)
      if(Math.abs(projection.z)>1||camera.position.distanceTo(at)>limit+.12)continue
      const distance=Math.hypot((projection.x-coords.x)*width,(projection.y-coords.y)*height)*.5
      if(distance<best){
        best=distance
        hit={kind:kind as Interaction,point:kind==='pond'?pond!.clone():at.clone()}
      }
    }
    return hit
  }
  return {root,begin,end,update,pick,touched}
}

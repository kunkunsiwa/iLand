import { Color, Group, MeshStandardMaterial, Vector3 } from 'three'
import { bell, clamp, curve, patch, pi, section, sides, tau, type Point } from '../sculpt'
import { hairSurface } from '../lilac/hair'

type Knot=[number,number,number,number,number]
const ink=new Color('#140f0e')
const tints=['#271e1c','#2e2321','#29201e','#372a26','#211a19']

// Sweep a tapered, flattened lock. Its broad side follows the scalp, or the
// supplied normal for the loose fringe. Strand direction follows the guide.
function wave(g:Group,m:MeshStandardMaterial,name:string,tint:number,points:Knot[],axis?:Point) {
  const spine=curve(points.map(([x,y,z])=>[x,y,z]))
  const profile=points.map((p,i)=>[i/(points.length-1),p[3],p[4]])
  const main=new Color(tints[tint])
  const edge=/Flick|Wisp|Sideburn|Ear tuft/.test(name)
  const fine=points.every(p=>p[3]<.069)
  const broad=!fine&&!edge&&name!=='Crest'
  const sheen=new Color('#66534d')
  const fringe=!!axis&&axis[2]===1
  const along=new Vector3(),across=new Vector3(),out=new Vector3()
  let p=new Vector3(),w=0,d=0
  patch(g,name,m,fine?10:24,fine?20:32,(u,t,c)=>{
    if(u===0){
      p=spine.getPoint(t)
      spine.getTangent(t,along)
      if(axis)out.set(...axis)
      else out.set(p.x,p.y-1.17,p.z+.084)
      across.crossVectors(along,out).normalize()
      out.crossVectors(across,along).normalize()
      w=Math.max(.0001,section(profile,t,1))
      d=Math.max(.0001,section(profile,t,2))
    }
    const a=(u-.5)*tau,h=Math.sin(a),cs=Math.cos(a)
    const b=h+.14*Math.sin(pi*t)+.04*Math.sin(3*t+tint)
    const strand=.49*Math.sin(10*b)+.31*Math.sin(18*b+.6)+.2*Math.sin(27*b)
    const streak=bell((t-.38+.081*h+.028*Math.sin(5*h))/.161,0)
    // Wide, shallow sheets feather into the scalp at their edges. The
    // exposed ends retain a small convex underside for the profile.
    const relief=edge?.78:.56+.24*t**4
    // One off-centre valley per broad sheet divides its highlight into
    // two flowing bands. Fade it at the root and the tapered end.
    const split=h-.27+.193*Math.sin(4*t+tint)
    const valley=broad?bell(split/.19,0)*Math.sin(t*pi)*clamp(cs):0
    const rise=d*(relief*cs-.29*h*h+.038*strand*cs-.19*valley)
    const glint=bell((t-.54+.085*b+.038*Math.sin(4*b))/.172,0)*clamp(cs)
    c.copy(main).lerp(ink,clamp(.28*(1-cs)+.19*(2*t-1)**6+.24*valley))
    c.lerp(sheen,.105*glint*(1-.77*valley))
    c.multiplyScalar(1.04+.17*strand+.99*streak+.106*Math.cos(4*b))
    const point=p.clone().addScaledVector(across,w*h).addScaledVector(out,rise)
    if(fringe) {
      // Curve the sheet back over the forehead. Sink the edges and the
      // underside progressively into the layer below, even in profile.
      const cap=clamp((point.y-1.37)/.91)
      const roll=clamp((point.z-.18)/.48)
      point.z-=roll*(cap*cap*(3-2*cap)*.091+w*(.245*h*h+.52*clamp(-cs)))
    }
    return point.toArray()
  },{wrap:true,uv:(_,u,t)=>[.5+Math.sin((u-.5)*tau)*(fine?.07:.189),t]})
}

function scalp(g:Group,m:MeshStandardMaterial) {
  const contour=[
    [.081,.339,.264,-.146],[.185,.516,.51,-.184],[.37,.756,.766,-.14],
    [.71,.933,1.019,-.096],[1.05,1.018,1.091,-.069],[1.39,1.041,1.069,-.046],
    [1.68,.969,.989,-.024],[1.978,.791,.816,-.035],[2.176,.512,.548,-.055],
    [2.263,.293,.321,-.081],[2.299,.001,.001,-.096],
  ]
  // Sample every layer from the same surface so the curls track the skull
  // all the way down to the ears, including where the nape curves underneath.
  const onHead=(a:number,y:number,lift:number):Point=>{
    const x=section(contour,y,1)+lift,z=section(contour,y,2)+lift
    return [x*Math.sin(a),y,section(contour,y,3)-z*Math.cos(a)]
  }
  patch(g,'Hair base',m,128,48,(u,v,c)=>{
    const a=tau*(.5-u),k=-Math.cos(a)
    // Follow the descending fringe underneath the long side. This keeps
    // the scalp covered even when viewed obliquely between the two sheets.
    const underPart=.317*bell((Math.sin(a)+.417)/.322,0)*clamp(k*2.1)
      +.087*bell((Math.sin(a)-.76)/.145,0)*clamp(k*2.1)
    const end=.134+.558*clamp((k+1)/.99)**1.94+.89*clamp((k-.238)/.73)**1.42-underPart
    const y=end+(2.299-end)*Math.sin(.5*pi*v)
    const b=a+.115*Math.sin(v*pi)
    const flute=.009*Math.cos(b*16)+.005*Math.sin(b*31)
    c.set('#28201e').multiplyScalar(.86+.19*Math.sin(b*13)+flute*7)
    const recess=.084*clamp((k-.27)/.56)*clamp((2.27-y)/.31)*clamp((y-1.1)/.36)
    return onHead(a,y,flute*(1-v)-.31*(1-clamp((y-end)/.19))**2-recess)
  },{wrap:true})

  // A single turned-under hem spans the two ears. The short strands above
  // it blend into a continuous hairline instead of ending in separate tails.
  const hem=[
    [.045,.519,.321,-.167],[.121,.69,.425,-.202],[.234,.788,.532,-.209],
    [.39,.866,.68,-.174],[.592,.911,.797,-.12],[.854,.906,.892,-.097],
    [1.1,.884,.91,-.108],
  ]
  patch(g,'Soft nape',m,124,34,(u,v,c)=>{
    const a=(u-.5)*3.22,f=Math.abs(2*u-1)
    const bottom=.068+.566*f**4+.009*Math.sin(14*a)
    const y=bottom+(1.09-bottom)*v**1.34
    const phase=15*a+1.21*Math.cos(5*y+a)+.16*Math.sin(a*7)
    const ridge=.011*Math.cos(phase)+.004*Math.cos(phase*2.31)
    const turn=clamp(1-(y-bottom)/.09)
    const inset=.196*turn**2+.129*f**16+.05*v**3
    const width=section(hem,y,1)+ridge-inset
    const z=section(hem,y,3)-(section(hem,y,2)+ridge-inset)*Math.cos(a)
    c.set('#221b19').multiplyScalar(.77+.18*Math.cos(phase)+.05*Math.sin(4*phase))
    return [width*Math.sin(a),y,z]
  },{reverse:true,uv:(_,u,v)=>[u+.015*Math.sin(4*v+3*u),v]})

  // The angular profile narrows to a tilted point at the end of each lock.
  // Alternate the lengths and give each sweep a slightly different bend.
  for(const s of sides)for(const crown of [false,true]) {
    const count=crown?5:6
    for(let j=0;j<count;j++) {
      const angle=(j+.5)*(crown?.372:.294)
      const seed=3.7*j+.77*s
      const hue=new Color(tints[(j*3+(s===1?0:2))%5])
      const length=crown?[.925,1.041,.87,1.081,.977,1.197][j]:.175+.475*(1-Math.cos(angle))**1.47
      const end=length+.049*Math.sin(seed)
      const start=crown?2.297:1.791+.082*Math.cos(seed)
      const bend=.17+.044*Math.sin(seed)
      patch(g,(crown?'Crown ':'Nape ')+s+' '+j,m,24,31,(u,t,c)=>{
        const p=(u-.5)*tau,w=Math.sin(p),n=Math.cos(p)
        const y=start+(end-start)*(crown?t**1.54:t)
        const tip=1-clamp((t-.57)/.43)**2
        const spread=(crown?.324:.269)*tip**(crown?1.04:.82)
        const turn=bend*Math.sin(t*pi*1.19)-.083*t**4
          -(j===0?.17*Math.sin(pi*t):0)+.105*Math.sin(seed)*t**3
        const a=s*(angle+turn*(crown?1:.7)+w*spread)+.048*Math.sin(seed+4*t)
        const ridge=.32*Math.sin(w*10+seed)+.28*Math.sin(w*17)+.25*Math.sin(w*24+t)
        const depth=crown?.058:.044
        const root=clamp(t*(crown?5:2.06))
        const lift=root*(depth*(n+.07*ridge)*Math.sqrt(tip)+.031+.017*t)
          -.041*(1-root)+(crown?.028*t:-(.184+.144*clamp(1-angle))*t**6)+.018*Math.sin(seed)*t**3
        c.copy(hue).lerp(ink,clamp(.42*(1-n)+.31*(1-root)+.27*t**5))
        c.multiplyScalar(.96+.19*ridge+.38*bell((t-.46+.088*w)/.17,0))
        return onHead(a,y,lift)
      },{wrap:true,reverse:s===-1,uv:(_,u,v)=>[.5+.174*Math.sin((u-.5)*tau),v]})
    }
  }
}

function fringe(g:Group,m:MeshStandardMaterial) {
  const f:Point=[0,.16,1]
  // The part is to the viewer's right. The long side sweeps over one brow,
  // and the shorter side curves back to expose the glasses hinge.
  wave(g,m,'High wave',1,[
    [.296,1.791,.689,.022,.013],[.273,2.041,.552,.179,.138],[.024,2.256,.406,.201,.108],
    [-.339,2.135,.393,.225,.115],[-.729,1.925,.374,.217,.105],[-.998,1.556,.269,.16,.093],
    [-1.112,1.352,.118,.01,.006],
  ])
  wave(g,m,'Long sweep',2,[
    [.301,1.609,.855,.019,.013],[.212,1.917,.849,.141,.092],[-.022,2.008,.836,.188,.094],
    [-.299,1.87,.91,.21,.095],[-.552,1.628,.887,.162,.078],[-.763,1.498,.756,.099,.057],
    [-.888,1.469,.62,.045,.025],[-1.018,1.504,.391,.001,.001],
  ],[0,.38,1])
  wave(g,m,'Brow wave',1,[
    [.29,1.614,.849,.01,.008],[.235,1.748,.944,.064,.057],[.11,1.782,.988,.125,.069],
    [-.044,1.655,1.036,.18,.075],[-.21,1.446,1.055,.192,.083],[-.419,1.237,.997,.148,.065],
    [-.651,1.123,.841,.09,.045],[-.812,1.104,.687,.04,.03],[-.948,1.131,.461,.001,.001],
  ],f)
  wave(g,m,'Falling curl',2,[
    [.179,1.743,.959,.003,.002],[.109,1.583,1.031,.105,.036],[.004,1.338,1.077,.098,.041],
    [-.147,1.147,1.034,.058,.029],[-.395,1.034,.967,.001,.001],
  ],f)
  wave(g,m,'Loose curl',1,[
    [.174,1.636,.94,0,0],[.134,1.456,1.044,.029,.018],[.076,1.278,1.08,.028,.016],
    [-.031,1.124,1.039,.018,.012],[-.184,1.044,.992,0,0],
  ],f)
  wave(g,m,'Lower side wave',0,[
    [-.392,1.728,.812,.056,.029],[-.627,1.43,.814,.188,.082],[-.817,1.195,.675,.165,.073],
    [-.995,1.065,.456,.132,.071],[-1.097,1.057,.323,.055,.032],[-1.154,1.121,.24,0,0],
  ],[-.56,0,1])
  wave(g,m,'Crest',3,[
    [.302,1.873,.768,.001,.001],[.219,2.145,.643,.107,.088],[-.026,2.262,.547,.128,.083],
    [-.352,2.168,.602,.119,.075],[-.643,2.018,.533,.075,.049],[-.79,2.003,.376,.039,.032],[-.831,2.053,.322,.001,.001],
  ],[0,.73,1])
  wave(g,m,'Short sweep',2,[
    [.287,1.627,.796,.051,.036],[.425,1.871,.768,.153,.093],[.633,1.864,.657,.179,.096],
    [.83,1.682,.599,.178,.109],[.967,1.408,.498,.149,.093],[1.073,1.26,.307,.086,.063],
    [1.17,1.265,.143,.041,.032],[1.217,1.336,.066,0,0],
  ],[.49,.18,1])
  wave(g,m,'Short wave',1,[
    [.284,1.62,.872,.008,.004],[.416,1.752,.897,.088,.06],[.58,1.626,.852,.134,.071],
    [.684,1.357,.793,.144,.075],[.779,1.121,.632,.103,.055],[.88,1.023,.549,.059,.029],
    [1.019,1.024,.361,0,0],
  ],[.34,0,1])
  for(const s of sides) {
    wave(g,m,'Flick '+s,1,[
      [s*.868,1.64,.371,.031,.027],[s*.985,1.378,.35,.088,.064],
      [s*1.075,1.209-.041*s,.294,.066,.051],[s*1.142,1.15-.054*s,.216,.035,.029],
      [s*1.181,1.189-.06*s,.139,.001,.001],
    ],[s*.56,.05,1])
    wave(g,m,'Swept side '+s,2,[
      [s*.732,1.833,.449,.078,.038],[s*.965,1.565,.407,.203,.121],
      [s*1.066,1.318,.223,.157,.082],[s*1.111,1.156,-.02,.12,.067],
      [s*1.112,1.062,-.177,.056,.039],[s*1.053,.998,-.247,.001,.001],
    ],[s,.04,.27])
    wave(g,m,'Sideburn '+s,s<0?0:2,[
      [s*.769,1.408,.475,.064,.035],[s*.88,1.173,.423,.195,.099],
      [s*.864,.936,.362,.152,.1],[s*.822,.733,.344,.082,.07],[s*.765,.47,.342,.005,.002],
    ],[s*.72,0,1])
    wave(g,m,'Temple curl '+s,0,[
      [s*.797,1.485,.58,.026,.013],[s*.957,1.18,.481,.15,.086],[s*1.039,1.014+.034*s,.274,.114,.067],
      [s*1.127,.975+.021*s,.132,.053,.037],[s*1.177,1.03+.017*s,-.015,0,0],
    ],[s*.84,.023,1])
    wave(g,m,'Ear tuft '+s,4,[
      [s*.906,1.355,.055,.031,.017],[s*.999,1.008,-.052,.178,.126],
      [s*.939,.833,-.177,.139,.088],[s*.861,.643,-.254,0,0],
    ],[s,0,0])
  }
}

export function shortHair() {
  const g=new Group(),m=hairSurface()
  g.name='Espresso waves'
  m.roughness=.653
  g.scale.x=1.005
  scalp(g,m)
  fringe(g,m)
  return g
}

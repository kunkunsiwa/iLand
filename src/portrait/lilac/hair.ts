import { Color, Group, MeshStandardMaterial, Vector3 } from 'three'
import { bell, blend, clamp, curve, patch, matte, pi, section, sides, tau, texture, type Point } from '../sculpt'

// Fine strands use one longitudinal texture. The silhouette is a continuous hair mass.
export function hairSurface(black=false) {
  const mat=matte('#ffffff',black?.69:.68,black?.28:.26)
  mat.map=texture(1024,512,c=>{
    c.fillStyle=black?'#f7f7f7':'#f7f6f9'
    c.fillRect(0,0,1024,512)
    for(let i=-3;i<=1028;i++){
      const x=i+.51*Math.sin(5.41*i),k=Math.sin(29.81*i)
      c.lineWidth=.94+.36*k
      c.strokeStyle=black?(i%3?'rgba(9,9,9,'+(.154+.083*k)+')':'#ffffffaa'):i%3?'rgba(21,14,24,'+(.2+.143*k)+')':'#ffecdfb4'
      c.beginPath()
      c.moveTo(x,0)
      c.bezierCurveTo(x+9+4*k,147,x-7+2*k,309,x,512)
      c.stroke()
    }
  })
  return mat
}

// y, width, temple depth, back, inside. The lower edge curves towards the neck.
const hairRows=[
  [-1.813,.003,-.548,-.589,-.542],[-1.765,.456,-.528,-.822,-.404],
  [-1.65,.824,-.521,-.967,-.242],[-1.432,1.106,-.468,-1.107,-.145],
  [-1.084,1.302,-.359,-1.177,-.186],[-.623,1.234,-.212,-1.207,-.195],
  [.024,1.146,-.133,-1.175,-.361],[.553,1.121,-.062,-1.155,-.385],
  [.88,1.077,-.028,-1.137,-.24],[1.165,1.065,-.03,-1.133,.187],
  [1.488,1.008,-.045,-1.067,.61],[1.758,.891,-.054,-.931,.811],
  [1.966,.691,-.043,-.731,.695],[2.132,.427,-.055,-.469,.447],
  [2.202,.223,-.043,-.24,.231],[2.226,.002,-.013,-.017,-.011],
]
function mantle(group:Group,mat:MeshStandardMaterial) {
  const tint=new Color('#090909')
  patch(group,'Silk fall',mat,152,83,(u,v,c)=>{
    const y=blend(-1.813,2.226,(1-Math.cos(v*pi))*.5)
    const a=(u-.5)*tau,cs=Math.cos(a),sn=Math.sin(a)
    const w=section(hairRows,y,1),z0=section(hairRows,y,2)
    const fall=clamp((1.48-y)*.72)
    const b=a+.013*Math.sin(y*1.5+a*3)*fall+.043*Math.sin(2*a)
    const groove=.65*Math.cos(12*b)+.28*Math.cos(19*b+.61)+.15*Math.sin(36*b+.9)
    const flute=Math.pow(.5+.5*Math.cos(18*b+.28*Math.sin(b*7)),8)
    const relief=(.007*groove-(.013+.015*fall)*flute)*Math.min(1,w*2.2)
    const x=w*sn*(1+relief)+.009*fall*Math.sin(y*1.3)
    const back=section(hairRows,y,3),front=section(hairRows,y,4)
    const z=cs<0?blend(z0,back,(-cs)**.86)+relief*cs:
      blend(z0,front,cs)+.585*cs*sn**4*clamp(2.1-y)*clamp(1.04+y*.77)+relief*cs
    const darker=cs>0?clamp(cs*fall):0
    const light=bell((y-1.804+.223*sn*sn)/.286,0)+.36*bell((y+.86+.23*sn)/.312,0)
    c.set('#1a1a1a').lerp(tint,darker*.72+.44*flute)
    c.multiplyScalar(.87+.8*light+.177*groove+.035*Math.sin(56*b))
    return [x,y+.047*(groove+.91*flute)*fall*clamp(-y-.2)*Math.min(w,1),z]
  },{wrap:true,uv:([,y],u,v)=>[u+.002*Math.sin(y*1.44+u*tau*3)*clamp(1-y),v]})
}

// A sheet follows the inner hairline and outer silhouette. Rounded, folded-under
// edges keep the fringe thin at the brow while giving it volume over the crown.
function fringe(group:Group,mat:MeshStandardMaterial,s:number,inner:Point[],outer:Point[]) {
  const a=curve(inner),b=curve(outer)
  const dim=new Color('#080808'),glow=new Color('#555555')
  const centre=new Vector3(0,1.108,-.022)
  patch(group,'Side part '+s,mat,100,52,(u,t,c)=>{
    const theta=tau*(u-.5),k=(1+Math.sin(theta))*.5
    const front=Math.cos(theta),left=a.getPoint(t),right=b.getPoint(t)
    const p=left.clone().lerp(right,k)
    const d=blend(left.distanceTo(centre),right.distanceTo(centre),k)
    const dir=p.clone().sub(centre).normalize()
    const q=k+.031*Math.sin(4*t+5*k)+.028*Math.cos(7*k)
    const line=Math.sin(q*7*pi+.28)
    const groove=Math.pow(.5+.5*line,6)
    const fluting=.008*Math.cos(15*pi*q)+.005*Math.cos(23*pi*q-.41)-.017*groove
    const thickness=Math.sin(t*pi)**.58
    const r=blend(p.distanceTo(centre),d,.86)+thickness*(front*(s<0?.064:.049)+.02+fluting*.62)
    const streak=bell((t-(s<0?.342:.313)+.054*k+.021*Math.sin(q*9))/.108,0)
    c.set('#1e1e1e').lerp(dim,.49*clamp(1-front)+.19*groove+.21*clamp(t*6-5))
    c.lerp(glow,.38*streak*(1-.26*groove)).multiplyScalar(.934+.11*Math.cos(q*52)+.062*Math.sin(q*98))
    // Move the seam around the scalp, with the same rotation on both lips
    // of the part. The longer sheet then sweeps across the brow. Leave the
    // crown height, temples and the long hair behind the ears untouched.
    const {x,y,z}=dir.multiplyScalar(r).add(centre)
    const part=.286*bell((y-1.924)/.319,0)
    const slope=(s<0?-.098:.093)*bell((y-1.345)/.233,0)*clamp((1.67-y)/.25)
    const turn=(part+slope)*clamp((z+.076)/.41)*(1-k*k)
    return [x*Math.cos(turn)+z*Math.sin(turn),y,z*Math.cos(turn)-x*Math.sin(turn)]
  },{wrap:true,reverse:s===1,uv:(_,u,t)=>[.5+.252*Math.sin(tau*(u-.5)),t]})
}

function piece(group:Group,m:MeshStandardMaterial,name:string,points:Point[],w:number,d:number,normal:Point,shade:string) {
  const path=curve(points),f=new Vector3(...normal)
  const across=new Vector3(),out=new Vector3()
  patch(group,name,m,w<.042?10:20,27,(u,t,c)=>{
    const p=path.getPoint(t),dir=path.getTangent(t)
    across.crossVectors(dir,f).normalize()
    out.crossVectors(across,dir).normalize()
    const a=(u-.5)*tau,r=.001+Math.sin(pi*t)**.61*(1.24-.48*t)
    c.set(shade).multiplyScalar(.774+.229*Math.cos(a)+.046*Math.cos(7*a+.36*t))
    return p.addScaledVector(across,w*r*Math.sin(a)).addScaledVector(out,d*r*Math.cos(a)).toArray()
  },{wrap:true,uv:(_,u,t)=>[u*Math.min(1,w*2.5),t]})
}

export function makeHair() {
  const group=new Group(),mat=hairSurface(true)
  group.name='Black silk'
  mantle(group,mat)
  // The part runs back from the right third of the brow. A longer diagonal
  // sweep crosses the left brow, the short return tucks above the right ear.
  fringe(group,mat,-1,[
    [.264,2.135,.246],[.302,1.939,.712],[.285,1.688,.937],[.185,1.403,1.017],
    [-.048,1.198,1.025],[-.362,1.085,.967],[-.635,1.008,.83],[-.853,.922,.58],
    [-.968,.801,.245],[-1.026,.716,-.175],
  ],[
    [.266,2.139,.244],[-.191,2.2,.122],[-.62,2.045,.097],[-.909,1.797,.021],
    [-1.036,1.477,.005],[-1.084,1.134,-.071],[-1.092,.943,-.155],[-1.061,.82,-.178],
    [-1.047,.732,-.191],[-1.026,.716,-.175],
  ])
  fringe(group,mat,1,[
    [.262,2.136,.245],[.303,1.955,.682],[.3,1.666,.912],[.417,1.409,.932],
    [.602,1.201,.882],[.792,1.023,.723],[.902,.949,.527],[.971,.91,.258],[1.017,.915,-.088],[.922,1.006,-.453],
  ],[
    [.262,2.135,.245],[.511,2.111,.14],[.764,1.92,.094],[.95,1.662,.031],
    [1.051,1.408,-.073],[1.062,1.211,-.18],[1.036,1.104,-.292],[1.005,1.052,-.366],
    [.968,1.007,-.402],[.922,1.006,-.453],
  ])
  piece(group,mat,'Brow sweep',[[.461,1.813,.816],[.312,1.56,.972],[.069,1.312,1.063],[-.171,1.131,1.029],[-.484,1.003,.913]],
    .072,.024,[0,0,1],'#181818')
  piece(group,mat,'Fine edge',[[.351,1.57,.976],[.223,1.369,1.048],[.079,1.208,1.061],[-.066,1.099,1.027],[-.228,1.047,.982]],
    .019,.011,[0,0,1],'#191919')
  piece(group,mat,'Tucked edge',[[.538,1.493,.854],[.661,1.227,.845],[.816,1.018,.698],[.959,.932,.411],[1.022,.977,.155]],
    .02,.014,[.46,0,1],'#1b1b1b')
  for(const s of sides) {
    piece(group,mat,'Soft edge '+s,[[s*.83,1.254,.583],[s*.991,.865,.239],[s*1.039,.606,-.045],
      [s*1.031,.369,-.084],[s*1.005,.183,-.097],[s*1.054,.046,-.134]],.056,.051,[s*.5,0,1],'#191919')
    piece(group,mat,'Under fringe '+s,[[s*.83,1.297,.388],[s*.973,1.038,.317],[s*.964,.839,.241],
      [s*.91,.725,.169],[s*.823,.653,.15]],.237,.078,[s,0,.34],'#191919')
    piece(group,mat,'Face frame '+s,[[s*.886,1.18,.643],[s*.892,.898,.546],[s*.872,.682,.499],[s*.857,.494,.418],[s*.826,.287,.347]],.046,.041,[s*.52,0,1],'#191919')
    piece(group,mat,'Temple wisp '+s,[[s*.873,.916,.603],[s*.837,.68,.547],[s*.819,.475,.45],[s*.809,.326,.361]],.012,.012,[s*.36,0,1],'#191919')
    piece(group,mat,'Front length '+s,[[s*1.003,1.087,.034],[s*1.059,.635,-.065],[s*1.083,.011,-.103],
      [s*1.136,-.578,-.124],[s*1.162,-1.045,-.139],[s*1.022,-1.418,-.25],[s*.818,-1.675,-.285]],
      .119,.078,[s*.41,0,1],'#191919')
    piece(group,mat,'Outer length '+s,[[s*.985,.827,-.179],[s*1.116,.024,-.168],[s*1.232,-.789,-.273],
      [s*1.214,-1.186,-.33],[s*1.095,-1.487,-.368],[s*.907,-1.668,-.419]],.093,.059,[s,0,.29],'#191919')
  }
  return group
}

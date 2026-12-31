import { Color, Group, Mesh, MeshStandardMaterial, TubeGeometry } from 'three'
import { curve, oval, patch, pigment, pi, sides, tau, type Point } from '../sculpt'

export function spectacles() {
  const group=new Group()
  group.name='Round spectacles'
  const acetate=pigment('#ffffff',.31)
  acetate.metalness=.12
  const dark=new Color('#111113'),edge=new Color('#302a29')
  const wire=new MeshStandardMaterial({color:'#241c21',roughness:.29,metalness:.18})
  function arm(name:string,r:number,p:Point[]) {
    const mesh=new Mesh(new TubeGeometry(curve(p),32,r,10,false),wire)
    mesh.name=name
    group.add(mesh)
  }
  // A soft oval follows the cheeks and wraps gently towards the hinges.
  const front=(x:number,y:number)=>1.063-.265*x*x+.043*(y-.74)
  const ring=(a:number)=>{
    const x=.387+.2462*Math.cos(a)*(1+.023*Math.sin(a))
    const y=.696+.2238*Math.sin(a)+.012*Math.cos(a)
    return [x,y]
  }
  for(const s of sides) {
    patch(group,'Frame '+s,acetate,12,96,(u,v,c)=>{
      const t=tau*v,a=tau*u
      const [px,py]=ring(t)
      const radius=.011+.0022*Math.sin(t)
      const x=px+Math.cos(t)*radius*Math.sin(a)
      const y=py+Math.sin(t)*radius*Math.sin(a)
      c.copy(dark).lerp(edge,.32*(1-Math.sin(t))+.14*Math.cos(a))
      return [s*x,y,front(x,y)+.0145*Math.cos(a)]
    },{wrap:true,reverse:s===-1})
    const glass=pigment('#f2f4ff',.23)
    glass.transparent=true
    glass.opacity=.012
    glass.depthWrite=false
    const lens=patch(group,'Clear lens '+s,glass,64,8,(u,v)=>{
      const [px,py]=ring(u*tau)
      const x=.387+(px-.387)*v,y=.696+(py-.696)*v
      return [s*x,y,front(x,y)+.012*(1-v*v)]
    },{wrap:true,reverse:s===1})
    lens.renderOrder=2
    arm('Temple '+s,.015,[[s*.621,.762,.958],[s*.716,.771,.895],[s*.808,.754,.729],
      [s*.871,.735,.432],[s*.892,.687,.151],[s*.871,.645,.02],[s*.851,.525,-.102]])
    oval(group,'Hinge '+s,'#2a2025',[s*.634,.762,.96],[.027,.025,.029])
    oval(group,'Rivet '+s,'#c9ada0',[s*.641,.767,.988],[.01,.006,.004])
  }
  arm('Bridge',.013,[[-.143,.706,1.059],[-.101,.737,1.074],[-.037,.752,1.082],
    [0,.755,1.083],[.037,.752,1.082],[.101,.737,1.074],[.143,.706,1.059]])
  group.position.y=.003
  return group
}

import { clothSurface } from '../textile'
import { Group, Mesh, MeshStandardMaterial, TubeGeometry } from 'three'
import { clamp, curve, oval, patch, pigment, section, sides, tau, type Point } from '../sculpt'

// A small display bust, deliberately outside the head hierarchy.
export function shirtStand() {
  const g=new Group()
  g.name='Blue shirt stand'
  g.scale.set(.692,.928,1)
  g.position.y=.128
  const blue=pigment('#5584d9'),skin=pigment('#ffdac6',.87)
  const shape=[[0,1.125,.467],[.31,1.104,.46],[.57,.986,.425],[.718,.805,.363],[.85,.49,.299],[1,.213,.207]]
  patch(g,'Neck',skin,64,28,(u,t,c)=>{
    const a=tau*u,y=-.534+.829*t
    const r=.231+.123*(1-clamp((y+.522)/.463))**1.36
    c.setScalar(1-.27*clamp(1.86*t-.49))
    return [Math.sin(a)*r,y,Math.cos(a)*r*.895]
  },{wrap:true})
  patch(g,'Blue shirt',blue,120,48,(u,t,c)=>{
    const a=tau*u,k=Math.cos(a)
    const cut=Math.max(0,k)**4*t**5
    const x=section(shape,t,1)*Math.sin(a)
    const z=section(shape,t,2)*k
    c.setScalar(.98-.051*Math.cos(a*13)*t**6-.085*clamp((t-.73)/.23))
    return [x,-1.19+1.103*t-.27*(1-t)**4-.279*cut,z+.122*cut]
  },{wrap:true})
  for(const s of sides) {
    const neck:Point[]=[[0,-.369,.378],[s*.078,-.308,.363],[s*.157,-.187,.309],[s*.189,-.088,.24],[s*.219,-.045,.176],[s*.221,-.058,-.075],[s*.123,-.057,-.184],[0,-.059,-.215]]
    const edge:Point[]=[[s*.34,-.482,.46],[s*.408,-.38,.427],[s*.45,-.281,.354],[s*.398,-.18,.229],[s*.337,-.13,.055],[s*.301,-.148,-.132],[s*.202,-.143,-.252],[0,-.14,-.282]]
    const a=curve(neck),b=curve(edge)
    patch(g,'Folded collar '+s,pigment('#739ded'),24,52,(u,v,c)=>{
      const p=a.getPoint(v).lerp(b.getPoint(v),u)
      p.z+=.05*Math.sin(Math.PI*u)*Math.cos(Math.PI*v)
      c.setScalar(.908+.096*Math.cos(4*u)+.053*Math.sin(4*v))
      return p.toArray()
    },{reverse:s===-1})
    const placket=curve([[s*.057,-.383,.392],[s*.06,-.58,.45],[s*.06,-.8,.46],[s*.06,-1.45,.47]])
    g.add(new Mesh(new TubeGeometry(placket,24,.004,6,false),new MeshStandardMaterial({color:s===1?'#82aae5':'#557ec4'})))
  }
  for(const y of [-.449,-.756,-1.063])oval(g,'Shirt button','#e4eeff',[0,y,y>-.56?.421:.465],[.03,.023,.014])
  g.traverse(m=>{
    if(!(m instanceof Mesh))return
    if(/^(Blue shirt|Folded collar)/.test(m.name))clothSurface(m,.51)
    m.receiveShadow=true
  })
  return g
}

import { Color, Group } from 'three'
import { bell, clamp, oval, patch, pigment, pi, section, sides, tau } from './sculpt'

export function makeBow() {
  const group=new Group()
  group.name='Lavender bow'
  // The half-up tie anchors the bow to the swept hair in profile.
  oval(group,'Hair tie','#53384e',[0,1.225,-1.307],[.218,.131,.248])
  const satin=pigment('#ffffff',.54)
  const loops=[[0,.008,.042],[.15,.144,.088],[.51,.245,.14],[.77,.306,.167],[.9,.301,.153],[.967,.233,.126],[1,.003,.013]]
  for(const s of sides) {
    patch(group,'Bow loop '+s,satin,48,40,(u,t,c)=>{
      const a=(u-.5)*tau,h=Math.sin(a),fold=Math.cos(a)
      const y=section(loops,t,1)*h
      const pinch=(.034*bell((h-.22)/.32,0)-.019*bell((h+.33)/.26,0))*(1-t**3)
      const x=.741*t+.058+.029*h
      c.set('#c797ed').lerp(new Color('#874aac'),clamp(.33*(1-t)+pinch*5.4+.18*h*h))
      return [s*x,1.232+y+.112*t,-1.481+.046*t*t-(section(loops,t,2)-pinch)*fold]
    },{wrap:true,reverse:s===-1})
    patch(group,'Ribbon tail '+s,satin,28,42,(u,t,c)=>{
      const a=tau*u,r=Math.sin(a),v=Math.cos(a)
      const x=.076+.582*t+.029*Math.sin(t*pi*1.95)+(.09+.052*t)*r
      const z=-1.497-.062*Math.sin(t*tau+.13)-.072*t-.026*v+.05*r*Math.cos(t*pi)
      c.set('#bb83e0').lerp(new Color('#9958bd'),.32*(1-t)+.12*r)
      return [s*x,1.26-1.238*t+.101*t**9*(1-Math.abs(r))+.052*r,z]
    },{wrap:true,reverse:s===-1})
  }
  patch(group,'Bow knot',satin,36,22,(u,v,c)=>{
    const a=u*tau,b=(v-.5)*pi,r=Math.max(.001,Math.cos(b))**.59
    c.set('#d09cf1').multiplyScalar(.9+.073*Math.cos(3*a))
    return [.145*Math.sin(a)*r,1.225+.149*Math.sin(b),-1.568+.12*r*Math.cos(a)]
  },{wrap:true})
  return group
}

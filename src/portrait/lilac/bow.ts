import { Color, Group } from 'three'
import { bell, clamp, oval, patch, pigment, pi, section, sides, tau } from '../sculpt'

export function bow() {
  const group=new Group()
  group.name='Lilac ribbon'
  const silk=pigment('#ffffff',.65),shadow=new Color('#723c9b')
  const shape=[[0,.094,.018],[.17,.144,.091],[.46,.221,.12],[.751,.312,.173],
    [.851,.327,.155],[.941,.291,.112],[.986,.208,.065],[1,.003,.003]]
  oval(group,'Clip','#472c54',[0,1.304,-1.125],[.222,.12,.21])
  for(const s of sides) {
    patch(group,'Pleated loop '+s,silk,40,36,(u,t,c)=>{
      const a=tau*u,h=Math.sin(a),b=Math.cos(a)
      const crease=bell((h-.17+.178*t)/.237,0)
      const x=.054+.698*t+.014*h*(1-t**9)
      const y=1.292+.061*t+h*section(shape,t,1)
      const z=-1.286+.067*t*t-b*section(shape,t,2)*(1-.57*crease*(1-t**3))
      c.set('#bb86eb').lerp(shadow,clamp(.53*(1-t)**3+.25*crease*(1-t**5)+.165*h*h))
      return [x*s,y,z]
    },{wrap:true,reverse:s===-1})
    patch(group,'Folded ribbon '+s,silk,24,34,(u,t,c)=>{
      const a=tau*u,h=Math.sin(a)
      const x=.063+.301*t+.056*Math.sin(pi*t)+( .09+.05*t)*h
      const y=1.271-1.012*t+.099*t**10*(1-Math.abs(h))-.025*h
      const z=-1.256-.048*Math.sin(t*tau)-.086*t-.026*Math.cos(a)+h*.047*Math.sin(t*4.1)
      c.set('#b888e7').lerp(shadow,.37*(1-t)**4+.08*h*h+.07*Math.sin(4*h))
      return [s*x,y,z]
    },{wrap:true,reverse:s===1})
  }
  patch(group,'Gathered knot',silk,36,23,(u,v,c)=>{
    const a=u*tau,b=(v-.5)*pi,r=Math.max(.0001,Math.cos(b))**.358
    c.set('#c090ea').multiplyScalar(.95-.047*Math.sin(a*4))
    return [.133*Math.sin(a)*r,1.289+.153*Math.sin(b),-1.39+.116*Math.cos(a)*r]
  },{wrap:true})
  group.position.y=.055
  return group
}

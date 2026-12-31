import { clothSurface } from '../textile'
import { CatmullRomCurve3, Group, Mesh, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three'
import { clamp, oval, patch, pigment, pi, section, sides, tau } from '../sculpt'

// This stand is only used for judging the portrait. It is not part of the exported asset.
export function standIn() {
  const g=new Group()
  g.name='Portrait stand'
  g.scale.set(.794,.942,1)
  g.position.y=.044
  const skin=pigment('#ffdbc8',.92)
  const cloth=pigment('#b47de5',.88)
  const shape=[[0,.747,.39],[.42,.742,.372],[.53,.669,.315],[.68,.239,.235],[.816,.176,.18],[1,.17,.167]]
  patch(g,'Neck',skin,72,45,(u,t,c)=>{
    const a=tau*u
    c.setScalar(.998-.23*clamp((t-.49)*2.3))
    return [Math.sin(a)*section(shape,t,1),-1.018+1.302*t,.02+section(shape,t,2)*Math.cos(a)]
  },{wrap:true})
  const bodice=[[0,.764,.415],[.378,.742,.397],[.484,.72,.376],[.573,.602,.314],[.648,.327,.238],[.665,.231,.229]]
  const shell=(a:number,t:number):[number,number,number]=>{
    const b=Math.cos(a),end=.652-.164*Math.max(0,b)**5
    const y=t*end,r=1+.012*Math.sin(23*a)*Math.max(0,1-t)
    return [Math.sin(a)*section(bodice,y,1)*r,-1.002+1.285*y,.027+section(bodice,y,2)*b*r]
  }
  patch(g,'Lavender neckline',cloth,120,40,(u,t,c)=>{
    c.setScalar(1-.046*Math.cos(24*tau*u)*t)
    return shell(u*tau,t)
  },{wrap:true})
  const trim=new Mesh(new TubeGeometry(new CatmullRomCurve3(Array.from({length:100},(_,i)=>new Vector3(...shell(i*tau/100,1))),true),108,.012,7,true),new MeshStandardMaterial({color:'#d1abee'}))
  g.add(trim)
  for(const s of sides) {
    patch(g,'Sleeve '+s,cloth,52,26,(u,t,c)=>{
      const a=tau*u,b=(t-.5)*pi,r=Math.cos(b)*(1+.036*Math.cos(a*8))
      c.setScalar(.96-.036*Math.sin(a*8))
      return [s*(.688-.098*Math.sin(b))+.272*r*Math.sin(a),-.637+.389*Math.sin(b),.023+.36*r*Math.cos(a)]
    },{wrap:true})
    const chain=new CatmullRomCurve3([
      new Vector3(.185*s,-.123,-.018),new Vector3(.222*s,-.179,.166),
      new Vector3(.219*s,-.229,.293),new Vector3(.13*s,-.312,.397),new Vector3(0,-.391,.448)])
    g.add(new Mesh(new TubeGeometry(chain,44,.008,7,false),new MeshStandardMaterial({color:'#e3b383',metalness:.14,roughness:.48})))
  }
  for(let i=0;i<5;i++) {
    const a=tau*i/5+.23
    oval(g,'Petal','#d2a5f3',[.063*Math.sin(a),-.445+.063*Math.cos(a),.449],[.052,.062,.029],-a)
  }
  oval(g,'Pollen','#ffe3a2',[0,-.445,.481],[.045,.036,.023])
  g.traverse(m=>{
    if(!(m instanceof Mesh))return
    if(/^(Lavender neckline|Sleeve)/.test(m.name))clothSurface(m,.51)
    m.receiveShadow=true
  })
  return g
}

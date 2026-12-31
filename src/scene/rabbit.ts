import { Group, MathUtils } from 'three'
import { createCoat } from './rabbitCoat'
import { rabbitFace } from './rabbitFace'
import type { Placeholder } from './models'
import type { RabbitStride } from './rabbitMotion'

const smooth=MathUtils.smoothstep
function pulse(t:number,start:number,peak:number,end:number){
  return smooth(t,start,peak)*(1-smooth(t,peak,end))
}

export function createRabbit():Placeholder{
  const root=new Group(),head=new Group(),coat=createCoat()
  root.name='meadow rabbit'
  head.name='rabbit head'
  const body=coat.body(),tail=coat.tail()
  root.add(body,tail,head)
  head.add(coat.face())
  const expression=rabbitFace(head)
  const limbs=[-1,1].map(side=>{
    const ear=coat.ear(side),thigh=coat.haunch(),hind=coat.paw(true)
    const arm=coat.foreleg(),paw=coat.paw(false)
    ear.position.set(side*.118,.157,-.054)
    head.add(ear)
    root.add(thigh,hind,arm,paw)
    return {ear,thigh,hind,arm,paw,side,velocity:0,angle:-.16}
  })
  let graze=0,sleep=0,age=0,last=''
  return {object:root,update(dt,time,state){
    if(last!==state){last=state;age=0}
    age+=dt
    const stride=root.parent?.userData.rabbitStride as RabbitStride|undefined
    const curious=stride?.attention??0
    const phase=stride?.phase??0,power=stride?.power??0,turn=stride?.turn??0,step=stride?.step??0
    const coil=power*pulse(phase,0,.135,.28)
    const push=power*pulse(phase,.135,.32,.54)
    const reach=power*pulse(phase,.34,.67,.84)
    const tuck=power*pulse(phase,.47,.69,.89)
    const kick=power*pulse(phase,.16,.369,.61)
    const soften=power*pulse(phase,.69,.84,1)
    const compress=coil+.83*soften
    const strideLift=power*pulse(phase,.18,.48,.79)
    const breath=Math.sin(time*2.64+.29*Math.sin(time*.86))
    const look=Math.sin(time*.94+.69*Math.sin(time*.73))
    const nibble=Math.sin(age*13+.61*Math.sin(age*3.8))
    const bite=pulse(age%2.63,.23,.78,2.36)
    const feed=state==='grazing'?(.76+.24*bite):0
    graze=MathUtils.damp(graze,feed,5.2,dt)
    sleep=MathUtils.damp(sleep,state==='sleeping'?1:0,3.25,dt)
    const low=graze+sleep,alert=(1-low)*(1-strideLift)
    const sniff=Math.sin(time*11.6)*(.61+.39*Math.sin(time*2.13))*(1-sleep)
    const chew=graze*nibble
    const blink=Math.max(pulse(time%4.37,2.26,2.345,2.47),pulse(time%7.83,5.05,5.14,5.29))
    expression(Math.max(blink,smooth(sleep,.22,.81)),sniff,chew,smooth(graze,.63,.89)*smooth(bite,.03,.55))

    body.position.set(0,.304+.005*breath-.063*compress-.055*graze-.098*sleep,-.093-.047*coil+.029*reach)
    body.scale.set(1+.062*compress+.049*sleep,1+.023*breath-.17*compress-.11*graze-.22*sleep,1+.16*strideLift+.11*low)
    body.rotation.set(.16*graze-.23*push+.18*reach,.05*turn,-.044*step)
    tail.position.set(.023*Math.sin(time*3.1),body.position.y+.024+.075*push-.045*reach,-.431-.043*strideLift-.037*low)
    tail.rotation.z=.14*breath
    head.position.set(.016*look*alert+.036*turn,
      .58+.009*breath-.074*compress+.035*push-.052*reach-.247*graze-.277*sleep+.012*chew,
      .154+.194*graze+.126*sleep+.105*strideLift+.031*soften)
    head.rotation.set(.022*sniff+.65*graze+.16*sleep-.17*push+.11*reach+.039*chew-.26*curious,
      .22*look*alert*(1-curious)+.27*turn+.24*sleep,
      -.16*sleep+.059*Math.sin(time*1.43)*alert-.082*turn+curious*(.26+.09*Math.sin(age*4)))

    for(const leg of limbs){
      const {side,ear,arm,paw,hind,thigh}=leg
      const lift=Math.max(0,step*side),backLift=Math.max(0,-step*side)
      const splay=.011*side*strideLift
      thigh.position.set(side*(.195+.021*compress),.196-.031*compress-.028*sleep+.027*tuck,-.161-.089*kick+.088*tuck)
      thigh.rotation.x=.38+.44*kick-.41*tuck
      thigh.scale.y=1-.119*compress-.13*sleep+.13*kick
      hind.position.set(side*.196,.067+.024*backLift+.038*kick+.079*tuck,
        -.104-.309*kick+.099*tuck-.06*sleep-.04*side*step)
      hind.position.y+=stride?.floor?.(hind.position.x,hind.position.z)??0
      hind.rotation.x=-.5*kick-.24*tuck
      hind.rotation.y=side*(.13+.22*sleep)
      const z=.195+.071*graze+.066*sleep+.15*reach-.088*push+.028*side*step+splay
      const x=side*(.113+.019*sleep)
      const y=.061+.045*lift+.097*push+.026*reach+(stride?.floor?.(x,z)??0)
      paw.position.set(x,y,z)
      paw.rotation.set(-.33*reach+.52*push,.093*side,.04*side*lift)
      const shoulder=.281-.055*compress-.037*graze-.075*sleep
      const front=.137+.052*graze+.047*strideLift
      arm.position.set(side*.115,shoulder,front)
      arm.rotation.x=-Math.atan2(z-.041-front,shoulder-y)
      arm.scale.y=Math.hypot(z-.041-front,shoulder-y)/.206

      // Damped follow-through at takeoff and touchdown, with independent ear flicks.
      const flick=pulse((time+(side===1?1.96:0))%5.3,1.11,1.21,1.52)*(1-sleep)
      const target=-.17-.62*strideLift-.42*graze-1.13*sleep+.28*soften+.32*flick+side*.064*look
      const frequency=side===1?16:19
      const error=leg.angle-target,decay=Math.exp(-frequency*dt)
      const drift=leg.velocity+frequency*error
      leg.angle=target+(error+drift*dt)*decay
      leg.velocity=(leg.velocity-frequency*drift*dt)*decay
      ear.rotation.set(leg.angle,side*(.14+.15*flick),-side*(.22+side*.073+.31*flick+.49*sleep+.055*breath)-.073*turn)
    }
  }}
}

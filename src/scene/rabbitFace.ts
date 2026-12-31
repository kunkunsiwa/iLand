import { Group, MeshStandardMaterial, Vector3 } from 'three'
import { animalPart } from './animalParts'
import { faceDepth } from './rabbitCoat'

function daisy(){
  const flower=animalPart()
  for(const s of [-1,1]){
    flower.oval('#88a553',[s*.057,-.029,-.014],[.045,.018,.012],[0,0,s*.32])
  }
  for(let j=0;j<10;j++){
    const a=Math.PI*j/5
    flower.oval(j%2?'#fff8dc':'#fffef1',[.044*Math.cos(a),.044*Math.sin(a),.004*(j%2)],[.036,.016,.01],[0,-.22,a])
  }
  flower.oval('#f0a032',[0,0,.012],[.031,.031,.019])
  for(let j=0;j<13;j++){
    const a=j*2.4,r=.006*Math.sqrt(j)
    flower.oval('#ffcb49',[r*Math.cos(a),r*Math.sin(a),.029-r*.22],[.006,.006,.005],[0,0,0],6)
  }
  const mesh=flower.finish('wild daisy')
  mesh.position.set(-.209,.175,faceDepth(-.209,.175)+.01)
  mesh.quaternion.setFromUnitVectors(new Vector3(0,0,1),new Vector3(-.54,.65,.68).normalize())
  return mesh
}

export function rabbitFace(head:Group){
  const ink='#391e27',mouth=animalPart(),nose=animalPart(),clover=animalPart()
  nose.oval('#d47577',[0,0,0],[.023,.012,.012],[0,0,0],18)
  nose.oval('#f69389',[0,.004,.002],[.021,.01,.012])
  nose.oval('#fff0db',[-.006,.008,.013],[.006,.003,.002])
  nose.oval('#d47577',[0,-.008,0],[.011,.009,.01])
  const button=nose.finish('twitching nose')
  const eyes=[-1,1].map(s=>{
    const eye=animalPart(),lid=animalPart()
    eye.oval('#43222a',[0,0,0],[.043,.054,.023],[0,0,0],24)
    eye.oval('#975332',[0,-.009,.006],[.038,.043,.019],[0,0,0],24)
    eye.oval('#2d1921',[0,.007,.011],[.034,.041,.017],[0,0,0],20)
    eye.oval('#fffdf7',[-.012,.021,.027],[.012,.014,.006])
    eye.oval('#ffdec2',[.013,-.019,.024],[.005,.006,.004])
    const iris=eye.finish('chestnut eye',new MeshStandardMaterial({vertexColors:true,roughness:.34}))
    const pivot=new Group()
    const x=.158*s,y=.009
    pivot.position.set(x,y,faceDepth(x,y)+.001)
    pivot.rotation.y=s*.46
    lid.line(ink,.0048,[[-.04,.003,-.002],[0,-.012,.002],[.04,.003,-.002]])
    const eyelid=lid.finish('sleepy eyelid')
    pivot.add(iris,eyelid)
    head.add(pivot)
    const lips=(x:number,y:number):[number,number,number]=>[x*s,y,faceDepth(x,y)+.002]
    mouth.line('#864849',.0034,[lips(0,-.079),lips(.022,-.092),lips(.043,-.086),lips(.051,-.078)])
    for(const [u,v] of [[.077,-.062],[.096,-.077],[.079,-.09]]){
      mouth.oval('#be907a',lips(u,v),[.0033,.0033,.0033],[0,0,0],6)
    }
    return {pivot,iris,eyelid}
  })
  mouth.line('#864849',.003,[ [0,-.057,faceDepth(0,-.057)+.002],[0,-.07,faceDepth(0,-.07)+.002],[0,-.08,faceDepth(0,-.08)+.002] ])
  clover.line('#597636',.004,[[0,0,0],[.088,.003,.034],[.163,.043,.058]])
  for(const s of [-1,1])clover.oval(s<0?'#a6cb54':'#89b34d',[.118,s*.025,.043],[.062,.021,.025],[0,-.19,.55*s])
  const sprig=clover.finish('clover leaves')
  sprig.position.set(0,-.087,faceDepth(0,-.087)+.004)
  head.add(daisy(),button,mouth.finish('little smile'),sprig)
  return (blink:number,sniff:number,chew:number,bite:number)=>{
    button.position.set(0,-.053+.003*sniff,faceDepth(0,-.053)+.006+.002*sniff)
    button.scale.x=1+.069*sniff
    for(const {iris,eyelid} of eyes){
      iris.scale.y=Math.max(.001,1-blink)
      iris.position.y=-blink*.009
      iris.visible=blink<.97
      eyelid.scale.x=Math.max(.001,(blink-.65)/.35)
      eyelid.visible=blink>.65
    }
    sprig.visible=bite>.02
    sprig.scale.setScalar(bite*(.87+.125*chew))
    sprig.rotation.z=.12*chew
  }
}

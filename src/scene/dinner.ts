import {
  AdditiveBlending, Color, DoubleSide, Float32BufferAttribute, Group, MeshBasicMaterial, MeshStandardMaterial,
  PointLight, ShaderMaterial, SphereGeometry, Mesh, PlaneGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batchFurniture, curve, diningFurniture, oval, turned } from './diningFurniture'
import { matte, part } from './meshParts'
import type { Placeholder } from './models'

function setTable(table:Group) {
  const china=matte('#fff9ee'),rose=matte('#d96774'),linen=matte('#ffb09d')
  const gold=new MeshStandardMaterial({color:'#ecb45c',metalness:.47,roughness:.31})
  const silver=new MeshStandardMaterial({color:'#e9ded2',metalness:.42,roughness:.23})
  const glass=new MeshStandardMaterial({color:'#ffdabe',transparent:true,opacity:.24,roughness:.1,side:DoubleSide,depthWrite:false})
  const wine=matte('#8c1537','#74162b',.20),wax=matte('#ffe9c2','#ffac4d',.23)
  const steak=matte('#934128'),grill=matte('#552516'),leaf=matte('#71913b'),tomato=matte('#ec462d')
  const squash=matte('#ffb039'),stem=matte('#517646'),bloom=matte('#ff668c')
  const wick=matte('#452717')
  for(const side of [-1,1]){
    const place=new Group()
    place.position.set(side*.493,.961,.064)
    place.rotation.y=side*1.41
    table.add(place)
    turned(place,china,[[0,.002],[.125,.002],[.2,.021],[.232,.04],[.235,.05],[.207,.052],[.157,.023],[0,.021]],0,0,0,48)
    turned(place,gold,[[.232,.051],[.232,.054],[.225,.054],[.225,.051]],0,0,0,48)
    part(place,new RoundedBoxGeometry(.253,.071,.151,3,.033),steak,0,.064,.022).rotation.y=.28
    for(let j=-2;j<=2;j++){
      const x=j*.042
      curve(place,grill,.003,[[x-.022,.098,-.022-x*.27],[x,.101,.022-x*.27],[x+.022,.098,.068-x*.27]],4)
    }
    for(let j=0;j<6;j++){
      const a=j*.56
      oval(place,leaf,.133*Math.cos(a),.051,-.125*Math.sin(a),.044,.025,.035)
      oval(place,j%2?tomato:squash,.132*Math.cos(a),.078,-.123*Math.sin(a),.028,.025,.025)
    }
    for(const sign of [-1,1]){
      const onNapkin=sign===-side
      const x=sign*(onNapkin?.298:.272), y=onNapkin?.046:.013
      if(onNapkin){
        part(place,new RoundedBoxGeometry(.136,.021,.241,2,.01),rose,x,.013,.032)
        part(place,new RoundedBoxGeometry(.14,.014,.055,2,.005),linen,x,.028,.056)
      }
      part(place,new RoundedBoxGeometry(.022,.013,.23,2,.006),silver,x,y,.066)
      if(sign===1)part(place,new RoundedBoxGeometry(.038,.008,.152,2,.004),silver,x-.01,y,-.107)
      else for(let k=-1;k<=1;k++)curve(place,silver,.004,[[x,y,-.04],[x+k*.013,y,-.075],[x+k*.013,y+.014,-.145]],4)
    }
    const x=.36*side,z=-.357
    turned(table,glass,[[0,0],[.084,0],[.084,.011],[.016,.021],[.009,.136],[.072,.167],[.091,.22],[.077,.324]],x,.961,z)
    turned(table,wine,[[0,.148],[.06,.165],[.084,.214],[.084,.239],[0,.239]],x,.961,z)
    turned(table,silver,[[.077,.322],[.078,.326],[.075,.327]],x,.961,z)
    turned(table,silver,[[.006,.026],[.007,.14]],x,.961,z)
    const cx=side*.16
    turned(table,gold,[[0,0],[.082,0],[.086,.016],[.052,.03],[.023,.059],[.015,.13],[.048,.153],[.048,.178],[.03,.19],[0,.19]],cx,.961,-.108)
    turned(table,wax,[[0,0],[.027,0],[.026,.308],[.016,.304],[0,.302]],cx,1.14,-.108)
    turned(table,wick,[[.004,0],[.003,.032]],cx,1.438,-.108,8)
  }
  turned(table,glass,[[0,0],[.072,0],[.094,.061],[.089,.112],[.038,.152],[.037,.18]],0,.961,.121)
  turned(table,gold,[[.039,.168],[.04,.183],[.034,.184]],0,.961,.121)
  for(let i=0;i<5;i++){
    const a=i*2.4,x=.096*Math.cos(a),z=.121+.058*Math.sin(a),y=1.198+.061*Math.sin(i*1.66)
    curve(table,stem,.005,[[0,.976,.121],[x*.21,1.125,.121],[x,y,z]],6)
    for(let j=0;j<5;j++){
      const angle=j*1.257
      oval(table,i%2?bloom:linen,x+.035*Math.cos(angle),y+.014*Math.sin(angle),z+.019*Math.sin(angle),.033,.028,.022)
    }
    oval(table,squash,x,y,z+.019,.02,.021,.018)
  }
}

export function createDinner():Placeholder {
  const root=diningFurniture()
  root.name='双人烛光晚餐'
  setTable(root)
  batchFurniture(root)
  const flameMaterial=new MeshBasicMaterial({vertexColors:true})
  const haloMaterial=new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv-.5;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*.57*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 coord;
      void main(){
        float d=length(coord);
        gl_FragColor=vec4(1.,.48,.12,.48*exp(-d*8.)*(1.-smoothstep(.33,.5,d)));
        #include <colorspace_fragment>
      }`,
  })
  const quad=new PlaneGeometry(1,1)
  const flames=[-1,1].map(side=>{
    const shape=new SphereGeometry(1,14,14)
    const pos=shape.attributes.position,colors:number[]=[]
    const heart=new Color(7,3.6,.86),tip=new Color(3.8,.53,.04)
    for(let i=0;i<pos.count;i++){
      const t=(pos.getY(i)+1)*.5,taper=.028*(1.08-.89*t)
      pos.setXYZ(i,pos.getX(i)*taper,t,pos.getZ(i)*taper)
      const c=heart.clone().lerp(tip,t*t)
      colors.push(c.r,c.g,c.b)
    }
    shape.setAttribute('color',new Float32BufferAttribute(colors,3))
    const rest=pos.array.slice()
    const flame=new Mesh(shape,flameMaterial)
    flame.name='candle flame'
    flame.position.set(side*.16,1.458,-.108)
    flame.scale.y=.111
    const glow=new Mesh(quad,haloMaterial)
    glow.position.copy(flame.position)
    root.add(flame,glow)
    return {flame,glow,rest,pos}
  })
  // A shared pool of warm light keeps the whole table readable at night.
  const pool=new PointLight('#ff9e42',1.13,2.65,2)
  pool.position.set(0,1.51,-.062)
  root.add(pool)
  return {
    object:root,
    update(_dt,time){
      const breeze=.009*Math.sin(time*2.35)+.004*Math.sin(time*4.18)
      pool.intensity=1.12
      for(const [i,{flame,glow,rest,pos}] of flames.entries()){
        const t=time*(1+i*.066)+i*2.7
        const flicker=.11*Math.sin(6.3*t)+.058*Math.sin(11.73*t)+.033*Math.cos(17.2*t)
        const bend=breeze+.009*Math.sin(t*5.13)+.005*Math.sin(t*9.76)
        // Keep the base on the wick and let the upper part trail the moving air.
        for(let j=0;j<pos.count;j++){
          const h=rest[j*3+1]
          pos.setX(j,rest[j*3]+bend*h*h)
        }
        pos.needsUpdate=true
        flame.scale.set(1-flicker*.45,.114*(1+flicker),1-flicker*.45)
        glow.position.set(flame.position.x+.27*bend,flame.position.y+flame.scale.y*.42,flame.position.z)
        glow.scale.setScalar(1+flicker*.88)
        pool.intensity+=flicker*.46
      }
    },
  }
}

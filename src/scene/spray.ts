import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three'
import { seeded } from './sky'

export function createSpray(lip:Vector3,axis:Vector3,side:Vector3,width:number,clock:{value:number},shade:{value:number}){
  const random=seeded(817),seeds:number[]=[]
  for(let i=0;i<450;i++)seeds.push(random(),random(),random(),i<190?0:i<396?1:2)
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(new Float32Array(450*3),3))
  geometry.setAttribute('seed',new Float32BufferAttribute(seeds,4))
  const points=new Points(geometry,new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{axis:{value:axis},side:{value:side},width:{value:width},clock,shade},
    vertexShader:`
      attribute vec4 seed;
      uniform float width,clock;
      uniform vec3 axis,side;
      varying float opacity,kind;
      void main(){
        kind=seed.w;
        float speed=kind<.5?1.28:kind<1.5?.48:.16;
        float t=fract(seed.x+clock*speed*(.74+.42*seed.y));
        float x=seed.y*2.-1.,y=0.,z=0.,size=0.;
        opacity=sin(t*3.14159);
        if(kind<.5){
          z=t*.62-.32;
          y=.036+.047*sin(3.14*t)-.43*max(0.,z)*t;
          size=.042+seed.z*.085;
          opacity*=.71;
        }else if(kind<1.5){
          y=.022+(.11+seed.z*.43)*t-8.51*t*t;
          z=(1.18+seed.z*.99)*t;
          x*=1.+.53*t;
          size=.024+.046*seed.z;
          opacity*=.84;
        }else{
          x*=1.18+t*1.83;
          y=-4.1-3.68*t-.91*seed.z;
          z=.87+t*.91+seed.z;
          size=1.23+t*1.91;
          opacity*=.13;
        }
        vec4 eye=modelViewMatrix*vec4(side*x*width+axis*z+vec3(0.,y,0.),1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*1050./max(1.,-eye.z),1.1,146.);
      }`,
    fragmentShader:`
      uniform float shade;
      varying float opacity,kind;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float mask=kind>1.5?pow(1.-smoothstep(0.,1.,r),2.):1.-smoothstep(.18,1.,r);
        gl_FragColor=vec4(vec3(.84,.96,1.)*shade,opacity*mask);
        #include <colorspace_fragment>
      }`,
  }))
  points.position.copy(lip)
  points.frustumCulled=false
  points.renderOrder=3
  return points
}

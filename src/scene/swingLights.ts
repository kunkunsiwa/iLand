import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, InstancedMesh,
  Mesh, MathUtils, MeshStandardMaterial, Object3D, PointLight, Points, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three'

export function createSwingLights(ropes:Vector3[][]) {
  const root=new Group()
  root.name='swing-rope-lights'
  const cable=new MeshStandardMaterial({color:'#ad8e62',roughness:.93})
  const glass=new MeshStandardMaterial({
    color:'#e4c597',emissive:'#ffb961',emissiveIntensity:0,roughness:.37,
  })
  const bulbs:Vector3[]=[]
  for(const [side,points] of ropes.entries()) {
    const strand=new CatmullRomCurve3(points)
    const length=strand.getLength()
    const steps=Math.ceil(length*50)
    const wrapPoints:Vector3[]=[]
    for(let i=0;i<=steps;i++) {
      const t=i/steps
      const point=strand.getPointAt(t)
      const phase=t*length*2*Math.PI/.38+side*1.8
      const radius=.049-.014*MathUtils.smoothstep(point.y,1.71,2.03)
      point.x+=Math.cos(phase)*radius
      point.z+=Math.sin(phase)*radius
      wrapPoints.push(point)
    }
    const wrap=new CatmullRomCurve3(wrapPoints)
    const wire=new Mesh(new TubeGeometry(wrap,steps,.007,4,false),cable)
    root.add(wire)
    const count=Math.max(5,Math.round(length/.17))
    for(let i=0;i<count;i++) bulbs.push(wrap.getPointAt((i+.45)/count))
  }
  const lampMesh=new InstancedMesh(new SphereGeometry(.031,7,5),glass,bulbs.length)
  const dummy=new Object3D()
  dummy.scale.y=1.19
  for(const [i,position] of bulbs.entries()) {
    dummy.position.copy(position)
    dummy.updateMatrix()
    lampMesh.setMatrixAt(i,dummy.matrix)
  }
  const haloGeometry=new BufferGeometry()
  haloGeometry.setAttribute('position',new Float32BufferAttribute(bulbs.flatMap(p=>p.toArray()),3))
  const glow={value:0}
  const halos=new Points(haloGeometry,new ShaderMaterial({
    uniforms:{glow},transparent:true,depthWrite:false,blending:AdditiveBlending,toneMapped:false,
    vertexShader:`
      void main() {
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(295./-view.z,6.,37.);
      }
    `,
    fragmentShader:`
      uniform float glow;
      void main() {
        float distanceFromCenter=length(gl_PointCoord-.5)*2.;
        float edge=exp(-distanceFromCenter*distanceFromCenter*4.6)*(1.-smoothstep(.55,1.,distanceFromCenter));
        gl_FragColor=vec4(1.,.66,.24,glow*edge*.62);
        #include <colorspace_fragment>
      }
    `,
  }))
  halos.visible=false
  halos.renderOrder=4
  const spill=new PointLight('#ffb25b',0,2.05,2)
  spill.position.set(0,1.27,.16)
  root.add(lampMesh,halos,spill)

  return {
    root,
    update(night:number) {
      const level=MathUtils.smoothstep(night,.21,.94)
      glow.value=level
      halos.visible=level>.002
      glass.emissiveIntensity=level*2.40
      spill.intensity=level*.92
    },
  }
}

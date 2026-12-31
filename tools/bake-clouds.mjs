// Run with node tools/bake-clouds.mjs. Bake turbulent density and sunlight offline.
// Each tile stores sunlight, skylight, and opacity. The sky supplies the palette at runtime.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const W=512,H=320,D=152, slice=W*D
let seed=44847
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>x*x*(3-2*x)
const lerp=(a,b,t)=>a+(b-a)*t
const lattice=Float32Array.from({length:1<<18},()=>random()-.5)
function noise(x,y,z) {
  const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z)
  const i=(a+131*b+17317*c)&262143,u=smooth(x-a),v=smooth(y-b),w=smooth(z-c)
  const l=lattice,j=(i+17317)&262143
  return lerp(lerp(lerp(l[i],l[(i+1)&262143],u),lerp(l[(i+131)&262143],l[(i+132)&262143],u),v),
              lerp(lerp(l[j],l[(j+1)&262143],u),lerp(l[(j+131)&262143],l[(j+132)&262143],u),v),w)
}
const pixels=Buffer.alloc((W*3*4+1)*H*2)
const field=new Float32Array(slice*H)
const sunlight=new Float32Array(slice),sky=new Float32Array(slice)
function puff(x,y,z,r,stretch) {
  const radius=r+26
  for(let j=Math.max(0,Math.floor(y-radius*stretch));j<=Math.min(H-1,y+radius*stretch);j++){
    for(let k=Math.max(0,Math.floor(z-radius));k<=Math.min(D-1,z+radius);k++){
      const d2=((j-y)/stretch)**2+(k-z)**2
      for(let i=Math.max(0,Math.floor(x-radius));i<=Math.min(W-1,x+radius);i++){
        const idx=j*slice+k*W+i,d=r-Math.sqrt(d2+(i-x)**2)
        const h=Math.max(0,1-Math.abs(field[idx]-d)/10)
        field[idx]=Math.max(field[idx],d)+h*h*2.5
      }
    }
  }
}
function bake(tile) {
  field.fill(-30)
  const center=160+random()*175
  for(let i=0;i<17;i++){
    const x=62+i*24+random()*8
    const scale=Math.sin(Math.PI*(i+1)/18)
    const crown=Math.exp(-(((x-center)/(68+tile*6))**2))
    const r=18+scale*(24+random()*19)+crown*17
    const y=219-scale*random()*22-crown*(tile%2?40:83)
    puff(x,y,76,r,1)
    puff(x,222+random()*12,70,r*.92,.61)
    for(let n=0;n<13;n++){
      const theta=random()*Math.PI*2,offset=random()*r*.96
      puff(x+Math.cos(theta)*offset,y+Math.sin(theta)*offset,34+random()*78,r*(.15+random()*.45),.80+random()*.35)
    }
  }
  sunlight.fill(1);sky.fill(1)
  for(let y=0;y<H;y++){
    const row=(y+H*Math.floor(tile/3))*(W*3*4+1)+1+(tile%3)*W*4
    // Sweep right-to-left to read the previous row's light before overwriting it.
    for(let x=W-1;x>=0;x--){
      let a=0,key=0,fill=0
      for(let z=0;z<D;z++){
        const idx=z*W+x
        const sun=x<2?1:lerp(sunlight[idx-1],sunlight[idx-2],.14)
        let d=field[y*slice+idx]
        if(d>-24){
          const u=(x+tile*211)*.026,v=y*.026,w=z*.033
          d+=noise(u,v,w)*29+noise(u*2.19,v*2.19,w*2.19)*15+noise(u*4.6,v*4.6,w*4.6)*8+
             noise(u*9.5,v*9.5,w*9.5)*4+noise(u*20,v*20,w*20)*2
        }
        const density=clamp((d+6)/19)*clamp((D-z)/20)*clamp(z/20)
        const opacity=density*.116
        const weight=(1-a)*opacity
        key+=weight*sun; fill+=weight*sky[idx]; a+=weight
        sunlight[idx]=sun*(1-density*.065)
        sky[idx]*=1-density*.031
      }
      if(a<.002) continue
      const p=row+x*4
      pixels[p]=Math.round(255*Math.sqrt(key/a))
      pixels[p+1]=Math.round(255*Math.sqrt(fill/a))
      pixels[p+2]=Math.round(255*clamp(.93-y/H*.85))
      pixels[p+3]=Math.round(255*a*smooth(clamp(Math.min(x,W-1-x,y,H-1-y)/28)))
    }
  }
}
for(let i=0;i<6;i++) bake(i)
function chunk(name,data){
  const head=Buffer.alloc(8),tail=Buffer.alloc(4)
  head.writeUInt32BE(data.length);head.write(name,4)
  tail.writeUInt32BE(crc32(data,crc32(head.subarray(4))))
  return Buffer.concat([head,data,tail])
}
const header=Buffer.alloc(13)
header.writeUInt32BE(W*3);header.writeUInt32BE(H*2,4);header[8]=8;header[9]=6
writeFileSync(new URL('../public/cloud-light.png',import.meta.url),Buffer.concat([
  Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),
  chunk('IDAT',deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0)),
]))

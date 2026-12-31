// Run from the project root. This build is a separate, file://-safe viewer.
// The normal site keeps its smaller lazy-loaded chunks and streamed assets.
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const studio=process.argv.includes('--studio')
const outfile=resolve(process.argv[2]||'iLand-life.html')
const bundle=await build({
  configFile:false,base:'./',plugins:[vue(),{
    name:'local-models',
    transform(code,id){
      if(!id.endsWith(studio?'/src/duetViewer.ts':'/src/main.ts'))return
      return `import {DefaultLoadingManager} from 'three'
DefaultLoadingManager.setURLModifier(path=>window.islandAsset(path))
`+code
    },
  }],
  build:{write:false,modulePreload:false,rollupOptions:{input:studio?'duet.html':'index.html',output:{inlineDynamicImports:true}}},
})
const output=bundle.output
const js=output.find(o=>o.type==='chunk').code
const css=output.find(o=>o.fileName.endsWith('.css'))?.source??''
const data=(asset,type)=>'data:'+type+';base64,'+readFileSync('public/'+asset).toString('base64')
const assets=studio?['models/boy-rig.glb','models/girl-rig.glb']:[...readdirSync('public/models').filter(n=>/\.(glb|webp)$/.test(n)&&!n.endsWith('-mobile.glb')).map(n=>'models/'+n),'cloud-light.webp']
const resources=Object.fromEntries(assets.map(n=>[n,readFileSync('public/'+n).toString('base64')]))
const local=`const files=${JSON.stringify(resources)},urls={}
window.islandAsset=path=>{
 const k=path.startsWith('./')?path.slice(2):path
 if(urls[k])return urls[k]
 if(!files[k])return path
 const bytes=Uint8Array.from(atob(files[k]),c=>c.charCodeAt(0))
 delete files[k]
 return urls[k]=URL.createObjectURL(new Blob([bytes],{type:k.endsWith('.glb')?'model/gltf-binary':'image/webp'}))
}`
const html=String(output.find(o=>o.fileName===(studio?'duet.html':'index.html')).source)
 .replace(/<link [^>]*(?:preload|stylesheet|icon)[^>]*>/g,'')
 .replace(/<script [^>]*src=.*?<\/script>/,'')
 .replace('./arrival-wide.webp',data('arrival-wide.webp','image/webp'))
 .replace('arrival-phone.webp',data('arrival-phone.webp','image/webp'))
 .replace('</head>',()=>'<style>'+css+'</style></head>')
 .replace('</body>',()=>'<script>'+local+'</script><script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script></body>')
writeFileSync(outfile,html)
console.log('Wrote',outfile,html.length)

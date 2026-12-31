import type { TimeOfDay } from './sky'
import { seeded } from './sky'

const chords=[[50,57,64,66],[47,54,62,66],[43,50,57,62],[45,52,59,64]]
const tunes=[[74,78,81,78],[74,69,71,74],[71,74,78,76],[69,73,76,71]]
const hz=(note:number)=>440*2**((note-69)/12)

// A soft stereo bed with short, scattered impacts on leaves and roof tiles.
function makeRainLoop(context:AudioContext){
  const rate=context.sampleRate
  const buffer=context.createBuffer(2,rate*9,rate)
  const random=seeded(95237)
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch)
    let low=0,mid=0
    for(let i=0;i<data.length;i++){
      const noise=random()-.5
      low+=.036*(noise-low)
      mid+=.47*(noise-mid)
      data[i]=.23*mid+.34*low
    }
    for(let n=0;n<5200;n++){
      const start=Math.floor(random()*data.length),large=random()<.018
      const level=large?.118:.018+random()**3*.11
      const duration=rate*(large?.062:.007+random()*.023)
      const pitch=(large?530:1760)*(1+random()*1.4)*Math.PI*2/rate
      for(let i=0;i<duration;i++){
        const t=i/duration
        const hit=Math.sin(pitch*i*(1+.17*t))*(large?.68:.25)+(random()-.5)
        data[(start+i)%data.length]+=hit*level*Math.min(1,t*36)*Math.exp(-5*t)
      }
    }
  }
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=buffer
  source.loop=true
  gain.gain.value=0
  source.connect(gain)
  source.start()
  return {source,gain}
}

export class IslandAudio {
  private context?:AudioContext
  private master?:GainNode
  private music?:GainNode
  private air?:GainNode
  private water?:GainNode
  private rain?:GainNode
  private raining=false
  private airFilter?:BiquadFilterNode
  private waterFilter?:BiquadFilterNode
  private loops:AudioScheduledSourceNode[]=[]
  private notes=new Set<OscillatorNode>()
  private playingMusic=false
  private playingAmbient=false
  private volume=.58
  private mode:TimeOfDay='day'
  private next=0
  private measure=0
  private disposed=false
  private lastCall=-1

  async chirp(kind:'bulbul'|'kingfisher'){
    if(this.disposed||!this.volume)return
    const ctx=this.prepare()
    if(ctx.state!=='running')await ctx.resume()
    if(this.disposed||!this.master||ctx.currentTime-this.lastCall<.36)return
    this.lastCall=ctx.currentTime
    const notes=kind==='bulbul'
      ?[[0,1480,2300,.15],[.16,2040,1560,.12],[.30,1620,2670,.18],[.5,2450,1850,.16]]
      :[[0,2450,3950,.14],[.18,3460,2720,.17]]
    for(const [delay,from,to,duration] of notes){
      const voice=ctx.createOscillator(),gain=ctx.createGain(),start=this.lastCall+delay
      voice.frequency.setValueAtTime(from,start)
      voice.frequency.exponentialRampToValueAtTime(to,start+duration*.74)
      voice.frequency.exponentialRampToValueAtTime(to*.87,start+duration)
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.11,start+.018)
      gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
      voice.connect(gain).connect(this.master)
      this.notes.add(voice)
      voice.onended=()=>{this.notes.delete(voice);voice.disconnect();gain.disconnect()}
      voice.start(start)
      voice.stop(start+duration+.01)
    }
  }

  private prepare() {
    if(this.context) return this.context
    const context=new AudioContext()
    this.context=context
    const master=context.createGain()
    master.gain.value=this.volume*.65
    master.connect(context.destination)
    const music=context.createGain()
    music.gain.value=0
    music.connect(master)
    this.master=master
    this.music=music

    const samples=context.createBuffer(1,context.sampleRate*5,context.sampleRate)
    const data=samples.getChannelData(0)
    const random=seeded(407)
    let brown=0
    for(let i=0;i<data.length;i++) {
      brown=.97*brown+(random()-.5)*.056
      data[i]=brown+(random()-.5)*.23
    }
    function ambient(filterType:BiquadFilterType,frequency:number) {
      const node=context.createBufferSource()
      node.buffer=samples
      node.loop=true
      const filter=context.createBiquadFilter()
      filter.type=filterType
      filter.frequency.value=frequency
      filter.Q.value=.28
      const gain=context.createGain()
      gain.gain.value=0
      node.connect(filter).connect(gain).connect(master)
      node.start()
      return {node,filter,gain}
    }
    const air=ambient('lowpass',450)
    const water=ambient('bandpass',1190)
    this.air=air.gain
    this.water=water.gain
    this.airFilter=air.filter
    this.waterFilter=water.filter
    this.loops.push(air.node,water.node)
    return context
  }

  private mix() {
    const now=this.context?.currentTime
    if(now===undefined) return
    const night=this.mode==='night', sunset=this.mode==='sunset'||this.mode==='twilight'
    const wet=this.playingAmbient&&this.raining
    if(wet&&!this.rain&&this.context&&this.master){
      const {source,gain}=makeRainLoop(this.context)
      this.loops.push(source)
      this.rain=gain
      gain.connect(this.master)
    }
    this.rain?.gain.setTargetAtTime(wet?1.23:0,now,this.playingAmbient?.4:.09)
    this.master?.gain.setTargetAtTime(this.volume*.65,now,.08)
    this.music?.gain.setTargetAtTime(this.playingMusic?1:0,now,.1)
    this.air?.gain.setTargetAtTime(this.playingAmbient?(night?.25:sunset?.36:.48):0,now,.18)
    this.water?.gain.setTargetAtTime(this.playingAmbient?(night?.7:sunset?.88:1.05)*(wet?.48:1):0,now,.18)
    this.airFilter?.frequency.setTargetAtTime(night?205:sunset?330:490,now,.25)
    this.waterFilter?.frequency.setTargetAtTime(night?780:sunset?1000:1370,now,.25)
  }

  get running(){return this.context?.state==='running'}

  async setPlayback(music:boolean,ambient:boolean) {
    if(this.disposed)return
    const context=music||ambient?this.prepare():this.context
    // resume() can remain pending until a gesture. Commit the latest mix
    // first so a delayed start cannot undo a mute or restart the melody.
    if(music&&!this.playingMusic&&context)this.next=Math.max(this.next,context.currentTime+.06)
    this.playingMusic=music
    this.playingAmbient=ambient
    this.mix()
    if(context&&(music||ambient)&&!this.running)await context.resume()
  }
  setVolume(volume:number){this.volume=Math.min(1,Math.max(0,volume));this.mix()}
  setTime(mode:TimeOfDay){this.mode=mode;this.mix()}
  setRain(enabled:boolean){this.raining=enabled;this.mix()}

  private note(note:number,start:number,length:number,level:number,voice:OscillatorType,pan:number) {
    const context=this.context, music=this.music
    if(!context||!music) return
    const oscillator=context.createOscillator()
    const envelope=context.createGain()
    const stereo=context.createStereoPanner()
    oscillator.type=voice
    oscillator.frequency.value=hz(note)
    stereo.pan.value=pan
    envelope.gain.setValueAtTime(.0001,start)
    envelope.gain.exponentialRampToValueAtTime(level,start+(voice==='sine'?.07:.17))
    envelope.gain.exponentialRampToValueAtTime(.0001,start+length)
    oscillator.connect(envelope).connect(stereo).connect(music)
    this.notes.add(oscillator)
    oscillator.onended=()=>{
      this.notes.delete(oscillator)
      oscillator.disconnect()
      envelope.disconnect()
      stereo.disconnect()
    }
    oscillator.start(start)
    oscillator.stop(start+length+.03)
  }

  update() {
    const context=this.context
    if(!this.playingMusic||!context||context.state!=='running') return
    const now=context.currentTime
    if(this.next<now-.1) this.next=now+.06
    if(this.next>now+.14) return
    const m=this.measure%chords.length, quiet=this.mode==='night'||this.mode==='twilight', pace=quiet?4.6:3.85
    for(const [i,n] of chords[m].entries()) this.note(n-(quiet?12:0),this.next+i*.17,pace*.9,.042,'sine',(i-1.5)*.22)
    for(const [i,n] of tunes[m].entries()) this.note(n-(quiet?12:0),this.next+.47+i*pace*.2,1.13,.037,'triangle',(i-1.5)*.16)
    this.next+=pace
    this.measure++
  }

  dispose() {
    this.disposed=true
    for(const node of [...this.loops,...this.notes]) {
      try { node.stop() } catch { /* The source has already ended. */ }
      node.disconnect()
    }
    this.loops=[]
    this.notes.clear()
    void this.context?.close().catch(()=>{})
  }
}

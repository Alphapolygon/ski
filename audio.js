import {maxSpeed} from './run.js'

let context,master,noise,rush
let muted=false
const cues={
  unlock:[784,988,1175,1568,1976,2349],equip:[784,1047,1568],
  tap:[520,784],go:[330,440,660],jump:[330,494],
  max:[784,1175,1568],
  special:[784,1175,1568,1976,2349],
  move:[330,494],boost:[660,880,1320],points:[880,1100],moon:[523,660,784,1046,1320,1568,2093],
  finish:[392,494,587,784],crash:[196,155,98,65]
}
export function audio(enabled) {
  const wasMuted=muted
  muted=!enabled
  if(enabled&&!context&&window.AudioContext) {
    context=new AudioContext()
    master=context.createGain()
    master.connect(context.destination)
    noise=context.createBuffer(1,context.sampleRate,context.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=2*Math.random()-1
  }
  if(!context) return
  if(enabled&&context.state==='suspended') context.resume().catch(()=>{})
  if(muted!==wasMuted) master.gain.setTargetAtTime(enabled?1:0,context.currentTime,.006)
  if(muted) motionSound(null)
}

function noiseVoice(hz) {
  const source=context.createBufferSource()
  source.buffer=noise
  const filter=context.createBiquadFilter()
  filter.type='bandpass'
  filter.frequency.value=hz
  filter.Q.value=.7
  const volume=context.createGain()
  volume.gain.value=0
  source.connect(filter).connect(volume).connect(master)
  return {source,frequency:filter.frequency,gain:volume.gain}
}

// One filtered noise loop follows the edges on the snow, then the air
// speed. The quietest point in flight is the apex.
export function motionSound(run) {
  if(!context) return
  const now=context.currentTime
  const onSnow=run?.phase==='ski'
  const inAir=run?.phase==='air'
  const coasting=run?.phase==='finish'&&run.landing!=='crash'&&run.time<1.34
  if(muted||!(onSnow||inAir||coasting)) {
    if(rush) {
      rush.gain.setTargetAtTime(0,now,.018)
      rush.source.stop(now+.12)
      rush=null
    }
    return
  }
  if(!rush) {
    rush=noiseVoice(600)
    rush.source.loop=true
    rush.source.start()
    rush.next=0
  }
  if(now<rush.next) return
  rush.next=now+.04
  const speed=inAir?Math.min(1,Math.abs(run.speed)/480):
    onSnow?run.rampSpeed/maxSpeed:Math.min(1,(1.34-run.time)*3)
  const tone=inAir?260+650*speed:750+1200*speed
  rush.frequency.setTargetAtTime(tone,now,.06)
  rush.gain.setTargetAtTime((inAir?.092:.046)*speed*speed,now,.05)
}
function spray(hz,level,duration) {
  const {source,gain,frequency}=noiseVoice(hz)
  const now=context.currentTime
  gain.linearRampToValueAtTime(level,now+.012)
  gain.exponentialRampToValueAtTime(.0001,now+duration)
  frequency.exponentialRampToValueAtTime(hz*.35,now+duration)
  source.start(now,Math.random()*.4,duration)
}
export function play(name) {
  if(!context||muted) return
  if(name==='push') return spray(2200,.09,.13)
  if(name==='jump') spray(1750,.16,.29)
  if(name==='finish'||name==='unlock'||name==='crash') {
    spray(580,.33,name==='crash'?.58:.33)
  }
  const interval=name==='move'?.035:.078
  cues[name].forEach((freq,i)=>{
    const bell=name==='special'||name==='unlock'||name==='equip'||name==='moon'
    const start=context.currentTime+interval*i
    const duration=bell?.55:.18
    const osc=context.createOscillator(),gain=context.createGain()
    osc.type=bell?'triangle':name==='crash'?'sawtooth':'square'
    osc.frequency.value=freq
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.linearRampToValueAtTime(bell?.09:.036,start+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
    osc.connect(gain).connect(master)
    osc.start(start)
    osc.stop(start+duration+.01)
  })
}

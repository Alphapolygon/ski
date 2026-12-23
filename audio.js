let context
let muted=false
const cues={
  unlock:[784,988,1175,1568,1976,2349],equip:[784,1047,1568],
  tap:[520,784],go:[330,440,660],jump:[330,494],
  push:[247],max:[784,1175,1568],
  special:[784,1175,1568,1976,2349],
  move:[330,494],boost:[660,880,1320],points:[880,1100],moon:[523,660,784,1046,1320,1568,2093],
  finish:[392,494,587,784],crash:[196,155,98,65]
}
export function audio(enabled) {
  muted=!enabled
  if(enabled && window.AudioContext) {
    context ||= new AudioContext()
    if(context.state==='suspended') context.resume()
  }
}
export function play(name) {
  if(!context||muted) return
  const interval=name==='move'?.035:.078
  cues[name].forEach((freq,i)=>{
    const bell=name==='special'||name==='unlock'||name==='equip'||name==='moon'
    const start=context.currentTime+interval*i
    const duration=name==='push'?.06:bell?.55:.18
    const osc=context.createOscillator(),gain=context.createGain()
    osc.type=bell?'triangle':name==='crash'?'sawtooth':'square'
    osc.frequency.value=freq
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.linearRampToValueAtTime(bell?.09:.036,start+.009)
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration)
    osc.connect(gain).connect(context.destination)
    osc.start(start)
    osc.stop(start+duration+.01)
  })
}

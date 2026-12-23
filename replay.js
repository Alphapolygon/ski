import {Run,tricks} from './run.js'

// The browser and Worker run the same physics, including fractional contact
// within a step. Only accepted controls are recorded. Pauses consume no ticks.
export const replayVersion=1
const hz=120,maxTicks=hz*25,maxEvents=360
export class RecordedRun extends Run {
  constructor(event){
    super(event)
    this.steps=0
    this.fraction=0
    this.inputs=[]
  }
  advance(seconds){
    if(this.phase==='ready'||this.phase==='results') return
    this.fraction+=seconds*hz
    const steps=Math.floor(this.fraction+1e-8)
    this.fraction-=steps
    this.step(steps)
  }
  step(n){
    for(let i=0;i<n;i++){
      this.steps++
      this.tick(1/hz)
    }
  }
  record(key){
    if(this.inputs.length<=maxEvents) this.inputs.push([this.steps,key])
  }
  press(){
    const before=this.pressedAt,brace=this.brace
    super.press()
    if(this.pressedAt!==before||this.brace!==brace) this.record('P')
  }
  lift(cancel=false){
    if(this.phase==='ski'&&this.pressedAt!==null) this.record(cancel?'C':'U')
    super.lift(cancel)
  }
  trick(i){
    const was=this.active
    super.trick(i)
    if(this.active!==was) this.record(i)
  }
}

export function verifyReplay(inputs){
  if(!Array.isArray(inputs)||!inputs.length||inputs.length>maxEvents) return null
  const run=new RecordedRun()
  for(const entry of inputs){
    if(!Array.isArray(entry)||entry.length!==2) return null
    const [at,key]=entry
    if(!Number.isInteger(at)||at<run.steps||at>=maxTicks) return null
    if(run.phase==='ready'&&(at!==0||key!=='P')) return null
    run.step(at-run.steps)
    const n=run.inputs.length
    if(key==='P') run.press()
    else if(key==='U'||key==='C') run.lift(key==='C')
    else if(Number.isInteger(key)&&key>=0&&key<tricks.length) run.trick(key)
    else return null
    if(run.inputs.length!==n+1) return null
  }
  while(run.phase==='air'&&run.steps<maxTicks) run.step(1)
  if(run.phase!=='finish'||run.landing==='crash'||!run.score) return null
  return {score:run.score,peak:Math.floor(run.peak),durationMs:Math.ceil(run.steps*1000/hz)}
}

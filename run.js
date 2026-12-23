export const tricks=[
  {name:'FLIP',key:'A',time:.64,points:220},
  {name:'GRAB',key:'S',time:.56,points:160},
  {name:'SPLIT',key:'D',time:.62,points:200},
  {name:'CORK',key:'F',time:.76,points:310}
]
// Match only completed moves. The next accepted trick spends the sequence.
const specials=[
  {sequence:[2,0,1],name:'POLAR STAR',pose:'star',time:.74,points:610},
  {sequence:[1,3,2],name:'SNOW ANGEL',pose:'angel',time:.78,points:650},
  {sequence:[3,1,0],name:'COMET ROLL',pose:'comet',time:.72,points:630}
]
export const actionCooldown=.18
export const gravity=110,lip=1120,maxSpeed=120
// Ramp speed is in km/h. The course scrolls three pixels per second per km/h.
const downhill=9, pushSpeed=2.6, tuckTime=.18, tapInterval=.065
const idealRelease=20, releaseTolerance=64
export const jumpStart=lip-idealRelease-releaseTolerance
const trickLift=38
export const landingSlope=48*Math.PI/180

// Keep one horizontal coordinate from gate to finish. Carry the inrun
// speed off the lip, then ease into the slower drift of a high jump.
const drift=42, glideDecay=.36

export class Run {
  constructor(event=()=>{}) {
    this.event=event
    this.phase='ready'
    this.time=this.height=this.peak=this.speed=this.score=this.travel=0
    this.combo=this.count=this.age=this.bonus=0
    this.trickPoints=0
    this.lastTrickAt=-Infinity
    this.used=new Set()
    this.history=[]
    this.move=null
    this.active=-1
    this.rampSpeed=0
    this.pressedAt=null
    this.lastPush=-Infinity
    this.pushes=0
    this.release=null
    this.brace=null
    this.landing=null
    this.touchdown=0
    this.moon=false
  }
  press() {
    if(this.phase==='ready') {
      this.phase='ski'
      this.pressedAt=0
      this.event('go')
    } else if(this.phase==='ski'&&this.pressedAt===null&&this.release===null) {
      this.pressedAt=this.time
    } else if(this.phase==='air' && this.time>=actionCooldown && this.brace===null && this.active<0) {
      // One commitment, even if the player starts rotating much too early.
      this.brace=this.time
    }
  }
  get inJumpZone() {
    return this.phase==='ski'&&this.travel>=jumpStart
  }
  flightX(seconds) {
    return drift*seconds+(3*this.rampSpeed-drift)*glideDecay*(1-Math.exp(-seconds/glideDecay))
  }
  get actionLabel() {
    return this.phase==='air'?'Land':this.inJumpZone?'Jump':'Skate'
  }
  get tucking() {
    return this.pressedAt!==null&&this.time-this.pressedAt>=tuckTime
  }
  accelerate(gain) {
    const previous=this.rampSpeed
    this.rampSpeed=Math.min(maxSpeed,previous+gain)
    if(previous<maxSpeed&&this.rampSpeed===maxSpeed) this.event('max')
  }
  lift(cancel=false) {
    if(this.phase!=='ski'||this.pressedAt===null) return
    const tucked=this.tucking
    this.pressedAt=null
    if(cancel) return
    // The snow under the bindings at release decides the action, even
    // if the press began farther up the approach.
    if(this.inJumpZone) {
      this.release=this.travel
    } else if(!tucked&&this.time-this.lastPush>=tapInterval) {
      this.lastPush=this.time
      this.pushes++
      this.accelerate(pushSpeed)
      if(this.rampSpeed<maxSpeed) this.event('push')
    }
  }
  trick(i) {
    if(this.phase!=='air'||this.brace!==null||this.active>=0) return
    this.active=i
    const special=specials.find(s=>s.sequence.every((key,j)=>this.history[j]===key))
    this.move=special??tricks[i]
    this.age=0
    if(this.glideTime>0) this.touchdown=this.flightX(this.time+this.remaining)
    this.event(special?'special':'move')
  }
  // A fresh move slows the loss of upward speed. Even a move that
  // straddles the apex must switch back to full gravity at the top.
  get glideTime() {
    if(!this.move||this.used.has(this.active)||this.speed<=0) return 0
    return Math.min(this.move.time-this.age,this.speed/(gravity-trickLift))
  }
  get remaining() {
    const glide=this.glideTime
    const speed=this.speed-(gravity-trickLift)*glide
    const height=this.height+(this.speed+speed)*glide/2
    return glide+(speed+Math.sqrt(speed**2+2*gravity*height))/gravity
  }
  get pitch() {
    // The sprite and the contact test share the same angle in radians.
    return this.brace===null ? 0 : Math.min(1.48,landingSlope+3*(this.time-this.brace-.22))
  }
  tick(dt) {
    if(dt<=0||this.phase==='ready'||this.phase==='results') return
    this.time+=dt
    if(this.phase==='ski') {
      const previous=this.rampSpeed
      const remaining=(lip-this.travel)/3
      const accelerating=Math.min(dt,(maxSpeed-previous)/downhill)
      const gain=downhill*accelerating
      const travel=previous*dt+gain*(dt-accelerating/2)
      if(travel<remaining) {
        this.accelerate(gain)
        this.travel+=3*travel
        return
      }
      // Integrate only up to the lip, then spend the rest of the tick
      // airborne. Ramp speed can reach the cap part way through a tick.
      const endSpeed=Math.min(maxSpeed,Math.sqrt(previous**2+2*downhill*remaining))
      const acceleratingTime=(endSpeed-previous)/downhill
      const coastDistance=remaining-(endSpeed+previous)*acceleratingTime/2
      const excess=dt-acceleratingTime-coastDistance/endSpeed
      this.accelerate(endSpeed-previous)
      this.travel=lip
      // Without a release on the gold section the lip gives a small hop.
      this.pressedAt=null
      const distance=lip-(this.release??0)
      const timing=Math.max(0,1-((distance-idealRelease)/releaseTolerance)**2)
      this.speed=92+(4*this.rampSpeed-92)*timing
      this.touchdown=this.flightX(this.remaining)
      this.phase='air'
      this.time=0
      this.event('jump')
      if(excess>1e-10) this.tick(excess)
    } else if(this.phase==='air') {
      // A landing is judged when the skis meet the hill, before any
      // unused time in this frame carries the skier down the slope.
      const contact=this.speed<0&&this.height+dt*(this.speed-gravity*dt/2)<=1e-9
      const excess=contact?Math.max(0,dt-this.remaining):0
      this.time-=excess
      dt-=excess
      this.travel=lip+this.flightX(this.time)
      // Integrate lift for only the rising portion of this step. No
      // impulse on trick completion and no extra hang time on descent.
      const glide=Math.min(dt,this.glideTime)
      const rise=dt*(this.speed-gravity*dt/2)+trickLift*glide*(dt-glide/2)
      this.height=contact?0:Math.max(0,this.height+rise)
      const climbing=this.speed>0
      this.speed+=trickLift*glide-gravity*dt
      const apex=climbing&&this.speed<0?this.height+this.speed**2/(2*gravity):this.height
      this.peak=Math.max(apex,this.peak)
      if(!this.moon && this.peak>=1000) {
        this.moon=true
        this.score+=5000
        this.event('moon')
      }
      if(this.height===0) {
        const error=Math.abs(this.pitch-landingSlope)
        const crash=this.active>=0||this.brace===null||error>.285
        this.landing=crash?'crash':error<=.105?'perfect':'landed'
        this.result=crash?'CRASH':this.landing==='perfect'?'STUCK IT!':'LANDED'
        // Carry the component of the incoming velocity along the hill.
        const cos=Math.cos(landingSlope)
        const forward=drift+(3*this.rampSpeed-drift)*Math.exp(-this.time/glideDecay)
        this.exitSpeed=(forward*cos-this.speed*Math.sin(landingSlope))*cos
        this.phase='finish'
        this.time=0
        this.bonus=crash?0:Math.floor(this.peak)+(this.landing==='perfect'?1500:0)
        this.score=crash?0:this.score+this.bonus
        this.event('finish')
        if(excess>0) this.tick(excess)
      } else if(this.active>=0) {
        this.age+=dt
        const trick=this.move
        if(this.age>=trick.time-1e-10) {
          const fresh=!this.used.has(this.active)
          if(trick.sequence) this.history.length=0
          else {
            this.history.push(this.active)
            if(this.history.length>3) this.history.shift()
          }
          this.combo=this.last===trick?1:Math.min(5,this.combo+1)
          this.last=trick
          this.move=null
          this.used.add(this.active)
          this.count++
          this.active=-1
          const points=this.combo*trick.points
          this.lastTrickAt=this.time
          this.trickPoints+=points
          this.score+=points
          this.event(fresh&&this.speed>0?'boost':'points')
        }
      }
    } else if(this.phase==='finish') {
      // Accelerate down the face, then brake on the flat before results.
      const middle=this.time-dt/2
      const speed=this.landing==='crash'?this.exitSpeed*Math.exp(-4.2*middle):
        Math.min(318,this.exitSpeed+middle*650)*Math.min(1,Math.max(0,(1.34-middle)*3))
      this.travel+=dt*speed
      if(this.time>=1.34) this.phase='results'
    }
  }
}

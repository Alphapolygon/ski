export const tricks=[
  {name:'FLIP',key:'A',time:.64,points:220},
  {name:'GRAB',key:'S',time:.56,points:160},
  {name:'SPLIT',key:'D',time:.62,points:200},
  {name:'CORK',key:'F',time:.76,points:310}
]
export const approach=2.15, gravity=110
export const lip=100*approach**2
export const landingSlope=.18

export class Run {
  constructor(event=()=>{}) {
    this.event=event
    this.phase='ready'
    this.time=this.height=this.peak=this.speed=this.score=this.travel=0
    this.combo=this.count=this.age=this.bonus=0
    this.used=new Set()
    this.active=-1
    this.release=null
    this.brace=null
    this.landing=null
    this.moon=false
  }
  press() {
    if(this.phase==='ready') {
      this.phase='ski'
      this.event('go')
    } else if(this.phase==='air' && this.brace===null && this.active<0) {
      // One commitment, even if the player starts rotating much too early.
      this.brace=this.time
    }
  }
  lift() {
    if(this.phase==='ski' && this.release===null) this.release=this.travel
  }
  trick(i) {
    if(this.phase!=='air'||this.brace!==null||this.active>=0) return
    this.active=i
    this.age=0
    this.event('move')
  }
  get remaining() {
    return (this.speed+Math.sqrt(this.speed**2+2*gravity*this.height))/gravity
  }
  get pitch() {
    // The sprite and the contact test share the same angle in radians.
    return this.brace===null ? 0 : Math.min(1.48,-.48+3*(this.time-this.brace))
  }
  tick(dt) {
    this.time+=dt
    if(this.phase==='ski') {
      this.travel=Math.min(lip,100*this.time**2)
      if(this.travel<lip) return
      // Releasing extends the legs. Peak impulse falls just before the edge.
      // Without a push, only the ramp's upward momentum carries the skier.
      const distance=lip-(this.release??0)
      const push=Math.max(0,1-((distance-24)/60)**2)
      this.speed=92+218*push
      this.phase='air'
      this.time=0
      this.event('jump')
    } else if(this.phase==='air') {
      this.travel+=dt*235
      this.height=Math.max(0,this.height+dt*(this.speed-gravity*dt/2))
      this.peak=Math.max(this.height,this.peak)
      this.speed-=dt*gravity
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
        this.phase='finish'
        this.time=0
        this.bonus=crash?0:Math.floor(this.peak)+(this.landing==='perfect'?1500:0)
        this.score=crash?0:this.score+this.bonus
        this.event('finish')
      } else if(this.active>=0) {
        this.age+=dt
        const trick=tricks[this.active]
        if(this.age>=trick.time) {
          const fresh=!this.used.has(this.active)
          this.combo=this.last===this.active?1:Math.min(5,this.combo+1)
          this.last=this.active
          this.used.add(this.active)
          this.count++
          this.active=-1
          this.score+=this.combo*trick.points
          const boost=fresh&&this.speed>0
          if(boost) this.speed+=78
          this.event(boost?'boost':'points')
        }
      }
    } else if(this.phase==='finish') {
      this.travel+=dt*180*Math.max(0,1-this.time)
      if(this.time>=1.15) this.phase='results'
    }
  }
}

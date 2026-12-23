import {box,clamp,disc,gold,ice,mod,random,star} from './pixels.js'
import {landingSlope,lip,maxSpeed} from './run.js'
import {hillY,lipHeight,rampY,takeoffGrade} from './terrain.js'

const rand=random(31)
const flakes=Array.from({length:80},()=>[rand(),rand(),rand()])

// Flecks move in world space. As vertical speed changes sign the streaks
// shorten, reverse and lengthen again, with no emission from the skier.
export function wind(c,r) {
  const width=c.canvas.width
  const speed=Math.abs(r.speed)
  if(speed<90) return
  const direction=Math.sign(r.speed)
  const count=Math.min(flakes.length,Math.floor(width/12))
  for(let i=0;i<count;i++){
    const [u,v,depth]=flakes[i]
    const len=Math.floor((speed-90)*(.006+.016*depth))
    if(!len) continue
    const x=mod(width*u-r.travel*(.6+depth),width)
    const y=mod(510*v+r.height*(1+depth*1.6),510)-15
    box(c,x,y,1,len,depth<.5?'#b8e3ff70':'#f3ffff99')
    if(len>3) box(c,x+1,y-direction*len*.45,1,len*.55,'#c7e9ff60')
  }
}

// A short ballistic plume stays over the lip or the point of contact
// while the camera and the skier continue down the track.
function burst(c,r,v,launch,crash) {
  const time=r.time
  if(time>.6) return
  const z=launch?0:r.touchdown
  const x=v.originX+z*v.scale
  const y=v.originY+(launch?-lipHeight:hillY(z,v.knee))*v.scale
  const size=crash?1.45:launch?.7:clamp(-r.speed/400,.65,1.15)
  const grade=launch?-takeoffGrade:Math.tan(landingSlope)
  for(let i=0;i<flakes.length;i++) {
    const [a,b,d]=flakes[i]
    if(time>.18+d*.41) continue
    const dx=(b-.5)*(22+time*300*size)
    const dy=grade*dx-time*(70+a*180)*size+time*time*370
    if(dy>grade*dx+5) continue
    const px=x+dx*v.scale,py=y+dy*v.scale
    if(i<10&&time<.32) {
      const radius=Math.round(size*(3+a*5)*Math.sin(Math.PI*time/.32))
      disc(c,px,py,radius+1,'#89b9fa')
      disc(c,px,py-2,radius,'#f3ffff')
    } else {
      const p=(1+d*4)*(1-time)*v.scale
      box(c,px,py,p,p,d<.38?'#81c1f3':'#ffffff')
    }
  }
}

function tails(c,r,v) {
  const skiing=r.phase==='ski'
  const speed=skiing?r.rampSpeed/maxSpeed:clamp((1.34-r.time)*3)
  const intensity=skiing?speed*.58+clamp(1-(r.time-r.lastPush)/.18)*.4:speed
  const z=r.travel-lip
  // Use distance for the speed-dependent part of the spray. Multiplying
  // the global clock by the current speed made flakes jump on each push.
  const cycle=r.time*2.2+(skiing?r.travel:z-r.touchdown)/(3*maxSpeed)
  const yAt=skiing?rampY:hillY
  const dx=28*Math.cos(v.slope)
  const tailX=v.skierX-dx
  const tailY=v.feet+yAt(z-dx,v.knee)-yAt(z,v.knee)-3
  const grade=Math.tan(v.slope)
  for(const [a,b,d] of flakes) {
    if(d>intensity) continue
    const age=mod(cycle+a,1)
    const behind=age*(22+speed*40)
    const height=age*(6+28*b)-age*age*10
    const size=1+(1-age)*2*b
    box(c,tailX-behind,tailY-behind*grade-height,size,size,b<.35?'#86c6f7':'#ffffff')
  }
}

function sparks(render,r,v,x,y) {
  const c=render.ctx
  const progress=r.age/r.move.time
  const special=r.move.sequence
  const arc=Math.sin(Math.PI*progress)
  if(special) {
    const radius=48*v.scale*arc
    for(let i=0;i<8;i++){
      const a=(progress+i/8)*Math.PI*2
      star(c,x+radius*Math.cos(a),y+radius*Math.sin(a),i%2?2:4,i%2?ice:gold)
    }
  } else {
    for(let i=0;i<14;i++){
      const [a,b,d]=flakes[i]
      const angle=Math.PI*2*(a+progress*.32)
      const radius=v.scale*(23+arc*(11+12*d))
      box(c,x+radius*Math.cos(angle),y+radius*Math.sin(angle),1+arc,1+arc,b<.5?gold:'#fff1d2')
    }
  }
  render.light(x,y,100*arc,.16,.08,.04)
}

export function spray(render,r,v,x,y) {
  const c=render.ctx
  if(r.phase==='air') {
    burst(c,r,v,true,false)
    if(r.move) sparks(render,r,v,x,y)
  } else if(r.phase==='ski') tails(c,r,v)
  else if(r.phase==='finish') {
    const crash=r.landing==='crash'
    if(!crash) tails(c,r,v)
    burst(c,r,v,false,crash)
    if(crash&&r.time>.22&&r.time<1.17) {
      for(let i=0;i<3;i++){
        const a=r.time*8+i*2*Math.PI/3
        star(c,x+12+18*Math.cos(a),y-23+7*Math.sin(a),3,gold)
      }
    }
  }
}

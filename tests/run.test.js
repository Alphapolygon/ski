import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,jumpStart,lip,maxSpeed,gravity,tricks} from '../run.js'
import {fluence} from '../light.js'

function advance(r,seconds) {
  while(seconds>0){
    const step=Math.min(seconds,1/120)
    r.tick(step)
    seconds-=step
  }
}

function skate(r,pushes) {
  for(let i=0;i<pushes;i++){
    r.press()
    advance(r,.05)
    r.lift()
    advance(r,.10)
  }
}
function launch(releaseAt,events=[],pushes=22) {
  const r=new Run(e=>events.push(e))
  skate(r,pushes)
  r.press()
  while(r.phase==='ski'){
    if(releaseAt!==null&&r.travel>=releaseAt) r.lift()
    r.tick(1/120)
  }
  assert.equal(r.phase,'air')
  return r
}

test('waiting to start and double pressing cannot skip the approach or commit a landing',()=>{
  const events=[]
  const r=new Run(e=>events.push(e))
  advance(r,12)
  r.press()
  r.press()
  advance(r,1/60)
  r.press()
  assert.equal(r.phase,'ski')
  assert.ok(r.travel<1)
  while(r.travel<lip-20) r.tick(1/120)
  r.lift()
  advance(r,.1)
  assert.equal(r.phase,'air')
  r.press()
  advance(r,1/60)
  r.press()
  assert.equal(r.brace,null)
  assert.deepEqual(events,['go','jump'])
  advance(r,r.remaining-.22)
  r.press()
  advance(r,.3)
  assert.equal(r.landing,'perfect')
})

test('rapid skating gives several seconds of pushes before reaching gold',()=>{
  const r=new Run()
  while(!r.inJumpZone&&r.time<7){
    r.press()
    advance(r,.05)
    if(!r.inJumpZone) r.lift()
    advance(r,.075)
  }
  assert.ok(r.inJumpZone)
  assert.ok(r.time>=4.5&&r.time<=5.5)
  assert.ok(r.pushes>=35)
  assert.equal(r.rampSpeed,maxSpeed)
  assert.equal(r.release,null)
})

test('pushes accelerate travel and a capped, well-timed launch reaches orbit unaided',()=>{
  const slow=new Run(),fast=new Run()
  slow.press()
  advance(slow,1.8)
  skate(fast,12)
  assert.ok(fast.travel>slow.travel)
  assert.ok(fast.rampSpeed>slow.rampSpeed)
  assert.equal(fast.pushes,12)
  const events=[]
  const coast=launch(lip-20,[],0),strong=launch(lip-20,[],22),full=launch(lip-20,events,30)
  assert.ok(coast.speed<strong.speed&&strong.speed<full.speed)
  assert.equal(full.rampSpeed,maxSpeed)
  assert.equal(events.filter(e=>e==='max').length,1)
  advance(full,full.remaining-.22)
  assert.ok(full.moon&&full.peak>=1000)
  assert.equal(full.count,0)
  full.press()
  advance(full,.3)
  assert.equal(full.landing,'perfect')
})

test('the same inputs give the same flight and landing between 20 and 240 Hz',()=>{
  let reference
  for(const fps of [20,30,60,90,120,144,240]){
    const r=new Run()
    function wait(seconds) {
      for(let left=seconds;left>1e-10;left-=1/fps) r.tick(Math.min(left,1/fps))
    }
    for(let i=0;i<30;i++){
      r.press()
      wait(.05)
      r.lift()
      wait(.10)
    }
    r.press()
    wait(.83)
    r.lift()
    wait(.2)
    for(let i=0;i<4;i++){
      r.trick(i)
      wait(.77)
    }
    const duration=r.time+r.remaining
    wait(r.remaining-.22)
    r.press()
    wait(.25)
    assert.ok(Math.abs(r.time-.03)<1e-8,'carry the last fraction of a frame into the runout')
    assert.equal(r.landing,'perfect')
    assert.equal(r.count,4)
    const values=[r.release,duration,r.peak,r.speed,r.score]
    reference??=values
    values.forEach((value,i)=>assert.ok(Math.abs(value-reference[i])<1e-7))
  }
})

test('duplicate and cancelled presses add no speed or jump',()=>{
  const r=new Run()
  r.press()
  r.press()
  r.lift()
  r.lift()
  advance(r,1/60)
  r.press()
  r.lift()
  assert.equal(r.pushes,1)
  advance(r,.1)
  r.press()
  r.lift(true)
  assert.equal(r.pushes,1)
  while(r.travel<lip-30) r.tick(1/120)
  r.press()
  advance(r,.04)
  r.lift(true)
  assert.equal(r.release,null)
  advance(r,.12)
  assert.equal(r.phase,'air')
  assert.ok(r.speed<100)
})

test('the first release on gold commits a jump instead of adding speed',()=>{
  const r=new Run()
  r.press()
  r.lift()
  while(r.travel<jumpStart-3) r.tick(1/120)
  assert.equal(r.actionLabel,'Skate')
  r.press()
  r.lift()
  assert.equal(r.pushes,2)
  assert.equal(r.release,null)
  while(r.travel<jumpStart) r.tick(1/120)
  assert.equal(r.actionLabel,'Jump')
  while(r.travel<lip-25) r.tick(1/120)
  r.press()
  const speed=r.rampSpeed,at=r.travel
  r.lift()
  assert.equal(r.release,at)
  assert.equal(r.rampSpeed,speed)
  assert.equal(r.pushes,2)
  advance(r,.03)
  r.press()
  r.lift()
  assert.equal(r.release,at)
  advance(r,.1)
  assert.equal(r.actionLabel,'Land')
  assert.ok(r.speed>300)
})

test('holding the last press enters a tuck without adding another push',()=>{
  const r=new Run()
  skate(r,10)
  r.press()
  advance(r,.1)
  assert.ok(!r.tucking)
  advance(r,.12)
  assert.ok(r.tucking)
  assert.equal(r.pushes,10)
  while(r.travel<lip-20) r.tick(1/120)
  r.lift()
  assert.equal(r.release,r.travel)
  assert.ok(!r.tucking)
  assert.equal(r.pushes,10)
})

test('a press started on white and released on gold uses the jump action',()=>{
  const r=new Run()
  skate(r,12)
  while(r.travel<jumpStart-6) r.tick(1/120)
  assert.equal(r.actionLabel,'Skate')
  r.press()
  advance(r,.1)
  assert.equal(r.actionLabel,'Jump')
  assert.ok(!r.tucking)
  r.lift()
  assert.equal(r.release,r.travel)
  assert.equal(r.pushes,12)
})

test('hidden sequences change only the next move and award points on completion',()=>{
  const found=new Set()
  for(let n=0;n<64;n++){
    const r=launch(lip-20)
    for(const i of [n>>4,(n>>2)&3,n&3]){
      r.trick(i)
      r.trick((i+1)%4)
      assert.equal(r.move,tricks[i])
      advance(r,r.move.time+.01)
    }
    const before=r.score
    r.trick(0)
    const move=r.move
    if(move===tricks[0]) continue
    found.add(move.name)
    assert.ok(move.points>Math.max(...tricks.map(t=>t.points)))
    assert.equal(r.score,before)
    advance(r,move.time+.01)
    assert.equal(r.score,before+r.combo*move.points)
    r.trick(1)
    assert.equal(r.move,tricks[1])
  }
  assert.equal(found.size,3)
})

test('a push near the lip is stronger than an early or missed release',()=>{
  const r=launch(lip-20)
  assert.ok(r.speed>300)
  assert.ok(launch(lip*.3,[],0).speed<100)
  assert.ok(launch(null).speed<100)
  advance(r,r.remaining+1.5)
  assert.ok(r.peak>800&&r.peak<1000)
  assert.equal(r.result,'CRASH')
  assert.equal(r.score,0)
  assert.equal(r.phase,'results')
})
test('a fresh trick sustains the climb without a second launch',()=>{
  const plain=launch(lip-20),r=launch(lip-20)
  const before=r.speed
  r.trick(0)
  assert.equal(r.speed,before)
  const flightTime=r.remaining
  for(let i=0;i<100;i++){
    const speed=r.speed
    r.tick(1/120)
    assert.ok(r.speed<speed)
    assert.ok(Math.abs(r.remaining+(i+1)/120-flightTime)<1e-8)
  }
  advance(plain,plain.remaining+.1)
  advance(r,r.remaining+.1)
  assert.ok(r.peak>plain.peak&&r.peak<plain.peak*1.15)
})
test('a trick crossing the apex stops adding lift at the top',()=>{
  const r=launch(lip-20)
  advance(r,r.speed/gravity-.1)
  r.trick(3)
  const expected=r.remaining
  advance(r,.25)
  assert.ok(r.speed<0&&r.active===3)
  const speed=r.speed,height=r.height
  advance(r,.6)
  assert.ok(Math.abs(r.speed-(speed-gravity*.6))<1e-8)
  assert.ok(Math.abs(r.height-(height+.6*(speed-.3*gravity)))<1e-8)
  assert.ok(Math.abs(r.remaining+.85-expected)<1e-8)
})
test('descent tricks earn points without changing flight time or height',()=>{
  const plain=launch(lip-20),events=[],r=launch(lip-20,events)
  for(const jump of [r,plain]) advance(jump,jump.speed/gravity+.02)
  const target=r.touchdown
  for(const [i,move] of tricks.entries()){
    r.trick(i)
    advance(r,move.time+.01)
    advance(plain,move.time+.01)
    assert.equal(r.height,plain.height)
    assert.equal(r.speed,plain.speed)
    assert.equal(r.remaining,plain.remaining)
    assert.equal(r.touchdown,target)
  }
  assert.equal(r.count,4)
  assert.equal(r.score,2380)
  assert.ok(!events.includes('boost'))
})
test('all four moves with human input gaps reach the moon and land',()=>{
  const events=[]
  const r=launch(lip-20,events)
  for(const [i,trick] of tricks.entries()){
    advance(r,.2)
    r.trick(i)
    advance(r,trick.time+.01)
  }
  assert.equal(r.count,4)
  assert.equal(r.combo,4)
  advance(r,r.remaining-.22)
  r.press()
  r.trick(0)
  assert.equal(r.active,-1)
  advance(r,2)
  assert.equal(r.landing,'perfect')
  assert.ok(r.peak>=1000)
  assert.equal(events.filter(x=>x==='moon').length,1)
  assert.equal(events.filter(x=>x==='boost').length,4)
  assert.equal(r.score,2380+5000+1500+Math.floor(r.peak))
  assert.equal(r.result,'STUCK IT!')
})
test('moves do not queue and repeats do not give free boosts',()=>{
  const events=[]
  const r=launch(lip-20,events)
  r.trick(1)
  advance(r,.47)
  r.trick(1)
  advance(r,.77)
  assert.equal(r.count,1)
  r.trick(1)
  advance(r,.6)
  assert.equal(r.count,2)
  assert.equal(r.combo,1)
  assert.equal(events.filter(x=>x==='boost').length,1)
})
test('early, late and repeated landing attempts do not correct the angle',()=>{
  for(const gap of [.04,.42,1.3]) {
    const r=launch(lip-20)
    advance(r,r.remaining-gap)
    r.press()
    if(gap>.22) {
      advance(r,gap-.22)
      r.press()
    }
    advance(r,2)
    assert.equal(r.result,'CRASH')
    assert.equal(r.score,0)
  }
})
test('aligned landings can be safe without the perfect bonus',()=>{
  const r=launch(lip-20)
  advance(r,r.remaining-.16)
  r.press()
  advance(r,2)
  assert.equal(r.result,'LANDED')
  assert.equal(r.score,Math.floor(r.peak))
})
test('an unfinished trick wipes out the score even if Space is pressed',()=>{
  const r=launch(lip-20)
  r.trick(0)
  advance(r,1)
  assert.ok(r.score>0)
  advance(r,r.remaining-.35)
  r.trick(3)
  assert.equal(r.active,3)
  advance(r,.13)
  r.press()
  assert.equal(r.brace,null)
  advance(r,2)
  assert.equal(r.result,'CRASH')
  assert.equal(r.score,0)
})
test('fluence is symmetric about a point light and respects opaque pixels',()=>{
  const a=new Float32Array(64)
  a[36]=1
  const glow=fluence(a,a,8)
  assert.ok(Math.abs(glow[36]-Math.PI*2)<.00001)
  assert.equal(glow[35],glow[44])
  assert.ok(glow[35]>glow[34])
  const opacity=a.slice()
  opacity[35]=1
  const shadow=fluence(a,opacity,8)
  assert.equal(shadow[35],0)
  assert.ok(shadow[34]<glow[34])
})

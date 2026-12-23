import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,approach,tricks} from '../run.js'
import {fluence} from '../light.js'

function advance(r,seconds) {
  while(seconds>0){
    const step=Math.min(seconds,1/120)
    r.tick(step)
    seconds-=step
  }
}

function launch(fraction,events=[]) {
  const r=new Run(e=>events.push(e))
  r.press()
  if(fraction!==null) {
    advance(r,fraction*approach)
    r.lift()
    advance(r,(1-fraction)*approach+.01)
  } else advance(r,approach+.01)
  assert.equal(r.phase,'air')
  return r
}

test('a push near the lip is stronger than an early or missed release',()=>{
  const r=launch(.975)
  assert.ok(r.speed>300)
  assert.ok(launch(.3).speed<100)
  assert.ok(launch(null).speed<100)
  advance(r,8)
  assert.equal(r.result,'CRASH')
  assert.equal(r.score,0)
  assert.equal(r.phase,'results')
})
test('all four moves with human input gaps reach the moon and land',()=>{
  const events=[]
  const r=launch(.975,events)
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
  const r=launch(.975,events)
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
    const r=launch(.975)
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
  const r=launch(.975)
  advance(r,r.remaining-.16)
  r.press()
  advance(r,2)
  assert.equal(r.result,'LANDED')
  assert.equal(r.score,Math.floor(r.peak))
})
test('an unfinished trick wipes out the score even if Space is pressed',()=>{
  const r=launch(.975)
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
